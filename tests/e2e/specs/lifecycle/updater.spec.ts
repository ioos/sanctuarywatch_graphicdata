import type { Page } from '@playwright/test';
import { test, expect } from '../../fixtures/playground';
import { answerRequests, takeRequests, type Answer } from '../../fixtures/server-requests';

/**
 * Updates of the plugin and theme from GitHub (TL-16), with GitHub's answers
 * stubbed. Nothing is installed here: the plugin's folder is the real one.
 * specs/updates/ does that, on sites with their own copies.
 */

const PLUGIN = 'graphic_data_plugin/graphic_data_plugin.php';
/** WordPress's own check finds nothing new. */
const WORDPRESS: Answer = { url: '#^https?://api\\.wordpress\\.org/#', body: { plugins: [], themes: [], no_update: [], translations: [], offers: [] } };
const release = (tag: string) => ({
    tag_name: tag,
    published_at: '2026-12-01T00:00:00Z',
    body: 'What is **new**',
    html_url: `https://github.com/ioos/sanctuarywatch_graphicdata/releases/tag/${tag}`,
    zipball_url: 'https://api.github.com/zipball',
    assets: ['graphic_data_theme.zip', 'graphic_data_plugin.zip'].map((name) => ({ name, browser_download_url: `https://github.com/download/${name}` })),
});
const RELEASES = '#^https://api\\.github\\.com/repos/ioos/sanctuarywatch_graphicdata/releases$#';

async function checkForUpdates(page: Page, php: (code: string) => Promise<any>, answers: Answer[]): Promise<void> {
    await answerRequests(php, [...answers, WORDPRESS]);
    await php(`global $wpdb; $wpdb->query("DELETE FROM $wpdb->options WHERE option_name LIKE '%github_updater_%' OR option_name LIKE '%site_transient_update_%'"); wp_cache_flush(); return null;`);
    await page.goto('/wp-admin/update-core.php?force-check=1');
}
const offered = (php: (code: string) => Promise<any>) =>
    php(`$p = get_site_transient('update_plugins'); $t = get_site_transient('update_themes');
        $p = $p->response['${PLUGIN}'] ?? null; $t = $t->response['graphic_data_theme'] ?? null;
        return array('plugin' => $p ? array($p->new_version, $p->package) : null, 'theme' => $t ? array($t['new_version'], $t['package']) : null);`);

test('a newer release is offered for the plugin and theme, with the right files', async ({ adminPage: page, php }) => {
    await checkForUpdates(page, php, [{ url: RELEASES, body: [release('v99.1.0'), release('v1.0.0')] }]);
    expect(await offered(php)).toEqual({
        plugin: ['v99.1.0', 'https://github.com/download/graphic_data_plugin.zip'],
        theme: ['v99.1.0', 'https://github.com/download/graphic_data_theme.zip'],
    });
    await page.goto('/wp-admin/plugins.php');
    await expect(page.locator(`tr.plugin-update-tr[data-plugin="${PLUGIN}"]`)).toContainText(/new version of .*Graphic Data/);
    await page.goto('/wp-admin/themes.php');
    await expect(page.locator('.theme[data-slug="graphic_data_theme"]')).toContainText('New version available');

    // Asked once, then remembered for a day.
    const asked = (await takeRequests(php)).filter(({ url }) => url.includes('api.github.com'));
    expect(asked.length).toBeLessThanOrEqual(2);
    expect(asked.length).toBeGreaterThan(0);
});

test('nothing is offered if the site has the latest release', async ({ adminPage: page, php }) => {
    const version: string = await php(`return GRAPHIC_DATA_PLUGIN_VERSION;`);
    for (const tag of [`v${version}`, version, 'v0.9.0']) {
        await checkForUpdates(page, php, [{ url: RELEASES, body: [release(tag)] }]);
        expect(await offered(php), tag).toEqual({ plugin: null, theme: null });
    }
});

test('automatic updates can be switched on and off also if no update is offered (B114)', async ({ adminPage: page, php }) => {
    const version: string = await php(`return GRAPHIC_DATA_PLUGIN_VERSION;`);
    // The test site has automatic updates switched off altogether, and then there are no switches.
    const allow = (code: string) => php(`file_put_contents(WPMU_PLUGIN_DIR . '/gd-automatic-updates.php', "<?php ${code}"); return null;`);
    await allow(`add_filter('automatic_updater_disabled', '__return_false');`);
    const plugin = page.locator(`tr[data-plugin="${PLUGIN}"] .toggle-auto-update`);
    const theme = page.locator('.theme-overlay .toggle-auto-update');
    try {
        for (const [what, answer] of Object.entries({
            'the latest release': { body: [release(`v${version}`)] },
            'GitHub refuses': { status: 403, headers: { 'x-ratelimit-remaining': '0' } },
        })) {
            await checkForUpdates(page, php, [{ url: RELEASES, ...answer }]);
            for (const [url, toggle] of [['/wp-admin/plugins.php', plugin], ['/wp-admin/themes.php?theme=graphic_data_theme', theme]] as const) {
                await page.goto(url);
                for (const [now, next] of [['Enable', 'Disable'], ['Disable', 'Enable']]) {
                    await expect(toggle, what).toHaveText(`${now} auto-updates`);
                    await toggle.click();
                    await expect(toggle, what).toHaveText(`${next} auto-updates`);
                    await page.reload();
                }
                await expect(toggle, what).toHaveText('Enable auto-updates');
            }
            expect(await offered(php), what).toEqual({ plugin: null, theme: null });
        }
    } finally {
        await allow('');
    }
});

test('when GitHub refuses, a notice says that checks are paused, and it is left alone', async ({ adminPage: page, php }) => {
    await checkForUpdates(page, php, [{ url: RELEASES, status: 403, headers: { 'x-ratelimit-remaining': '0' } }]);
    await page.goto('/wp-admin/plugins.php');
    await expect(page.locator('.notice-warning', { hasText: 'GitHub Rate Limit:' }).first()).toBeVisible();
    await takeRequests(php);
    await page.goto('/wp-admin/update-core.php?force-check=1');
    expect((await takeRequests(php)).filter(({ url }) => url.includes('api.github.com'))).toEqual([]);
    expect(await offered(php)).toEqual({ plugin: null, theme: null });
});

test('without an answer from GitHub, the admin area works as always', async ({ adminPage: page, php }) => {
    await checkForUpdates(page, php, [{ url: '#^https://api\\.github\\.com/#', error: 'Could not resolve host' }]);
    expect((await page.goto('/wp-admin/plugins.php'))?.status()).toBe(200);
    await expect(page.locator(`tr[data-plugin="${PLUGIN}"]`).first()).toBeVisible();
    expect(await offered(php)).toEqual({ plugin: null, theme: null });
});

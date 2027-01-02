import fs from 'node:fs';
import { makeUpdate, UPDATE } from '../../../fixtures/older-versions';
import { test, expect } from '../../../fixtures/playground';
import { settle } from '../../../fixtures/scene-page';
import { clickUpdate, contentOf, expectFilesOf, expectSceneWorks, newSiteOf, offer, openQuietly, PLUGIN, THEME, upload, versions, type Part } from '../../../fixtures/updates';

/**
 * Updates of the plugin and theme that WordPress really installs (UPD-01 to
 * UPD-04): from the version 1.9.0, from the latest release, and from the version
 * in the working tree, whose updater has to find the version after it.
 *
 * Every test gets a site with its own copies of the plugin and theme. The update
 * is made from the working tree, as for a release, with a higher version number.
 */

const FROM = { '1.9.0': 'version 1.9.0', latest: 'the latest release', this: 'this version' };
const PARTS: Part[] = ['plugin', 'theme'];

for (const [version, name] of Object.entries(FROM)) {
    test.describe(`from ${name}`, () => {
        newSiteOf(version);

        test('the links on "Plugins" and "Themes" install the update, and nothing else changes', async ({ adminPage: page, scene, php, site }, testInfo) => {
            const update = makeUpdate(testInfo.outputPath('update'));
            const before = await contentOf(php);
            expect(Object.keys(before).length).toBeGreaterThan(1000);
            await offer(site, update);
            for (const part of PARTS) expect(await clickUpdate(page, part)).toBe('Updated!');
            expect(await versions(site)).toEqual({ plugin: UPDATE, theme: UPDATE });
            for (const part of PARTS) expectFilesOf(site, part, update[part]);
            expect(await contentOf(php)).toEqual(before);

            // It isn't offered again.
            await openQuietly(page, '/wp-admin/update-core.php?force-check=1');
            await expect(page.locator('#wpbody-content')).toContainText('Your plugins are all up to date');
            await openQuietly(page, '/wp-admin/plugins.php');
            await expect(page.locator(`tr.plugin-update-tr[data-plugin="${PLUGIN}"]`)).toHaveCount(0);
            await expectSceneWorks(scene, php);
        });

        if (version !== 'this') {
            test('uploaded zip files replace what is installed', async ({ adminPage: page, scene, php, site }, testInfo) => {
                const update = makeUpdate(testInfo.outputPath('update'));
                const before = await contentOf(php);
                await offer(site, update);
                for (const part of PARTS) expect(await upload(page, part, update[part].zip)).toMatch(/updated successfully/i);
                expect(await versions(site)).toEqual({ plugin: UPDATE, theme: UPDATE });
                for (const part of PARTS) expectFilesOf(site, part, update[part]);
                expect(await contentOf(php)).toEqual(before);
                await expectSceneWorks(scene, php);
            });

            for (const part of PARTS) {
                // Scenes of 1.9.0 stay empty in between, as the plugin and theme load each other's scripts.
                const works = version !== '1.9.0';
                test(`with only the ${part} updated, ${works ? 'the site works, and ' : ''}a notice asks for the other one, which then has an update (B112)`, async ({ adminPage: page, scene, php, site, allowConsoleErrors }, testInfo) => {
                    // The theme of 1.9.0 asks for the older Plotly map, which is gone from the plugin.
                    if (!works && part === 'plugin') allowConsoleErrors([/status of 404 .*\/interactive\/plotly-map\.js/]);
                    const older = await versions(site);
                    const other = part === 'plugin' ? 'theme' : 'plugin';
                    await offer(site, makeUpdate(testInfo.outputPath('update')));
                    expect(await clickUpdate(page, part)).toBe('Updated!');
                    expect(await versions(site)).toEqual({ ...older, [part]: UPDATE });
                    if (works) await expectSceneWorks(scene, php);
                    for (const url of ['/', '/wp-admin/edit.php?post_type=figure', '/wp-admin/admin.php?page=graphic-data-settings', '/wp-admin/']) {
                        expect((await page.goto(url))?.status(), url).toBe(200);
                        await settle(page);
                    }
                    const notice = page.locator('.notice', { hasText: 'Update the Graphic Data' });
                    await expect(notice).toContainText(`Update the Graphic Data ${other} too. It has version ${older[other]}, and the ${part} ${UPDATE}.`);
                    await notice.getByRole('link', { name: 'Dashboard → Updates' }).click();
                    await expect(page.locator(`#update-${other}s-table`)).toContainText('Graphic Data');
                    expect(await clickUpdate(page, other)).toBe('Updated!');
                    await openQuietly(page, '/wp-admin/');
                    await expect(notice).toHaveCount(0);
                    await expectSceneWorks(scene, php);
                });
            }
        }

        if (version !== '1.9.0') {
            test('a damaged file leaves the installed version working', async ({ adminPage: page, scene, php, site, allowConsoleErrors }, testInfo) => {
                // A mistake of WordPress's own script when an update fails, and its answer to the upload.
                allowConsoleErrors([/Cannot read properties of undefined \(reading 'attr'\) on \S+\/plugins\.php/, /status of 500 .*action=upload-(plugin|theme)/]);
                const older = await versions(site);
                const update = makeUpdate(testInfo.outputPath('update'));
                for (const part of PARTS) {
                    const whole = fs.readFileSync(update[part].zip);
                    fs.writeFileSync(update[part].zip, whole.subarray(0, whole.length / 2));
                }
                await offer(site, update);
                for (const part of PARTS) {
                    expect(await clickUpdate(page, part)).toMatch(/Update failed/);
                    expect(await upload(page, part, update[part].zip)).not.toMatch(/updated successfully/i);
                }
                expect(await versions(site)).toEqual(older);
                await expectSceneWorks(scene, php);
            });
        }
    });
}

test.describe('automatic updates', () => {
    // From this version, as an older one has an updater of its own.
    newSiteOf('this');

    test('WordPress installs the update by itself if that is switched on (B111)', async ({ adminPage: page, scene, php, site }, testInfo) => {
        const update = makeUpdate(testInfo.outputPath('update'));
        await offer(site, update);
        // The test site has them switched off altogether.
        await php(`file_put_contents(WPMU_PLUGIN_DIR . '/gd-automatic-updates.php', "<?php add_filter('automatic_updater_disabled', '__return_false');"); return null;`);
        await openQuietly(page, '/wp-admin/plugins.php');
        const toggle = page.locator(`tr[data-plugin="${PLUGIN}"]:not(.plugin-update-tr) .toggle-auto-update`);
        await toggle.click();
        await expect(toggle).toHaveText('Disable auto-updates');
        await openQuietly(page, `/wp-admin/themes.php?theme=${THEME}`);
        await page.getByRole('button', { name: 'Enable auto-updates' }).click();
        await expect(page.getByRole('button', { name: 'Disable auto-updates' })).toBeVisible();
        await settle(page);
        // What WordPress does twice a day.
        await php(`
            add_filter('pre_wp_mail', '__return_true');
            add_filter('wp_doing_cron', '__return_true'); // Otherwise WordPress switches the plugin off.
            require_once ABSPATH . 'wp-admin/includes/class-wp-upgrader.php';
            wp_maybe_auto_update();
            return null;`);
        expect(await versions(site)).toEqual({ plugin: UPDATE, theme: UPDATE });
        for (const part of PARTS) expectFilesOf(site, part, update[part]);
        await expectSceneWorks(scene, php);
    });
});

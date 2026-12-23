import { test, expect } from '../../fixtures/playground';
import { settle } from '../../fixtures/scene-page';

/**
 * Opens every admin screen of the plugin (CRL-02): those in the admin menu,
 * and the edit screen of tutorial content. New menu pages are covered as they
 * are added. JavaScript, request and PHP errors on any of them fail the test.
 *
 * GD_FULL=1 opens the edit screen of every piece of tutorial content, instead
 * of one of each kind.
 */

const TYPES = ['instance', 'scene', 'modal', 'figure', 'about'];

test('every screen in the admin menu loads', async ({ adminPage: page, allowConsoleErrors }) => {
    test.setTimeout(180_000);
    const links = await page.locator('#adminmenu a[href]').evaluateAll((all) => all.map((a) => a.getAttribute('href')!));
    const ours = [...new Set(links)].filter(
        (href) =>
            TYPES.some((type) => href.endsWith(`post_type=${type}`)) ||
            /page=(graphic-data|manage-instance-types|create-svg)/.test(href) ||
            /post_type=page$/.test(href),
    );
    // A list and an "add new" screen for each type and for pages, and the plugin's own pages.
    expect(ours.filter((href) => /post_type=/.test(href))).toHaveLength((TYPES.length + 1) * 2);
    expect(ours.filter((href) => /page=/.test(href)).length).toBeGreaterThanOrEqual(9);

    for (const href of ours) {
        await test.step(href, async () => {
            const response = await page.goto(`/wp-admin/${href}`);
            expect(response?.status(), href).toBe(200);
            if (href === 'post-new.php?post_type=page') {
                await expect(page.locator('.block-editor-page')).toBeVisible();
            } else {
                await expect(page.locator('#wpbody-content :is(h1, h2)').first(), href).toBeVisible();
                // The end of the page: nothing stopped it halfway.
                await expect(page.locator('#wpfooter'), href).toBeAttached();
            }
            await settle(page);
        });
    }
});

test('the page editor loads the styles of the theme', async ({ adminPage: page }) => {
    const failed: string[] = [];
    page.on('response', (response) => {
        if (response.url().endsWith('/bootstrap.css') && !response.ok()) failed.push(response.url());
    });
    await page.goto('/wp-admin/post-new.php?post_type=page');
    await expect(page.locator('.block-editor-page')).toBeVisible();
    await settle(page);
    expect(failed).toEqual([]);
    // Bootstrap's own settings reach the page being edited, which may be in an iframe.
    const bootstrap = () =>
        page.evaluate(() => {
            const canvas = document.querySelector<HTMLIFrameElement>('iframe[name="editor-canvas"]')?.contentDocument ?? document;
            const content = canvas.querySelector('.editor-styles-wrapper');
            return content ? getComputedStyle(content).getPropertyValue('--bs-primary').trim() : '';
        });
    await expect.poll(bootstrap).toMatch(/^#/);
});

test('every screen in the admin menu loads for an Editor and an Author', async ({ editorPage, authorPage }) => {
    test.setTimeout(240_000);
    for (const page of [editorPage, authorPage]) {
        const links = await page.locator('#adminmenu a[href]').evaluateAll((all) => all.map((a) => a.getAttribute('href')!));
        const ours = [...new Set(links)].filter((href) => TYPES.some((type) => href.endsWith(`post_type=${type}`)) || /page=(graphic-data|manage-instance-types|create-svg)/.test(href));
        expect(ours.length).toBeGreaterThan(5);
        for (const href of ours) {
            await test.step(href, async () => {
                const response = await page.goto(`/wp-admin/${href}`);
                expect(response?.status(), href).toBe(200);
                await expect(page.locator('#wpbody-content :is(h1, h2)').first(), href).toBeVisible();
                await expect(page.locator('#wpfooter'), href).toBeAttached();
                await settle(page);
            });
        }
    }
});

for (const type of TYPES) {
    test(`edit screens load: ${type}`, async ({ adminPage: page, php }) => {
        const every = !!process.env.GD_FULL;
        // One of each kind: Figures differ by type and chart, Scenes by layout.
        const urls: string[] = await php(`
            $urls = array();
            foreach (get_posts(array('post_type' => '${type}', 'numberposts' => -1, 'meta_key' => 'tutorial_id', 'orderby' => 'ID', 'order' => 'ASC')) as $post) {
                $meta = function ($key) use ($post) { return (string) get_post_meta($post->ID, $key, true); };
                $kind = $meta('scene_toc_style') . $meta('icon_function') . $meta('figure_path');
                if (preg_match('/"graphType","([^"]*)"/', $meta('figure_interactive_arguments'), $match)) $kind .= $match[1];
                $urls[${every ? '$post->ID' : '$kind'}] = get_edit_post_link($post, 'raw');
            }
            return array_values($urls);`);
        expect(urls.length).toBeGreaterThan(0);
        if (type === 'figure') expect(urls.length).toBeGreaterThanOrEqual(8);
        test.setTimeout(60_000 + urls.length * 15_000);

        for (const url of urls) {
            await test.step(url, async () => {
                await page.goto(url);
                await expect(page.locator('#title')).not.toHaveValue('');
                await expect(page.locator('#publish')).toBeEnabled();
                await expect(page.locator('.exopite-sof-field').first()).toBeAttached();
                await settle(page);
            });
        }
    });
}

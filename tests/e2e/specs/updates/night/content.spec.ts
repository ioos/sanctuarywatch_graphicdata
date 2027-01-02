import fs from 'node:fs';
import { standalonePages } from '../../../fixtures/figure-form';
import { checkPackage, runImport } from '../../../fixtures/import';
import { pageWith } from '../../../fixtures/page-with';
import { expect, loginAsAdmin, runPhp, startPlayground, test } from '../../../fixtures/playground';
import { ScenePage, settle } from '../../../fixtures/scene-page';
import { expectSavedAsItWas, modalWithChart, openQuietly, sharedSiteOf, updateBoth, type Php } from '../../../fixtures/updates';

/**
 * Content made by an older version, after an update to this version (UPD-05):
 * the tutorial content of 1.9.0 and of the latest release.
 */

const DRAWN = '.js-plotly-plot .main-svg, .tabulator-row, .leaflet-pane, img, iframe, video, canvas';
const PACKAGE = '/wordpress/wp-content/older-package.zip';

/** One figure of every kind: how it is shown, or for an interactive one its type. */
const oneOfEachKind = (php: Php): Promise<Record<string, number>> =>
    php(`
        $kinds = array();
        foreach (get_posts(array('post_type' => 'figure', 'numberposts' => -1, 'orderby' => 'ID', 'order' => 'ASC')) as $figure) {
            $kind = get_post_meta($figure->ID, 'figure_path', true);
            if ('Interactive' === $kind) $kind = array_column(json_decode(get_post_meta($figure->ID, 'figure_interactive_arguments', true), true), 1, 0)['graphType'];
            $kinds[$kind] ??= $figure->ID;
        }
        return $kinds;`);

for (const [version, name, kinds] of [['1.9.0', 'version 1.9.0', 5], ['latest', 'the latest release', 9]] as const) {
    test.describe(`content of ${name}`, () => {
        sharedSiteOf(version, async (site) => {
            if (version === 'latest') {
                // While the older version is still there.
                const { text } = await site.playground.run({
                    code: `<?php require '/wordpress/wp-load.php'; require_once ABSPATH . 'wp-admin/includes/admin.php'; wp_set_current_user(1);
                        $ids = get_posts(array('post_type' => 'instance', 'numberposts' => -1, 'fields' => 'ids', 'meta_key' => 'tutorial_id'));
                        $exporter = new Graphic_Data_Transfer_Exporter(array('scope' => 'instances', 'instance_ids' => $ids, 'include_pages' => true, 'include_about' => true));
                        $result = $exporter->build();
                        if (!is_wp_error($result)) $result = $exporter->write_zip('${PACKAGE}');
                        echo is_wp_error($result) ? $result->get_error_message() : 'written';`,
                });
                expect(text).toBe('written');
            }
            if (version === '1.9.0') {
                // Its tutorial put some figures with an icon that is a link, or nowhere. An editor can only choose a modal.
                await runPhp(site, `
                    foreach (get_posts(array('post_type' => 'figure', 'numberposts' => -1)) as $figure) {
                        $modal = (int) get_post_meta($figure->ID, 'figure_modal', true);
                        if (!$modal) { wp_delete_post($figure->ID, true); continue; }
                        if ('Modal' === get_post_meta($modal, 'icon_function', true)) continue;
                        $image = get_posts(array('post_type' => 'modal', 'title' => 'Image', 'meta_key' => 'modal_scene', 'meta_value' => get_post_meta($modal, 'modal_scene', true)));
                        update_post_meta($figure->ID, 'figure_modal', $image[0]->ID);
                    }
                    return null;`);
            }
            await updateBoth(site, `${site.dir}.update`);
        });

        test('all scenes open, and every modal and tab of one of them', async ({ scene, php, allowConsoleErrors }) => {
            // Its tutorial shows code of CodePen, which refuses some computers.
            if (version === '1.9.0') allowConsoleErrors([/codepen\.io|chrome-error:/]);
            test.setTimeout(400_000);
            const { page, modal } = scene;
            const scenes: string[] = await php(`return array_map('get_permalink', get_posts(array('post_type' => 'scene', 'numberposts' => -1, 'meta_key' => 'tutorial_id')));`);
            expect(scenes.length).toBeGreaterThanOrEqual(6);
            for (const url of scenes) {
                expect((await page.goto(url))?.status(), url).toBe(200);
                await expect(page.locator('#svg1 svg')).toBeVisible();
                await settle(page);
                await expect(page.locator('.figure-error')).toHaveCount(0);
            }

            const { url } = await modalWithChart(php);
            const modals: { icon: string; title: string; figures: number }[] = await php(`
                $scene = url_to_postid('${url}');
                return array_map(
                    fn($modal) => array('icon' => get_post_meta($modal->ID, 'modal_icons', true), 'title' => $modal->post_title, 'figures' => count(get_posts(array('post_type' => 'figure', 'numberposts' => -1, 'meta_key' => 'figure_modal', 'meta_value' => $modal->ID)))),
                    array_values(array_filter(
                        get_posts(array('post_type' => 'modal', 'numberposts' => -1, 'meta_key' => 'modal_scene', 'meta_value' => $scene)),
                        fn($modal) => 'Modal' === get_post_meta($modal->ID, 'icon_function', true) && 'published' === get_post_meta($modal->ID, 'modal_published', true)
                    )));`);
            expect(modals.length).toBeGreaterThanOrEqual(5);
            await scene.open(url);
            for (const { icon, title, figures } of modals) {
                await test.step(title, async () => {
                    await scene.activate(icon);
                    if (!figures) {
                        // The tutorial of 1.9.0 has its figures of code in another modal.
                        await expect(scene.modalTitle).toHaveText(title);
                        await settle(page);
                        return scene.close();
                    }
                    await scene.expectModal(title);
                    const tabs = await modal.locator('#myTab button[role="tab"]').evaluateAll((all) => all.map((tab) => Number(tab.id.split('-').pop())));
                    for (const tab of tabs) {
                        if (tabs.length > 1) await scene.selectTab(tab);
                        await expect(scene.pane.locator('.figure').locator(DRAWN).filter({ visible: true }).first(), `${title}, tab ${tab}`).toBeVisible();
                    }
                    await settle(page);
                    await expect(modal.locator('.figure-error')).toHaveCount(0);
                    await scene.close();
                });
            }
        });

        test('blocks in a page show their content, and can still be edited', async ({ visitorPage, adminPage: page, php, allowConsoleErrors }) => {
            allowConsoleErrors([/wp-json\/wp\/v2\/(templates|global-styles)/]);
            const { url, modal, figure } = await modalWithChart(php);
            const ids: { scene: number; instance: number } = await php(`$scene = url_to_postid('${url}'); return array('scene' => $scene, 'instance' => (int) get_post_meta($scene, 'scene_location', true));`);
            // As the older version saved them.
            const blocks = [
                ['figure', { figureId: figure, figureWidth: 80, figureAlignment: 'right', figureBorderEnabled: true }],
                ['scene', { sceneId: ids.scene, sceneWidth: 90 }],
                ['modal', { modalId: modal, modalSelectedTabBackgroundColor: '#ffffff' }],
                ['instance', { instancePostId: ids.instance, instanceWidth: 50 }],
            ] as const;
            await visitorPage.goto(await pageWith(php, blocks.map(([type, attributes]) => `<!-- wp:create-block/graphic-data-insert-${type} ${JSON.stringify(attributes)} /-->`).join('\n\n')));
            await expect(visitorPage.locator('.js-plotly-plot .main-svg').first()).toBeVisible();
            await expect(visitorPage.locator('.graphic-data-frontend-scene').frameLocator('iframe').locator('svg').first()).toBeVisible();
            await expect(visitorPage.locator('.graphic-data-frontend-modal').frameLocator('iframe').locator('#myTabContent .figure').first()).toBeVisible();
            await expect(visitorPage.locator('.graphic-data-instance-tile').first()).toBeVisible();
            await settle(visitorPage);
            await expect(visitorPage.getByRole('alert')).toHaveCount(0);

            const id: number = await php(`return get_posts(array('post_type' => 'page', 'name' => 'example-page-1'))[0]->ID;`);
            await page.goto(`/wp-admin/post.php?post=${id}&action=edit`);
            await page.waitForFunction((count) => (window as any).wp?.data?.select('core/block-editor')?.getBlocks().length === count, blocks.length);
            const kept = await page.evaluate(() => (window as any).wp.data.select('core/block-editor').getBlocks().map(({ isValid, attributes }: any) => ({ isValid, attributes: { ...attributes } })));
            expect(kept).toMatchObject(blocks.map(([, attributes]) => ({ isValid: true, attributes })));
            await settle(page);
        });

        // Before the forms are saved, which writes those pages again.
        test('the own pages of figures still open, and Rebuild replaces them', async ({ visitorPage, adminPage: page, php, site }) => {
            test.setTimeout(400_000);
            const figures = Object.values(await oneOfEachKind(php));
            const open = async () => {
                for (const id of figures) {
                    for (const url of Object.values(standalonePages(id))) {
                        expect((await visitorPage.goto(url))?.status(), url).toBe(200);
                        await expect(visitorPage.locator(DRAWN).filter({ visible: true }).first(), url).toBeVisible();
                        await settle(visitorPage);
                    }
                }
            };
            const file = (id: number) => fs.readFileSync(`${site.dir}${standalonePages(id).full}`, 'utf8');
            await open();
            const older = figures.map(file);

            await openQuietly(page, '/wp-admin/admin.php?page=graphic-data-content-transfer');
            await page.locator('#graphic-data-transfer-rebuild').getByRole('button', { name: 'Rebuild', exact: true }).click();
            const output = page.locator('#graphic-data-transfer-rebuild-output');
            await expect(output).toBeVisible({ timeout: 300_000 });
            await expect(output.locator('.notice-error, .notice-warning')).toHaveCount(0);
            for (const [i, id] of figures.entries()) {
                expect(file(id)).toContain('id="graphic-data-figure-page"');
                if (version === '1.9.0') expect(older[i]).not.toContain('id="graphic-data-figure-page"');
            }
            await open();
        });

        test('the forms save an instance, a scene, a modal and every kind of figure as they were', async ({ adminPage: page, php }) => {
            test.setTimeout(400_000);
            const { url, modal } = await modalWithChart(php);
            const place: { scene: number; instance: number } = await php(`$scene = url_to_postid('${url}'); return array('scene' => $scene, 'instance' => (int) get_post_meta($scene, 'scene_location', true));`);
            await test.step('instance', () => expectSavedAsItWas(page, php, 'instance', place.instance));
            await test.step('scene', () => expectSavedAsItWas(page, php, 'scene', place.scene));
            await test.step('modal', () => expectSavedAsItWas(page, php, 'modal', modal));
            const figures = await oneOfEachKind(php);
            expect(Object.keys(figures).length).toBe(kinds);
            for (const [kind, id] of Object.entries(figures)) await test.step(kind, () => expectSavedAsItWas(page, php, 'figure', id));
        });

        // 1.9.0 had no Content Transfer.
        if (version === 'latest') {
            test('a package exported by it can be imported', async ({ browser, site }, testInfo) => {
                test.setTimeout(600_000);
                const target = await startPlayground({ tutorialContent: false });
                try {
                    const file = testInfo.outputPath('package.zip');
                    fs.writeFileSync(file, await site.playground.readFileAsBuffer(PACKAGE));
                    const context = await browser.newContext({ baseURL: target.serverUrl });
                    const page = await context.newPage();
                    await loginAsAdmin(page, target.serverUrl);
                    await page.goto('/wp-admin/admin.php?page=graphic-data-content-transfer');
                    await expect((await checkPackage(page, file)).locator('.notice-error')).toHaveCount(0);
                    await runImport(page);
                    const scene = new ScenePage(await context.newPage(), 'desktop');
                    const { url, icon, title } = await modalWithChart((code) => runPhp(target, code.replace(/'meta_key' => 'tutorial_id', 'meta_value' => 7/, "'name' => 'example-scene-1-default'")));
                    await scene.open(url);
                    await scene.activate(icon);
                    await scene.expectModal(title);
                    await expect(scene.pane.locator('.js-plotly-plot .main-svg').first()).toBeVisible();
                    await context.close();
                } finally {
                    await target.close();
                }
            });
        }
    });
}

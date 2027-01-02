import { standalonePages } from '../../fixtures/figure-form';
import { test, expect } from '../../fixtures/playground';
import { ScenePage, settle } from '../../fixtures/scene-page';

/**
 * Opens modals by their short links and looks at every figure on every tab, as
 * a visitor on a computer (section N4 of TEST-PLAN.md). What figures can do is in
 * specs/frontend/figures.spec.ts; their standalone pages are in specs/crawl.
 *
 * Covers the modals of one scene, which has a figure of every kind, or with
 * GD_FULL=1 every modal and figure of the tutorial.
 */
test('modals show all their figures', async ({ visitorPage, php }) => {
    type Modal = { id: number; title: string; scene: string; tabs: Record<string, number[]> };
    const modals: Modal[] = await php(`
        $modals = array();
        foreach (get_posts(array('post_type' => 'figure', 'numberposts' => -1, 'meta_key' => 'tutorial_id', 'orderby' => 'ID', 'order' => 'ASC')) as $figure) {
            $scene = (int) get_post_meta($figure->ID, 'figure_scene', true);
            if (!${!!process.env.GD_FULL} && '7' !== get_post_meta($scene, 'tutorial_id', true)) continue;
            $id = (int) get_post_meta($figure->ID, 'figure_modal', true);
            $modals[$id] = $modals[$id] ?? array('id' => $id, 'title' => get_post($id)->post_title, 'scene' => get_post($scene)->post_title, 'tabs' => array());
            $modals[$id]['tabs']['tab ' . get_post_meta($figure->ID, 'figure_tab', true)][] = $figure->ID;
        }
        return array_values($modals);`);
    const count = modals.flatMap(({ tabs }) => Object.values(tabs).flat()).length;
    if (process.env.GD_FULL) expect(count).toBe(95);
    else expect(count).toBeGreaterThanOrEqual(19);
    test.setTimeout(60_000 + modals.length * 15_000);

    const queue = [...modals];
    const visit = async () => {
        const page = await visitorPage.context().newPage();
        const scene = new ScenePage(page, 'desktop');
        for (let next = queue.shift(); next; next = queue.shift()) {
            const { id, title, tabs } = next;
            await page.goto(`/m/${id}/`);
            await scene.expectModal(title);
            for (const [tab, figures] of Object.entries(tabs)) {
                const where = `${next.scene}, ${title}, ${tab}`;
                await scene.selectTab(Number(tab.replace('tab ', '')));
                await expect(scene.pane.locator('.figure'), where).toHaveCount(figures.length);
                for (const figure of figures) {
                    // A chart, table, map, picture, video or code: whatever it is, it takes up room.
                    const drawn = scene.pane.locator(`#figure-${figure}`).locator('.js-plotly-plot .main-svg, .tabulator-row, .leaflet-pane, img, iframe, video, canvas').filter({ visible: true }).first();
                    await expect(drawn, `${where}, figure ${figure}`).toBeVisible();
                }
                await expect(scene.pane.locator('.figure-error').filter({ visible: true }), where).toHaveCount(0);
            }
            await settle(page);
            const broken = await scene.modal.locator('img').evaluateAll((all) => (all as HTMLImageElement[]).filter((img) => img.getAttribute('src') && img.complete && !img.naturalWidth).map((img) => img.src));
            expect(broken, `${next.scene}, ${title}`).toEqual([]);
        }
        await page.close();
    };
    await Promise.all([visit(), visit(), visit()]);
});

test('a bar chart by year has round years below it, in a modal as on its own page (B113)', async ({ scene, tutorial }) => {
    const { page } = scene;
    const labels = () => page.locator('.js-plotly-plot').first().locator('.xtick text').allTextContents();
    // Its bars are at 2870, 2913, 2931, 2956, 2980, 3000 and 3024.
    const years = ['2880', '2900', '2920', '2940', '2960', '2980', '3000', '3020'];
    await page.goto(standalonePages((await tutorial('figure', 65)).id).full);
    await expect.poll(labels).toEqual(years);
    await scene.open((await tutorial('scene', 7)).url);
    await scene.openModal('Interactive-Bar-Chart');
    await expect.poll(labels).toEqual(years);
});

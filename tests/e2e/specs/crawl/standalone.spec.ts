import { test, expect } from '../../fixtures/playground';
import { expectNoSidewaysScroll, settle } from '../../fixtures/scene-page';

/**
 * Opens the standalone HTML of Figures (CRL-03): the page with the title and
 * captions, and the one with the figure alone. Other sites embed both.
 *
 * Covers the Figures of one Scene, which has one of every kind, or with
 * GD_FULL=1 every Figure of the tutorial.
 */
test('standalone figure pages draw their figure', async ({ visitorPage, php }) => {
    const figures: { id: number; title: string; urls: string[] }[] = await php(`
        $figures = array();
        foreach (get_posts(array('post_type' => 'figure', 'numberposts' => -1, 'meta_key' => 'tutorial_id')) as $post) {
            $scene = (int) get_post_meta($post->ID, 'figure_scene', true);
            if (!${!!process.env.GD_FULL} && '7' !== get_post_meta($scene, 'tutorial_id', true)) continue;
            $file = '/wp-content/data/figure_' . $post->ID . '/figure-' . $post->ID;
            $figures[] = array('id' => $post->ID, 'title' => $post->post_title, 'urls' => array($file . '.html', $file . '_figure_only.html'));
        }
        return $figures;`);
    expect(figures.length).toBeGreaterThanOrEqual(19);
    test.setTimeout(60_000 + figures.length * 10_000);

    const queue = figures.flatMap(({ title, urls }) => urls.map((url) => ({ title, url })));
    const context = visitorPage.context();
    const visit = async () => {
        const page = await context.newPage();
        for (let next = queue.shift(); next; next = queue.shift()) {
            const { title, url } = next;
            const response = await page.goto(url);
            expect(response?.status(), `${title}: ${url}`).toBe(200);
            // A chart, table, map, picture, video or code: whatever it is, it takes up room.
            const content = page.locator('.figure-content-wrapper');
            const drawn = content.locator('.js-plotly-plot .main-svg, .tabulator-row, .leaflet-pane, img, iframe, video, canvas').filter({ visible: true }).first();
            await expect(drawn, `${title}: ${url}`).toBeVisible();
            await expect(page.locator('.figure-error').filter({ visible: true }), `${title}: ${url}`).toHaveCount(0);
            await settle(page);
            const broken = await page.locator('img').evaluateAll((all) => (all as HTMLImageElement[]).filter((img) => img.getAttribute('src') && img.complete && !img.naturalWidth).map((img) => img.src));
            expect(broken, `${title}: ${url}`).toEqual([]);
            await expectNoSidewaysScroll(page);
        }
        await page.close();
    };
    await Promise.all([visit(), visit(), visit()]);
});

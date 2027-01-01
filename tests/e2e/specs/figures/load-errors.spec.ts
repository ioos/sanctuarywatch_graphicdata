import { breakLoading, FAILURES, loadError } from '../../fixtures/load-errors';
import { clickSave } from '../../fixtures/edit-form';
import { FigureForm, standalonePages } from '../../fixtures/figure-form';
import { pageWith } from '../../fixtures/page-with';
import { test, expect } from '../../fixtures/playground';

/** What visitors see when a figure doesn't load, and what its form says (FIG-32). Scenes and modals: frontend/load-errors.spec.ts. */

test.beforeEach(({ allowConsoleErrors }) => allowConsoleErrors([/Failed to load resource/, /could not be loaded|could not be drawn/, /figure error|figure render failed|plot error|Error loading scripts/i, /Failed to fetch/, /Figure preparation failed/]));

/** An image in every size, but not the request for its alternative text, which has its address too. */
const imageFile = (name: string) => new RegExp(`^[^?]*/${name}[^/?]*$`);

for (const failure of FAILURES) {
    test(`a chart, table or map that doesn't load gives a message, and is drawn the next time its modal opens: ${failure}`, async ({ scene, tutorial }) => {
        test.slow();
        await scene.open((await tutorial('scene', 7)).url);
        for (const [icon, message, library, drawn] of [
            ['Interactive-Bar-Chart', 'The chart could not be loaded.', /cdn\.plot\.ly/, '.main-svg'],
            ['Table', 'The table could not be loaded.', /tabulator[^/]*\.js/, '.tabulator-row'],
            ['Map', 'The map could not be loaded.', /leaflet\.js/, 'path.leaflet-interactive'],
        ] as const) {
            const repair = await breakLoading(scene.page, library, failure);
            await scene.activate(icon);
            const figure = scene.pane.locator('.figure').first();
            await expect(loadError(figure)).toHaveText(message);
            await expect(figure.locator('.figureTitle')).toBeVisible();
            await expect(figure.locator('.caption')).toBeVisible();
            await scene.close();
            await repair();
            await scene.openModal(icon);
            await expect(scene.pane.locator(drawn).first()).toBeVisible();
            await expect(loadError(scene.modal)).toHaveCount(0);
            await scene.close();
        }
    });

    test(`an image that doesn't load gives a message: ${failure}`, async ({ scene, tutorial, php }) => {
        const [image, gallery] = [await tutorial('figure', 45), await tutorial('figure', 335)];
        const name: string = await php(`return pathinfo(get_post_meta(${image.id}, 'figure_image', true), PATHINFO_FILENAME);`);
        await scene.open((await tutorial('scene', 7)).url);
        const repair = await breakLoading(scene.page, imageFile(name), failure);
        await scene.activate('Image');
        const figure = scene.modal.locator(`#figure-${image.id}`);
        await expect(loadError(figure)).toHaveText('The image could not be loaded.');
        await expect(figure.locator('img')).toHaveCount(0);
        await expect(figure.locator('.caption')).toBeVisible();
        await scene.close();
        await repair();

        // In a gallery, the other images can still be seen.
        const first: string = await php(`return basename(json_decode(get_post_meta(${gallery.id}, 'figure_interactive_args_rendered', true), true)['slides'][0]['src']);`);
        await breakLoading(scene.page, imageFile(first.replace(/(-\d+x\d+)?\.\w+$/, '')), failure);
        await scene.activate('Gallery');
        const carousel = scene.modal.locator(`#figure-${gallery.id} .gd-carousel`);
        await expect(loadError(carousel)).toHaveText('The image could not be loaded.');
        await carousel.getByRole('button', { name: 'Next image' }).click();
        await expect(carousel.locator('.gd-slide[aria-hidden="false"] img')).toBeVisible();
    });

    test(`the Insert Figure block gives a message, and "Try again" draws the figure: ${failure}`, async ({ visitorPage: page, php, tutorial }) => {
        const { id } = await tutorial('figure', 65);
        const repair = await breakLoading(page, /\/graphic-data\/v1\/figure\/|graphic-data%2Fv1%2Ffigure/, failure);
        await page.goto(await pageWith(php, `<!-- wp:create-block/graphic-data-insert-figure ${JSON.stringify({ figureId: id, instanceId: 'broken' })} /-->`));
        const block = page.locator('.graphic-data-frontend-figure');
        await expect(loadError(block)).toHaveText('The figure could not be loaded.');
        await repair();
        await block.getByRole('button', { name: 'Try again' }).click();
        await expect(block.locator('.main-svg').first()).toBeVisible();
        await expect(loadError(block)).toHaveCount(0);
        await expect(block.locator('.figureTitle')).toHaveCount(1);
    });

    test(`a figure's own page gives a message: ${failure}`, async ({ visitorPage: page, php, tutorial }) => {
        const image = await tutorial('figure', 45);
        const name: string = await php(`return pathinfo(get_post_meta(${image.id}, 'figure_image', true), PATHINFO_FILENAME);`);
        for (const [id, url, message] of [
            [(await tutorial('figure', 65)).id, /cdn\.plot\.ly/, 'The chart could not be loaded.'],
            [(await tutorial('figure', 300)).id, /tabulator-table\.js/, 'The table could not be loaded.'],
            [image.id, imageFile(name), 'The image could not be loaded.'],
        ] as const) {
            const repair = await breakLoading(page, url, failure);
            await page.goto(standalonePages(id).full);
            await expect(loadError(page).or(page.locator('.figure-error[role="alert"]')).filter({ visible: true })).toHaveText(message);
            await repair();
        }
    });
}

test('the form says so when a chart cannot be drawn, and visitors keep the earlier one', async ({ adminPage: page, tutorial, php }) => {
    const { id, editUrl } = await tutorial('figure', 65);
    const chart = async () => JSON.parse(await php(`return get_post_meta(${id}, 'figure_interactive_args_rendered', true);`));
    const before = await chart();
    const form = new FigureForm(page);
    await form.open(editUrl);
    // Gone after the form has read it.
    await php(`$file = glob(WP_CONTENT_DIR . '/data/figure_${id}/*.json')[0]; rename($file, $file . '.away'); return null;`);
    try {
        await page.locator('[data-depend-id="figure_preview"]').first().click();
        await expect(loadError(page.locator('#myTabContent'))).toHaveText('The chart could not be loaded.');
        await form.closePreview();
        await clickSave(page);
        expect(form.alerts).toEqual([expect.stringContaining('The chart could not be drawn from its settings and data.')]);
        expect(await chart()).toEqual(before);
    } finally {
        await php(`$file = glob(WP_CONTENT_DIR . '/data/figure_${id}/*.away')[0]; rename($file, substr($file, 0, -5)); return null;`);
    }
});

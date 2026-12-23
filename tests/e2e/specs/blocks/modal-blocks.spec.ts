import { pageWith } from '../../fixtures/page-with';
import { test, expect } from '../../fixtures/playground';

/** Modals in the Insert Modal block, as visitors see them. For Insert Scene, see specs/frontend/scene-block.spec.ts. */

test('Back leaves a page with a modal in it at once, whatever its visitor looked at', async ({ visitorPage: page, php, tutorial }) => {
    const modal = await tutorial('modal', 16); // Image.
    const url = await pageWith(php, '<!-- wp:create-block/graphic-data-insert-modal {"modalId":' + modal.id + '} /-->');
    await page.goto('/about/');
    await page.goto(url);
    const frame = page.frameLocator('iframe').first();
    await expect(frame.locator('.figure img').first()).toBeVisible();
    for (const tab of [2, 1]) {
        await frame.locator(`#myTab button[id$="-${tab}"]`).click();
        await expect(frame.locator(`[id$="-${tab}-pane"]`)).toBeVisible();
    }
    await expect(page).toHaveURL(url);
    await page.goBack();
    await expect(page).toHaveURL(/\/about\/$/);
});

for (const [title, drawn] of [['Table', '.tabulator-row'], ['Map', '.leaflet-interactive, .leaflet-marker-icon']] as const) {
    test(`a modal in a page draws its figures: ${title}`, async ({ visitorPage: page, php }) => {
        const id: number = await php(`return get_posts(array('post_type' => 'modal', 'title' => '${title}', 'numberposts' => 1, 'orderby' => 'ID', 'order' => 'ASC'))[0]->ID;`);
        await page.goto(await pageWith(php, '<!-- wp:create-block/graphic-data-insert-modal {"modalId":' + id + '} /-->'));
        const figure = page.frameLocator('iframe').first().locator('.figure').first();
        await expect(figure.locator(drawn).first()).toBeVisible();
    });
}

import type { Page } from '@playwright/test';
import { breakLoading, FAILURES, loadError } from '../../fixtures/load-errors';
import { pageWith } from '../../fixtures/page-with';
import { test, expect } from '../../fixtures/playground';
import { settle } from '../../fixtures/scene-page';

/** What visitors see when a scene or the contents of a modal don't load, in their own pages and in blocks (FE-13). Figures: figures/load-errors.spec.ts. */

test.beforeEach(({ allowConsoleErrors }) => allowConsoleErrors([/Failed to load resource/, /Error fetching/, /could not be loaded/, /Unable to|offline|not a valid JSON|valid response from the server|HTTP 500|HTTP error|\[object/i, /NetworkError|Failed to fetch|Load failed/]));

const tryAgain = (page: Page) => page.getByRole('button', { name: 'Try again' });

for (const failure of FAILURES) {
    test(`a scene that doesn't load gives a message, and "Try again" draws it: ${failure}`, async ({ scene, php, tutorial }) => {
        const { page } = scene;
        const { id, url } = await tutorial('scene', 7);
        const picture: string = await php(`return basename(get_post_meta(${id}, 'scene_infographic', true));`);
        const repair = await breakLoading(page, new RegExp(picture.replaceAll('.', '\\.')), failure);
        await page.goto(url);
        await expect(loadError(page)).toHaveText('The scene could not be loaded.');
        await expect(page.locator('#title-container h1')).toBeVisible();
        // Still broken: the message comes again, and the keyboard stays at the button.
        await tryAgain(page).click();
        await expect(tryAgain(page)).toBeFocused();
        await expect(loadError(page)).toHaveText('The scene could not be loaded.');

        await repair();
        await tryAgain(page).click();
        await scene.ready();
        await expect(loadError(page)).toHaveCount(0);
        if (scene.layout !== 'phone') await expect(page.locator('#svg1 #mobile')).toBeHidden();
        await scene.openModal('Image');
    });

    test(`a modal whose contents don't load gives a message, and "Try again" fills it: ${failure}`, async ({ scene, tutorial }) => {
        const { page, modal } = scene;
        await scene.open((await tutorial('scene', 7)).url);
        const repair = await breakLoading(page, /\/wp-json\/wp\/v2\/modal\/\d+/, failure);
        await scene.activate('Image');
        await expect(loadError(modal)).toHaveText('The content could not be loaded.');
        await expect(scene.modalTitle).toHaveText('Image');
        // The window can be closed, and the message doesn't stay for the next one.
        await scene.close();
        await expect(loadError(modal)).toHaveCount(0);

        await scene.activate('Image');
        await expect(loadError(modal)).toHaveCount(1);
        await repair();
        await tryAgain(page).click();
        await scene.expectModal('Image');
        await expect(loadError(modal)).toHaveCount(0);
    });

    test(`a modal whose figures don't load keeps its texts, and "Try again" adds the figures: ${failure}`, async ({ scene, tutorial }) => {
        const { page, modal } = scene;
        await scene.open((await tutorial('scene', 7)).url);
        await scene.openModal('Image');
        await settle(page);
        const contents = () => modal.locator('.accordion-item, #myTab button[role="tab"], .figure').evaluateAll((all) => all.map((el) => el.id));
        const usual = await contents();
        await scene.close();

        const repair = await breakLoading(page, /\/wp-json\/wp\/v2\/figure\?/, failure);
        await scene.activate('Image');
        await expect(loadError(modal)).toHaveText('The figures could not be loaded.');
        await expect(modal.locator('.accordion-item').first()).toBeVisible();
        await repair();
        await tryAgain(page).click();
        await scene.expectModal('Image');
        await settle(page);
        await expect(loadError(modal)).toHaveCount(0);
        expect(await contents(), 'nothing twice').toEqual(usual);
    });

    test(`the Insert Modal block gives a message, and "Try again" fills it: ${failure}`, async ({ visitorPage: page, php, tutorial }) => {
        const { id } = await tutorial('modal', 20);
        const repair = await breakLoading(page, /wp\/v2\/modal\/\d+|wp%2Fv2%2Fmodal%2F\d+/, failure);
        await page.goto(await pageWith(php, `<!-- wp:create-block/graphic-data-insert-modal ${JSON.stringify({ modalId: id })} /-->`));
        const block = page.locator('.graphic-data-frontend-modal');
        await expect(block.getByRole('alert')).toHaveText('The modal could not be loaded.');
        await repair();
        await tryAgain(page).click();
        await expect(block.frameLocator('iframe').locator('#myTabContent .figure').first()).toBeVisible();
        await expect(block.getByRole('alert')).toHaveCount(0);
        await expect(tryAgain(page)).toBeHidden();
    });

    test(`the Insert Scene block gives a message for its scene and for a modal, and "Try again" loads them: ${failure}`, async ({ visitorPage: page, php, tutorial }) => {
        const { id } = await tutorial('scene', 7);
        const picture: string = await php(`return basename(get_post_meta(${id}, 'scene_infographic', true));`);
        const repairScene = await breakLoading(page, new RegExp(picture.replaceAll('.', '\\.')), failure);
        await page.goto(await pageWith(php, `<!-- wp:create-block/graphic-data-insert-scene ${JSON.stringify({ sceneId: id })} /-->`));
        const block = page.locator('.graphic-data-frontend-scene');
        await expect(block.getByRole('alert')).toHaveText('The scene could not be loaded.');
        await repairScene();
        await tryAgain(page).click();
        const scene = block.frameLocator('iframe');
        // In the list, or on phones a tile.
        const icon = scene.locator('#toc-container').getByRole('link', { name: 'Image', exact: true }).or(scene.locator('#image-container')).filter({ visible: true }).first();
        await expect(icon).toBeVisible();
        await expect(block.getByRole('alert')).toHaveCount(0);

        const repairModal = await breakLoading(page, /wp\/v2\/modal\/\d+|wp%2Fv2%2Fmodal%2F\d+/, failure);
        await icon.click();
        const dialog = page.locator('dialog.graphic-data-scene-root-modal');
        await expect(loadError(dialog)).toHaveText('The content could not be loaded.');
        await expect(dialog.locator('.modal-title')).toHaveText('Image');
        await repairModal();
        await tryAgain(page).click();
        await expect(dialog.locator('.figure').filter({ visible: true }).first()).toBeVisible();
        await expect(loadError(dialog)).toHaveCount(0);
        await dialog.locator('.scene-modal-close').click();
        await expect(dialog).toHaveCount(0);
    });
}

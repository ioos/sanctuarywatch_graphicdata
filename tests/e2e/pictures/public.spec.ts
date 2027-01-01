import { standalonePages } from '../fixtures/figure-form';
import { picture, test } from '../fixtures/picture';
import { MODAL_ICONS, type ModalIcon } from '../fixtures/scene-page';

/** What visitors see, on a computer and on a phone. */

test('front page', async ({ visitorPage: page }) => {
    await page.goto('/');
    await picture(page, 'front-page');
});

test('About page', async ({ visitorPage: page, tutorial }) => {
    await page.goto((await tutorial('about', 1000)).url);
    await picture(page, 'about');
});

test('a scene', async ({ scene, tutorial }) => {
    await scene.open((await tutorial('scene', 7)).url);
    await picture(scene.page, 'scene');
});

test("a figure's own page", async ({ visitorPage: page, tutorial }) => {
    await page.goto(standalonePages((await tutorial('figure', 65)).id).full);
    await picture(page, 'figure-page');
});

// Not the Video, which is YouTube's player, nor the Code Block, which moves.
for (const icon of ['Image', 'Interactive-Bar-Chart', 'Interactive-Line-Chart', 'Table', 'Map', 'Slider', 'Gallery'] satisfies ModalIcon[]) {
    test(`an open modal: ${MODAL_ICONS[icon]}`, async ({ scene, tutorial }) => {
        await scene.open((await tutorial('scene', 7)).url);
        await scene.openModal(icon);
        await picture(scene.page, `modal-${icon.toLowerCase()}`, { window: true });
    });
}

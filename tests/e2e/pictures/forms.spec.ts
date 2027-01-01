import { EditForm } from '../fixtures/edit-form';
import { FigureForm } from '../fixtures/figure-form';
import { expect, picture, test } from '../fixtures/picture';

/** The edit forms of the plugin's content in the admin area, filled in, with their previews. */

for (const [name, type, id] of [
    ['instance', 'instance', 3],
    ['scene', 'scene', 7],
    ['modal', 'modal', 18],
    ['About page', 'about', 1000],
    ['figure with an image', 'figure', 45],
    ['figure with code', 'figure', 95],
    ['figure with a bar chart', 'figure', 65],
    ['figure with a line chart', 'figure', 80],
    ['figure with a table', 'figure', 300],
    ['figure with a map', 'figure', 315],
    ['figure with a comparison slider', 'figure', 330],
    ['figure with an image gallery', 'figure', 335],
] as const) {
    test(`filled form: ${name}`, async ({ adminPage: page, tutorial }) => {
        await new EditForm(page, type).open((await tutorial(type, id)).editUrl);
        await picture(page, `edit-${name.toLowerCase().replace(/^figure with (an? )?/, 'figure-').replaceAll(' ', '-')}`);
    });
}

test('preview: scene', async ({ adminPage: page, tutorial }) => {
    await new EditForm(page, 'scene').open((await tutorial('scene', 7)).editUrl);
    await page.locator('[data-depend-id="scene_preview"]').click();
    await expect(page.locator('#sceneModal svg').first()).toBeVisible();
    await picture(page, 'preview-scene', { window: true });
});

test('preview: modal', async ({ adminPage: page, tutorial }) => {
    await new EditForm(page, 'modal').open((await tutorial('modal', 18)).editUrl);
    await page.locator('[data-depend-id="modal_preview"]').click();
    await expect(page.locator('.modal').filter({ visible: true })).toBeVisible();
    await picture(page, 'preview-modal', { window: true });
});

test('preview: figure', async ({ adminPage: page, tutorial }) => {
    const form = new FigureForm(page);
    await form.open((await tutorial('figure', 65)).editUrl);
    await form.preview();
    await expect(page.locator('#myModal .main-svg').first()).toBeVisible();
    await picture(page, 'preview-figure', { window: true });
});

test('a refused form, with its messages', async ({ adminPage: page, php }) => {
    const form = new EditForm(page, 'scene');
    await form.openNew();
    await form.set('post_title', 'A scene that is not complete');
    const { errors } = await form.save();
    try {
        expect(errors.length).toBeGreaterThan(1);
        await picture(page, 'refused-form');
    } finally {
        await php(`wp_delete_post(${await form.id()}, true); return null;`);
    }
});

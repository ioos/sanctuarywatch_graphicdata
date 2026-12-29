import { test, expect } from '../../fixtures/playground';
import { settle } from '../../fixtures/scene-page';

/**
 * The text editors (TinyMCE) in the edit forms.
 */

const FORMS = { instance: 3, scene: 7, modal: 16, figure: 65, about: 1000 } as const;

/**
 * The help text is in a column on the left that floats, and WordPress's editor
 * clears floats below its buttons "Add Media", "Visual" and "Code": a long help
 * text used to push the box with the text down.
 */
for (const [type, id] of Object.entries(FORMS) as [keyof typeof FORMS, number][]) {
    test(`the text editors stay in one piece: ${type}`, async ({ adminPage: page, tutorial }) => {
        await page.goto((await tutorial(type, id)).editUrl);
        const editors = page.locator('.exopite-sof-field-editor:visible');
        await expect(editors.locator('.mce-tinymce').first()).toBeVisible();

        // Two columns on a computer and in a small window, and one on a phone.
        for (const width of [1440, 900, 600]) {
            await page.setViewportSize({ width, height: 900 });
            for (const editor of await editors.all()) {
                const measured = await editor.evaluate((field) => {
                    // However long the help text gets.
                    const title = field.querySelector<HTMLElement>('.exopite-sof-title')!;
                    title.style.minHeight = '400px';
                    const box = (selector: string) => field.querySelector(selector)!.getBoundingClientRect();
                    const [help, fields, buttons, container] = ['.exopite-sof-title', '.exopite-sof-fieldset', '.wp-editor-tabs', '.wp-editor-container'].map(box);
                    title.style.minHeight = '';
                    return {
                        gap: Math.round(container.top - buttons.bottom),
                        apart: fields.left >= help.right || fields.top >= help.bottom,
                        fits: container.right <= field.getBoundingClientRect().right,
                    };
                });
                expect.soft(measured.gap, `from the buttons to the box, ${width} pixels wide`).toBeLessThan(5);
                expect.soft(measured, `${width} pixels wide`).toMatchObject({ apart: true, fits: true });
            }
        }
    });
}

/**
 * The theme gives WordPress's editors the styles of the site, for the block editor.
 * They reach these text editors too, and made them as gray as the site's background,
 * with the text against the edge.
 */
test('the text editors are white, with a margin', async ({ adminPage: page, tutorial }) => {
    const screens = ['/wp-admin/admin.php?page=graphic-data-settings'];
    for (const [type, id] of Object.entries(FORMS) as [keyof typeof FORMS, number][]) screens.push((await tutorial(type, id)).editUrl);
    for (const screen of screens) {
        await page.goto(screen);
        const frames = page.locator('.mce-tinymce iframe');
        await expect(frames.first(), screen).toBeAttached();
        for (const frame of await frames.all()) {
            const text = frame.contentFrame().locator('body');
            await expect(text, screen).toHaveCSS('background-color', 'rgb(255, 255, 255)');
            await expect(text, screen).toHaveCSS('margin', '10px');
        }
        await settle(page); // Before leaving it.
    }
});

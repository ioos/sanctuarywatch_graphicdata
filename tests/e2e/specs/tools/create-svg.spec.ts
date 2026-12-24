import fs from 'node:fs';
import type { Page } from '@playwright/test';
import { EditForm } from '../../fixtures/edit-form';
import { addMedia } from '../../fixtures/files';
import { test, expect } from '../../fixtures/playground';

/** Tools → Create SVG (TL-01, SCN-09): the picture it makes is one that a scene accepts and shows. */

async function icons(page: Page, names: string[]): Promise<void> {
    await page.locator('#svgIconNumber').fill(String(names.length));
    await expect(page.locator('#svgIconNumberValue')).toHaveText(String(names.length));
    await expect(page.locator('.icon-field')).toHaveCount(names.length);
    for (const [i, name] of names.entries()) await page.locator(`#iconLabel${i + 1}`).fill(name);
}
const errors = (page: Page) => page.locator('.svgValidationError');

test.beforeEach(async ({ adminPage: page }) => {
    await page.goto('/wp-admin/tools.php?page=create-svg');
});

test('says what is missing or not allowed', async ({ adminPage: page }) => {
    await page.locator('#generateSVG').click();
    await expect(errors(page)).toContainText('The field SVG Title cannot be blank.');
    await page.locator('#svgTitle').fill('Harbor');
    await icons(page, ['', 'two words', 'caf\u00e9', 'same', 'same']);
    for (const button of ['#generateSVG', '#previewSVG']) {
        await page.locator(button).click();
        await expect(errors(page)).toHaveCount(1);
        for (const text of ['Icon 1 label cannot be blank.', 'Icon 2 label cannot contain spaces.', 'Icon 3 label can only contain letters', 'Duplicate icon labels found: same']) await expect(errors(page)).toContainText(text);
    }
    await expect(page.locator('#preview svg')).toHaveCount(0);
});

test('Preview shows the picture', async ({ adminPage: page }) => {
    await page.locator('#svgTitle').fill('Harbor <b>& Bay</b>');
    await icons(page, ['boat', 'pier_2']);
    await page.locator('#previewSVG').click();
    const svg = page.locator('#preview svg');
    await expect(svg).toBeVisible();
    await expect(svg).toContainText('Harbor <b>& Bay</b>');
    await expect(svg.locator('#icons > g')).toHaveCount(2);
    await expect(svg.locator('#boat')).toBeAttached();
    await expect(svg.locator('#pier_2')).toBeAttached();
});

test('the downloaded picture has the chosen icons, and works as a scene', async ({ adminPage: page, visitorPage, php, tutorial }) => {
    await page.locator('#svgTitle').fill('Harbor');
    await icons(page, ['boat', 'light-house', 'pier_2']);
    await page.locator('#iconMobile2').check();
    page.on('dialog', (dialog) => (dialog.type() === 'prompt' ? dialog.accept('my harbor') : dialog.accept()));
    const [download] = await Promise.all([page.waitForEvent('download'), page.locator('#generateSVG').click()]);
    expect(download.suggestedFilename()).toBe('my_harbor.svg');
    const svg = fs.readFileSync(await download.path(), 'utf8');

    const layers = await page.evaluate((text) => {
        const doc = new DOMParser().parseFromString(text, 'image/svg+xml');
        const names = (id: string) => [...(doc.getElementById(id)?.children ?? [])].map((el) => el.id).sort();
        return { valid: !doc.querySelector('parsererror'), icons: names('icons'), mobile: names('mobile'), text: doc.getElementById('text')?.children.length };
    }, svg);
    expect(layers).toEqual({ valid: true, icons: ['boat', 'light-house', 'pier_2'], mobile: ['light-house'], text: 0 });

    const form = await new EditForm(page, 'scene').openNew();
    await form.setAll({
        post_title: 'Made With The Tool',
        scene_published: 'published',
        scene_location: String((await tutorial('instance', 3)).id),
        scene_infographic: await addMedia(php, 'my_harbor.svg', svg),
        scene_tagline: '<p>Harbor</p>',
        scene_toc_style: 'list',
        scene_orphan_icon_action: 'visible',
    });
    expect(await form.save()).toMatchObject({ errors: [], saved: true });
    const id = await form.id();
    // Icons for the scene's modals.
    await page.goto('/wp-admin/post-new.php?post_type=modal');
    const url: string = await php(`return get_permalink(${id});`);
    await visitorPage.goto(url);
    await expect(visitorPage.locator('#svg1 svg g#icons > g')).toHaveCount(3);
    const offered: Record<string, string> = await php(`$e = null; return (new Graphic_Data_Utility())->return_icons(${id}, $e);`);
    expect(Object.keys(offered).filter(Boolean).sort()).toEqual(['boat', 'light-house', 'pier_2']);
});

test('without icons, only the title is there', async ({ adminPage: page }) => {
    await page.locator('#svgTitle').fill('A very long title that needs a much wider box than the one in the template has');
    await page.locator('#previewSVG').click();
    await expect(page.locator('#preview svg')).toBeVisible();
    await expect(page.locator('#preview svg #icons > g')).toHaveCount(0);
});

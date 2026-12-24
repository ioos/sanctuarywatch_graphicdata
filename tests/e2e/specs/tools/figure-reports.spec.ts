import fs from 'node:fs';
import type { Page } from '@playwright/test';
import { addMedia, png } from '../../fixtures/files';
import { runPhp, test, expect, type PlaygroundSite } from '../../fixtures/playground';

/** Graphic Data → Figure Reports (TL-03): figures of an instance in a document or slides. */

async function choose(page: Page, instance: number): Promise<void> {
    await page.goto('/wp-admin/admin.php?page=graphic-data-export-figures');
    await page.locator('#location').selectOption(String(instance));
    await page.locator('#chooseInstance').click();
    await expect(page.locator('#submit')).toBeVisible({ timeout: 60_000 });
}
const box = (page: Page, id: number) => page.locator(`#optionCanvas input[name="figure${id}"]`);

async function download(page: Page, format: 'document' | 'slide'): Promise<{ name: string; content: Buffer }> {
    await page.locator(`#${format}`).check();
    const [file] = await Promise.all([page.waitForEvent('download', { timeout: 90_000 }), page.locator('#submit').click()]);
    await expect(page.locator('#submit')).toBeEnabled();
    return { name: file.suggestedFilename(), content: fs.readFileSync(await file.path()) };
}

/** The text of each slide, and how many pictures it has. */
async function slides(site: PlaygroundSite, content: Buffer): Promise<{ text: string; pictures: number }[]> {
    await site.playground.writeFile('/tmp/report.pptx', new Uint8Array(content));
    return runPhp(site, `
        $zip = new ZipArchive(); $zip->open('/tmp/report.pptx'); $slides = array();
        for ($i = 1; false !== ($xml = $zip->getFromName("ppt/slides/slide$i.xml")); $i++) {
            preg_match_all('#<a:t>(.*?)</a:t>#s', $xml, $text);
            $slides[] = array('text' => html_entity_decode(implode(' ', $text[1]), ENT_QUOTES | ENT_XML1), 'pictures' => substr_count($xml, '<p:pic>'));
        }
        return $slides;`);
}

/** A figure for each kind that a report treats in its own way. */
const KINDS = `
    $of = fn($path) => get_posts(array('post_type' => 'figure', 'numberposts' => 1, 'orderby' => 'ID', 'order' => 'ASC', 'fields' => 'ids', 'meta_query' => array(array('key' => 'figure_path', 'value' => $path), array('key' => 'location', 'value' => $instance))))[0] ?? 0;
    return array('Internal' => $of('Internal'), 'Interactive' => $of('Interactive'), 'Code' => $of('Code'));`;

test('lists the figures of an instance by scene and modal', async ({ adminPage: page, php, tutorial }) => {
    const { id } = await tutorial('instance', 4);
    await choose(page, id);
    const shown = await page.locator('#optionCanvas input[name^="figure"]').evaluateAll((boxes) => boxes.map((el) => Number(el.id)).sort((a, b) => a - b));
    const all: number[] = await php(`$ids = get_posts(array('post_type' => 'figure', 'numberposts' => -1, 'fields' => 'ids', 'orderby' => 'ID', 'order' => 'ASC', 'meta_key' => 'location', 'meta_value' => ${id})); return $ids;`);
    expect(all.length).toBeGreaterThan(5);
    expect(shown).toEqual(all);
});

test('without a choice of instance, there is nothing to export', async ({ adminPage: page }) => {
    test.fail(true, 'B53: the figures of all instances are listed');
    await page.goto('/wp-admin/admin.php?page=graphic-data-export-figures');
    await page.locator('#chooseInstance').click();
    const listed = await page.locator('#optionCanvas', { hasText: 'Modal:' }).waitFor({ timeout: 15_000 }).then(() => true, () => false);
    if (listed) await expect(page.locator('#submit')).toBeVisible({ timeout: 60_000 }); // Leaving earlier logs an error.
    expect(listed).toBe(false);
});

test('asks for a figure', async ({ adminPage: page, tutorial }) => {
    await choose(page, (await tutorial('instance', 4)).id);
    const message = page.waitForEvent('dialog').then(async (dialog) => {
        await dialog.dismiss();
        return dialog.message();
    });
    await page.locator('#submit').click();
    expect(await message).toBe('No Figures selected.');
    await page.locator('#masterCheckBox').check();
    expect(await page.locator('#optionCanvas input[name^="figure"]:not(:checked)').count()).toBe(0);
    await page.locator('#masterCheckBox').uncheck();
    expect(await page.locator('#optionCanvas input[name^="figure"]:checked').count()).toBe(0);
});

test('a document has the chosen figures, with pictures of images and charts', async ({ adminPage: page, php, tutorial }) => {
    test.slow();
    const { id } = await tutorial('instance', 3);
    const kinds: Record<string, number> = await php(`$instance = ${id}; ${KINDS}`);
    expect(Object.values(kinds).every(Boolean), JSON.stringify(kinds)).toBe(true);
    await choose(page, id);
    for (const figure of Object.values(kinds)) await box(page, figure).check();
    const { name, content } = await download(page, 'document');
    expect(name).toBe('figure-export.rtf');
    const text = content.toString('latin1');
    expect(text.startsWith('{\\rtf1')).toBe(true);
    expect(text).toContain('Selected figures for Example Instance 1');
    expect(text.match(/\\(png|jpeg)blip/g)).toHaveLength(2);
    expect(text).toContain("No image shown for 'Code' based figures.");
    expect(text).not.toContain('undefined');
    for (const figure of Object.values(kinds)) expect(text).toContain((await php(`return get_the_title(${figure});`)) as string);
    // Every group that opens closes.
    const groups = text.replace(/\\[\\{}]/g, '');
    expect(groups.split('{').length).toBe(groups.split('}').length);
});

test('slides have the chosen figures, with pictures of images and charts', async ({ adminPage: page, php, site, tutorial }) => {
    test.slow();
    const { id } = await tutorial('instance', 3);
    const kinds: Record<string, number> = await php(`$instance = ${id}; ${KINDS}`);
    await choose(page, id);
    for (const figure of Object.values(kinds)) await box(page, figure).check();
    const { name, content } = await download(page, 'slide');
    expect(name).toBe('export-figures.pptx');
    const made = await slides(site, content);
    expect(made).toHaveLength(4);
    expect(made[0].text).toContain('Selected figures for Example Instance 1');
    expect(made.slice(1).reduce((sum, slide) => sum + slide.pictures, 0)).toBe(2);
    const text = made.map((slide) => slide.text).join('\n');
    expect(text).toContain("No image shown for 'Code' based figures.");
    for (const figure of Object.values(kinds)) expect(text).toContain((await php(`return get_the_title(${figure});`)) as string);
});

/** An image figure in the first modal with this title and caption; returns its ID. */
const addFigure = (title: string, caption: string, image: string, modal: number) => `
    $modal = ${modal};
    $id = wp_insert_post(array('post_type' => 'figure', 'post_status' => 'publish', 'post_title' => base64_decode('${Buffer.from(title).toString('base64')}')));
    foreach (array('figure_published' => 'published', 'location' => get_post_meta($modal, 'modal_location', true), 'figure_scene' => get_post_meta($modal, 'modal_scene', true), 'figure_modal' => $modal, 'figure_tab' => 1, 'figure_order' => 9, 'figure_path' => 'Internal', 'figure_image' => '${image}', 'figure_caption_short' => base64_decode('${Buffer.from(caption).toString('base64')}'), 'figure_caption_long' => '') as $key => $value) update_post_meta($id, $key, wp_slash($value));
    return $id;`;

test.describe('titles and captions with special characters', () => {
    const title = 'Kelp; Caf\u00e9 & Pier {1}';
    const caption = /Warmer by 2\s\u00b0C \u2013 much warmer & wetter/;
    /** Make the figure, report on it alone, and remove it. */
    const report = async (page: Page, php: (code: string) => Promise<any>, modal: number, format: 'document' | 'slide') => {
        const id = await php(addFigure(title, '<p>Warmer by 2\u00a0\u00b0C \u2013 <strong>much</strong> warmer &amp; wetter</p>', await addMedia(php, 'report.png', png(60, 40)), modal));
        await choose(page, Number(await php(`return get_post_meta(${modal}, 'modal_location', true);`)));
        await expect(page.locator(`label[for="${id}"]`)).toHaveText(title);
        await box(page, id).check();
        const { content } = await download(page, format);
        await php(`wp_delete_post(${id}, true); return null;`);
        return content;
    };

    test('are readable in slides', async ({ adminPage: page, php, site, tutorial }) => {
        test.fail(true, 'B50: a semicolon cuts the title, and codes such as "&#038;" and "<p>" show');
        const [, { text }] = await slides(site, await report(page, php, (await tutorial('modal', 16)).id, 'slide'));
        expect.soft(text).toContain(`${title} (Scene: `);
        expect.soft(text).toMatch(caption);
    });

    test('are readable in a document', async ({ adminPage: page, php, tutorial }) => {
        test.fail(true, 'B50: as in slides, and letters such as \u00e9 come out as two others');
        const rtf = (await report(page, php, (await tutorial('modal', 16)).id, 'document')).toString('utf8');
        // Other letters than those of English are written as codes in this kind of file.
        expect.soft([...rtf].every((letter) => letter.charCodeAt(0) < 128)).toBe(true);
        const text = rtf.replace(/\\u(\d+)\??/g, (_, code) => String.fromCharCode(Number(code))).replace(/\\'([0-9a-f]{2})/g, (_, code) => String.fromCharCode(parseInt(code, 16))).replace(/\\b0? ?/g, '');
        expect.soft(text).toContain('Kelp; Caf\u00e9 & Pier \\{1\\} (Scene: ');
        expect.soft(text).toMatch(caption);
    });
});

test('an image that a document can\'t hold is left out', async ({ adminPage: page, php, tutorial }) => {
    test.fail(true, 'B51: the document says "undefined" in its place');
    const modal = await tutorial('modal', 16);
    const drawing = '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40"><rect width="40" height="40"/></svg>';
    const id = await php(addFigure('Drawing', 'A drawing', await addMedia(php, 'drawing.svg', drawing), modal.id));
    await choose(page, Number(await php(`return get_post_meta(${modal.id}, 'modal_location', true);`)));
    await box(page, id).check();
    const text = (await download(page, 'document')).content.toString('latin1');
    await php(`wp_delete_post(${id}, true); return null;`);
    expect(text).toContain('Drawing');
    expect(text).not.toContain('undefined');
});

test('lists all figures of an instance with much content', async ({ adminPage: page, php, tutorial }) => {
    test.fail(true, 'B52: only the first ten of each scene, modal and figure are listed');
    const modal = await tutorial('modal', 16);
    const ids: number[] = await php(`
        $ids = array();
        for ($i = 1; $i <= 12; $i++) {
            $ids[] = $id = wp_insert_post(array('post_type' => 'figure', 'post_status' => 'publish', 'post_title' => "Many $i"));
            foreach (array('figure_published' => 'published', 'location' => get_post_meta(${modal.id}, 'modal_location', true), 'figure_scene' => get_post_meta(${modal.id}, 'modal_scene', true), 'figure_modal' => ${modal.id}, 'figure_tab' => 1, 'figure_path' => 'Internal') as $key => $value) update_post_meta($id, $key, $value);
        }
        return $ids;`);
    await choose(page, Number(await php(`return get_post_meta(${modal.id}, 'modal_location', true);`)));
    const shown = await page.locator('#optionCanvas label', { hasText: /^Many \d+$/ }).count();
    await php(`foreach (json_decode('${JSON.stringify(ids)}') as $id) wp_delete_post($id, true); return null;`);
    expect(shown).toBe(12);
});

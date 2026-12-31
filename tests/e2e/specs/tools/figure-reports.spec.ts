import fs from 'node:fs';
import type { Page } from '@playwright/test';
import { addMedia, png } from '../../fixtures/files';
import { runPhp, test, expect, type PlaygroundSite } from '../../fixtures/playground';
import { addSimilarIds } from '../../fixtures/similar-ids';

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
            preg_match_all('#<a:p>.*?</a:p>#s', $xml, $paragraphs);
            $text = preg_replace('#<[^>]+>#', '', $paragraphs[0]);
            $slides[] = array('text' => html_entity_decode(implode(' ', $text), ENT_QUOTES | ENT_XML1), 'pictures' => substr_count($xml, '<p:pic>'));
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

test('without a choice of instance, there is nothing to export', async ({ adminPage: page, tutorial }) => {
    await choose(page, (await tutorial('instance', 4)).id);
    await page.locator('#location').selectOption({ index: 0 });
    // The list of the instance before goes too, so nobody exports that by mistake.
    const message = page.waitForEvent('dialog').then(async (dialog) => {
        await dialog.dismiss();
        return dialog.message();
    });
    await page.locator('#chooseInstance').click();
    expect(await message).toBe('No Instance selected.');
    await expect(page.locator('#optionCanvas')).toBeEmpty();
});

test('lists only the scenes and modals of the chosen instance (B82)', async ({ adminPage: page, php, tutorial }) => {
    const instance = (await tutorial('instance', 4)).id;
    const others = await addSimilarIds(php, instance, (await tutorial('scene', 10)).id);
    try {
        await choose(page, instance);
        await expect(page.locator('.modalHeader').first()).toBeVisible();
        await expect.soft(page.locator('.sceneHeader', { hasText: 'Scene of another instance' })).toHaveCount(0);
        await expect.soft(page.locator('.modalHeader', { hasText: 'Modal of another scene' })).toHaveCount(0);
    } finally {
        await others.remove();
    }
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

/** Letters that a document holds as codes. Codes above 32767 are written as negative numbers. */
const decode = (rtf: string) =>
    rtf.replace(/\\u(-?\d+)\??/g, (_, code) => String.fromCharCode((Number(code) + 65536) % 65536)).replace(/\\'([0-9a-f]{2})/g, (_, code) => String.fromCharCode(parseInt(code, 16)));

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
        const [, { text }] = await slides(site, await report(page, php, (await tutorial('modal', 16)).id, 'slide'));
        expect.soft(text).toContain(`${title} (Scene: `);
        expect.soft(text).toMatch(caption);
    });

    test('are readable in a document', async ({ adminPage: page, php, tutorial }) => {
        const rtf = (await report(page, php, (await tutorial('modal', 16)).id, 'document')).toString('utf8');
        // Other letters than those of English are written as codes in this kind of file.
        expect.soft([...rtf].every((letter) => letter.charCodeAt(0) < 128)).toBe(true);
        const text = decode(rtf).replace(/\\b0? ?/g, '');
        expect.soft(text).toContain('Kelp; Caf\u00e9 & Pier \\{1\\} (Scene: ');
        expect.soft(text).toMatch(caption);
    });
});

test('captions keep their formatting, lists and links', async ({ adminPage: page, php, site, tutorial }) => {
    const modal = await tutorial('modal', 16);
    // Text as the editor of the form makes it.
    const caption = 'CO<sub>2</sub> is <strong>up <em>a lot</em></strong> \u{1F30A}\r\n<ul>\r\n \t<li>Kelp &lt; 5 m</li>\r\n \t<li><span style="text-decoration: underline;">Fish</span></li>\r\n</ul>\r\n<a href="https://example.org/a?b=1&amp;c=2" target="_blank">Source</a>';
    const id = await php(addFigure('Formatting', caption, await addMedia(php, 'formatting.png', png(60, 40)), modal.id));
    await choose(page, Number(await php(`return get_post_meta(${modal.id}, 'modal_location', true);`)));
    await box(page, id).check();
    const document = decode((await download(page, 'document')).content.toString('latin1'));
    await site.playground.writeFile('/tmp/formatting.pptx', new Uint8Array((await download(page, 'slide')).content));
    const xml: string = await php(`$zip = new ZipArchive(); $zip->open('/tmp/formatting.pptx'); return $zip->getFromName('ppt/slides/slide2.xml');`);
    await php(`wp_delete_post(${id}, true); return null;`);

    expect.soft(document).toContain('CO\\sub 2\\nosupersub  is \\b up \\b0 \\b\\i a lot\\i0\\b0  \u{1F30A}\\par \u2022 Kelp < 5 m\\par \u2022 \\ul Fish\\ulnone \\par ');
    expect.soft(document).toContain('{\\field{\\*\\fldinst HYPERLINK "https://example.org/a?b=1&c=2"}{\\fldrslt Source}}');

    const paragraphs = [...xml.matchAll(/<a:p>.*?<\/a:p>/gs)].map(([paragraph]) => paragraph.replace(/<[^>]+>/g, ''));
    expect.soft(paragraphs.join('\n')).toMatch(/CO2 is up a lot \u{1F30A}\n\n\u2022 Kelp &lt; 5 m\n\u2022 Fish\n\nSource/u);
    const run = (text: string) => xml.match(new RegExp(`<a:rPr([^>]*)>(?:(?!<a:rPr).)*?<a:t>${text}</a:t>`))?.[1];
    expect.soft(run('a lot')).toMatch(/b="1".*i="1"/);
    expect.soft(run('Fish')).toContain('u="sng"');
    expect.soft(run('2')).toContain('baseline="-');
});

test('captions keep their lines and paragraphs', async ({ adminPage: page, php, site, tutorial }) => {
    const modal = await tutorial('modal', 16);
    const image = await addMedia(php, 'lines.png', png(60, 40));
    // As an edit form stores them, and as Content Transfer does.
    const captions = ['Alpha\r\nBeta\r\n\r\nGamma', 'Alpha\nBeta\n\nGamma'];
    const ids: number[] = [];
    for (const caption of captions) ids.push(await php(addFigure('Lines', caption, image, modal.id)));
    await choose(page, Number(await php(`return get_post_meta(${modal.id}, 'modal_location', true);`)));
    for (const id of ids) await box(page, id).check();
    const document = (await download(page, 'document')).content.toString('latin1');
    await site.playground.writeFile('/tmp/lines.pptx', new Uint8Array((await download(page, 'slide')).content));
    const lines: string[][] = await php(`
        $zip = new ZipArchive(); $zip->open('/tmp/lines.pptx'); $slides = array();
        foreach (array(2, 3) as $i) {
            preg_match_all('#<a:p>.*?</a:p>#s', $zip->getFromName("ppt/slides/slide$i.xml"), $paragraphs);
            $slides[] = array_map('wp_strip_all_tags', $paragraphs[0]);
        }
        return $slides;`);
    await php(`foreach (json_decode('${JSON.stringify(ids)}') as $id) wp_delete_post($id, true); return null;`);
    expect.soft(document.match(/Alpha\\line Beta\\par Gamma/g) ?? [], 'document').toHaveLength(2);
    for (const slide of lines) expect.soft(slide.join('\n'), 'slide').toMatch(/Alpha\nBeta\n\nGamma/);
});

test('a document shows images of a kind that it can\'t hold as PNG', async ({ adminPage: page, php, tutorial }) => {
    const modal = await tutorial('modal', 16);
    const drawing = (size: string) => `<svg xmlns="http://www.w3.org/2000/svg" ${size}><rect width="40" height="20" fill="#f00"/></svg>`;
    const images: Record<string, Buffer | string> = {
        'drawing.svg': drawing('width="40" height="20"'),
        'no-size.svg': drawing('viewBox="0 0 40 20"'),
        'photo.webp': Buffer.from('UklGRhoAAABXRUJQVlA4TA0AAAAvAAAAEAcQERGIiP4HAA==', 'base64'),
        'moving.gif': Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64'),
    };
    const ids: number[] = [];
    try {
        for (const [name, content] of Object.entries(images)) ids.push(await php(addFigure(name, 'A picture', await addMedia(php, name, content), modal.id)));
        await choose(page, Number(await php(`return get_post_meta(${modal.id}, 'modal_location', true);`)));
        for (const id of ids) await box(page, id).check();
        const text = (await download(page, 'document')).content.toString('latin1');
        expect(text).not.toContain('undefined');
        const pictures = [...text.matchAll(/\\pngblip\\picw(\d+)\\pich(\d+)\\picwgoal(\d+)\\pichgoal(\d+)\s+([0-9a-f]+)\}/g)];
        expect(pictures).toHaveLength(ids.length);
        for (const [, width, height, , , hex] of pictures) {
            const file = Buffer.from(hex, 'hex');
            // A PNG has its size at these places. Word damages the rest of a document if the size that it gives is another.
            expect([file.toString('latin1', 1, 4), file.readUInt32BE(16), file.readUInt32BE(20)]).toEqual(['PNG', Number(width), Number(height)]);
        }
        // By title: drawing.svg, moving.gif, no-size.svg, photo.webp.
        for (const [name, picture] of [['drawing.svg', pictures[0]], ['no-size.svg', pictures[2]]] as const) {
            const [, width, height, shownWidth, shownHeight, hex] = picture;
            expect.soft(Number(width), name).toBeGreaterThanOrEqual(1800); // Sharp in print.
            expect.soft(Number(width) / Number(height), name).toBeCloseTo(2, 1);
            expect.soft(Number(shownWidth) / Number(shownHeight), name).toBeCloseTo(2, 1);
            const color = await page.evaluate(async (data) => {
                const image = new Image();
                image.src = `data:image/png;base64,${data}`;
                await image.decode();
                const context = document.createElement('canvas').getContext('2d')!;
                context.drawImage(image, 0, 0, 10, 10);
                return [...context.getImageData(5, 5, 1, 1).data];
            }, Buffer.from(hex, 'hex').toString('base64'));
            expect.soft(color, name).toEqual([255, 0, 0, 255]);
        }
    } finally {
        await php(`foreach (json_decode('${JSON.stringify(ids)}') as $id) wp_delete_post($id, true); return null;`);
    }
});

test('says so where an image is missing', async ({ adminPage: page, php, site, tutorial, allowConsoleErrors }) => {
    allowConsoleErrors([/Error (fetching|loading) image/, /404/]);
    const modal = await tutorial('modal', 16);
    const ids: number[] = [];
    try {
        ids.push(await php(addFigure('No image', 'A caption', '', modal.id)));
        ids.push(await php(addFigure('Lost image', 'A caption', '/wp-content/uploads/lost.png', modal.id)));
        await choose(page, Number(await php(`return get_post_meta(${modal.id}, 'modal_location', true);`)));
        for (const id of ids) await box(page, id).check();
        const note = "The image of this figure couldn't be added.";
        const text = (await download(page, 'document')).content.toString('latin1');
        expect.soft(text.split(note)).toHaveLength(3);
        expect.soft(text).not.toContain('undefined');
        const [, ...made] = await slides(site, (await download(page, 'slide')).content);
        expect(made).toHaveLength(2);
        for (const slide of made) expect.soft(slide.text).toContain(note);
    } finally {
        await php(`foreach (json_decode('${JSON.stringify(ids)}') as $id) wp_delete_post($id, true); return null;`);
    }
});

test('lists all figures of an instance with much content', async ({ adminPage: page, php }) => {
    // WordPress gives ten at a time if not asked for more, and never more than a hundred.
    const { instance, ids }: { instance: number; ids: number[] } = await php(`
        $ids = array();
        $add = function ($type, $title, $meta) use (&$ids) {
            $ids[] = $id = wp_insert_post(array('post_type' => $type, 'post_status' => 'publish', 'post_title' => $title));
            foreach ($meta as $key => $value) update_post_meta($id, $key, $value);
            return $id;
        };
        $instance = $add('instance', 'Much content', array());
        for ($i = 1; $i <= 12; $i++) $scene = $add('scene', "Scene $i", array('scene_location' => $instance));
        for ($i = 1; $i <= 12; $i++) $modal = $add('modal', "Modal $i", array('modal_location' => $instance, 'modal_scene' => $scene, 'icon_function' => 'Modal'));
        for ($i = 1; $i <= 102; $i++) $add('figure', 'Same title', array('location' => $instance, 'figure_scene' => $scene, 'figure_modal' => $modal, 'figure_path' => 'Internal'));
        return array('instance' => $instance, 'ids' => $ids);`);
    try {
        await choose(page, instance);
        await expect.soft(page.locator('#optionCanvas .sceneHeader')).toHaveCount(12);
        await expect.soft(page.locator('#optionCanvas .modalHeader')).toHaveCount(12);
        const figures = await page.locator('#optionCanvas input[name^="figure"]').evaluateAll((boxes) => boxes.map((el) => Number(el.id)).sort((a, b) => a - b));
        expect.soft(figures).toEqual(ids.slice(-102));
    } finally {
        await php(`foreach (array_reverse(json_decode('${JSON.stringify(ids)}')) as $id) wp_delete_post($id, true); return null;`);
    }
});

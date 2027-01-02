import { readFileSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { addMedia, png } from '../../fixtures/files';
import { test, expect } from '../../fixtures/playground';
import { answerRequests, takeRequests } from '../../fixtures/server-requests';

/** Graphic Data → Site Checker (TL-04): finds broken links, missing alt texts and gaps in the content. */

const REPORTS = ['broken-links', 'alt-text', 'instance-issues', 'scene-issues', 'modal-issues'] as const;
type Report = (typeof REPORTS)[number];
const report = (page: Page, name: Report) => page.locator(`#graphic-data-${name}-report`);
const OK = { url: '#^https?://#', status: 200 };

async function check(page: Page, instance?: string): Promise<void> {
    await page.goto('/wp-admin/admin.php?page=graphic-data-site-checker');
    if (instance) await page.locator('#target_instance').selectOption({ label: instance });
    await page.locator('#graphic-data-check-broken-links').click();
    await expect(report(page, 'modal-issues')).toBeVisible({ timeout: 60_000 });
    await expect(page.locator('#graphic-data-check-broken-links')).toBeEnabled();
}
const rows = (page: Page, name: Report, text: string) => report(page, name).locator('tbody tr', { hasText: text });

test('checks every address once, in groups of ten, and reports none if all work', async ({ adminPage: page, php }) => {
    await answerRequests(php, [OK]);
    const batches: string[][] = [];
    page.on('request', (request) => {
        const data = new URLSearchParams(request.method() === 'POST' ? (request.postData() ?? '') : '');
        if (data.get('action') === 'graphic_data_check_url_batch') batches.push(JSON.parse(data.get('urls')!));
    });
    await check(page);
    await expect(report(page, 'broken-links')).toContainText('No broken links found.');
    const checked = batches.flat();
    expect(checked.length).toBeGreaterThan(10);
    expect(new Set(checked).size).toBe(checked.length);
    expect(batches.every((batch) => batch.length <= 10)).toBe(true);
    const sent = await takeRequests(php);
    expect(sent.map(({ url }) => url).sort()).toEqual([...checked].sort());
    expect(new Set(sent.map(({ method }) => method))).toEqual(new Set(['HEAD']));
    // The tutorial's own links, as they are in the forms (B118).
    expect(checked).toContain('https://en.wikipedia.org/wiki/First_contact_(science_fiction)');
    expect(checked.filter((url) => url.split('(').length !== url.split(')').length)).toEqual([]);

    // The rest of the tutorial content is in order too. Only the placeholder's modal has no figure, on purpose.
    await expect(report(page, 'alt-text')).toContainText('No missing alt text found');
    await expect(report(page, 'modal-issues').locator('tbody td')).toHaveText([/placeholder/i, 'No figure found for tab 1.']);
});

test('an address ends where it ends, also with a bracket (B118)', async ({ adminPage: page, php, tutorial }) => {
    await answerRequests(php, [OK]);
    const modal = await tutorial('modal', 16);
    const before = await php(`return array(get_post_meta(${modal.id}, 'modal_tagline', true), get_post_meta(${modal.id}, 'modal_info1', true));`);
    await php(`
        update_post_meta(${modal.id}, 'modal_info1', array('modal_info_text1' => 'A link', 'modal_info_url1' => 'https://field.test/a_(b)'));
        update_post_meta(${modal.id}, 'modal_tagline', '<p>A <a href="https://link.test/c_(d)">link</a>, a text (https://text.test/e_(f)), and another: https://text.test/g. Or [https://text.test/h]!</p>');
        return null;`);
    await check(page);
    const sent = (await takeRequests(php)).map(({ url }) => url).filter((url) => /^https:\/\/(field|link|text)\.test/.test(url));
    expect(sent.sort()).toEqual(['https://field.test/a_(b)', 'https://link.test/c_(d)', 'https://text.test/e_(f)', 'https://text.test/g', 'https://text.test/h']);
    await php(`
        $before = json_decode(base64_decode('${Buffer.from(JSON.stringify(before)).toString('base64')}'), true);
        update_post_meta(${modal.id}, 'modal_tagline', wp_slash($before[0])); update_post_meta(${modal.id}, 'modal_info1', wp_slash($before[1])); return null;`);
});

test('an icon that leads to a page, a scene or another site needs no figures (B119)', async ({ adminPage: page, php, tutorial }) => {
    await answerRequests(php, [OK]);
    const modal = await tutorial('modal', 19);
    const kept = await php(`
        $kept = array(get_post_meta(${modal.id}, 'icon_function', true), (int) get_post_meta(${modal.id}, 'modal_tab_number', true));
        update_post_meta(${modal.id}, 'modal_tab_number', 6);
        return $kept;`);
    const issues = report(page, 'modal-issues').locator(`tr:has(a[href*="post=${modal.id}&"])`);
    for (const [action, count] of [['Modal', 6 - kept[1]], ['Page', 0], ['Scene', 0], ['External URL', 0]] as const) {
        await php(`update_post_meta(${modal.id}, 'icon_function', '${action}'); return null;`);
        await check(page);
        await expect(issues, action).toHaveCount(count);
    }
    await php(`update_post_meta(${modal.id}, 'icon_function', '${kept[0]}'); update_post_meta(${modal.id}, 'modal_tab_number', ${kept[1]}); return null;`);
});

test('reports links that fail, with where they are', async ({ adminPage: page, php, tutorial }) => {
    const modal = await tutorial('modal', 16);
    const figure = await tutorial('figure', 45);
    const before = await php(`return array(get_post_meta(${modal.id}, 'modal_tagline', true), get_post_meta(${figure.id}, 'figure_caption_short', true));`);
    await php(`
        update_post_meta(${modal.id}, 'modal_tagline', '<p>See <a href="https://gone.test/page?a=1&amp;b=2">this</a>, <a href="https://head.test/">that</a> and <a href="mailto:x@gone.test">us</a>.</p>');
        update_post_meta(${figure.id}, 'figure_caption_short', 'From https://down.test/data.'); return null;`);
    await answerRequests(php, [
        { url: '#^https://gone\\.test/page\\?a=1&b=2$#', status: 404 },
        { url: '#^https://head\\.test/#', method: 'HEAD', status: 405 }, // Some servers only answer to GET.
        { url: '#^https://down\\.test/data$#', error: 'cURL error 6: Could not resolve host' },
        OK,
    ]);
    await check(page);
    await expect(report(page, 'broken-links')).toContainText('2 broken links found');
    await expect(rows(page, 'broken-links', 'gone.test').locator('td')).toHaveText([modal.title, 'modal', 'Tagline', /gone\.test/, '404']);
    await expect(rows(page, 'broken-links', 'gone.test').getByRole('link', { name: modal.title })).toHaveAttribute('href', new RegExp(`post=${modal.id}&action=edit`));
    await expect(rows(page, 'broken-links', 'down.test').locator('td')).toHaveText([figure.title, 'figure', 'Caption Short', /down\.test/, /Could not resolve host/]);
    await php(`update_post_meta(${modal.id}, 'modal_tagline', wp_slash(base64_decode('${Buffer.from(before[0]).toString('base64')}'))); update_post_meta(${figure.id}, 'figure_caption_short', wp_slash(base64_decode('${Buffer.from(before[1]).toString('base64')}'))); return null;`);
});

test('reports images without alt text and gaps in the content', async ({ adminPage: page, php, tutorial }) => {
    test.slow();
    await answerRequests(php, [OK]);
    const [first, second] = [await tutorial('instance', 3), await tutorial('instance', 4)];
    const scene = await tutorial('scene', 7);
    const [draft, emptied, removed] = [await tutorial('modal', 16), await tutorial('modal', 17), await tutorial('modal', 18)];
    const image = await addMedia(php, 'no-alt.png', png(20, 20));
    const icon: string = await php(`
        update_post_meta(${second.id}, 'instance_tile', '${image}');
        update_post_meta(${second.id}, 'instance_overview_scene', '');
        update_post_meta(get_post_meta(${first.id}, 'instance_overview_scene', true), 'scene_published', 'draft');
        update_post_meta(${draft.id}, 'modal_published', 'draft');
        foreach (get_posts(array('post_type' => 'figure', 'numberposts' => -1, 'fields' => 'ids', 'meta_key' => 'figure_modal', 'meta_value' => ${emptied.id})) as $id) wp_trash_post($id);
        wp_trash_post(${removed.id});
        return get_post_meta(${removed.id}, 'modal_icons', true);`);
    await check(page);
    await expect(rows(page, 'alt-text', 'no-alt.png').locator('td')).toHaveText([second.title, 'instance', 'Tile Image', /no-alt\.png/]);
    await expect(rows(page, 'instance-issues', second.title)).toContainText('No overview scene selected.');
    await expect(rows(page, 'instance-issues', first.title)).toContainText('is not published.');
    await expect(rows(page, 'scene-issues', scene.title).filter({ hasText: `Icon "${icon}" has no associated modal.` })).toHaveCount(1);
    await expect(rows(page, 'scene-issues', scene.title).filter({ hasText: `Modal "${draft.title}"` })).toContainText('is set to draft.');
    await expect(report(page, 'modal-issues').locator(`tr:has(a[href*="post=${emptied.id}&"])`).first()).toContainText('No figure found for tab 1.');

    // The choice of an instance limits all reports.
    await check(page, second.title);
    await expect(report(page, 'instance-issues').locator('tbody tr')).toHaveCount(1);
    await expect(report(page, 'scene-issues')).not.toContainText(scene.title);
    await expect(rows(page, 'alt-text', 'no-alt.png')).toHaveCount(1);
    await check(page, first.title);
    await expect(rows(page, 'alt-text', 'no-alt.png')).toHaveCount(0);
});

test('the reports can be downloaded, as CSV and as PDF', async ({ adminPage: page, php, tutorial }) => {
    const downloads = page.locator('#graphic-data-site-checker-downloads');
    const save = async (format: 'CSV' | 'PDF') => {
        const [file] = await Promise.all([page.waitForEvent('download'), downloads.getByRole('button', { name: `Download as ${format}` }).click()]);
        return { name: file.suggestedFilename(), bytes: readFileSync(await file.path()) };
    };
    const figure = await tutorial('figure', 50);
    const instance = await tutorial('instance', 3);
    const title = '=Fish & chips – (Papahānaumokuākea)';
    const address = 'https://gone.test/data_(1).csv?a=1&b=2';
    await php(`
        $GLOBALS['wpdb']->update($GLOBALS['wpdb']->posts, array('post_title' => base64_decode('${Buffer.from(title).toString('base64')}')), array('ID' => ${figure.id}));
        clean_post_cache(${figure.id});
        update_post_meta(${figure.id}, 'figure_data_info', array('figure_data_link_text' => 'Data', 'figure_data_link_url' => '${address}'));
        return null;`);
    await answerRequests(php, [{ url: '#gone\\.test#', status: 404 }, OK]);
    await page.goto('/wp-admin/admin.php?page=graphic-data-site-checker');
    await expect(downloads).toBeHidden();
    await check(page, instance.title);
    await expect(rows(page, 'broken-links', 'gone.test').locator('td').first()).toHaveText(title); // Not "&amp;".

    const day = await page.evaluate(() => new Date().toLocaleDateString('en-CA'));
    const csv = await save('CSV');
    expect(csv.name).toBe(`site-checker-example-instance-1-${day}.csv`);
    const text = csv.bytes.toString('utf8');
    expect(text.startsWith('\uFEFF"Check","Post","Type","Field","Problem","Address","Where to fix it"\r\n')).toBe(true);
    // A spreadsheet doesn't take the title for a formula.
    expect(text).toContain(`"Broken Links","'=Fish & chips – (Papahānaumokuākea)","figure","Data Info","404","${address}","`);
    const shown = await page.locator('.graphic-data-site-checker__table tbody tr').count();
    expect(text.trimEnd().split('\r\n')).toHaveLength(shown + 1);

    const pdf = await save('PDF');
    expect(pdf.name).toBe(`site-checker-example-instance-1-${day}.pdf`);
    const content = pdf.bytes.toString('latin1');
    expect(content.startsWith('%PDF-1.4')).toBe(true);
    expect(content).toContain('(Broken Links \\(1\\))');
    expect(content).toContain('(Missing Alt Text \\(0\\))');
    expect(content).toContain(`/URI(${address.replace(/[()]/g, '\\$&')})`);
    expect(content).toContain('/Subtype/Image'); // The title: PDF's own fonts don't have its letters.
    // Each object is where the list at the end of the file says.
    const offsets = [...content.matchAll(/^(\d{10}) 00000 n $/gm)].map(([, offset]) => Number(offset));
    expect(offsets.length).toBeGreaterThan(6);
    offsets.forEach((offset, index) => expect(content.slice(offset, offset + 12)).toMatch(new RegExp(`^${index + 1} 0 obj\n`)));

    // While the checks run again, there is nothing to download.
    await page.locator('#target_instance').selectOption('');
    await page.locator('#graphic-data-check-broken-links').click();
    await expect(downloads).toBeHidden();
    await expect(downloads).toBeVisible({ timeout: 60_000 });
    expect((await save('CSV')).name).toBe(`site-checker-all-instances-${day}.csv`);
});

test('a CSV keeps quotes, and a long PDF goes on over several pages', async ({ adminPage: page }) => {
    await page.goto('/wp-admin/admin.php?page=graphic-data-site-checker');
    const [csv, file] = await page.evaluate(async () => {
        const { imports } = JSON.parse(document.querySelector('script[type="importmap"]')!.textContent!);
        const { makeCsv, makePdf } = await import(imports['@graphic-data/site-checker-downloads']);
        const row = (index: number) => ({ post: `Modal ${index}`, type: 'modal', field: 'Tagline', problem: '404', address: `https://gone.test/${'long/'.repeat(index % 40)}`, edit: '', fix: '' });
        const columns = [{ label: 'Post', key: 'post', width: 200 }, { label: 'Address', key: 'address', width: 512 }];
        const sections = [{ title: 'Broken Links', columns, rows: Array.from({ length: 200 }, (_, index) => row(index)) }];
        const report = { siteName: 'Site', siteUrl: 'https://site.test/', scope: 'All Instances', date: new Date(), sections };
        const quotes = { title: 'Scene Issues', columns, rows: [{ ...row(0), problem: 'Icon "pier", and\nmore' }] };
        return [makeCsv({ ...report, sections: [quotes] }), String.fromCharCode(...makePdf(report))];
    });
    expect(csv).toContain('"Scene Issues","Modal 0","modal","Tagline","Icon ""pier"", and\nmore","https://gone.test/",""\r\n');
    const pages = Number(file.match(/\/Count (\d+)/)![1]);
    expect(pages).toBeGreaterThan(5);
    expect(file).toContain(`(Page ${pages} of ${pages})`);
    expect(file.split('(Post) Tj')).toHaveLength(pages + 1); // The head of the table is on each page.
    for (let index = 0; index < 200; index++) expect(file).toContain(`(Modal ${index}) Tj`);
    // Nothing is below the margin.
    const heights = [...file.matchAll(/ rg [\d.]+ (-?[\d.]+) Td \((?!Page )/g)].map(([, y]) => Number(y));
    expect(Math.min(...heights)).toBeGreaterThan(40);
});

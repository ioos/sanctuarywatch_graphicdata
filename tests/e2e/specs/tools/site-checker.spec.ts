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

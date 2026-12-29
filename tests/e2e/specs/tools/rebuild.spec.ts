import type { Page } from '@playwright/test';
import { test, expect } from '../../fixtures/playground';

/** Content Transfer → Standalone figure HTML (TL-07): makes the pages of figures again, such as after a move to a new address. */

const section = (page: Page) => page.locator('#graphic-data-transfer-rebuild');
const open = (page: Page) => page.goto('/wp-admin/admin.php?page=graphic-data-content-transfer');
/** The standalone pages of an instance's figures: how many there are, and how many hold the text. */
const pages = (instance: number, text: string) => `
    $found = $with = 0;
    foreach (get_posts(array('post_type' => 'figure', 'numberposts' => -1, 'fields' => 'ids', 'meta_key' => 'location', 'meta_value' => ${instance})) as $id) {
        foreach (glob(WP_CONTENT_DIR . "/data/figure_$id/figure-$id*.html") as $file) { ++$found; $with += (int) str_contains(file_get_contents($file), '${text}'); }
    }
    return array($found, $with);`;

test('makes the pages of one instance again', async ({ adminPage: page, visitorPage, php, tutorial }) => {
    test.setTimeout(300_000);
    const { id } = await tutorial('instance', 4);
    const [found] = await php(pages(id, 'x'));
    expect(found).toBeGreaterThan(5);
    // What a page has after a move: an old copy.
    await php(`
        foreach (get_posts(array('post_type' => 'figure', 'numberposts' => -1, 'fields' => 'ids', 'meta_key' => 'location', 'meta_value' => ${id})) as $id) {
            foreach (glob(WP_CONTENT_DIR . "/data/figure_$id/figure-$id*.html") as $file) file_put_contents($file, 'An old copy');
        }
        return null;`);
    await open(page);
    await expect(section(page)).toContainText('No imported Figures are waiting');
    await page.locator('#graphic-data-transfer-rebuild-scope').selectOption(String(id));
    await section(page).getByRole('button', { name: 'Rebuild', exact: true }).click();
    const output = page.locator('#graphic-data-transfer-rebuild-output');
    await expect(output).toBeVisible({ timeout: 240_000 });
    await expect(output.locator('.notice-error')).toHaveCount(0);
    expect(await php(pages(id, 'An old copy'))).toEqual([found, 0]);
    const url: string = await php(`
        foreach (get_posts(array('post_type' => 'figure', 'numberposts' => -1, 'fields' => 'ids', 'meta_key' => 'location', 'meta_value' => ${id})) as $id) {
            $chart = json_decode((string) get_post_meta($id, 'figure_interactive_args_rendered', true), true);
            if (!empty($chart['data'])) return get_post_meta($id, 'figure_iframe_code', true);
        }`);
    expect((await visitorPage.goto(url))?.status()).toBe(200);
    await expect(visitorPage.locator('.js-plotly-plot').first()).toBeVisible();
});

test('an Editor can only build what they imported', async ({ editorPage: page }) => {
    await open(page);
    await expect(section(page)).toBeVisible();
    await expect(page.locator('#graphic-data-transfer-rebuild-scope')).toHaveCount(0);
});

test('lists the web pages that are not made again, for administrators', async ({ adminPage, editorPage, php, tutorial }) => {
    const { id } = await tutorial('figure', 312);
    const list = (page: Page) => page.locator('#graphic-data-transfer-other-pages');
    await open(adminPage);
    await expect(section(adminPage)).toBeVisible();
    await expect(list(adminPage)).toHaveCount(0);

    await php(`
        foreach (array('figure_${id}/other.html', 'figure_${id}/notes.HTM', 'figure_999999/figure-999999.html') as $file) {
            wp_mkdir_p(dirname(WP_CONTENT_DIR . "/data/$file"));
            file_put_contents(WP_CONTENT_DIR . "/data/$file", 'x');
        }
        return null;`);
    await open(adminPage);
    await list(adminPage).locator('summary').click();
    expect((await list(adminPage).locator('li').allInnerTexts()).sort()).toEqual([`wp-content/data/figure_${id}/notes.HTM`, `wp-content/data/figure_${id}/other.html`, 'wp-content/data/figure_999999/figure-999999.html'].sort());
    await open(editorPage);
    await expect(section(editorPage)).toBeVisible();
    await expect(list(editorPage)).toHaveCount(0);
});

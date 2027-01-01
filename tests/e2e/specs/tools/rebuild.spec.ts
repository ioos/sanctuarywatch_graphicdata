import type { Page } from '@playwright/test';
import { FigureForm } from '../../fixtures/figure-form';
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

/** The charts of an instance: the saved figure of each. */
const charts = (instance: number) => `
    $charts = array();
    foreach (get_posts(array('post_type' => 'figure', 'numberposts' => -1, 'fields' => 'ids', 'orderby' => 'ID', 'order' => 'ASC', 'meta_key' => 'location', 'meta_value' => ${instance})) as $id) {
        if (Graphic_Data_Figure_Html_Rebuild::is_buildable($id) && Graphic_Data_Figure_Html_Rebuild::is_chart($id)) $charts[$id] = get_post_meta($id, 'figure_interactive_args_rendered', true);
    }
    return $charts;`;
const OLD = 'An old drawing';
/** A saved figure, without the ranges that Plotly works out again for the width it has. */
const drawing = (chart: string) => JSON.parse(chart, (_, value) => (value?.autorange === true ? { ...value, range: undefined } : value));

test('redraws the charts too if asked, as the form would, and keeps the old ones in the revisions', async ({ adminPage: page, php, tutorial, allowConsoleErrors }) => {
    test.setTimeout(300_000);
    // The chart without its data file.
    allowConsoleErrors([/404|Failed to load|Error|error/]);
    const { id } = await tutorial('instance', 4);
    const before: Record<string, string> = await php(charts(id));
    const ids = Object.keys(before).map(Number);
    expect(ids.length).toBeGreaterThan(3);
    // One of each kind as the form saves it today.
    const kinds: number[] = await php(`
        $first = array();
        foreach (array(${ids}) as $id) $first[str_contains(get_post_meta($id, 'figure_interactive_arguments', true), 'Plotly bar graph')] ??= $id;
        return array_values($first);`);
    expect(kinds).toHaveLength(2);
    for (const figure of kinds) {
        const form = new FigureForm(page);
        await form.open(`/wp-admin/post.php?post=${figure}&action=edit`);
        expect((await form.save()).errors).toEqual([]);
    }
    const saved: Record<string, string> = await php(charts(id));
    const lost = ids.find((figure) => !kinds.includes(figure))!;
    // Drawings from before an update, and one chart whose data file is gone.
    await php(`
        foreach (array(${ids}) as $id) {
            $chart = json_decode(get_post_meta($id, 'figure_interactive_args_rendered', true));
            $chart->layout->meta = '${OLD}';
            update_post_meta($id, 'figure_interactive_args_rendered', wp_slash(wp_json_encode($chart)));
            Graphic_Data_Figure_Html_Rebuild::build($id);
        }
        $file = glob(WP_CONTENT_DIR . '/data/figure_${lost}/*.json')[0];
        rename($file, $file . '.away');
        return null;`);
    const old = async () => Object.entries(await php(charts(id)) as Record<string, string>).filter(([, chart]) => chart.includes(OLD)).map(([figure]) => Number(figure));

    await open(page);
    await page.locator('#graphic-data-transfer-rebuild-scope').selectOption(String(id));
    const output = page.locator('#graphic-data-transfer-rebuild-output');
    const rebuild = async () => {
        await section(page).getByRole('button', { name: 'Rebuild', exact: true }).click();
        await expect(page.locator('#graphic-data-transfer-rebuild-status')).toBeVisible();
        await expect(output).toBeVisible({ timeout: 240_000 });
        await expect(output.locator('.notice-error')).toHaveCount(0);
    };
    // Without the option, the charts stay as they are.
    await rebuild();
    await expect(output.locator('.notice-warning')).toHaveCount(0);
    expect(await old()).toEqual(ids);

    await page.getByLabel('Also redraw line and bar charts').check();
    await rebuild();
    await expect(output.locator('.notice-success')).toContainText(`${ids.length - 1} charts were redrawn.`);
    await expect(output.locator('.notice-warning')).toContainText('1 chart could not be redrawn and stays as it was.');
    expect(await old()).toEqual([lost]);
    const after: Record<string, string> = await php(charts(id));
    for (const figure of kinds) expect(drawing(after[figure])).toEqual(drawing(saved[figure]));
    expect(await php(pages(id, OLD)), 'pages with an old drawing').toEqual([expect.any(Number), 2]);
    expect(await php(`
        foreach (wp_get_post_revisions(${kinds[0]}) as $revision) $old[] = str_contains(get_metadata('post', $revision->ID, 'figure_interactive_args_rendered', true), '${OLD}');
        return array_slice($old, 0, 2);`), 'the last two revisions').toEqual([false, true]);
});

test('an Editor cannot redraw a chart, also not one they imported', async ({ editorPage: page, php, tutorial }) => {
    const { id } = await tutorial('instance', 4);
    const before: Record<string, string> = await php(charts(id));
    const figure = Object.keys(before)[0];
    // As after an import.
    await php(`return Graphic_Data_Figure_Html_Rebuild::enqueue(array(${figure}));`);
    await open(page);
    await expect(section(page)).toBeVisible();
    await expect(page.locator('#graphic-data-transfer-rebuild-redraw')).toHaveCount(0);
    const nonce = (await section(page).getAttribute('data-nonce'))!;
    const ask = async (action: string, more: object = {}) =>
        (await page.request.post('/wp-admin/admin-ajax.php', { multipart: { action, _ajax_nonce: nonce, figure, redraw: '1', ...more } })).json();
    const rendered = { name: 'rendered.json', mimeType: 'application/json', buffer: Buffer.from('{"data":[],"layout":{},"config":{}}') };
    expect(await ask('graphic_data_transfer_render_save', { rendered })).toMatchObject({ success: false });
    const answer = await ask('graphic_data_transfer_html_build');
    expect(answer.success).toBe(true);
    expect(answer.data?.settings).toBeUndefined();
    expect(await php(charts(id))).toEqual(before);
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

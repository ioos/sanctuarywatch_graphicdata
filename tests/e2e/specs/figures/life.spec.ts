import type { Page } from '@playwright/test';
import { test, expect } from '../../fixtures/playground';
import { EditForm, type Values } from '../../fixtures/edit-form';
import { FigureForm, standalonePages } from '../../fixtures/figure-form';
import { isListed } from '../../fixtures/files';
import { settle, type ScenePage } from '../../fixtures/scene-page';

/**
 * What happens to a figure after it is made: its data replaced or gone, its
 * place and status changed, copied, deleted (FIG-21 to FIG-29, SET-09, and the
 * figure parts of ACC-05 and ACC-06). Each test has figures of its own.
 */

test.setTimeout(150_000);

const files = (php: (code: string) => Promise<any>, id: number): Promise<string[]> => php(`$all = glob(WP_CONTENT_DIR . '/data/figure_${id}/*'); return array_map('basename', $all ? $all : array());`);
const meta = (php: (code: string) => Promise<any>, id: number, key: string): Promise<any> => php(`return get_post_meta(${id}, '${key}', true);`);
const titles = (scene: ScenePage) => scene.pane.locator('.figure .figureTitle');

test('charts are drawn without their data file; tables and maps say that they cannot be', async ({ scene, tutorial, php, allowConsoleErrors }) => {
    allowConsoleErrors([/404/, /could not be loaded/i, /table/i, /map/i]);
    const { page } = scene;
    const figures = { bar: 65, line: 80, table: 300, map: 315 };
    const ids: Record<string, number> = {};
    for (const [kind, number] of Object.entries(figures)) {
        ids[kind] = (await tutorial('figure', number)).id;
        await php(`foreach (glob(WP_CONTENT_DIR . '/data/figure_${ids[kind]}/*') as $file) if (!str_ends_with($file, '.html')) unlink($file); return null;`);
    }
    await scene.open((await tutorial('scene', 7)).url);
    for (const [kind, modal] of [['bar', 'Interactive-Bar-Chart'], ['line', 'Interactive-Line-Chart']] as const) {
        await scene.openModal(modal);
        await expect(scene.modal.locator(`#figure-${ids[kind]} .main-svg`).first()).toBeVisible();
        await scene.close();
    }
    for (const [kind, modal] of [['table', 'Table'], ['map', 'Map']] as const) {
        await scene.openModal(modal);
        await expect(scene.modal.locator(`#figure-${ids[kind]} .figure-error`)).toContainText('could not be loaded');
        await scene.close();
    }
    for (const kind of ['bar', 'line', 'table', 'map']) {
        for (const url of Object.values(standalonePages(ids[kind]))) {
            await page.goto(url);
            const shown = kind === 'bar' || kind === 'line' ? page.locator('.main-svg') : page.locator('.figure-error').filter({ visible: true });
            await expect(shown.first(), url).toBeVisible();
        }
    }
});

test('another data file brings settings for its own columns', async ({ adminPage, tutorial, php, allowConsoleErrors }) => {
    allowConsoleErrors([/has no uploaded JSON file path/]);
    const { id, editUrl } = await tutorial('figure', 66);
    const form = new FigureForm(adminPage);
    await form.open(editUrl);
    const before = await files(php, id);
    await form.saving(() => adminPage.locator('#delete-btn').click());
    await expect(adminPage.locator('#Bar1')).toHaveCount(0);
    await form.upload({ name: 'other.csv', content: 'Place,Cats,Dogs\nNorth,1,2\nSouth,3,4\n' });
    await expect(adminPage.locator('#existing-file-name')).toHaveValue(/^other\.(csv|json)$/);
    await expect(adminPage.locator('#Bar1 option')).toHaveText(['No Series Selected...', 'Place', 'Cats', 'Dogs']);
    expect(await files(php, id)).toEqual(expect.arrayContaining(['other.csv', 'other.json']));
    expect(before.length).toBeGreaterThan(0);

    await form.settings({ NumberOfBars: '1', XAxis: 'Place', Bar1: 'Cats', Bar1Title: 'Cats' });
    expect((await form.save()).saved).toBe(true);
    const drawn = JSON.parse(await meta(php, id, 'figure_interactive_args_rendered'));
    expect(drawn.data.map((trace: any) => trace.name)).toEqual(['Cats']);
    expect(drawn.data[0].y).toEqual([1, 3]);
});

test('the form offers each type of chart, and asks for one if that of the figure no longer exists', async ({ adminPage, tutorial, php }) => {
    const { id, editUrl } = await tutorial('figure', 66);
    const settings = await meta(php, id, 'figure_interactive_arguments');
    // The Plotly map, which was removed on 31 Dec 2026.
    await php(`update_post_meta(${id}, 'figure_interactive_arguments', '[["graphType","Plotly map"]]'); return null;`);
    try {
        await new FigureForm(adminPage).open(editUrl);
        const type = adminPage.locator('#graphType');
        await expect(type).toHaveValue('None');
        await expect(type.locator('option')).toHaveText(['Choose an interactive type', 'Bar chart', 'Image Carousel', 'Image Comparison Slider', 'Map', 'Table', 'Timeseries / line / scatter plot']);
        await settle(adminPage);
    } finally {
        await php(`update_post_meta(${id}, 'figure_interactive_arguments', wp_slash(${JSON.stringify(settings).replace(/\$/g, '\\$')})); return null;`);
    }
});

test('a draft is left out for visitors, and its standalone pages are gone', async ({ adminPage, scene, tutorial, php }) => {
    const first = await tutorial('figure', 45);
    const second = await tutorial('figure', 50);
    const { url } = await tutorial('scene', 7);
    await scene.open(url);
    await scene.openModal('Image');
    await expect(titles(scene)).toHaveText(['Illustration', 'Chart']);

    const form = await new FigureForm(adminPage).open(first.editUrl);
    await form.set('figure_published', 'draft');
    expect((await form.save()).saved).toBe(true);
    expect((await files(php, first.id)).filter((name) => name.endsWith('.html'))).toEqual([]);
    await scene.open(url);
    await scene.openModal('Image');
    await expect(titles(scene)).toHaveText(['Chart']);
    await expect(scene.pane.locator('.figure-info-index')).toHaveText('Figure 1 of 1');
    await expect(scene.modal.locator(`#figure-${second.id}`)).toBeVisible();

    await form.set('figure_published', 'published');
    expect((await form.save()).saved).toBe(true);
    expect((await files(php, first.id)).filter((name) => name.endsWith('.html'))).toHaveLength(2);
    await scene.open(url);
    await scene.openModal('Image');
    await expect(titles(scene)).toHaveText(['Illustration', 'Chart']);
});

test('figures on a tab follow their order', async ({ adminPage, scene, tutorial }) => {
    const { url } = await tutorial('scene', 8);
    const form = await new FigureForm(adminPage).open((await tutorial('figure', 46)).editUrl);
    await form.set('figure_order', '4');
    expect((await form.save()).saved).toBe(true);
    await scene.open(url);
    await scene.openModal('Image');
    await expect(titles(scene)).toHaveText(['Chart', 'Illustration']);
});

/** Use a link that a row of the list of figures shows on hover. */
async function rowAction(page: Page, id: number, action: string): Promise<void> {
    const row = page.locator(`#post-${id}`);
    await row.hover();
    await row.locator('.row-actions a').getByText(action, { exact: true }).click();
}

/** With the filters off: the list remembers them. */
const TRASH = '/wp-admin/edit.php?post_type=figure&post_status=trash&figure_instance=0&figure_scene=0&figure_icon=0';

async function trash(page: Page, title: string, id: number): Promise<void> {
    await page.goto(`/wp-admin/edit.php?post_type=figure&s=${encodeURIComponent(title)}&figure_instance=0&figure_scene=0&figure_icon=0`);
    await rowAction(page, id, 'Trash');
    await expect(page.locator('#message')).toContainText('moved to the Trash');
}

test('a figure in the trash keeps its files; deleting it for good takes them away', async ({ adminPage: page, scene, tutorial, php }) => {
    const { id, title } = await tutorial('figure', 71);
    const before = await files(php, id);
    expect(before.length).toBeGreaterThan(2);
    await trash(page, title, id);
    expect(await files(php, id)).toEqual(before);
    await scene.open((await tutorial('scene', 8)).url);
    await scene.openModal('Interactive-Bar-Chart');
    await expect(scene.modal.locator(`#figure-${id}`)).toHaveCount(0);

    await page.goto(TRASH);
    await rowAction(page, id, 'Delete Permanently');
    await expect(page.locator('#message')).toContainText('permanently deleted');
    expect(await php(`return ${isListed(`WP_CONTENT_DIR . '/data/figure_${id}'`)};`)).toBe(false);
});

test('a duplicate is a draft with files of its own', async ({ adminPage: page, scene, tutorial, php }) => {
    const original = await tutorial('figure', 72);
    const names = await files(php, original.id);
    const drawn = await meta(php, original.id, 'figure_interactive_args_rendered');
    const copies: number[] = [];

    await page.goto(`/wp-admin/edit.php?post_type=figure&s=${encodeURIComponent(original.title)}&figure_instance=0&figure_scene=0&figure_icon=0`);
    await rowAction(page, original.id, 'Duplicate');
    await page.waitForURL(/post\.php\?post=\d+&action=edit/);
    const form = new FigureForm(page);
    await form.ready();
    copies.push(await form.id());
    await form.open(original.editUrl);
    await page.locator('#wp-admin-bar-graphic-data-duplicate-figure a').first().click();
    await page.waitForURL((url) => /action=edit/.test(url.href) && !url.href.includes(`post=${original.id}&`));
    await form.ready();
    copies.push(await form.id());
    expect(new Set([original.id, ...copies]).size).toBe(3);

    const data = names.filter((name) => !name.endsWith('.html')).sort();
    for (const id of copies) {
        expect((await files(php, id)).sort()).toEqual(data);
        const stored = await php(`return array(get_post(${id})->post_title, get_post_meta(${id}, 'figure_published', true), get_post_meta(${id}, 'uploaded_path_json', true), get_post_meta(${id}, 'figure_iframe_code', true));`);
        expect(stored[0]).toBe(`${original.title} - Copy`);
        expect(stored[1]).toBe('draft');
        expect(stored[2]).toContain(`/figure_${id}/`);
        expect(stored[3]).toBe('');
    }

    // The copy can be published, and changed or deleted without touching the original.
    const [first, second] = copies;
    await form.set('figure_published', 'published');
    await form.set('figure_title', 'The copy');
    await form.settings({ YAxisTitle: 'Changed' });
    expect(await form.save()).toEqual({ errors: [], warnings: [], saved: true });
    expect(await files(php, second)).toContain(`figure-${second}.html`);
    await php(`wp_delete_post(${first}, true); return null;`);
    expect(await files(php, original.id)).toEqual(names);
    expect(await meta(php, original.id, 'figure_interactive_args_rendered')).toBe(drawn);
    await scene.open((await tutorial('scene', 9)).url);
    await scene.openModal('Interactive-Bar-Chart');
    await expect(scene.modal.locator(`#figure-${original.id}`)).toHaveCount(1);
    await expect(scene.modal.locator(`#figure-${second} .figureTitle`)).toHaveText('The copy');
});

test('an editor can change a figure, but not its code', async ({ editorPage: page, tutorial, php }) => {
    const { id, editUrl } = await tutorial('figure', 95);
    const code = await meta(php, id, 'figure_code');
    const form = await new EditForm(page, 'figure').open(editUrl);
    expect(await form.row('figure_code').locator('.exopite-sof-ace-editor').evaluate((el) => (window as any).ace.edit(el).getReadOnly())).toBe(true);
    await form.set('figure_title', 'By an editor');
    // As someone would who gets around the read-only editor.
    await form.control('figure_code').evaluate((el) => ((el as HTMLTextAreaElement).value = '<script>window.evil = 1</script>'));
    expect((await form.save()).saved).toBe(true);
    expect(await meta(php, id, 'figure_title')).toBe('By an editor');
    expect(await meta(php, id, 'figure_code')).toBe(code);
});

test('the list of figures says where each belongs, and filters by place', async ({ adminPage: page, tutorial }) => {
    const { id, title } = await tutorial('figure', 47);
    const scene = await tutorial('scene', 9);
    const modal = await tutorial('modal', 30);
    await page.goto('/wp-admin/edit.php?post_type=figure');
    await page.locator('select#figure_instance_filter').selectOption(String((await tutorial('instance', 3)).id));
    await expect(page.locator(`select#figure_scene_filter option[value="${scene.id}"]`)).toBeAttached();
    await page.locator('select#figure_scene_filter').selectOption(String(scene.id));
    await expect(page.locator(`select#figure_icon option[value="${modal.id}"]`)).toBeAttached();
    await page.locator('select#figure_icon').selectOption(String(modal.id));
    await page.locator('#post-query-submit').click();
    // Three figures in the Image modal.
    await expect(page.locator('#the-list tr')).toHaveCount(3);
    await expect(page.locator(`#post-${id} .column-title .row-title`)).toHaveText(title);
    await expect(page.locator(`#post-${id} .column-figure_instance`)).toHaveText('Example Instance 1');
    await expect(page.locator(`#post-${id} .column-figure_scene`)).toHaveText(scene.title);
    await expect(page.locator(`#post-${id} .column-figure_modal`)).toHaveText('Image');
    await expect(page.locator(`#post-${id} .column-figure_order`)).toHaveText('1');
    await expect(page.locator(`#post-${id} .column-figure_image_location`)).toHaveText('Internal');
    await expect(page.locator(`#post-${id} .column-figure_published .dashicons-yes`)).toBeVisible();
    // It remembers.
    await page.goto('/wp-admin/edit.php?post_type=figure');
    await expect(page.locator('#the-list tr')).toHaveCount(3);
});

for (const [kind, number, count, apply, key] of [
    ['bar', 67, 'NumberOfBars', '#ApplyBarDefaults', 'interactive_bar_arguments'],
    ['line', 82, 'NumberOfLines', '#ApplyLineDefaults', 'interactive_line_arguments'],
] as const) {
    test(`the ${kind} chart defaults of the settings go into a figure when asked`, async ({ adminPage: page, tutorial, php }) => {
        const { id, editUrl } = await tutorial('figure', number);
        const series = kind === 'bar' ? 'Bar1' : 'Line1';
        const stored = await meta(php, id, 'figure_interactive_arguments');
        await php(`$settings = get_option('graphic_data_settings'); $settings['${key}'] = wp_json_encode(array(array('${series}Color', '#123456'), array('showGrid', 'on'), array('graphTicks', ''), array('XAxisFormat', 'YYYY'))); update_option('graphic_data_settings', $settings); return null;`);
        const form = await new FigureForm(page).open(editUrl);
        // Existing figures keep what they have.
        const own = Object.fromEntries(JSON.parse(stored)) as Values;
        await expect(page.locator(`#${series}Color`)).toHaveValue(own[`${series}Color`]);
        await page.locator(apply).click();
        await expect(page.locator(`#${series}Color`)).toHaveValue('#123456');
        const now = await form.storedSettings();
        expect(now).toMatchObject({ [`${series}Color`]: '#123456', showGrid: 'on', [count]: own[count], [series]: own[series] });
        expect(await meta(php, id, 'figure_interactive_arguments')).toBe(stored);
    });
}

/** Files that are not what they should be: what the form says, and that it still works. */
const BROKEN: { what: string; graph: string; name: string; content: string; alert: RegExp }[] = [
    { what: 'JSON that is cut off', graph: 'Plotly bar graph', name: 'cut.json', content: '{"metadata": {}, "data": {"A": [1, 2', alert: /JSON Validation Failed/ },
    { what: 'JSON without columns', graph: 'Plotly bar graph', name: 'list.json', content: '[1, 2, 3]', alert: /JSON Validation Failed/ },
    { what: 'an empty JSON file', graph: 'Tabulator table', name: 'empty.json', content: '', alert: /JSON Validation Failed|empty|fail/i },
    { what: 'an empty CSV file', graph: 'Tabulator table', name: 'empty.csv', content: '', alert: /CSV Conversion Failed/ },
    { what: 'a CSV file with a quote that is never closed', graph: 'Tabulator table', name: 'open.csv', content: 'A,B\n1,2\n"open,3\n4,5\n', alert: /CSV Conversion Failed: The double quote that opens a cell on line 3 is never closed/ },
    { what: 'a map without features', graph: 'Leaflet map', name: 'none.geojson', content: '{"type": "Polygon"}', alert: /GEOJSON Upload Failed: The file does not contain any GeoJSON features/ },
    { what: 'a map that is cut off', graph: 'Leaflet map', name: 'cut.geojson', content: '{"type": "FeatureCollection", "feat', alert: /GEOJSON Upload Failed/ },
];
for (const { what, graph, name, content, alert } of BROKEN) {
    test(`a broken data file is refused with a message: ${what}`, async ({ adminPage: page, tutorial, php, allowConsoleErrors }) => {
        allowConsoleErrors([/(Validation|Upload|Conversion) error/i, /has no uploaded JSON file path/]);
        const { id, editUrl } = await tutorial('figure', 303);
        await php(`foreach (array('uploaded_path_csv', 'uploaded_path_json', 'uploaded_path_geojson', 'uploaded_file') as $key) update_post_meta(${id}, $key, ''); foreach (glob(WP_CONTENT_DIR . '/data/figure_${id}/*') as $file) if (!str_ends_with($file, '.html')) unlink($file); return null;`);
        const form = await new FigureForm(page).open(editUrl);
        await form.chooseGraph(graph);
        await page.locator('#uploaded-file').setInputFiles({ name, mimeType: 'application/octet-stream', buffer: Buffer.from(content) });
        // The file is taken away again, after which the form saves itself.
        await form.saving(() => page.locator('#upload-btn').click());
        await expect.poll(() => form.alerts.some((text) => alert.test(text)), { message: `alerts: ${form.alerts}` }).toBe(true);
        await expect.poll(async () => (await files(php, id)).filter((file) => !file.endsWith('.html'))).toEqual([]);
    });
}

test('after a refused data file, another can be uploaded', async ({ adminPage: page, tutorial, php, allowConsoleErrors }) => {
    allowConsoleErrors([/JSON Validation Error/, /has no uploaded JSON file path/]);
    const { id, editUrl } = await tutorial('figure', 301);
    await php(`foreach (array('uploaded_path_csv', 'uploaded_path_json', 'uploaded_file') as $key) update_post_meta(${id}, $key, ''); return null;`);
    const form = await new FigureForm(page).open(editUrl);
    await page.locator('#uploaded-file').setInputFiles({ name: 'cut.json', mimeType: 'application/json', buffer: Buffer.from('{"data": {') });
    await form.saving(() => page.locator('#upload-btn').click());
    await expect(page.locator('#uploaded-file')).toBeEnabled({ timeout: 5_000 });
});

for (const [what, number, content, expected] of [
    ['notes, empty cells and text', 306, 'Source: Made up\nName,Count,Share\nAnn,1,0.5\n\nBen,,NA\n', { Name: ['Ann', 'Ben'], Count: [1, 'NA'], Share: [0.5, 'NA'] }],
    // Regression for B45: such a file could not be read once converted.
    [
        'commas, quotes and line breaks inside quotes',
        307,
        'Name,"Count, all"\r\n"Smith, Ann",1\r\n"Lee ""Ben""","2"\r\n"Two\r\nlines",C:\\data\r\n5" pipe,3\r\n',
        { Name: ['Smith, Ann', 'Lee "Ben"', 'Two\nlines', '5" pipe'], 'Count, all': [1, 2, 'C:\\data', 3] },
    ],
    // Regression for B46: 1e-05 became 1.
    ['numbers such as 1e-05', 308, 'Name,Share\nAnn,1e-05\nBen,2e3\nCas,-1.5E-7\nDee,0x1F\nEli,1e999\n', { Name: ['Ann', 'Ben', 'Cas', 'Dee', 'Eli'], Share: [0.00001, 2000, -1.5e-7, '0x1F', '1e999'] }],
] as const) {
    test(`a CSV file is read as it is: ${what}`, async ({ adminPage: page, tutorial, php, allowConsoleErrors }) => {
        allowConsoleErrors([/has no uploaded JSON file path/]);
        const { id, editUrl } = await tutorial('figure', number);
        await php(`foreach (array('uploaded_path_csv', 'uploaded_path_json', 'uploaded_file') as $key) update_post_meta(${id}, $key, ''); return null;`);
        const form = await new FigureForm(page).open(editUrl);
        await form.upload({ name: 'read.csv', content });
        const converted: { form: string; bulk: string } = await php(`
            require_once WP_PLUGIN_DIR . '/graphic_data_plugin/admin/class-transfer-tsv.php';
            $folder = WP_CONTENT_DIR . '/data/figure_${id}/';
            return array('form' => file_get_contents($folder . 'read.json'), 'bulk' => Graphic_Data_Transfer_Tsv::csv_to_json(file_get_contents($folder . 'read.csv')));`);
        expect(JSON.parse(converted.form).data).toEqual(expected);
        // Bulk import has its own copy of the conversion.
        expect(converted.bulk).toBe(converted.form);
    });
}

test('a chart with < in a title is still there after saving, as it was typed', async ({ adminPage, scene, tutorial, php }) => {
    // Regression for B42: the figure was empty for visitors.
    const text = 'Pups < 1 year & "new"';
    const typed = `${text} <b style="color:red">bold</b>`;
    const { id, editUrl } = await tutorial('figure', 68);
    const form = await new FigureForm(adminPage).open(editUrl);
    await form.settings({ YAxisTitle: typed });
    expect((await form.save()).saved).toBe(true);
    await scene.open((await tutorial('scene', 10)).url);
    await scene.openModal('Interactive-Bar-Chart');
    await expect(scene.modal.locator(`#figure-${id} .main-svg`).first()).toBeVisible({ timeout: 10_000 });
    await expect(scene.modal.locator(`#figure-${id} .ytitle`)).toHaveText(`${text} bold`);

    // The form has it as typed, also after saving again. (It had no settings at all if a title held a double quote.)
    await form.open(editUrl);
    await expect(adminPage.locator('#YAxisTitle')).toHaveValue(typed);
    const stored = await meta(php, id, 'figure_interactive_arguments');
    expect((await form.save()).saved).toBe(true);
    expect(await meta(php, id, 'figure_interactive_arguments')).toBe(stored);
});

for (const [kind, number, setting, modal, tab, drawn] of [
    ['chart', 69, 'YAxisTitle', 'Interactive-Bar-Chart', 1, '.main-svg'],
    ['table', 309, 'TableCol0Title', 'Table', 2, '.tabulator-row'],
    ['map', 319, 'MapLayer0Name', 'Map', 1, 'path.leaflet-interactive'],
] as const) {
    test(`script in a title of a ${kind} is never run`, async ({ adminPage, scene, tutorial, php }) => {
        const { page } = scene;
        const hacked = (where: Page) => where.evaluate(() => (window as any).hacked);
        const hostile = '</textarea><script>window.top.hacked=1</script><img src=x onerror="window.top.hacked=2">CO<sub>2</sub>';
        const { id, editUrl } = await tutorial('figure', number);
        const form = await new FigureForm(adminPage).open(editUrl);
        await form.settings({ [setting]: hostile });
        expect((await form.save()).saved).toBe(true);
        for (const key of ['figure_interactive_arguments', 'figure_interactive_args_rendered']) expect(await meta(php, id, key), key).not.toMatch(/[<>&]/);
        await form.open(editUrl);
        await expect(adminPage.locator(`#${setting}`)).toHaveValue(hostile);
        expect(await hacked(adminPage), 'form').toBeUndefined();

        await scene.open((await tutorial('scene', 11)).url);
        await scene.openModal(modal);
        await scene.selectTab(tab);
        const figure = scene.modal.locator(`#figure-${id}`);
        await expect(figure.locator(drawn).first()).toBeAttached();
        if (kind === 'table') {
            await expect(figure.locator('.tabulator-col-title').first()).toContainText('onerror');
            await expect(figure.locator('.tabulator-col-title sub')).toHaveText('2');
        }
        expect(await hacked(page), 'visitor').toBeUndefined();
        for (const url of Object.values(standalonePages(id))) {
            await page.goto(url);
            await expect(page.locator(drawn).first()).toBeAttached();
            expect(await hacked(page), url).toBeUndefined();
        }
    });
}

const NO_FILE = (id: number) => `foreach (array('uploaded_path_csv', 'uploaded_path_json', 'uploaded_file') as $key) update_post_meta(${id}, $key, ''); return null;`;

test('a file that the server refuses is refused with the reason', async ({ adminPage: page, tutorial, php, allowConsoleErrors }) => {
    allowConsoleErrors([/Upload error/, /400/, /has no uploaded JSON file path/]);
    const { id, editUrl } = await tutorial('figure', 302);
    await php(NO_FILE(id));
    const form = await new FigureForm(page).open(editUrl);
    await page.locator('#uploaded-file').setInputFiles({ name: 'data.txt', mimeType: 'text/plain', buffer: Buffer.from('A,B\n1,2\n') });
    await page.locator('#upload-btn').click();
    await expect.poll(() => form.alerts).toEqual(['Upload failed: Invalid file type. Use a .csv, .json or .geojson file.']);
    // What the server says itself, for example about a file above its limit, is not from the plugin.
    await page.route(/admin-ajax\.php/, (route) => (route.request().postData()?.includes('custom_file_upload') ? route.fulfill({ status: 400, body: '0' }) : route.fallback()));
    await page.locator('#upload-btn').click();
    await expect.poll(() => form.alerts.slice(1)).toEqual(['Upload failed: The server did not accept the file. It may be too big for this server.']);
    // The refused file is not stored with the figure either.
    expect((await form.save()).saved).toBe(true);
    expect(await meta(php, id, 'uploaded_file')).toBe('');
    await expect(page.locator('#uploaded-file')).toBeEnabled();
});

test('a data file with an ending in capitals works', async ({ adminPage: page, tutorial, php, allowConsoleErrors }) => {
    allowConsoleErrors([/has no uploaded JSON file path/]);
    const { id, editUrl } = await tutorial('figure', 302);
    await php(NO_FILE(id));
    const form = await new FigureForm(page).open(editUrl);
    await form.upload({ name: 'DATA.CSV', content: 'A,B\n1,2\n' });
    expect(form.alerts[0]).toContain('Success');
    await expect(page.locator('#existing-file-name')).toHaveValue('DATA.csv');
    expect(await files(php, id)).toEqual(expect.arrayContaining(['DATA.csv', 'DATA.json']));
});

test('a file that was only chosen, not uploaded, is not taken for the current file', async ({ adminPage: page, tutorial, php, allowConsoleErrors }) => {
    allowConsoleErrors([/has no uploaded JSON file path/]);
    const { id, editUrl } = await tutorial('figure', 301);
    await php(NO_FILE(id));
    const form = await new FigureForm(page).open(editUrl);
    await page.locator('#uploaded-file').setInputFiles({ name: 'chosen.csv', mimeType: 'text/csv', buffer: Buffer.from('A,B\n1,2\n') });
    expect((await form.save()).saved).toBe(true);
    await expect(page.locator('#uploaded-file')).toBeEnabled();
    await expect(page.locator('#file-label')).toHaveText(/^\s*$/);
    expect(await meta(php, id, 'uploaded_file')).toBe('');
});

test('script in captions and data files is shown as text or left out, never run', async ({ adminPage, scene, tutorial }) => {
    const hostile = '<img src=x onerror="window.top.hacked=1">';
    const form = await new FigureForm(adminPage).open((await tutorial('figure', 304)).editUrl);
    await form.chooseGraph('Tabulator table');
    const { id } = await tutorial('figure', 304);
    await form.control('figure_caption_short').evaluate((el, html) => {
        (window as any).tinymce.get(el.id)?.setContent('<p>Fine</p>');
        (el as HTMLTextAreaElement).value = html;
    }, `<p>Fine ${hostile}</p><script>window.top.hacked=2</script>`);
    await form.saving(() => adminPage.locator('#delete-btn').click());
    await form.chooseGraph('Tabulator table');
    await form.upload({ name: 'hostile.json', content: JSON.stringify({ metadata: { note: hostile }, data: { Name: [hostile, 'b'], Number: [1, 2] } }) });
    expect((await form.save()).saved).toBe(true);
    expect(await adminPage.evaluate(() => (window as any).hacked)).toBeUndefined();

    const { page } = scene;
    await scene.open((await tutorial('scene', 11)).url);
    await scene.openModal('Table');
    await expect(scene.modal.locator(`#figure-${id} .tabulator-row`)).toHaveCount(2);
    await expect(scene.modal.locator(`#figure-${id} .tabulator-row`).first()).toContainText('onerror');
    expect(await page.evaluate(() => (window as any).hacked)).toBeUndefined();
    for (const url of Object.values(standalonePages(id))) {
        await page.goto(url);
        await expect(page.locator('.tabulator-row')).toHaveCount(2);
        expect(await page.evaluate(() => (window as any).hacked), url).toBeUndefined();
    }
});

test('a figure restored from the trash is back for visitors', async ({ adminPage: page, scene, tutorial, php }) => {
    const { id, title } = await tutorial('figure', 73);
    await trash(page, title, id);
    await page.goto(TRASH);
    await rowAction(page, id, 'Restore');
    await expect(page.locator('#message')).toContainText('restored from the Trash');
    expect(await php(`return array(get_post_status(${id}), get_post_meta(${id}, 'figure_published', true));`)).toEqual(['publish', 'published']);
    await scene.open((await tutorial('scene', 10)).url);
    await scene.openModal('Interactive-Bar-Chart');
    await expect(scene.modal.locator(`#figure-${id}`)).toHaveCount(1);
    await settle(scene.page); // Leaving while something loads logs an error.
    for (const url of Object.values(standalonePages(id))) expect((await scene.page.goto(url))?.status(), url).toBe(200);
});

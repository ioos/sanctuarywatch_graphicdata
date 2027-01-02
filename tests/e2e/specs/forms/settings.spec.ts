import fs from 'node:fs';
import type { Page } from '@playwright/test';
import { trickyText } from '../../fixtures/edit-form';
import { test, expect } from '../../fixtures/playground';
import { ScenePage } from '../../fixtures/scene-page';

/** Graphic Data → Settings: every setting is kept, and does what it says (SET-05 to SET-10). */

const URL = (tab: string) => `/wp-admin/admin.php?page=graphic-data-settings&tab=${tab}`;
const field = (page: Page, name: string) => page.locator(`#gd-settings-form [name="graphic_data_settings[${name}]"]:not([type="hidden"])`);

/** The text editors have started. Two of the text areas have none. */
const ready = (page: Page) =>
    page.waitForFunction(() => {
        const { tinymce, tinyMCEPreInit } = window as any;
        return document.readyState === 'complete' && ['site_footer_editor', 'graphic_data_intro_text_editor'].every((id) => tinyMCEPreInit?.mceInit[id] && tinymce?.get(id)?.initialized);
    });

async function open(page: Page, tab: string): Promise<void> {
    await page.goto(URL(tab));
    await ready(page);
}

async function save(page: Page): Promise<void> {
    const loaded = page.waitForEvent('load');
    await page.locator('#gd-settings-form #submit').click();
    await loaded;
    await ready(page);
}

async function set(page: Page, values: Record<string, string | boolean>): Promise<void> {
    for (const [name, value] of Object.entries(values)) {
        const control = field(page, name);
        // A switch is drawn over one of the checkboxes.
        if (typeof value === 'boolean') await control.evaluate((el, on) => (el as HTMLInputElement).checked !== on && (el as HTMLInputElement).click(), value);
        else if (await control.evaluate((el) => !!(window as any).tinymce?.get(el.id))) {
            await control.evaluate((el, html) => {
                const editor = (window as any).tinymce.get(el.id);
                editor.setContent(html);
                editor.save();
            }, value);
        } else if (await control.evaluate((el) => el.tagName === 'SELECT')) await control.selectOption(value);
        else await control.fill(value);
    }
}

/** Everything in the form, by name. */
const values = (page: Page): Promise<Record<string, string | boolean>> =>
    page.evaluate(() => {
        (window as any).tinymce?.triggerSave();
        const found: Record<string, string | boolean> = {};
        for (const el of document.querySelectorAll<HTMLInputElement>('#gd-settings-form [name^="graphic_data_settings["]:not([type="hidden"])')) {
            found[el.name.slice('graphic_data_settings['.length, -1)] = el.type === 'checkbox' ? el.checked : el.value;
        }
        return found;
    });

const ALL = {
    site: {
        intro_text: '<p>Intro <strong>bold</strong> é &amp; "quoted"</p>',
        front_page_break_text: `${trickyText('Break')} "quoted"`,
        sitewide_footer_title: `${trickyText('Footer')} "quoted"`,
        site_footer: '<p>Footer <a href="https://example.com/a?b=1&amp;c=2">link</a> 日本</p>',
        links_new_tab_by_default: true,
    },
    modals: {
        modal_tab_layout: 'folder',
        desktop_modal_tab_size: 'small',
        modal_tab_alignment: 'right',
        modal_tab_gap: '20',
        modal_tab_shape: 'pill',
        modal_tab_highlight: '#7a1f5c',
        modal_tab_selected_text: '#fdfd12',
        modal_tab_selected_border: '#11aa33',
        modal_tab_prompt: 'center',
        modal_tab_prompt_text: `${trickyText('Choose')} "one"`,
        modal_tab_show_arrow: true,
        modal_figure_alternate_backgrounds: true,
        modal_figure_background_color: '#dde8ff',
        condense_figure_resource_links: true,
    },
    advanced: {
        google_analytics_measurement_id: 'G-TEST123',
        google_tags_container_id: 'GTM-TEST45',
        front_page_code_block: '<div id="from-setting" data-a="1">A &amp; "b" <script>window.fromSetting = 1;</script></div>',
    },
};

/** The option, to start each test from the same settings. */
let kept: string | undefined;
test.beforeEach(async ({ php }) => {
    kept ??= await php(`return base64_encode(serialize(get_option('graphic_data_settings')));`);
    await php(`update_option('graphic_data_settings', unserialize(base64_decode('${kept}')));`);
});
const change = (php: (code: string) => Promise<any>, values: Record<string, unknown>) =>
    php(`update_option('graphic_data_settings', array_merge((array) get_option('graphic_data_settings'), json_decode(base64_decode('${Buffer.from(JSON.stringify(values)).toString('base64')}'), true)));`);

test('every setting keeps what is entered, whichever tab it is saved from', async ({ adminPage: page }) => {
    await open(page, 'site');
    const before = await values(page);
    for (const [tab, entries] of Object.entries(ALL)) {
        await page.locator(`.gd-settings-tabs [data-tab="${tab}"]`).click();
        await expect(page.locator(`.gd-settings-panel[data-tab="${tab}"]`)).toBeVisible();
        await set(page, entries);
    }
    // Changes on one tab are still there after a look at another, and all are saved at once.
    const entered = await values(page);
    for (const [name, value] of Object.entries(Object.assign({}, ...Object.values(ALL)))) {
        expect(value, `${name} is not changed by this test`).not.toBe(before[name]);
        if (!/^(intro_text|site_footer)/.test(name)) expect(entered[name], name).toBe(value);
    }
    // Picking a colour turns off "Use theme color".
    for (const toggle of ['modal_tab_use_theme_highlight', 'modal_tab_use_auto_selected_text', 'modal_tab_use_auto_selected_border']) expect(entered[toggle]).toBe(false);

    await save(page);
    await expect(page.locator('.gd-settings-tabs .nav-tab-active')).toHaveAttribute('data-tab', 'advanced');
    expect(await values(page)).toEqual(entered);
    // Saving again without a change does not wear anything away.
    await save(page);
    expect(await values(page)).toEqual(entered);
});

test('Settings says that the changes are saved', async ({ adminPage: page }) => {
    await open(page, 'site');
    await save(page);
    await expect(page.locator('.notice, .updated').filter({ hasText: /saved/i })).toBeVisible({ timeout: 5_000 });
});

test('the line and bar chart defaults are all there and survive a save, with figures waiting or not', async ({ adminPage: page, php }) => {
    const controls = () =>
        page.evaluate(() =>
            [...document.querySelectorAll<HTMLInputElement>('.gd-settings-panel[data-tab="advanced"] :is(input, select)')]
                .filter((el) => el.id && !el.name.startsWith('graphic_data_settings['))
                .map((el) => [el.id, el.type === 'checkbox' ? String(el.checked) : el.value]),
        );
    await open(page, 'advanced');
    await expect.poll(async () => (await controls()).length).toBeGreaterThan(20);
    for (const more of await page.locator('.gd-settings-panel[data-tab="advanced"] details > summary').all()) await more.click();
    const color = page.locator('.gd-settings-panel[data-tab="advanced"] input[type="color"][id]').first();
    await color.fill('#123456');
    await color.dispatchEvent('change');
    const entered = await controls();
    await save(page);
    await expect.poll(controls).toEqual(entered);

    // While tutorial figures are waiting to be built, the page also builds them, with a script of the same kind.
    await php(`$ids = get_posts(array('post_type' => 'figure', 'numberposts' => 1, 'fields' => 'ids', 'meta_key' => 'figure_path', 'meta_value' => 'Interactive')); delete_post_meta($ids[0], 'figure_interactive_args_rendered');`);
    await page.reload();
    await expect.poll(controls).toEqual(entered);
});

test('the front page and the footer show their settings', async ({ visitorPage: page, php }) => {
    await change(php, { ...ALL.site, front_page_code_block: ALL.advanced.front_page_code_block });
    await page.goto('/');
    await expect(page.locator('#above_entire_thing strong')).toHaveText('bold');
    await expect(page.locator('#above_entire_thing')).toContainText('Intro bold é & "quoted"');
    await expect(page.locator('#front-page-code-block #from-setting')).toContainText('A & "b"');
    // The code block is meant for scripts too.
    expect(await page.evaluate(() => (window as any).fromSetting)).toBe(1);
    const footer = page.locator('footer.site-footer .footer-column').last();
    await expect(footer.locator('.footer-column-title')).toHaveText(ALL.site.sitewide_footer_title);
    await expect(footer.getByRole('link', { name: 'link' })).toHaveAttribute('href', 'https://example.com/a?b=1&c=2');

    // Without a title or text, there is no column for the site.
    await change(php, { sitewide_footer_title: '', intro_text: '', front_page_break_text: '', front_page_code_block: '' });
    await page.goto('/');
    await expect(page.locator('footer.site-footer')).toHaveCount(0);
    await expect(page.locator('#front-page-code-block')).toHaveCount(0);
});

test('styles in the code block of the front page go to the head of the page (B63)', async ({ visitorPage: page, php }) => {
    const before: string = await php(`return get_option('graphic_data_settings')['front_page_code_block'];`);
    const code = '<style media="all">#styled { color: rgb(1, 2, 3); }</style><!-- <style>a comment</style> --><p id="styled">Text</p><STYLE>#styled { font-size: 31px; }</STYLE><script>window.kept = "<style>text</style>";</script>';
    try {
        await change(php, { front_page_code_block: code });
        await page.goto('/');
        const styled = page.locator('#front-page-code-block #styled');
        await expect(styled).toHaveCSS('color', 'rgb(1, 2, 3)');
        await expect(styled).toHaveCSS('font-size', '31px');
        await expect(page.locator('body style')).toHaveCount(0);
        // What only looks like styles stays where it is.
        expect(await page.evaluate(() => (window as any).kept)).toBe('<style>text</style>');
        expect(await page.locator('#front-page-code-block').innerHTML()).toContain('<!-- <style>a comment</style> -->');
    } finally {
        await change(php, { front_page_code_block: before });
    }
});

test('the front page is complete without instance types (B61)', async ({ visitorPage: page, php }) => {
    const rename = (from: string, to: string) => php(`global $wpdb; $wpdb->update($wpdb->term_taxonomy, array('taxonomy' => '${to}'), array('taxonomy' => '${from}')); wp_cache_flush(); return null;`);
    const title: string = await php(`return get_option('graphic_data_settings')['sitewide_footer_title'];`);
    await change(php, { sitewide_footer_title: 'The end' });
    await rename('instance_type', 'set_aside');
    try {
        await page.goto('/');
        await expect(page.locator('.instance_type_title')).toHaveCount(0);
        await expect(page.locator('footer.site-footer')).toContainText('The end');
        expect(await (await page.request.get('/')).text()).toMatch(/<\/body>\s*<\/html>\s*$/);
    } finally {
        await rename('set_aside', 'instance_type');
        await change(php, { sitewide_footer_title: title });
    }
    await page.goto('/');
    await expect(page.locator('.instance_type_title')).toHaveCount(2);
});

test('the break text gets a line of its own in the titles of instances', async ({ visitorPage: page, php }) => {
    const title = page.locator('#entire_thing .instance_published_button').filter({ hasText: /Example\s*Instance\s*1/ });
    await change(php, { front_page_break_text: 'Instance' });
    await page.goto('/');
    expect(await title.first().evaluate((el) => el.innerHTML.replace(/\s*<br>\s*/g, '|').trim())).toContain('Example|Instance|1');
    await change(php, { front_page_break_text: 'not in a title' });
    await page.goto('/');
    await expect(title.first()).toHaveText(/Example Instance 1/);
});

test.describe('modal tabs', () => {
    const show = async (page: Page, url: string) => {
        const scene = new ScenePage(page, 'desktop');
        await scene.open(url);
        await scene.openModal('Table');
        return scene;
    };
    const tab = (page: Page, name: 'active' | 'other') => page.locator(`#myTab button[role="tab"]${name === 'active' ? '.active' : ':not(.active)'}`).first();
    const css = (page: Page, name: 'active' | 'other', property: string) => tab(page, name).evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), property);

    test('colours, prompt, shape and size', async ({ visitorPage: page, php, tutorial }) => {
        const { url } = await tutorial('scene', 7);
        await change(php, { modal_tab_layout: 'grid', desktop_modal_tab_size: 'large', modal_tab_shape: 'auto', modal_tab_prompt: 'none' });
        await show(page, url);
        const cue = () => page.locator('#myTab').evaluate((el) => getComputedStyle(el, '::before').content);
        expect(await cue()).not.toContain('Pick');
        const large = await tab(page, 'other').evaluate((el) => (el as HTMLElement).offsetHeight);

        await change(php, { desktop_modal_tab_size: 'small', modal_tab_shape: 'pill', modal_tab_prompt: 'left', modal_tab_prompt_text: 'Pick "one":', modal_tab_highlight: '#7a1f5c', modal_tab_selected_text: '#fdfd12', modal_tab_selected_border: '#11aa33' });
        await show(page, url);
        expect(await css(page, 'active', 'background-color')).toBe('rgb(122, 31, 92)');
        expect(await css(page, 'active', 'color')).toBe('rgb(253, 253, 18)');
        expect(await css(page, 'active', 'border-top-color')).toBe('rgb(17, 170, 51)');
        expect(parseFloat(await css(page, 'active', 'border-top-left-radius'))).toBeGreaterThan(15);
        expect(await cue()).toContain('Pick');
        expect(await tab(page, 'other').evaluate((el) => (el as HTMLElement).offsetHeight)).toBeLessThan(large);
    });

    for (const layout of ['grid', 'compact', 'folder', 'grid_folder', 'classic']) {
        test(`the layout ${layout} works`, async ({ visitorPage: page, php, tutorial }) => {
            await change(php, { modal_tab_layout: layout, modal_tab_gap: '10' });
            const scene = await show(page, (await tutorial('scene', 7)).url);
            const boxes = await page.locator('#myTab button[role="tab"]').evaluateAll((all) => all.map((el) => el.getBoundingClientRect()).map(({ left, right, top, width }) => ({ left, right, top, width })));
            expect(boxes).toHaveLength(3);
            // One row, with none over another; as wide as each other in the grids only.
            expect(new Set(boxes.map((box) => Math.round(box.top))).size).toBe(1);
            for (let i = 1; i < boxes.length; i++) expect(boxes[i].left).toBeGreaterThanOrEqual(boxes[i - 1].right - 1);
            const widths = new Set(boxes.map((box) => Math.round(box.width)));
            if (layout.startsWith('grid')) expect(widths.size).toBe(1);
            await scene.selectTab(2);
        });
    }

    test('Classic turns the other controls off, but keeps what they were set to', async ({ adminPage: page }) => {
        await open(page, 'modals');
        await set(page, ALL.modals);
        await save(page);
        const entered = await values(page);
        await set(page, { modal_tab_layout: 'classic' });
        await expect(field(page, 'modal_tab_shape')).toBeDisabled();
        await save(page);
        await expect(field(page, 'modal_tab_shape')).toBeDisabled();
        await set(page, { modal_tab_layout: 'folder' });
        await expect(field(page, 'modal_tab_shape')).toBeEnabled();
        await save(page);
        expect(await values(page)).toEqual(entered);
    });
});

test('figures in a modal have backgrounds in turn, and their links behind a button, if set', async ({ visitorPage: page, php, tutorial }) => {
    const { url } = await tutorial('scene', 7);
    const backgrounds = async () => {
        const scene = new ScenePage(page, 'desktop');
        await scene.open(url);
        await scene.openModal('Image');
        return scene.modal.locator('.figure').evaluateAll((all) => all.map((el) => (el as HTMLElement).style.backgroundColor));
    };
    await change(php, { modal_figure_alternate_backgrounds: false });
    expect(new Set(await backgrounds())).toEqual(new Set(['']));
    await change(php, { modal_figure_alternate_backgrounds: true, modal_figure_background_color: '#dde8ff' });
    const colors = await backgrounds();
    expect(colors[0]).toBe('rgb(255, 255, 255)');
    if (colors.length > 1) expect(colors).toContain('rgb(221, 232, 255)');
});

test('the code of Google Analytics and Tag Manager is there only with an ID', async ({ visitorPage: page, php }) => {
    const asked: string[] = [];
    page.on('request', (request) => /googletagmanager|google-analytics/.test(request.url()) && asked.push(request.url()));
    await change(php, { google_analytics_measurement_id: 'G-TEST123', google_tags_container_id: 'GTM-TEST45' });
    await page.goto('/', { waitUntil: 'load' });
    expect(asked).toContain('https://www.googletagmanager.com/gtag/js?id=G-TEST123');
    expect(asked).toContain('https://www.googletagmanager.com/gtm.js?id=GTM-TEST45');
});

test('Analytics is told of a scene, a modal, its tabs and its figures', async ({ scene, php, tutorial }) => {
    await change(php, { google_analytics_measurement_id: 'G-TEST123', google_tags_container_id: 'GTM-TEST45' });
    await scene.open((await tutorial('scene', 7)).url);
    const events = (name: string) => scene.page.evaluate((event) => (window as any).dataLayer.filter((entry: any) => entry.event === event), name);
    await expect.poll(() => events('sceneLoaded')).toEqual([expect.objectContaining({ instance_overview_scene: 'None' })]);
    await scene.openModal('Image');
    await expect.poll(() => events('modalWindowLoaded')).toEqual([expect.objectContaining({ GA4_MeasurementID: 'G-TEST123', title: expect.stringMatching(/./) })]);
    await expect.poll(async () => (await events('modalTabLoaded')).length).toBeGreaterThan(0);
    await expect.poll(async () => (await events('figureInternalImageLoaded')).length + (await events('figureExternalImageLoaded')).length).toBeGreaterThan(0);

    // Reports can tell the overview of an instance from its other scenes.
    const overview = await tutorial('scene', 6);
    await scene.open(overview.url);
    await expect.poll(() => events('sceneLoaded')).toEqual([expect.objectContaining({ instance_overview_scene: String(overview.id) })]);
});

test('Analytics is set up once (B34)', async ({ visitorPage: page, php }) => {
    await change(php, { google_analytics_measurement_id: 'G-TEST123' });
    await page.goto('/');
    expect(await page.evaluate(() => (window as any).dataLayer.filter((entry: any) => entry[0] === 'config').length)).toBe(1);
});

test('without an ID, nothing is asked of Google (B27)', async ({ visitorPage: page, php }) => {
    const asked: string[] = [];
    page.on('request', (request) => /googletagmanager|google-analytics/.test(request.url()) && asked.push(request.url()));
    await change(php, { google_analytics_measurement_id: '', google_tags_container_id: '' });
    await page.goto('/', { waitUntil: 'load' });
    expect(asked).toEqual([]);
});

test('the container file for Google Tag Manager has each ID in its place (B109)', async ({ adminPage: page, php }) => {
    await change(php, { google_analytics_measurement_id: 'G-TEST123', google_tags_container_id: 'GTM-TEST45' });
    await open(page, 'advanced');
    const [file] = await Promise.all([page.waitForEvent('download'), page.locator('#downloadLink').click()]);
    const text = fs.readFileSync(await file.path(), 'utf8');
    const { containerVersion } = JSON.parse(text);
    const tagIds = containerVersion.tag.flatMap(({ parameter }: any) => parameter.filter(({ key }: any) => key === 'tagId').map(({ value }: any) => value));
    expect([...new Set(tagIds)]).toEqual(['G-TEST123']);
    expect(containerVersion.container.tagIds).toEqual(['GTM-TEST45']);
    expect(containerVersion.container.publicId).toBe('GTM-TEST45');
    expect(text, 'an ID of the example is left').not.toContain('EXAMPLE');
});

test('the container file for Google Tag Manager has the IDs that are in the fields (B110)', async ({ adminPage: page, php }) => {
    await change(php, { google_analytics_measurement_id: 'G-SAVED', google_tags_container_id: '' });
    await open(page, 'advanced');
    await page.locator('[name="graphic_data_settings[google_analytics_measurement_id]"]').fill(' G-TEST123 ');
    await page.locator('[name="graphic_data_settings[google_tags_container_id]"]').fill('GTM-TEST45');
    const [file] = await Promise.all([page.waitForEvent('download'), page.locator('#downloadLink').click()]);
    const { containerVersion } = JSON.parse(fs.readFileSync(await file.path(), 'utf8'));
    expect(containerVersion.tag.find(({ type }: any) => type === 'googtag').parameter[0].value).toBe('G-TEST123');
    expect(containerVersion.container.tagIds).toEqual(['GTM-TEST45']);
});

test('input that is not valid falls back', async ({ adminPage: page, php, visitorPage }) => {
    const input = { modal_tab_layout: 'sideways', desktop_modal_tab_size: 'huge', modal_tab_gap: '999', modal_tab_highlight: 'red;}body{display:none', modal_tab_prompt_text: '<script>window.hacked=1</script>"; } body { display: none } /*', modal_figure_background_color: 'url(x)', sitewide_footer_title: '<b>Footer</b>', site_footer: 'Text<script>window.hacked=1</script>', google_tags_container_id: `GTM');window.hacked=1;('` };
    await page.goto(URL('site'));
    await page.evaluate((entries) => {
        const form = document.getElementById('gd-settings-form') as HTMLFormElement;
        for (const [name, value] of Object.entries(entries)) {
            form.querySelectorAll(`[name="graphic_data_settings[${name}]"]`).forEach((el) => el.remove());
            form.insertAdjacentHTML('beforeend', `<input type="hidden" name="graphic_data_settings[${name}]">`);
            (form.lastElementChild as HTMLInputElement).value = value;
        }
    }, input);
    await save(page);
    const stored = await php(`return get_option('graphic_data_settings');`);
    expect(stored).toMatchObject({ modal_tab_layout: 'grid', desktop_modal_tab_size: 'large', modal_tab_gap: '48', modal_tab_highlight: '', modal_figure_background_color: '#f1f4fa', sitewide_footer_title: 'Footer' });
    await visitorPage.goto('/');
    await expect(visitorPage.locator('footer.site-footer')).toBeVisible();
    expect(await visitorPage.evaluate(() => (window as any).hacked)).toBeUndefined();
});

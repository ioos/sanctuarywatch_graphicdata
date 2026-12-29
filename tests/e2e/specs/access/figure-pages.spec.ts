import type { Page } from '@playwright/test';
import { test, expect } from '../../fixtures/playground';
import { isRefused, signIn, type Who } from '../../fixtures/actions';
import { FigureForm, standalonePages } from '../../fixtures/figure-form';

/**
 * A figure's own pages are on the site's own address, so a script in one could
 * do what the person looking at it may do. Only the server writes them, from
 * the saved fields (ACC-10).
 */

type Php = (code: string) => Promise<any>;

/** A published figure that the person may edit, with its pages just written. */
const editable = (php: Php, who: Who, type = 'Internal'): Promise<number> => php(`
    $user = get_user_by('login', '${who}');
    foreach (get_posts(array('post_type' => 'figure', 'numberposts' => -1, 'meta_key' => 'figure_path', 'meta_value' => '${type}')) as $post) {
        if ('published' !== get_post_meta($post->ID, 'figure_published', true) || !user_can($user, 'edit_post', $post->ID)) continue;
        wp_update_post(array('ID' => $post->ID));
        return $post->ID;
    }
    throw new Exception('They may not edit any.');`);
/** Every web page in a figure's folder, with what it holds. */
const pages = (php: Php, id: number): Promise<Record<string, string>> => php(`
    clearstatcache();
    $pages = array();
    foreach (glob(WP_CONTENT_DIR . '/data/figure_${id}/*') as $file) if (preg_match('/\\.x?html?$/i', $file)) $pages[basename($file)] = md5_file($file);
    return (object) $pages;`);

for (const who of ['author', 'editor', 'admin'] as const) {
    test(`${who}: a page for a figure can't be sent, replaced or deleted`, async ({ site, php }) => {
        const id = await editable(php, who);
        const before = await pages(php, id);
        expect(Object.keys(before).sort()).toEqual([`figure-${id}.html`, `figure-${id}_figure_only.html`]);
        await php(`foreach (array('uploaded_path_csv' => 'sent.html', 'uploaded_path_json' => 'data.json', 'uploaded_file' => 'data.csv') as $key => $value) update_post_meta(${id}, $key, $value); return null;`);

        const person = await signIn(site, who);
        const nonce = await person.nonce('save_figure_fields');
        const html = '<script>alert(1)</script>';
        const upload = (name: string) =>
            person.request.post('/wp-admin/admin-ajax.php', {
                multipart: { action: 'custom_file_upload', figure_nonce: nonce, post_id: String(id), uploaded_file: { name, mimeType: 'text/html', buffer: Buffer.from(html) } },
            });
        for (const name of [`figure-${id}.html`, `figure-${id}_figure_only.html`, 'other.html', 'other.HTML', 'other.htm', 'other.xhtml', 'other.csv.html']) {
            expect.soft(await isRefused(await upload(name)), name).toBe(true);
        }
        // A JSON file is named after the figure's CSV file.
        await upload('sent.json');
        expect.soft(await pages(php, id), 'uploading').toEqual(before);

        for (const name of Object.keys(before)) {
            const response = await person.request.post('/wp-admin/admin-ajax.php', { form: { action: 'custom_file_delete', figure_nonce: nonce, post_id: String(id), file_name: name } });
            expect.soft(await isRefused(response), `deleting ${name}`).toBe(true);
        }
        expect.soft(await pages(php, id), 'deleting').toEqual(before);
        expect.soft(await php(`return get_post_meta(${id}, 'uploaded_file', true);`), 'the data of the figure').toBe('data.csv');

        // How the Content Transfer page used to send them, also for a figure that waits for its pages.
        await php(`update_option('graphic_data_figure_html_queue', array(${id})); return null;`);
        await person.request.post('/wp-admin/admin-ajax.php', {
            multipart: { action: 'graphic_data_transfer_html_save', _ajax_nonce: await person.nonce('graphic_data_content_transfer'), figure: String(id), full_html: { name: 'a.html', mimeType: 'text/html', buffer: Buffer.from(html) }, figure_only_html: { name: 'b.html', mimeType: 'text/html', buffer: Buffer.from(html) } },
        });
        expect.soft(await pages(php, id), 'Content Transfer').toEqual(before);
        await person.request.dispose();
    });
}

/** What would run, wherever it ends up: in text, an attribute, a script or an address. */
const RUN = "window.top.ran=(window.top.ran||[]).concat('%s')";
const attack = (field: string) => {
    const run = RUN.replace('%s', field);
    return `"'><img src=x onerror="${run}"></script></title></style><script>${run}</script><!--<script>`;
};
const address = (field: string) => `javascript:${RUN.replace('%s', field)}`;

test('a script in any field of a figure is not run on its pages', async ({ php, visitorPage: page, allowConsoleErrors }) => {
    // Pictures and data that aren't there.
    allowConsoleErrors([/Failed to load resource/i, /cannot load javascript:/, /The table could not be loaded/]);
    const text = Object.fromEntries(['figure_title', 'figure_title_alignment', 'figure_title_bold', 'figure_caption_short', 'figure_caption_long', 'figure_external_alt'].map((field) => [field, attack(field)]));
    const info = (kind: string, url: string) => ({ [`figure_${kind}_link_url`]: url, [`figure_${kind}_link_text`]: attack(`${kind} text`) });
    const chart = {
        data: [{ type: 'bar', x: [attack('x'), 'b'], y: [1, 2], name: attack('trace') }],
        layout: { title: { text: attack('chart title') }, xaxis: { title: { text: attack('axis') } }, showlegend: true },
        config: {},
    };
    const figures: Record<string, Record<string, unknown>> = {
        Internal: { figure_path: 'Internal', figure_image: attack('image'), figure_internal_url_checkbox: 'yes', figure_internal_url: address('image link') },
        External: { figure_path: 'External', figure_external_url: address('image') },
        chart: { figure_path: 'Interactive', figure_interactive_args_rendered: JSON.stringify(chart), figure_interactive_arguments: JSON.stringify([['graphType', attack('settings')]]) },
        table: { figure_path: 'Interactive', figure_interactive_args_rendered: JSON.stringify({ type: 'tabulator', columns: [{ title: attack('column'), field: 'a' }], dataUrl: address('data') }) },
        'another type': { figure_path: attack('type') },
    };
    for (const condensed of [false, true]) {
        for (const [kind, fields] of Object.entries(figures)) {
            // Stored as it is, past the checks and cleaning of the edit screen.
            const all = { figure_published: 'published', ...text, figure_science_info: info('science', address('source')), figure_data_info: info('data', attack('data')), ...fields };
            const id = await php(`
                update_option('graphic_data_settings', array('condense_figure_resource_links' => ${condensed}) + (array) get_option('graphic_data_settings', array()));
                $id = wp_insert_post(array('post_type' => 'figure', 'post_status' => 'publish', 'post_title' => 'Attack'));
                foreach (json_decode(base64_decode('${Buffer.from(JSON.stringify(all)).toString('base64')}'), true) as $key => $value) update_post_meta($id, $key, wp_slash($value));
                wp_update_post(array('ID' => $id));
                return $id;`);
            if (kind === 'another type') {
                expect(Object.keys(await pages(php, id)), kind).toEqual([]);
                continue;
            }
            for (const url of Object.values(standalonePages(id))) {
                await page.goto(url);
                await expect(page.locator('.figureTitle'), `${kind}: the title is shown as text`).toHaveText(attack('figure_title'));
                if (kind === 'chart') await expect(page.locator('.js-plotly-plot .main-svg').first()).toBeVisible();
                if (kind === 'table') await expect(page.locator('.figure-content-wrapper .figure-error')).toBeVisible();
                await expect(page.locator('.figure-long-caption-container')).toHaveCount(url.includes('_only') ? 0 : 1);
                await page.locator('details').evaluateAll((all) => all.forEach((el) => el.setAttribute('open', '')));
                await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve))));
                expect.soft(await page.evaluate(() => (window as any).ran ?? []), `${kind}: ${url}`).toEqual([]);
                expect.soft(await page.locator('a').evaluateAll((all) => (all as HTMLAnchorElement[]).filter(({ protocol }) => protocol === 'javascript:').map(({ outerHTML }) => outerHTML)), `${kind}: ${url}`).toEqual([]);
                expect.soft(await page.locator('main [onerror]').count(), `${kind}: ${url}`).toBe(0);
            }
        }
    }
});

test('the test for scripts notices one that runs', async ({ php, visitorPage: page }) => {
    // Code figures run code, which only administrators can enter.
    const id = await php(`
        $id = wp_insert_post(array('post_type' => 'figure', 'post_status' => 'publish', 'post_title' => 'Code'));
        foreach (array('figure_published' => 'published', 'figure_path' => 'Code', 'figure_title' => 'Code', 'figure_code' => '<p id="made"></p><script>' . base64_decode('${Buffer.from(RUN.replace('%s', 'code')).toString('base64')}') . '</script>') as $key => $value) update_post_meta($id, $key, wp_slash($value));
        wp_update_post(array('ID' => $id));
        return $id;`);
    for (const url of Object.values(standalonePages(id))) {
        await page.goto(url);
        await expect.poll(() => page.evaluate(() => (window as any).ran)).toEqual(['code']);
    }
});

test('an Author sees a change on the pages at once, but not one that was refused', async ({ authorPage, visitorPage, php }) => {
    const id = await editable(php, 'author', 'External');
    const shown = async (page: Page) => {
        const titles = [];
        for (const url of Object.values(standalonePages(id))) {
            await page.goto(url);
            titles.push(await page.locator('.figureTitle').innerText());
        }
        return titles;
    };
    const form = new FigureForm(authorPage);
    await form.open(`/wp-admin/post.php?post=${id}&action=edit`);
    await form.set('figure_title', 'Changed by an Author');
    expect((await form.save()).errors).toEqual([]);
    expect(await shown(visitorPage)).toEqual(['Changed by an Author', 'Changed by an Author']);

    // A picture needs a description.
    await form.set('figure_title', 'Not saved');
    await form.set('figure_external_alt', '');
    expect((await form.save()).errors.length).toBeGreaterThan(0);
    expect(await php(`return get_post_meta(${id}, 'figure_title', true);`)).toBe('Changed by an Author');
    expect(await shown(visitorPage)).toEqual(['Changed by an Author', 'Changed by an Author']);
});

test('only a figure that visitors can see has pages', async ({ php }) => {
    const id = await editable(php, 'admin');
    const both = [`figure-${id}.html`, `figure-${id}_figure_only.html`];
    const after = async (change: string) => {
        await php(`${change} return null;`);
        return Object.keys(await pages(php, id)).sort();
    };
    for (const status of ['draft', 'pending', 'private']) {
        expect(await after(`wp_update_post(array('ID' => ${id}, 'post_status' => '${status}'));`), status).toEqual([]);
        expect(await after(`wp_update_post(array('ID' => ${id}, 'post_status' => 'publish'));`), `${status}, then published`).toEqual(both);
    }
});

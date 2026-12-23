import { test, expect, startPlayground, loginAsAdmin, PlaygroundSite } from '../../fixtures/playground';
import type { Browser } from '@playwright/test';

/**
 * Content Transfer: updating existing content, and validation.
 *
 *   1. Instances exported as spreadsheets, edited and imported into the same
 *      site update what was exported and change nothing else; undo puts the
 *      site back exactly.
 *   2. New data for an Interactive figure redraws its chart, keeps the old
 *      data file, and is undone.
 *   3. Every validation check finds its problem (and the tutorial content
 *      has none).
 *   4. New items with errors are held, updates with errors are not made, and
 *      an import cannot be undone before a later one that updated its content.
 *   5. existing_id: another site's ID is ignored; bad and repeated IDs stop
 *      the import.
 *   6. A package updates by slug on another site, and the same package again
 *      updates rather than copies.
 */

test.describe.configure({ mode: 'serial' });

let site: PlaygroundSite;

test.beforeAll(async () => {
    test.setTimeout(400_000);
    site = await startPlayground();
    await php(PHP_SETUP_INSTANCES + `echo wp_json_encode(true);`);
});

test.afterAll(async () => {
    await site?.close();
});

async function php(code: string): Promise<any> {
    const response = await site.playground.run({
        code: `<?php require '/wordpress/wp-load.php'; require_once ABSPATH . 'wp-admin/includes/admin.php'; wp_set_current_user(1); ${code}`,
    });
    try {
        return JSON.parse(response.text);
    } catch {
        throw new Error(`PHP did not return JSON:\n${response.text.slice(0, 3000)}`);
    }
}

// The tutorial posts: helpers shared by the PHP below.
const PHP_SETUP_INSTANCES = `
$gd_instances = get_posts(array('post_type' => 'instance', 'numberposts' => -1, 'fields' => 'ids', 'meta_query' => array(array('key' => 'graphic_data_placeholder_id', 'compare' => 'NOT EXISTS'))));
`;

/** PHP helpers: run an import from a zip, read and edit spreadsheets. */
const HELPERS = PHP_SETUP_INSTANCES + `
function gd_import($path, $choose = null) {
    $token = Graphic_Data_Transfer_Importer::create_job(filesize($path));
    $importer = Graphic_Data_Transfer_Importer::load($token);
    $importer->append_chunk($path, 0);
    $plan = $importer->check();
    if (is_wp_error($plan)) { $importer->cancel(); $data = $plan->get_error_data(); return array('error' => $plan->get_error_message(), 'errors' => $data['errors'] ?? array()); }
    if (null === $choose) { $importer->cancel(); return array('plan' => $plan); }
    $choices = $choose($plan);
    for ($i = 0; $i < 500; $i++) {
        $importer = Graphic_Data_Transfer_Importer::load($token);
        $step = $importer->run_step(0 === $i ? $choices : null);
        if (is_wp_error($step)) { return array('plan' => $plan, 'error' => $step->get_error_message()); }
        if ($step['done']) { return array('plan' => $plan, 'report' => $step['report']); }
    }
}
function gd_update_all($plan) {
    return array('update' => wp_list_pluck(array_filter($plan['items'], function ($i) { return $i['updates']; }), 'id'), 'terms' => wp_list_pluck($plan['term_items'], 'id'));
}
function gd_package($selection, $path) { $e = new Graphic_Data_Transfer_Exporter($selection); $r = $e->write_zip($path); if (is_wp_error($r)) { die($r->get_error_message()); } }
function gd_instances_selection($ids) { return array('scope' => 'instances', 'instance_ids' => $ids, 'include_pages' => true, 'include_about' => false); }
function gd_edit_package($path, $change) {
    $zip = new ZipArchive(); $zip->open($path);
    $manifest = json_decode($zip->getFromName('manifest.json'), true); $content = json_decode($zip->getFromName('content.json'), true);
    $change($content, $manifest);
    $json = wp_json_encode($content); $manifest['checksums']['content.json'] = hash('sha256', $json);
    $zip->addFromString('content.json', $json); $zip->addFromString('manifest.json', wp_json_encode($manifest)); $zip->close();
}
function gd_read_tsv($data) {
    $h = fopen('php://temp', 'r+'); fwrite($h, preg_replace('/^\\xEF\\xBB\\xBF/', '', $data)); rewind($h); $t = array();
    while (false !== ($c = fgetcsv($h, 0, "\\t", '"', ''))) { $t[] = $c; } return $t;
}
/** Change rows of a TSV as associative arrays; unset keys drop the column. */
function gd_edit_tsv($path, $file, $change) {
    $zip = new ZipArchive(); $zip->open($path); $t = gd_read_tsv($zip->getFromName($file)); $header = array_shift($t);
    $rows = array_map(function ($r) use ($header) { return array_combine($header, array_pad($r, count($header), '')); }, $t);
    $rows = array_values($change($rows)); $out = array($rows ? array_keys($rows[0]) : $header);
    foreach ($rows as $r) { $out[] = array_values($r); }
    $zip->addFromString($file, Graphic_Data_Transfer_Tsv::to_tsv($out)); $zip->close();
}
function gd_sheets($ids, $path) { $e = new Graphic_Data_Transfer_Tsv_Exporter(new Graphic_Data_Transfer_Exporter(gd_instances_selection($ids))); $r = $e->write_zip($path); if (is_wp_error($r)) { die($r->get_error_message()); } }
/** Everything stored for the Graphic Data posts, terms and files. */
function gd_state() {
    $out = array();
    foreach (array('instance', 'scene', 'modal', 'figure', 'page', 'about', 'attachment') as $type) {
        foreach (get_posts(array('post_type' => $type, 'post_status' => 'any', 'numberposts' => -1, 'orderby' => 'ID', 'order' => 'ASC')) as $p) {
            $item = array('title' => $p->post_title, 'slug' => $p->post_name, 'content' => $p->post_content, 'excerpt' => $p->post_excerpt, 'status' => $p->post_status, 'author' => $p->post_author, 'date' => $p->post_date, 'order' => $p->menu_order);
            foreach (get_post_meta($p->ID) as $k => $v) { if (0 !== strpos($k, '_') && !in_array($k, array('uploaded_path_html', 'uploaded_html_file', 'figure_iframe_code'), true)) { $item['meta:' . $k] = maybe_unserialize($v[0]); } }
            ksort($item); $out[$type . ':' . $p->ID] = $item;
        }
    }
    foreach (get_terms(array('taxonomy' => 'instance_type', 'hide_empty' => false)) as $t) { $out['term:' . $t->term_id] = array('name' => $t->name, 'slug' => $t->slug, 'description' => $t->description, 'order' => get_term_meta($t->term_id, 'instance_order', true)); }
    return $out;
}
`;

/** Fields that differ between two states, as "type:id field". */
function diff(before: any, after: any): string[] {
    const out: string[] = [];
    for (const key of new Set([...Object.keys(before), ...Object.keys(after)])) {
        if (!before[key] || !after[key]) {
            out.push(`${key} ${before[key] ? 'removed' : 'added'}`);
            continue;
        }
        for (const field of new Set([...Object.keys(before[key]), ...Object.keys(after[key])])) {
            if (JSON.stringify(before[key][field]) !== JSON.stringify(after[key][field])) out.push(`${key} ${field}`);
        }
    }
    return out.sort();
}

async function openTransfer(browser: Browser) {
    const context = await browser.newContext({ baseURL: site.serverUrl });
    const page = await context.newPage();
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('dialog', (dialog) => dialog.accept());
    await loginAsAdmin(page, site.serverUrl);
    await page.goto('/wp-admin/admin.php?page=graphic-data-content-transfer');
    return { page, errors, output: page.locator('#graphic-data-transfer-import-output'), close: () => context.close() };
}

async function importFile(browser: Browser, path: string, review: (o: any) => Promise<void>) {
    const data: string = await php(`echo wp_json_encode(base64_encode(file_get_contents('${path}')));`);
    const { page, errors, output, close } = await openTransfer(browser);
    await page.setInputFiles('#graphic-data-transfer-import-file', { name: 'import.zip', mimeType: 'application/zip', buffer: Buffer.from(data, 'base64') });
    await page.click('#graphic-data-transfer-import-check');
    await output.locator('button.button-primary, .notice-error').first().waitFor({ timeout: 120_000 });
    await review(output);
    await output.locator('button.button-primary').click();
    await output.locator('.notice-success').first().waitFor({ timeout: 300_000 });
    // Building many figures takes as long as the computer needs, so this gives
    // up when it stops getting further rather than after a fixed time.
    const built = output.getByText(/Standalone HTML built for \d+ Figures?\./);
    const progress = () => page.locator('#graphic-data-transfer-import-progress').evaluate((bar: HTMLProgressElement) => `${bar.value} of ${bar.max}`);
    let last = await progress();
    for (let changed = Date.now(); !(await built.isVisible()); await page.waitForTimeout(500)) {
        const now = await progress();
        if (now !== last) changed = Date.now();
        last = now;
        if (Date.now() - changed > 120_000) throw new Error(`Building the standalone HTML stopped at ${now}.`);
    }
    await expect(output.getByText(/could not be built/)).toHaveCount(0);
    const text = await output.innerText();
    expect(errors).toEqual([]);
    await close();
    return text;
}

async function undoLatest(browser: Browser) {
    const { page, close } = await openTransfer(browser);
    const button = page.locator('.graphic-data-content-transfer__undo').first();
    const reload = page.waitForEvent('load', { timeout: 120_000 });
    await button.click();
    await reload;
    await close();
}

test('edited spreadsheets update what they were exported from, and undo restores it', async ({ browser }) => {
    test.setTimeout(1_200_000);
    const before = await php(HELPERS + `echo wp_json_encode(gd_state());`);
    // Change one caption and one Instance Type, and drop a column.
    const figure: number = await php(
        HELPERS +
            `gd_sheets($gd_instances, '/tmp/sheets.zip'); $id = 0;
            gd_edit_tsv('/tmp/sheets.zip', 'figures.tsv', function ($rows) use (&$id) {
                foreach ($rows as $i => $r) { if (!$id && 'Interactive' === $r['figure_path']) { $id = (int) $r['existing_id']; $rows[$i]['figure_caption_short'] = 'Edited in a spreadsheet'; } unset($rows[$i]['figure_caption_long'], $rows[$i]['figure_published'], $rows[$i]['location']); }
                return $rows;
            });
            gd_edit_tsv('/tmp/sheets.zip', 'instance_types.tsv', function ($rows) { $rows[0]['description'] = 'Edited type'; return $rows; });
            echo wp_json_encode($id);`,
    );
    const text = await importFile(browser, '/tmp/sheets.zip', async (output) => {
        await expect(output.locator('#graphic-data-transfer-existing')).toBeVisible();
        await output.getByLabel('Update the existing items').check();
    });
    expect(text).toMatch(/0 items created, \d+ updated/);

    const after = await php(HELPERS + `echo wp_json_encode(gd_state());`);
    // Nothing else changes: cells that were not edited keep the stored value exactly.
    const raw = diff(before, after);
    expect(raw).toEqual([`figure:${figure} meta:figure_caption_short`, raw.find((entry) => /^term:\d+ description$/.test(entry))].sort());
    expect(after[`figure:${figure}`]['meta:figure_caption_short']).toBe('Edited in a spreadsheet');

    const revisions = await php(`echo wp_json_encode(array_values(array_map(function ($r) { return get_post_meta($r->ID, 'figure_caption_short', true); }, wp_get_post_revisions(${figure}))));`);
    expect(revisions[0]).toBe('Edited in a spreadsheet');
    expect(revisions[1]).toBe(before[`figure:${figure}`]['meta:figure_caption_short']);

    await undoLatest(browser);
    const undone = await php(HELPERS + `echo wp_json_encode(gd_state());`);
    expect(diff(before, undone)).toEqual([]);
    expect(await php(`global $wpdb; echo wp_json_encode((int) $wpdb->get_var("SELECT COUNT(*) FROM $wpdb->options WHERE option_name LIKE 'graphic_data_transfer_backup_%'"));`)).toBe(0);
});

test('new data for a figure redraws its chart and keeps the old file', async ({ browser }) => {
    test.setTimeout(1_200_000);
    const info = await php(
        HELPERS +
            `$fig = 0; foreach (get_posts(array('post_type' => 'figure', 'numberposts' => -1)) as $p) { if (false !== strpos((string) get_post_meta($p->ID, 'figure_interactive_arguments', true), 'Plotly line graph')) { $fig = $p->ID; break; } }
            gd_sheets(array((int) get_post_meta($fig, 'location', true)), '/tmp/data.zip');
            $csv = file_get_contents(get_post_meta($fig, 'uploaded_path_csv', true)); $new = preg_replace('/\\n(\\d+),[\\d.]+,/', "\\n$1,77.25,", $csv, 1);
            $zip = new ZipArchive(); $zip->open('/tmp/data.zip'); $zip->addFromString('data/' . basename(get_post_meta($fig, 'uploaded_path_csv', true)), $new); $zip->close();
            foreach (array('instances.tsv', 'scenes.tsv', 'modals.tsv') as $f) { gd_edit_tsv('/tmp/data.zip', $f, function ($rows) { return array(); }); }
            gd_edit_tsv('/tmp/data.zip', 'figures.tsv', function ($rows) use ($fig) { $rows = array_filter($rows, function ($r) use ($fig) { return $fig === (int) $r['existing_id']; }); return array_map(function ($r) use ($fig) { return array('existing_id' => $r['existing_id'], 'figure_upload_file' => 'data/' . basename(get_post_meta($fig, 'uploaded_path_csv', true))); }, $rows); });
            echo wp_json_encode(array('id' => $fig, 'path' => get_post_meta($fig, 'uploaded_path_json', true), 'hash' => md5_file(get_post_meta($fig, 'uploaded_path_json', true)), 'rendered' => get_post_meta($fig, 'figure_interactive_args_rendered', true), 'changed' => $new !== $csv));`,
    );
    expect(info.changed).toBe(true);
    const stem = info.path.split('/').pop().replace('.json', '');
    await importFile(browser, '/tmp/data.zip', async (output) => {
        await output.getByLabel('Update the existing items').check();
    });
    const read = () =>
        php(`$id = ${info.id}; echo wp_json_encode(array('path' => get_post_meta($id, 'uploaded_path_json', true), 'csv' => get_post_meta($id, 'uploaded_path_csv', true), 'file' => get_post_meta($id, 'uploaded_file', true), 'rendered' => get_post_meta($id, 'figure_interactive_args_rendered', true), 'old' => md5_file('${info.path}'), 'pending' => Graphic_Data_Figure_Html_Rebuild::needs_render($id), 'status' => get_post_meta($id, 'figure_published', true), 'html' => file_get_contents(get_post_meta($id, 'uploaded_path_html', true))));`);
    const after = await read();
    expect(after.path).toContain(`/${stem}-1.json`);
    expect(after.csv).toContain(`/${stem}-1.csv`);
    expect(after.file).toBe(`${stem}-1.csv`);
    expect(after.old).toBe(info.hash);
    expect(after.pending).toBe(false);
    expect(after.status).toBe('published');
    expect(after.rendered).not.toBe(info.rendered);
    expect(after.rendered).toContain('77.25');
    expect(after.html).toContain('77.25');

    await undoLatest(browser);
    const undone = await read();
    expect(undone.path).toBe(info.path);
    expect(undone.rendered).toBe(info.rendered);
});

test('every validation check finds its problem', async () => {
    const result = await php(
        `$png = function ($w, $h) { $f = "/tmp/t-$w-$h.png"; $i = imagecreatetruecolor($w, $h); imagepng($i, $f); return $f; };
        file_put_contents('/tmp/bad.svg', '<svg xmlns="http://www.w3.org/2000/svg"><g id="other"/></svg>');
        $files = array('ok' => $png(500, 400), 'ratio' => $png(500, 500), 'small' => $png(200, 160), 'big' => $png(1250, 1000), 'svg' => '/tmp/bad.svg', 'gone' => '/tmp/none.png');
        $linked = array('modal_scene' => 1); 
        $v = new Graphic_Data_Transfer_Validator(function ($u) use ($files) { return array($files[$u] ?? '', 0, 0); }, function ($v, $t, $k) { $m = array('scene' => array('scene_location' => '1', 'scene_toc_style' => 'accordion', 'scene_section_number' => '2'), 'modal' => array('modal_scene' => '2', 'modal_tab_number' => '1')); return $m[$t][$k] ?? ''; });
        $i = array('instance_short_title' => 'a', 'instance_slug' => 'a', 'instance_overview_scene' => '1', 'instance_tile' => 'ok');
        $s = array('scene_location' => '1', 'scene_infographic' => 'svg', 'scene_toc_style' => 'list');
        $m = array('modal_location' => '1', 'modal_scene' => '2', 'modal_icons' => 'x', 'icon_toc_section' => '1', 'icon_function' => 'Modal', 'modal_tab_number' => '1', 'modal_tab_title1' => 'T');
        $f = array('location' => '1', 'figure_scene' => '2', 'figure_modal' => '3', 'figure_tab' => '1', 'figure_path' => 'Code');
        $cases = array(
            array('about', 'A', array('centralAbout' => array('aboutMain' => '')), '"Central content: main"'),
            array('about', 'A', array('centralAbout' => array('aboutMain' => 'x'), 'numberAboutBoxes' => '1'), 'In About Box 1'),
            array('instance', '', $i, 'no instance title'), array('instance', 'I', array('instance_short_title' => '') + $i, 'short title'), array('instance', 'I', array('instance_slug' => '') + $i, 'URL component'),
            array('instance', 'I', array('instance_overview_scene' => '') + $i, 'W:No overview scene'), array('instance', 'I', array('instance_tile' => '') + $i, 'W:No tile image'),
            array('instance', 'I', array('instance_tile' => 'gone') + $i, 'does not exist'), array('instance', 'I', array('instance_tile' => 'svg') + $i, 'SVG format'), array('instance', 'I', array('instance_tile' => 'ratio') + $i, 'aspect ratio'), array('instance', 'I', array('instance_tile' => 'small') + $i, 'too small'), array('instance', 'I', array('instance_tile' => 'big') + $i, 'too big'),
            array('instance', 'I', $i + array('instance_legacy_content' => 'yes'), 'Legacy content URL field cannot be left blank'), array('instance', 'I', $i + array('instance_legacy_content' => 'yes', 'instance_legacy_content_url' => 'nope'), 'Legacy content URL is not a valid address'),
            array('instance', 'I', $i + array('instance_footer_columns' => '1'), 'Footer column 1'),
            array('scene', '', $s, 'no scene title'), array('scene', 'S', array('scene_infographic' => '') + $s, 'Infographic field cannot'), array('scene', 'S', array('scene_infographic' => 'zzz') + $s, 'does not appear to reference'), array('scene', 'S', $s, 'Infographic: '),
            array('scene', 'S', array('scene_toc_style' => 'accordion') + $s, 'must be greater than 0'), array('scene', 'S', array('scene_toc_style' => 'accordion', 'scene_section_number' => '1') + $s, 'section title 1'),
            array('scene', 'S', $s + array('scene_info_entries' => '1'), 'Scene Info Link 1 is blank'), array('scene', 'S', $s + array('scene_info_entries' => '1', 'scene_info1' => array('scene_info_text1' => 'x')), 'Error in Scene Info Link 1'), array('scene', 'S', $s + array('scene_photo_entries' => '1', 'scene_photo1' => array('scene_photo_text1' => 'x')), 'Error in Scene Photo Link 1'), array('scene', 'S', $s + array('scene_info_entries' => '1', 'scene_info1' => array('scene_info_text1' => 'x', 'scene_info_url1' => 'nope')), 'Scene Info Link 1 is not a valid'),
            array('modal', '', $m, 'no modal title'), array('modal', 'Extraordinarilylong', $m, 'W:longer than 14'), array('modal', str_repeat('abc ', 20), $m, 'W:exceeds the 70'), array('modal', 'M', array('modal_icons' => '') + $m, 'Icons field'), array('modal', 'M', array('icon_toc_section' => '') + $m, 'Icon Section'), array('modal', 'M', array('modal_location' => '9') + $m, 'W:Scene does not belong'),
            array('modal', 'M', array('icon_function' => '') + $m, 'Icon Function'), array('modal', 'M', array('icon_function' => 'External URL') + $m, 'External URL field is blank'), array('modal', 'M', array('icon_function' => 'External URL', 'icon_external_url' => 'nope') + $m, 'External URL is not a valid'), array('modal', 'M', array('modal_tab_number' => '0') + $m, 'at least one modal tab'), array('modal', 'M', array('modal_tab_title1' => '') + $m, 'Tab Title 1'), array('modal', 'M', array('icon_function' => 'Scene') + $m, 'Scene Out'), array('modal', 'M', array('icon_function' => 'Page') + $m, 'Page Out'),
            array('modal', 'M', $m + array('modal_info_entries' => '1'), 'Modal Info Link 1 is blank'), array('modal', 'M', $m + array('modal_photo_entries' => '1', 'modal_photo1' => array('modal_photo_text1' => 'x')), 'Error in Modal Photo Link 1'), array('modal', 'M', $m + array('modal_info_entries' => '1', 'modal_info1' => array('modal_info_text1' => 'x', 'modal_info_url1' => 'nope')), 'Modal Info Link 1 is not a valid'),
            array('figure', '', $f, 'no figure title'), array('figure', 'F', array('figure_tab' => '') + $f, 'Tab field'), array('figure', 'F', array('figure_tab' => '3') + $f, 'W:no tab 3'), array('figure', 'F', array('location' => '9') + $f, 'W:Scene does not belong'), array('figure', 'F', array('figure_scene' => '9') + $f, 'W:Modal does not belong'),
            array('figure', 'F', array('figure_path' => 'Internal') + $f, 'Figure image'), array('figure', 'F', array('figure_path' => 'External', 'figure_external_alt' => 'x') + $f, 'External URL field cannot'), array('figure', 'F', array('figure_path' => 'External', 'figure_external_alt' => 'x', 'figure_external_url' => 'nope') + $f, 'External URL is not a valid'), array('figure', 'F', array('figure_path' => 'External', 'figure_external_url' => 'https://example.org/a.png') + $f, 'Alt text'),
            array('figure', 'F', $f + array('figure_science_info' => array('figure_science_link_text' => 'x')), 'blank for the Monitoring program'), array('figure', 'F', $f + array('figure_data_info' => array('figure_data_link_text' => 'x', 'figure_data_link_url' => 'nope')), 'Data link is not a valid'),
        );
        $wrong = array();
        foreach ($cases as $c) {
            list($type, $title, $meta, $want) = $c; $r = $v->validate($type, $title, $meta);
            $warning = 0 === strpos($want, 'W:'); $list = $warning ? $r['warnings'] : $r['errors']; $want = $warning ? substr($want, 2) : $want;
            // The infographic used for Scenes is itself invalid.
            $others = array_filter(array_merge($r['errors'], $r['warnings']), function ($e) use ($want) { return false === strpos($e, $want) && 0 !== strpos($e, 'Infographic: '); });
            if (!preg_grep('/' . preg_quote($want, '/') . '/', $list) || $others) { $wrong[] = array($want, $r['errors'], $r['warnings']); }
        }
        foreach (array(array('instance', $i), array('modal', $m), array('figure', $f)) as $c) { $r = $v->validate($c[0], 'Good', $c[1]); if ($r['errors'] || $r['warnings']) { $wrong[] = array('good ' . $c[0], $r); } }
        echo wp_json_encode(array('count' => count($cases), 'wrong' => $wrong));`,
    );
    expect(result.wrong).toEqual([]);
    expect(result.count).toBeGreaterThan(50);

    // The tutorial content passes, from a package.
    const plan = await php(HELPERS + `gd_package(gd_instances_selection($gd_instances), '/tmp/p.zip'); $r = gd_import('/tmp/p.zip'); echo wp_json_encode(array_values(array_filter($r['plan']['items'], function ($i) { return $i['new']['errors'] || $i['update']['errors']; })));`);
    expect(plan).toEqual([]);
});

test('errors hold new items and stop updates; later updates are undone first', async () => {
    const out = await php(
        HELPERS +
            `gd_package(gd_instances_selection(array($gd_instances[0])), '/tmp/e.zip');
            $ids = array();
            gd_edit_package('/tmp/e.zip', function (&$content, &$manifest) use (&$ids) {
                foreach ($content['posts'] as &$p) {
                    if ('modal' === $p['post_type'] && 'Modal' === ($p['meta']['icon_function'] ?? '') && empty($ids['modal'])) { $p['meta']['modal_tab_title1'] = ''; $ids['modal'] = $p['source_id']; }
                    elseif ('figure' === $p['post_type'] && empty($ids['figure'])) { $p['post_title'] = 'Updated title'; $ids['figure'] = $p['source_id']; }
                }
                unset($p);
                foreach ($content['posts'] as $p) { if ('scene' === $p['post_type']) { $new = $p; break; } }
                $new['source_id'] = 987654321; $new['post_name'] = 'brand-new'; $new['post_title'] = 'Brand new'; $new['meta']['scene_infographic'] = ''; $content['posts'][] = $new;
            });
            $before = gd_state();
            $r = gd_import('/tmp/e.zip', 'gd_update_all');
            $batch = $r['report']['batch_id'];
            $new = get_posts(array('post_type' => 'scene', 'name' => 'brand-new', 'numberposts' => 1));
            $out = array('ids' => $ids, 'invalid' => $r['report']['invalid'], 'title' => get_the_title($ids['figure']), 'tab' => get_post_meta($ids['modal'], 'modal_tab_title1', true), 'tab_before' => $before['modal:' . $ids['modal']]['meta:modal_tab_title1'], 'new_status' => get_post_meta($new[0]->ID, 'scene_published', true), 'wp_status' => $new[0]->post_status);
            $mid = gd_state();
            $r2 = gd_import('/tmp/e.zip', 'gd_update_all');
            $blocked = Graphic_Data_Transfer_Importer::undo($batch);
            $out['blocked'] = is_wp_error($blocked) ? $blocked->get_error_message() : 'not blocked';
            Graphic_Data_Transfer_Importer::undo($r2['report']['batch_id']);
            $out['mid'] = gd_state() == $mid;
            $u = Graphic_Data_Transfer_Importer::undo($batch);
            $out['undo'] = is_wp_error($u) ? $u->get_error_message() : 'ok';
            $now = gd_state(); $out['changed'] = array();
            foreach (array_keys($before + $now) as $k) { if (($before[$k] ?? null) != ($now[$k] ?? null)) { $out['changed'][] = $k; } }
            echo wp_json_encode($out);`,
    );
    expect(out.title).toBe('Updated title');
    expect(out.tab).toBe(out.tab_before);
    expect(out.new_status).toBe('draft');
    expect(out.wp_status).toBe('publish');
    expect(out.invalid.map((item: any) => [item.title, item.skipped]).sort()).toEqual([
        ['Brand new', false],
        ['Image', true],
    ]);
    expect(out.blocked).toContain('Undo that import first');
    expect(out.mid).toBe(true);
    expect(out.undo).toBe('ok');
    expect(out.changed).toEqual([]);
});

test('existing_id from another site is ignored; bad and repeated IDs stop the import', async () => {
    const out = await php(
        HELPERS +
            `$fig = get_posts(array('post_type' => 'figure', 'numberposts' => 1))[0];
            $make = function ($ids) { $zip = new ZipArchive(); $zip->open('/tmp/x.zip', ZipArchive::CREATE | ZipArchive::OVERWRITE); $rows = array(array('existing_id', 'post_title', 'post_name', 'figure_path', 'figure_code')); foreach ($ids as $n => $id) { $rows[] = array($id, 'Row ' . $n, 'row-' . $n . '-unique', 'Code', 'x'); } $zip->addFromString('figures.tsv', Graphic_Data_Transfer_Tsv::to_tsv($rows)); $zip->close(); return gd_import('/tmp/x.zip'); };
            $key = Graphic_Data_Transfer_Tsv::get_site_key();
            $act = function ($r) { return $r['plan']['items'][0]['action']; };
            echo wp_json_encode(array('other' => $act($make(array($fig->ID . '@elsewhere.example'))), 'own' => $act($make(array($fig->ID . '@' . $key))), 'plain' => $act($make(array((string) $fig->ID))), 'missing' => $make(array('99999999'))['errors'], 'bad' => $make(array('abc'))['errors'], 'twice' => $make(array((string) $fig->ID, $fig->ID . '@' . $key))['errors']));`,
    );
    expect(out.other).toBe('create');
    expect(out.own).toBe('copy');
    expect(out.plain).toBe('copy');
    expect(out.missing[0]).toContain('there is no Figure with the existing_id');
    expect(out.bad[0]).toContain('existing_id must be an ID');
    expect(out.twice[0]).toContain('already matches the same existing item');
});

test('a package from another site updates by slug, and only when chosen', async () => {
    const out = await php(
        HELPERS +
            `gd_package(gd_instances_selection(array($gd_instances[0])), '/tmp/o.zip');
            gd_edit_package('/tmp/o.zip', function (&$content, &$manifest) {
                // Another site, whose IDs mean nothing here.
                $manifest['source']['site_url'] = $manifest['source']['home_url'] = 'https://elsewhere.example';
                foreach ($content['posts'] as &$p) { if ('scene' === $p['post_type']) { $p['post_title'] .= ' (moved)'; } }
            });
            $count = function () { return array_map(function ($t) { return count(get_posts(array('post_type' => $t, 'post_status' => 'any', 'numberposts' => -1, 'fields' => 'ids'))); }, array('instance', 'scene', 'modal', 'figure', 'page')); };
            $before = $count(); $state = gd_state();
            $a = gd_import('/tmp/o.zip', 'gd_update_all');
            $matches = array_values(array_unique(wp_list_pluck($a['plan']['items'], 'match')));
            $out = array('matches' => $matches, 'same' => $before === $count(), 'invalid' => $a['report']['invalid'], 'broken' => array());
            foreach ($a['report']['updated'] as $u) { foreach (Graphic_Data_Transfer_Schema::get_post_references($u['type']) as $k => $t) { $v = get_post_meta($u['id'], $k, true); if (($state[$u['type'] . ':' . $u['id']]['meta:' . $k] ?? '') != $v) { $out['broken'][] = "$u[type] $u[id] $k=$v"; } } }
            $out['moved'] = count(array_filter(get_posts(array('post_type' => 'scene', 'numberposts' => -1)), function ($p) { return false !== strpos($p->post_title, '(moved)'); }));
            Graphic_Data_Transfer_Importer::undo($a['report']['batch_id']);
            $now = gd_state(); $out['changed'] = array(); foreach (array_keys($state + $now) as $k) { if (($state[$k] ?? null) != ($now[$k] ?? null)) { $out['changed'][] = $k; } }
            // Not chosen: copies, as before.
            $b = gd_import('/tmp/o.zip', function () { return array(); });
            $out['updated'] = count($b['report']['updated']); $out['copies'] = count($b['report']['copies']);
            Graphic_Data_Transfer_Importer::undo($b['report']['batch_id']);
            $out['restored'] = $before === $count();
            echo wp_json_encode($out);`,
    );
    expect(out.matches).toEqual(['slug']);
    expect(out.same).toBe(true);
    expect(out.invalid).toEqual([]);
    expect(out.broken).toEqual([]);
    expect(out.moved).toBeGreaterThan(0);
    expect(out.changed).toEqual([]);
    expect(out.updated).toBe(0);
    expect(out.copies).toBeGreaterThan(0);
    expect(out.restored).toBe(true);
});

test('a failed update is put back, and an Editor can update a single Figure', async () => {
    const out = await php(
        HELPERS +
            `gd_package(gd_instances_selection(array($gd_instances[0])), '/tmp/f.zip');
            gd_edit_package('/tmp/f.zip', function (&$content) { foreach ($content['posts'] as &$p) { $p['post_title'] .= ' X'; } });
            $before = gd_state();
            // Saving fails at the last Figure, after the rest has been updated.
            $figures = 0; $total = count(get_posts(array('post_type' => 'figure', 'numberposts' => -1, 'meta_key' => 'location', 'meta_value' => $gd_instances[0])));
            $stop = function ($empty, $p) use (&$figures, $total) { return 'figure' === $p['post_type'] && substr($p['post_title'], -2) === ' X' && ++$figures === $total ? true : $empty; };
            add_filter('wp_insert_post_empty_content', $stop, 10, 2);
            $r = gd_import('/tmp/f.zip', 'gd_update_all');
            remove_filter('wp_insert_post_empty_content', $stop, 10);
            $now = gd_state(); $changed = array(); foreach (array_keys($before + $now) as $k) { if (($before[$k] ?? null) != ($now[$k] ?? null)) { $changed[] = $k; } }
            $out = array('reached' => $figures, 'total' => $total, 'error' => $r['error'] ?? '', 'changed' => $changed);

            $fig = get_posts(array('post_type' => 'figure', 'numberposts' => 1))[0];
            gd_package(array('scope' => 'selected', 'post_ids' => array($fig->ID)), '/tmp/one.zip');
            gd_edit_package('/tmp/one.zip', function (&$content) { $content['posts'][0]['post_title'] = 'By an editor'; });
            $uid = wp_insert_user(array('user_login' => 'ed', 'user_pass' => 'x', 'role' => 'editor'));
            $run = function ($user, $file) {
                wp_set_current_user($user);
                $t = Graphic_Data_Transfer_Importer::create_job(filesize($file), !current_user_can('manage_options'));
                $i = Graphic_Data_Transfer_Importer::load($t); $i->append_chunk($file, 0); $plan = $i->check();
                if (is_wp_error($plan)) { return $plan->get_error_message(); }
                for ($n = 0; $n < 99; $n++) { $s = Graphic_Data_Transfer_Importer::load($t)->run_step($n ? null : gd_update_all($plan)); if (is_wp_error($s)) { return $s->get_error_message(); } if ($s['done']) { return array('can' => $plan['items'][0]['updates'], 'updated' => count($s['report']['updated']), 'author' => get_post($plan['items'][0]['id'])->post_author); } }
            };
            $out['author'] = $fig->post_author;
            $out['editor'] = $run($uid, '/tmp/one.zip'); $out['title'] = get_post($fig->ID)->post_title;
            $out['editor_many'] = $run($uid, '/tmp/f.zip');
            // Someone who cannot edit the Figure cannot update it, even by asking.
            $sub = wp_insert_user(array('user_login' => 'sub', 'user_pass' => 'x', 'role' => 'subscriber'));
            $out['subscriber'] = $run($sub, '/tmp/one.zip');
            echo wp_json_encode($out);`,
    );
    expect(out.reached).toBe(out.total);
    expect(out.error).toContain('everything it had updated was put back');
    expect(out.changed).toEqual([]);
    expect(out.editor).toEqual({ can: true, updated: 1, author: out.author });
    expect(out.title).toBe('By an editor');
    expect(out.editor_many).toContain('Editors can only import');
    expect(out.subscriber).toMatchObject({ can: false, updated: 0 });
});

import fs from 'node:fs';
import path from 'node:path';
import { test, expect } from '../../fixtures/playground';
import { ACTIONS } from '../../fixtures/action-list';

/**
 * Notices features without a test (TEST-PLAN.md, 4.5).
 *
 * coverage-map.json lists everything the plugin offers: form fields, settings,
 * REST routes, blocks, figure types, admin pages and so on. Each entry names
 * the spec that tests it, or the phase of the plan that will. When this test
 * fails, the plugin gained or lost something: test it and add it to the map,
 * or say there why it has no test. Actions are in fixtures/action-list.ts,
 * from which specs/access makes a test for each.
 */

const root = path.resolve(import.meta.dirname, '../..');
const map: Record<string, Record<string, string>> = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, 'coverage-map.json'), 'utf8'));

const COLLECT = `
    $ours = function ($callback) {
        try {
            if ($callback instanceof Closure || (is_string($callback) && function_exists($callback))) $made = new ReflectionFunction($callback);
            elseif (is_array($callback)) $made = new ReflectionClass($callback[0]);
            else return false;
        } catch (ReflectionException $e) { return false; }
        return false !== strpos((string) $made->getFileName(), 'graphic_data');
    };
    $found = array('actions' => array(), 'rest routes' => array(), 'blocks' => array(), 'admin pages' => array(), 'settings' => array(), 'figure types' => array());

    global $wp_filter;
    foreach ($wp_filter as $hook => $callbacks) {
        if (!preg_match('/^(wp_ajax_|admin_post_)(.+)$/', $hook, $match)) continue;
        foreach ($callbacks->callbacks as $list) foreach ($list as $entry) if ($ours($entry['function'])) $found['actions'][] = $match[2];
    }
    foreach (rest_get_server()->get_routes() as $route => $handlers) {
        if (preg_match('#^/graphic[-_]data/v\\\\d+/.#', $route)) $found['rest routes'][] = $route;
    }
    foreach (WP_Block_Type_Registry::get_instance()->get_all_registered() as $name => $block) {
        if (false !== strpos($name, 'graphic-data')) $found['blocks'][] = $name;
    }

    $fields = function ($list, $prefix = '') use (&$fields) {
        $ids = array();
        foreach ((array) $list as $field) {
            if (!is_array($field)) continue;
            $id = $prefix . (isset($field['id']) ? $field['id'] : '');
            if (isset($field['id']) && !in_array(isset($field['type']) ? $field['type'] : '', array('content', 'notice', 'fieldset'), true)) $ids[] = $id;
            if (!empty($field['fields'])) $ids = array_merge($ids, $fields($field['fields'], isset($field['id']) && 'fieldset' === $field['type'] ? $id . '.' : $prefix));
        }
        return $ids;
    };
    foreach (array('about', 'instance', 'scene', 'modal', 'figure') as $type) {
        foreach (get_declared_classes() as $class) {
            if (method_exists($class, 'create_' . $type . '_fields') && $ours(array($class, 'x'))) {
                $form = (new ReflectionClass($class))->newInstanceWithoutConstructor();
                $found[$type . ' fields'] = array_values(array_unique($fields($form->{'create_' . $type . '_fields'}(true))));
            }
        }
    }
    return $found;`;

test('everything the plugin offers has a test, or a plan for one', async ({ php, adminPage: page }) => {
    const found: Record<string, string[]> = await php(COLLECT);

    // From the screens themselves.
    const hrefs = await page.locator('#adminmenu a[href*="page="]').evaluateAll((all) => all.map((a) => a.getAttribute('href')!));
    found['admin pages'] = [...new Set(hrefs)].map((href) => new URL(href, 'http://x/').searchParams.get('page') ?? '').filter((name) => /^(graphic-data|manage-instance-types|create-svg)/.test(name));
    await page.goto('/wp-admin/admin.php?page=graphic-data-settings');
    found.settings = [
        ...new Set(await page.locator('#wpbody-content :is(input, select, textarea)[name^="graphic_data_settings["]').evaluateAll((all) => all.map((el) => el.getAttribute('name')!.replace(/^graphic_data_settings\[([^\]]+)\].*/, '$1')))),
    ];
    await page.goto('/wp-admin/post-new.php?post_type=figure');
    found['figure types'] = (await page.locator('[name="figure_path"]').evaluateAll((all) => all.flatMap((el) => (el instanceof HTMLSelectElement ? [...el.options].map(({ value }) => value) : [(el as HTMLInputElement).value])))).filter(Boolean);

    if (process.env.GD_WRITE_INVENTORY) {
        fs.writeFileSync(process.env.GD_WRITE_INVENTORY, JSON.stringify(found, null, 2));
        return;
    }

    const known: Record<string, string[]> = { actions: ACTIONS.map(({ name }) => name) };
    for (const [group, entries] of Object.entries(map)) known[group] = Object.keys(entries);
    for (const group of new Set([...Object.keys(found), ...Object.keys(known)])) {
        const there = [...new Set(found[group] ?? [])];
        expect.soft(there.length, `${group}: none found, so the way they are looked up has broken`).toBeGreaterThan(0);
        expect.soft(there.filter((name) => !known[group]?.includes(name)), `${group} without a test (see coverage-map.json)`).toEqual([]);
        expect.soft((known[group] ?? []).filter((name) => !there.includes(name)), `${group} listed, but gone from the plugin`).toEqual([]);
    }
});

test('the coverage map names specs that exist', () => {
    for (const [group, entries] of Object.entries(map)) {
        for (const [name, test_] of Object.entries(entries)) {
            // "Phase 2" to 4: planned. "None: ...": the reason it has no test.
            if (/^(Phase [234]|None: .+)$/.test(test_)) continue;
            expect(fs.existsSync(path.join(root, test_)), `${group} › ${name}: ${test_}`).toBe(true);
        }
    }
});

test('the Playground blueprints run hooks and functions that exist', async ({ php }) => {
    const repository = path.resolve(root, '../..');
    for (const file of ['blueprint.json', 'tests/e2e/blueprints/blueprint.test.json']) {
        const text = fs.readFileSync(path.join(repository, file), 'utf8');
        type Step = { step?: string; code?: string | { content?: string }; data?: unknown };
        const code = ((JSON.parse(text).steps ?? []) as Step[])
            .map(({ step, code, data }) => (step === 'runPHP' ? (typeof code === 'string' ? code : code?.content) : step === 'writeFile' && typeof data === 'string' ? data : ''))
            .join('\n');
        expect(code, file).not.toBe('');
        const hooks = [...code.matchAll(/do_action\(\s*'([^']+)'/g)].map((match) => match[1]);
        const missing = await php(`return array_values(array_filter(json_decode('${JSON.stringify(hooks)}', true), function ($hook) { return !has_action($hook); }));`);
        expect(missing, `${file} runs actions that nothing listens to`).toEqual([]);
        const functions = [...new Set([...code.matchAll(/\b(graphic_data_\w+)\s*\(/gi)].map((match) => match[1]))];
        const undefined_ = await php(`require_once WP_PLUGIN_DIR . '/graphic_data_plugin/includes/admin-tutorial-content.php'; return array_values(array_filter(json_decode('${JSON.stringify(functions)}', true), function ($name) { return !function_exists($name) && !class_exists($name); }));`);
        expect(undefined_, `${file} calls functions that do not exist`).toEqual([]);
        const methods = [...new Set([...code.matchAll(/\$tutorial->(\w+)\(/g)].map((match) => match[1]))];
        expect(methods.length, file).toBeGreaterThan(0);
        const gone = await php(`require_once WP_PLUGIN_DIR . '/graphic_data_plugin/includes/admin-tutorial-content.php';
            return array_values(array_filter(json_decode('${JSON.stringify(methods)}', true), function ($name) { return !method_exists('Graphic_Data_Tutorial_Content', $name); }));`);
        expect(gone, `${file} calls methods of the tutorial that do not exist`).toEqual([]);
    }
});

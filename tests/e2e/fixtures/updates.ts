import fs from 'node:fs';
import path from 'node:path';
import type { Page } from '@playwright/test';
import { EditForm, storedFields, storedTitle, type FormType } from './edit-form';
import { FigureForm } from './figure-form';
import { isListed } from './files';
import { startSiteOfVersion } from './golden-site';
import { makeUpdate, UPDATE, type Update } from './older-versions';
import { expect, runPhp, test, type PlaygroundSite } from './playground';
import { settle, type ScenePage } from './scene-page';
import { answerRequests, type Answer } from './server-requests';

/** Updates of the plugin and theme that are really installed, for the tests in specs/updates/. */

export type Php = (code: string) => Promise<any>;
export type Part = 'plugin' | 'theme';
export const PLUGIN = 'graphic_data_plugin/graphic_data_plugin.php';
export const THEME = 'graphic_data_theme';

/** Building the site of an older version takes minutes, once. */
const BUILDING = { scope: 'test', timeout: 900_000 } as const;

/** Each test of the file, or of a describe(), gets a new site of this version. */
export function newSiteOf(version: string): void {
    test.use({
        site: [
            async ({ allowed }, use) => {
                const site = await startSiteOfVersion(version);
                site.takePhpErrors(); // Of the older version, while its content was made.
                await use(site);
                const errors = site.takePhpErrors().filter((error) => !allowed.php.some((pattern) => pattern.test(error)));
                await site.close();
                expect(errors, 'PHP errors').toEqual([]);
            },
            BUILDING,
        ],
    });
}

/** The tests of a describe() share a site of this version, which `prepare` changes first. */
export function sharedSiteOf(version: string, prepare: (site: PlaygroundSite) => Promise<void>): void {
    let started: PlaygroundSite | undefined;
    test.use({
        site: [
            async ({}, use) => {
                if (!started) {
                    started = await startSiteOfVersion(version);
                    await prepare(started);
                    started.takePhpErrors(); // Of the older version.
                }
                await use(started);
            },
            BUILDING,
        ],
    });
    test.afterAll(async () => {
        await started?.close();
        started = undefined;
    });
}

const download = (part: Part) => `https://github.com/download/graphic_data_${part}.zip`;

/** Offer an update as GitHub would: a release with the two zip files. */
export async function offer(site: PlaygroundSite, update: Record<Part, Update>): Promise<void> {
    const php = (code: string) => runPhp(site, code);
    const answers: Answer[] = (['plugin', 'theme'] as const).map((part) => {
        const file = path.basename(update[part].zip);
        fs.copyFileSync(update[part].zip, path.join(site.dir, 'wp-content', file));
        return { url: `#^${download(part).replaceAll('.', '\\.')}$#`, file };
    });
    await answerRequests(php, [
        ...answers,
        {
            url: '#^https://api\\.github\\.com/repos/ioos/sanctuarywatch_graphicdata/releases$#',
            body: [
                {
                    tag_name: `v${UPDATE}`,
                    published_at: '2026-12-01T00:00:00Z',
                    body: 'What is new',
                    html_url: `https://github.com/ioos/sanctuarywatch_graphicdata/releases/tag/v${UPDATE}`,
                    zipball_url: 'https://api.github.com/zipball',
                    assets: (['theme', 'plugin'] as const).map((part) => ({ name: path.basename(download(part)), browser_download_url: download(part) })),
                },
            ],
        },
        { url: '#^https?://api\\.wordpress\\.org/#', body: { plugins: [], themes: [], no_update: [], translations: [], offers: [], info: { page: 1, pages: 0, results: 0 } } },
    ]);
    await php(`
        global $wpdb;
        $wpdb->query("DELETE FROM $wpdb->options WHERE option_name LIKE '%github_updater_%' OR option_name LIKE '%site_transient_update_%'");
        wp_cache_flush();
        wp_update_plugins();
        wp_update_themes();
        return null;`);
}

/** Install both updates at once, without a page. */
export async function updateBoth(site: PlaygroundSite, dir: string): Promise<void> {
    await offer(site, makeUpdate(dir));
    fs.rmSync(dir, { recursive: true, force: true });
    const result = await runPhp(site, `
        require_once ABSPATH . 'wp-admin/includes/class-wp-upgrader.php';
        $skin = new Automatic_Upgrader_Skin();
        $done = array((new Plugin_Upgrader($skin))->bulk_upgrade(array('${PLUGIN}')), (new Theme_Upgrader($skin))->bulk_upgrade(array('${THEME}')));
        return array(is_array($done[0]['${PLUGIN}'] ?? null), is_array($done[1]['${THEME}'] ?? null), $skin->get_upgrade_messages());`);
    expect(result.slice(0, 2), String(result[2])).toEqual([true, true]);
}

/** Open an admin page, and wait until nothing else runs on the site: a request during an update finds the site closed, and half of the files gone. */
export async function openQuietly(page: Page, url: string): Promise<void> {
    await page.goto(url);
    await settle(page);
}

/** Click the link of an update on "Plugins" or "Themes". Returns what it says in the end. */
export async function clickUpdate(page: Page, part: Part): Promise<string> {
    await openQuietly(page, part === 'plugin' ? '/wp-admin/plugins.php' : '/wp-admin/themes.php');
    const message = part === 'plugin' ? page.locator(`tr.plugin-update-tr[data-plugin="${PLUGIN}"] .update-message`) : page.locator(`.theme[data-slug="${THEME}"] .update-message, .theme[data-slug="${THEME}"] .updated-message`);
    await message.locator(part === 'plugin' ? 'a.update-link' : 'button.button-link').click();
    await expect(message).toHaveText(/Updated!|failed/, { timeout: 90_000 });
    await settle(page);
    return (await message.innerText()).trim();
}

/** Upload a zip file under "Add Plugin" or "Add Theme", and replace what is installed if WordPress asks. Returns the page's text. */
export async function upload(page: Page, part: Part, zip: string): Promise<string> {
    await openQuietly(page, part === 'plugin' ? '/wp-admin/plugin-install.php?tab=upload' : '/wp-admin/theme-install.php?browse=popular');
    if (part === 'theme') await page.getByRole('button', { name: 'Upload Theme' }).click();
    await page.locator(`input[name="${part}zip"]`).setInputFiles(zip);
    await page.getByRole('button', { name: 'Install Now', exact: true }).click();
    const replace = page.locator('a.update-from-upload-overwrite');
    const refused = page.getByText(/Incompatible Archive/);
    await expect(replace.or(refused).first()).toBeVisible({ timeout: 60_000 });
    if (await replace.isVisible()) {
        await settle(page);
        await replace.click();
        await expect(page.locator('#wpbody-content')).toContainText(/updated successfully|failed/i, { timeout: 60_000 });
    }
    return page.locator('body').innerText();
}

export type Versions = Record<Part, string>;

/** The versions in use. The plugin is active and there once, and the site isn't left closed. */
export async function versions(site: PlaygroundSite): Promise<Versions> {
    const now = await runPhp(site, `
        wp_clean_plugins_cache(); wp_clean_themes_cache();
        $named = array_filter(get_plugins(), fn($plugin) => false !== stripos($plugin['Name'], 'Graphic Data'));
        $themes = array_filter(wp_get_themes(), fn($theme) => false !== stripos($theme->get('Name'), 'Graphic Data'));
        return array(
            'plugin' => get_plugins()['${PLUGIN}']['Version'] ?? null, 'theme' => wp_get_theme()->get('Version'),
            'active' => array(is_plugin_active('${PLUGIN}'), get_stylesheet()), 'installed' => array(array_keys($named), array_keys($themes)),
            'closed' => ${isListed("ABSPATH . '.maintenance'")});`);
    const { plugin, theme, ...rest } = now;
    expect(rest).toEqual({ active: [true, THEME], installed: [[PLUGIN], [THEME]], closed: false });
    return { plugin, theme };
}

/** The files of the plugin or theme on the site are those of the zip file, with none left of the older version. */
export function expectFilesOf(site: PlaygroundSite, part: Part, update: Update): void {
    const folder = path.join(site.dir, 'wp-content', part === 'plugin' ? 'plugins/graphic_data_plugin' : 'themes/graphic_data_theme');
    const there = fs.readdirSync(folder, { recursive: true, withFileTypes: true }).filter((entry) => entry.isFile());
    expect(there.map((entry) => path.relative(folder, path.join(entry.parentPath, entry.name)).replaceAll('\\', '/')).sort()).toEqual([...update.files].sort());
}

/** Everything an editor made, to see whether an update changes it. */
export const contentOf = (php: Php): Promise<Record<string, unknown>> =>
    php(`
        global $wpdb;
        $types = "'instance','scene','modal','figure','about','page','attachment','nav_menu_item'";
        $out = array();
        // WordPress keeps an uploaded zip file in the Media Library for a while.
        $zips = implode(',', array_merge(array(0), $wpdb->get_col("SELECT post_id FROM $wpdb->postmeta WHERE meta_key = '_wp_attachment_context' AND meta_value = 'upgrader'")));
        foreach ($wpdb->get_results("SELECT * FROM $wpdb->posts WHERE post_type IN ($types) AND ID NOT IN ($zips) ORDER BY ID", ARRAY_A) as $post) $out["$post[post_type] $post[ID]"] = md5(wp_json_encode($post));
        foreach ($wpdb->get_results("SELECT m.post_id, m.meta_key, m.meta_value FROM $wpdb->postmeta m JOIN $wpdb->posts p ON p.ID = m.post_id WHERE p.post_type IN ($types) AND p.ID NOT IN ($zips) AND m.meta_key NOT LIKE '\\\\_edit\\\\_%' ORDER BY m.meta_id", ARRAY_A) as $meta) $out["$meta[post_id] $meta[meta_key]"] = md5($meta['meta_value']);
        foreach ($wpdb->get_results("SELECT * FROM $wpdb->termmeta ORDER BY meta_id", ARRAY_A) as $meta) $out["term $meta[term_id] $meta[meta_key]"] = $meta['meta_value'];
        foreach (array('graphic_data_settings', 'theme_mods_graphic_data_theme', 'blogname', 'permalink_structure', 'page_on_front') as $name) $out["option $name"] = get_option($name);
        // The plugin notes here for which version it gave people their permissions.
        unset($out['option graphic_data_settings']['admin_editor_caps_version'], $out['option graphic_data_settings']['author_caps_version']);
        foreach (glob(WP_CONTENT_DIR . '/data/figure_*/*') as $file) $out[basename(dirname($file)) . '/' . basename($file)] = md5_file($file);
        return $out;`);

/** A modal with a chart in a scene of the tutorial: 1.9.0 has the charts in other modals than later versions. */
export const modalWithChart = (php: Php, tutorialScene = 7): Promise<{ url: string; icon: string; title: string; modal: number; figure: number }> =>
    php(`
        $scene = get_posts(array('post_type' => 'scene', 'numberposts' => 1, 'meta_key' => 'tutorial_id', 'meta_value' => ${tutorialScene}))[0];
        foreach (get_posts(array('post_type' => 'figure', 'numberposts' => -1, 'orderby' => 'ID', 'order' => 'ASC')) as $figure) {
            $modal = (int) get_post_meta($figure->ID, 'figure_modal', true);
            $chart = json_decode((string) get_post_meta($figure->ID, 'figure_interactive_args_rendered', true), true);
            if (empty($chart['data']) || $scene->ID !== (int) get_post_meta($modal, 'modal_scene', true)) continue;
            return array('url' => get_permalink($scene), 'icon' => get_post_meta($modal, 'modal_icons', true), 'title' => get_post($modal)->post_title, 'modal' => $modal, 'figure' => $figure->ID);
        }`);

/** A visitor opens a scene, and a modal with a chart in it. */
export async function expectSceneWorks(scene: ScenePage, php: Php): Promise<void> {
    const { url, icon, title } = await modalWithChart(php);
    await scene.open(url);
    await scene.activate(icon);
    await scene.expectModal(title);
    await expect(scene.pane.locator('.js-plotly-plot .main-svg').first()).toBeVisible();
    await expect(scene.modal.locator('.figure-error')).toHaveCount(0);
    await settle(scene.page);
    await scene.close();
}

const PLOTLY = 'https://cdn.plot.ly/plotly-3.0.0.min.js';

/** What a visitor reads from a saved chart: its series with their values and colors, and its texts. How it is stored, and its margins, differ by version. */
async function drawing(page: Page, saved: unknown): Promise<unknown> {
    if (!(await page.evaluate(() => 'Plotly' in window))) await page.addScriptTag({ url: PLOTLY });
    return page.evaluate(async (json) => {
        const { data, layout, config } = JSON.parse(json);
        const place: any = document.body.appendChild(document.createElement('div'));
        await (window as any).Plotly.newPlot(place, data, { ...layout, width: 1000, height: 600 }, config);
        const texts = (selector: string) => [...place.querySelectorAll(selector)].map((el: Element) => el.textContent);
        const seen = {
            series: place._fullData.map(({ name, type, mode, x, y, marker, line, fill, fillcolor, error_y }: any) => ({
                name, type, mode, fill, fillcolor, x: [...x].map(String), y: [...y].map(Number), color: marker?.color, pattern: marker?.pattern?.shape, line: line?.color, width: line?.width, dash: line?.dash, errors: error_y?.visible ? [...(error_y.array ?? [])].map(Number) : null,
            })),
            // Without the labels of the x axis, as bar charts by year now get other ones (B113).
            texts: { y: texts('.ytick text'), legend: texts('.legendtext'), others: texts('.xtitle, .ytitle, .gtitle, .annotation-text') },
        };
        place.remove();
        return JSON.parse(JSON.stringify(seen));
    }, String(saved));
}

/** Formatted text as visitors see it: an editor writes the same paragraphs, quotes and links in more than one way. */
async function shown(page: Page, php: Php, fields: Record<string, unknown>): Promise<Record<string, unknown>> {
    const html = Object.entries(fields).filter((entry): entry is [string, string] => typeof entry[1] === 'string' && /\s/.test(entry[1]) && !/^\s*[[{]/.test(entry[1]));
    const formatted: Record<string, string> = {};
    for (const [key, text] of html) formatted[key] = await php(`return wpautop(base64_decode('${Buffer.from(text).toString('base64')}'));`);
    const same = await page.evaluate((texts) => Object.fromEntries(Object.entries(texts).map(([key, text]) => {
        const { body } = new DOMParser().parseFromString(text, 'text/html');
        for (const link of body.querySelectorAll('a')) link.removeAttribute('rel');
        return [key, body.innerHTML.replace(/\s+/g, ' ').replace(/ ?(<\/?(p|ul|ol|li)>) ?/g, '$1')];
    })), formatted);
    return { ...fields, ...same };
}

/** Open the form of a post and save it without a change: all its fields hold what they did, and visitors see the same. */
export async function expectSavedAsItWas(page: Page, php: Php, type: FormType, id: number): Promise<void> {
    const before = await storedFields(php, id);
    const title = await storedTitle(php, id);
    const form = type === 'figure' ? new FigureForm(page) : new EditForm(page, type);
    await form.open(`/wp-admin/post.php?post=${id}&action=edit`);
    expect(await form.save(), title).toMatchObject({ errors: [], saved: true });
    expect(await storedTitle(php, id)).toBe(title);
    await settle(page);
    const after = await storedFields(php, id);
    // Written again with the figure's own page; and the value of whichever setting comes last in the form, which nothing uses.
    for (const key of ['uploaded_html_file', 'uploaded_path_html', 'figure_iframe_code', 'plotFields']) delete before[key];
    // A field may be new, but none may be lost.
    const same = Object.fromEntries(Object.keys(before).map((key) => [key, after[key]]));
    // A setting may be new, too. Figures that aren't interactive have none, or only that.
    const SETTINGS = 'figure_interactive_arguments';
    const settings = [before, same].map((fields) => Object.fromEntries((JSON.parse(String(fields[SETTINGS] || '[]')) as string[][]).filter(([name, value]) => name !== 'graphType' || value !== 'None')));
    if (SETTINGS in before) [before[SETTINGS], same[SETTINGS]] = [settings[0], Object.fromEntries(Object.keys(settings[0]).map((name) => [name, settings[1][name]]))];
    const DRAWN = 'figure_interactive_args_rendered';
    for (const fields of [before, same]) {
        if (/"data":/.test(String(fields[DRAWN]))) fields[DRAWN] = await drawing(page, fields[DRAWN]);
        else if (fields[DRAWN]) fields[DRAWN] = JSON.parse(String(fields[DRAWN]));
    }
    expect(await shown(page, php, same), title).toEqual(await shown(page, php, before));
}

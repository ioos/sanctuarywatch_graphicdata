import type { Page } from '@playwright/test';
import { startPlayground, runPhp, test, expect, type PlaygroundSite } from '../../fixtures/playground';
import { addMedia, isListed, png } from '../../fixtures/files';

/**
 * Deactivating and deleting the plugin (TL-11, TL-14).
 *
 * The plugin's folder is the real one, so it must never be deleted here:
 * uninstall_plugin() does all that deleting does, but keeps the files.
 */

const PLUGIN = 'graphic_data_plugin/graphic_data_plugin.php';
const OPTION = 'graphic_data_delete_on_uninstall';

async function deactivate(page: Page, deleteData: boolean): Promise<string> {
    await page.goto('/wp-admin/plugins.php');
    let question = '';
    page.once('dialog', async (dialog) => {
        question = dialog.message();
        await (deleteData ? dialog.accept() : dialog.dismiss());
    });
    await page.locator(`tr[data-plugin="${PLUGIN}"] .deactivate a`).click();
    await expect(page.locator('#message')).toContainText('Plugin deactivated.');
    return question;
}

/** What the plugin leaves on a site, counted without the plugin. */
const state = (site: PlaygroundSite) =>
    runPhp(site, `
        global $wpdb;
        $count = fn($sql) => (int) $wpdb->get_var($sql);
        return array(
            'content' => $count("SELECT COUNT(*) FROM $wpdb->posts WHERE post_type IN ('about','instance','scene','modal','figure')"),
            'types' => $count("SELECT COUNT(*) FROM $wpdb->term_taxonomy WHERE taxonomy = 'instance_type'"),
            'images' => $count("SELECT COUNT(*) FROM $wpdb->postmeta m JOIN $wpdb->posts p ON p.ID = m.post_id WHERE p.post_type = 'attachment' AND m.meta_key = 'graphic_data_instance_id'"),
            'folder' => ${isListed("WP_CONTENT_DIR . '/data'")},
            'settings' => false !== get_option('graphic_data_settings'),
            'preference' => false !== get_option('${OPTION}'),
            'pages' => $count("SELECT COUNT(*) FROM $wpdb->posts WHERE post_type = 'page'"),
        );`);
const uninstall = (site: PlaygroundSite) => runPhp(site, `uninstall_plugin('${PLUGIN}'); return null;`);

test('deactivating asks what to do with the data, and remembers the answer', async ({ adminPage: page, php }) => {
    for (const answer of [true, false]) {
        expect(await deactivate(page, answer)).toContain('should all of its data and images be permanently deleted');
        expect(Boolean(await php(`return get_option('${OPTION}');`))).toBe(answer);
        expect(await php(`return is_plugin_active('${PLUGIN}');`)).toBe(false);
        await php(`activate_plugin('${PLUGIN}'); return null;`);
    }
});

test('deleting the plugin keeps the data if that was the answer', async ({ adminPage: page, site, php, visitorPage, tutorial }) => {
    const scene = await tutorial('scene', 7);
    await deactivate(page, false);
    const before = await state(site);
    expect(before).toMatchObject({ folder: true, settings: true });
    await uninstall(site);
    expect(await state(site)).toEqual({ ...before, preference: false });
    await php(`activate_plugin('${PLUGIN}'); flush_rewrite_rules(); return null;`);
    expect((await visitorPage.goto(scene.url))?.status()).toBe(200);
    await expect(visitorPage.locator('#svg1 svg')).toBeVisible();
});

test('deleting the plugin deletes its data if that was the answer, and nothing else', async ({ adminPage: page, site, php, tutorial }) => {
    const { id } = await tutorial('scene', 7);
    const image = await addMedia(php, 'in-the-trash.png', png(20, 20));
    // Also what is easily forgotten: the Trash, a figure that was never saved, and an unfinished import (B88).
    const own: number = await php(`
        wp_trash_post(${id});
        wp_insert_post(array('post_type' => 'figure', 'post_status' => 'auto-draft', 'post_title' => 'Never saved'));
        $image = attachment_url_to_postid('${image}');
        update_post_meta($image, 'graphic_data_instance_id', 1);
        wp_update_post(array('ID' => $image, 'post_status' => 'trash'));
        update_option('graphic_data_transfer_batches', array('A former import'));
        wp_mkdir_p(wp_get_upload_dir()['basedir'] . '/graphic-data-transfer/unfinished');
        return wp_insert_post(array('post_type' => 'post', 'post_status' => 'publish', 'post_title' => 'My own post'));`);
    const settings = `global $wpdb; return $wpdb->get_col("SELECT option_name FROM $wpdb->options WHERE option_name LIKE 'graphic_data_%'");`;
    const imports = `return ${isListed("wp_get_upload_dir()['basedir'] . '/graphic-data-transfer'")};`;
    await deactivate(page, true);
    const before = await state(site);
    expect(await runPhp(site, settings)).toEqual(expect.arrayContaining(['graphic_data_settings', 'graphic_data_transfer_batches', 'graphic_data_tutorial_figure_post_ids']));
    expect(await runPhp(site, imports)).toBe(true);
    await uninstall(site);
    const after = await state(site);
    expect(await php(`return get_post_status(${own});`)).toBe('publish');
    expect(after).toEqual({ content: 0, types: 0, images: 0, folder: false, settings: false, preference: false, pages: before.pages });
    expect(await runPhp(site, settings)).toEqual([]);
    expect(await runPhp(site, imports)).toBe(false);
});

test('a new site can install, use and delete the plugin again', async ({}) => {
    const site = await startPlayground({ tutorialContent: false });
    try {
        await runPhp(site, `deactivate_plugins('${PLUGIN}'); update_option('${OPTION}', true); return null;`);
        await uninstall(site);
        await runPhp(site, `activate_plugin('${PLUGIN}'); return null;`);
        await runPhp(site, 'return null;');
        // The content that the plugin needs behind the scenes is back.
        expect(await runPhp(site, `return count(get_posts(array('post_type' => array('instance', 'scene', 'modal'), 'numberposts' => -1, 'meta_key' => 'graphic_data_placeholder_id')));`)).toBe(3);
    } finally {
        await site.close();
    }
});

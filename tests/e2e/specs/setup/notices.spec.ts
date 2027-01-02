import { test, expect } from '../../fixtures/playground';

/** Notices for administrators about settings of WordPress with which Graphic Data doesn't work. */

test('"Plain" permalinks give administrators a notice that leads to the setting', async ({ adminPage, editorPage, php }) => {
    const notice = (page: typeof adminPage) => page.locator('.notice', { hasText: 'permalinks' });
    await adminPage.goto('/wp-admin/edit.php?post_type=scene');
    await expect(notice(adminPage)).toHaveCount(0);
    const structure: string = await php(`$was = get_option('permalink_structure'); update_option('permalink_structure', ''); return $was;`);
    try {
        for (const url of ['/wp-admin/', '/wp-admin/edit.php?post_type=scene', '/wp-admin/admin.php?page=graphic-data-settings']) {
            await adminPage.goto(url);
            await expect(notice(adminPage)).toContainText('Graphic Data doesn\'t work with "Plain" permalinks.');
        }
        await notice(adminPage).getByRole('link', { name: 'Settings → Permalinks' }).click();
        await expect(adminPage.getByRole('heading', { name: 'Permalink Settings' })).toBeVisible();
        // Editors can't change it.
        await editorPage.goto('/wp-admin/edit.php?post_type=scene');
        await expect(notice(editorPage)).toHaveCount(0);
    } finally {
        await php(`update_option('permalink_structure', '${structure}'); flush_rewrite_rules(); return null;`);
    }
});

test('a WordPress network gives administrators a notice, and other sites do not', async ({ php }) => {
    // A real network takes other tables and another wp-config.php. In this copy of the code, is_multisite() says what the test wants.
    const shown = (network: boolean): Promise<string> => php(`
        $code = file_get_contents(WP_PLUGIN_DIR . '/graphic_data_plugin/includes/site-address.php');
        eval('namespace GraphicDataTest; function is_multisite() { return ${network}; }' . str_replace('<?php', '', $code));
        wp_set_current_user(get_user_by('login', 'admin')->ID);
        ob_start(); \\GraphicDataTest\\graphic_data_unsupported_site_notices(); return ob_get_clean();`);
    expect(await shown(false)).toBe('');
    const notice = await shown(true);
    expect(notice).toContain("Graphic Data doesn't support WordPress networks (multisite).");
    expect(notice).not.toContain('permalinks');
});

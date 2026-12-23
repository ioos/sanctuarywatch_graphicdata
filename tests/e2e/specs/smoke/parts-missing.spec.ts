import { test, expect } from '../../fixtures/playground';

/** The theme without the plugin, and the plugin without the theme (FE-10), as while installing them. */

test('the theme works without the plugin, and asks for it', async ({ visitorPage: page, adminPage, php }) => {
    await php(`deactivate_plugins('graphic_data_plugin/graphic_data_plugin.php');`);
    const response = await page.goto('/');
    expect(response?.status()).toBe(200);
    await expect(page.getByRole('link', { name: /Graphic Data test/ }).first()).toBeVisible();
    await adminPage.goto('/wp-admin/themes.php');
    await expect(adminPage.locator('.notice-warning').filter({ hasText: 'This theme requires the Graphic Data plugin' })).toBeVisible();

    await php(`activate_plugin('graphic_data_plugin/graphic_data_plugin.php');`);
    await adminPage.goto('/wp-admin/themes.php');
    await expect(adminPage.getByText('This theme requires the Graphic Data plugin')).toHaveCount(0);
});

test('the plugin works without the theme', async ({ visitorPage: page, adminPage, php }) => {
    const theme: string = await php(`$theme = get_stylesheet(); switch_theme('twentytwentyfive'); return $theme;`);
    const response = await page.goto('/');
    expect(response?.status()).toBe(200);
    for (const url of ['admin.php?page=graphic-data-settings', 'edit.php?post_type=scene', 'edit.php?post_type=figure']) {
        await adminPage.goto(`/wp-admin/${url}`);
        await expect(adminPage.locator('#wpfooter'), url).toBeAttached();
    }
    await php(`switch_theme('${theme}');`);
    expect((await page.goto('/example-instance-1/overview/'))?.status()).toBe(200);
});

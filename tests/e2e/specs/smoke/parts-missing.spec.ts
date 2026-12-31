import { test, expect } from '../../fixtures/playground';
import { readSitemap } from '../../fixtures/sitemap';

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

test.describe('with another theme', () => {
    test.beforeEach(({ php }) => php(`switch_theme('twentytwentyfive'); return null;`));
    test.afterEach(({ php }) => php(`switch_theme('graphic_data_theme'); return null;`));

    test('the sitemap has no Graphic Data content, which that theme has no pages for', async ({ visitorPage: page }) => {
        const lists = Object.keys(await readSitemap(page));
        expect(lists).toEqual(expect.arrayContaining(['posts-page', 'posts-post', 'taxonomies-category', 'users']));
        expect(lists.filter((list) => /scene|modal|figure|instance|about/.test(list))).toEqual([]);
    });

    test('categories, authors, dates and pages under a page have their addresses (B85)', async ({ visitorPage: page, php }) => {
        const child: { ids: number[]; url: string } = await php(`
            $parent = wp_insert_post(array('post_type' => 'page', 'post_status' => 'publish', 'post_title' => 'Parent of two parts'));
            $child = wp_insert_post(array('post_type' => 'page', 'post_status' => 'publish', 'post_title' => 'Child of two parts', 'post_parent' => $parent));
            return array('ids' => array($child, $parent), 'url' => get_permalink($child));`);
        try {
            const month = new Date().toISOString().slice(0, 7).replace('-', '/');
            for (const path of ['/category/uncategorized/', '/author/admin/', `/${month}/`, child.url]) expect.soft((await page.request.get(path)).status(), path).toBe(200);
            // The plugin's own content has no pages there, and its titles stay hidden.
            for (const path of ['/modals/image/', '/figures/image/', '/instances/example-instance-1/']) expect.soft((await page.request.get(path)).status(), path).toBe(404);
        } finally {
            await php(`foreach (array(${child.ids.join(', ')}) as $id) wp_delete_post($id, true); return null;`);
        }
    });

    test('/about/ is the page that the site has there, or not found (B86)', async ({ visitorPage: page, php }) => {
        expect((await page.request.get('/about/')).status()).toBe(404);
        const id: number = await php(`return wp_insert_post(array('post_type' => 'page', 'post_status' => 'publish', 'post_title' => 'About', 'post_name' => 'about', 'post_content' => 'Our own story'));`);
        try {
            expect(await (await page.request.get('/about/')).text()).toContain('Our own story');
        } finally {
            await php(`wp_delete_post(${id}, true); return null;`);
        }
    });
});

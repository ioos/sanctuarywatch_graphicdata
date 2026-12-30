import { answerRequests } from '../../fixtures/server-requests';
import { test, expect } from '../../fixtures/playground';
import { openEditor, saveInEditor } from '../../fixtures/page-with';
import { settle } from '../../fixtures/scene-page';

/** Smaller screens and options (TL-06, TL-10, TL-12, TL-13, TL-17, ROL-01). */

test('Support loads for administrators, with its picture and links', async ({ adminPage: page, editorPage, allowConsoleErrors }) => {
    await page.goto('/wp-admin/admin.php?page=graphic-data-support');
    const card = page.locator('.support_card').first();
    await expect(card).toBeVisible();
    for (const image of await page.locator('#wpbody-content img').all()) await expect.poll(() => image.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
    for (const link of await page.locator('.support_card a[href]').all()) expect(await link.getAttribute('href')).toMatch(/^(https:\/\/|mailto:|#)/);
    allowConsoleErrors([/status of 403/]);
    expect((await editorPage.goto('/wp-admin/admin.php?page=graphic-data-support'))?.status()).toBe(403);
});

test('messages of success can be seen', async ({ adminPage: page }) => {
    test.fail(true, 'B58: the plugin hides all green messages, its own and those of WordPress and other plugins');
    await page.goto('/wp-admin/options-general.php');
    await page.locator('#submit').click();
    await expect(page.locator('.notice-success')).toBeVisible({ timeout: 5_000 });
});

test('the login page has the logo, which leads to the site', async ({ visitorPage: page }) => {
    await page.goto('/wp-login.php');
    const logo = page.locator('.login h1 a').first();
    expect(new URL((await logo.getAttribute('href'))!).pathname).toBe('/');
    // The icon of the site, which the theme sets to our logo if there is none.
    const image = await logo.evaluate((el) => getComputedStyle(el).backgroundImage.match(/url\("(.+)"\)/)?.[1]);
    expect(image).toContain('graphic_data_logo');
    expect((await page.request.get(image!)).status()).toBe(200);
    await expect(page.locator('#loginform')).toBeVisible();
});

test('the footer of the site is available through REST', async ({ visitorPage: page, php }) => {
    await php(`$s = get_option('graphic_data_settings'); $s['sitewide_footer_title'] = 'Our footer'; $s['site_footer'] = '<p>Its text</p>'; update_option('graphic_data_settings', $s); return null;`);
    const response = await page.request.get('/wp-json/graphic_data/v1/footer-settings');
    expect(await response.json()).toEqual({ sitewide_footer_title: 'Our footer', sitewide_footer: '<p>Its text</p>' });
    await page.goto('/');
    await expect(page.locator('body')).toContainText('Our footer');
});

test('everyone can choose to see post IDs, for themselves only', async ({ adminPage, editorPage: page, tutorial }) => {
    const scene = await tutorial('scene', 7);
    const heading = page.locator('.wrap h1.wp-heading-inline');
    for (const show of [true, false]) {
        await page.goto('/wp-admin/profile.php');
        await page.locator('#graphic_data_show_admin_post_ids').setChecked(show);
        await page.locator('#submit').click();
        await expect(page.locator('#message, .notice-success').first()).toContainText('Profile updated');
        await expect(page.locator('#graphic_data_show_admin_post_ids')).toBeChecked({ checked: show });
        await settle(page); // Leaving before WordPress's own script is ready logs an error.
        await page.goto('/wp-admin/edit.php?post_type=scene');
        const ids = page.locator('#the-list td.column-graphic_data_post_id');
        if (show) await expect(ids.filter({ hasText: new RegExp(`^${scene.id}$`) })).toHaveCount(1);
        else await expect(ids).toHaveCount(0);
        await page.goto(scene.editUrl);
        if (show) await expect(heading).toContainText(`(ID: ${scene.id})`);
        else await expect(heading).not.toContainText('(ID:');
        await settle(page);
        if (show) {
            await adminPage.goto('/wp-admin/edit.php?post_type=scene');
            await expect(adminPage.locator('#the-list td.column-graphic_data_post_id')).toHaveCount(0);
        }
    }
});

test('an administrator assigns instances to Authors, and to nobody else', async ({ adminPage: page, authorPage, php, tutorial }) => {
    const [first, second] = [await tutorial('instance', 3), await tutorial('instance', 4)];
    const users: Record<string, number> = await php(`return array_column(array_map(fn($u) => array($u->user_login, $u->ID), get_users()), 1, 0);`);
    await page.goto(`/wp-admin/user-edit.php?user_id=${users.author}`);
    await expect(page.getByLabel(second.title)).toBeChecked();
    await page.getByLabel(first.title).check();
    await page.getByLabel(second.title).uncheck();
    await page.locator('#submit').click();
    await expect(page.locator('#message')).toContainText('User updated');
    await expect(page.getByLabel(first.title)).toBeChecked();
    await expect(page.getByLabel(second.title)).not.toBeChecked();

    await authorPage.goto('/wp-admin/post-new.php?post_type=scene');
    await expect(authorPage.locator(`select[name="scene_location"] option[value="${first.id}"]`)).toBeAttached();
    await expect(authorPage.locator(`select[name="scene_location"] option[value="${second.id}"]`)).toHaveCount(0);
    await settle(authorPage);
    // Authors see this on their own profile only if they may change it: they may not.
    await authorPage.goto('/wp-admin/profile.php');
    await expect(authorPage.locator('input[name="assigned_instances[]"]')).toHaveCount(0);

    await page.goto(`/wp-admin/user-edit.php?user_id=${users.editor}`);
    await expect(page.locator('input[name="assigned_instances[]"]')).toHaveCount(0);
    await php(`update_user_meta(${users.author}, 'assigned_instances', array(${second.id})); return null;`);
});

test('the choice of instances is only there while the role on the form is Author', async ({ adminPage: page, php }) => {
    test.fail(true, 'B55: it stays when another role is chosen, as its script does not find it');
    await page.goto(`/wp-admin/user-edit.php?user_id=${await php(`return get_user_by('login', 'author')->ID;`)}`);
    const picker = page.locator('input[name="assigned_instances[]"]').first();
    await expect(picker).toBeVisible();
    await page.locator('#role').selectOption('editor');
    await expect(picker).toBeHidden({ timeout: 3_000 });
});

test('visitors see no links to edit screens', async ({ visitorPage: page, tutorial }) => {
    const scene = await tutorial('scene', 7);
    await page.goto(scene.url);
    await page.locator('#toc-container').getByRole('link', { name: 'Image', exact: true }).click();
    await expect(page.locator('#myModal .figure').first()).toBeVisible();
    await expect(page.locator('a[href*="action=edit"]')).toHaveCount(0);
    await expect(page.locator('#graphic-data-figure-edit-config')).toHaveCount(0);
});

test('the title of a page can be moved, and goes back to the default', async ({ adminPage: page, visitorPage, php, tutorial }) => {
    test.slow();
    const post = await tutorial('page', 100);
    const look = async () => {
        await visitorPage.goto(post.url);
        return visitorPage.locator('.graphic-data-page-title').evaluate((el) => {
            const style = getComputedStyle(el);
            return [style.textAlign, style.paddingLeft, style.paddingRight];
        });
    };
    const before = await look();
    const edit = async () => {
        await openEditor(page, php, post.editUrl);
        const panel = page.getByRole('button', { name: 'Title Appearance' });
        await expect(panel).toBeVisible();
        if ((await panel.getAttribute('aria-expanded')) === 'false') await panel.click();
    };
    await edit();
    await page.getByLabel('Alignment', { exact: true }).selectOption('right');
    await page.getByLabel('Left padding (px)').fill('33');
    await page.getByLabel('Right padding (px)').fill('999'); // At most 200.
    await saveInEditor(page);
    expect(await look()).toEqual(['right', '33px', '200px']);
    await edit();
    await page.getByRole('button', { name: 'Reset to theme defaults' }).click();
    await saveInEditor(page);
    expect(await look()).toEqual(before);
});

test('a stubbed answer reaches the site (the tests of tools rely on it)', async ({ php }) => {
    await answerRequests(php, [{ url: '#^https://example\\.test/#', status: 418, body: { tea: true } }]);
    expect(await php(`$r = wp_remote_get('https://example.test/pot'); return array(wp_remote_retrieve_response_code($r), wp_remote_retrieve_body($r));`)).toEqual([418, '{"tea":true}']);
});

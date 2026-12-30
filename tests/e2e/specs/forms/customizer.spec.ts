import type { Page } from '@playwright/test';
import { addMedia, png } from '../../fixtures/files';
import { test, expect } from '../../fixtures/playground';

/** Appearance → Customize: the settings of the theme, and what visitors see of them (CUS-01 to CUS-05). */

async function customize(page: Page): Promise<void> {
    await page.goto('/wp-admin/customize.php');
    await page.waitForFunction(() => (window as any).wp?.customize?.state?.('saved') && (window as any).wp.customize('single_instance_id'));
    await expect(page.locator('#customize-controls')).toBeVisible();
}

/** Set values as the controls do. */
const set = (page: Page, values: Record<string, unknown>) =>
    page.evaluate((entries) => {
        for (const [id, value] of Object.entries(entries)) (window as any).wp.customize(id).set(value);
    }, values);

/** Click Publish. Returns the messages at the controls that stop it. */
async function publish(page: Page): Promise<string[]> {
    const done = page.waitForResponse((response) => response.request().method() === 'POST' && /admin-ajax/.test(response.url()) && /customize_save/.test(response.request().postData() ?? ''));
    await page.locator('#save').click();
    const { data } = await (await done).json();
    return Object.values(data?.setting_validities ?? {}).flatMap((validity: any) => (validity === true ? [] : Object.values(validity).map((one: any) => one.message)));
}

test.describe('settings of the theme', () => {
    test.setTimeout(150_000);
    test.beforeEach(({ allowConsoleErrors }) => allowConsoleErrors([/customize_messenger|Failed to load resource/]));
    // B33, which has a test below.
    test.beforeEach(({ allowPhpErrors }) => allowPhpErrors([/WP_Customize_Manager::remove_panel/]));

    test('the header row', async ({ adminPage: page, visitorPage, php }) => {
        const image = await addMedia(php, 'header.png', png(433, 50));
        const id = await php(`return attachment_url_to_postid('${image}');`);
        await customize(page);
        await set(page, { header_row_enable: true });
        await set(page, { header_row_bg_color: '#123456', header_row_image: id, header_row_image_alt: 'The "sea" & co', header_row_image_link: 'https://example.com/a?b=1&c=2', header_row_breadcrumb_name: 'Sea' });
        expect(await publish(page)).toEqual([]);

        await visitorPage.goto('/');
        const bar = visitorPage.locator('#top-bar');
        await expect(bar).toHaveCSS('background-color', 'rgb(18, 52, 86)');
        await expect(bar.locator('img')).toHaveAttribute('alt', 'The "sea" & co');
        await expect(bar.locator('img')).toHaveAttribute('src', image);
        await expect(bar.locator('a')).toHaveAttribute('href', 'https://example.com/a?b=1&c=2');

        await customize(page);
        await set(page, { header_row_enable: false });
        expect(await publish(page)).toEqual([]);
        await visitorPage.goto('/');
        await expect(bar).toHaveCount(0);
    });

    test('an enabled header row needs an image of the right size, and its texts', async ({ adminPage: page, php }) => {
        const big = await addMedia(php, 'big-header.png', png(600, 100));
        const id = await php(`return attachment_url_to_postid('${big}');`);
        await php(`set_theme_mod('header_row_enable', '1');`);
        await customize(page);
        await set(page, { header_row_image: id, header_row_image_alt: '', header_row_image_link: '', header_row_breadcrumb_name: '' });
        expect((await publish(page)).sort()).toEqual([
            'Header Image Alt Text is required when header row is enabled.',
            'Header Image Link is required when header row is enabled.',
            'Header Name Within Breadcrumb Row is required when header row is enabled.',
            'Header image must be exactly 433 pixels wide and 50 pixels tall. Your image is 600x100 pixels.',
        ]);
        await set(page, { header_row_image: '' });
        expect(await publish(page)).toContain('Header image is required when header row is enabled.');
        await php(`remove_theme_mod('header_row_enable');`);
    });

    test('the header row is also checked while it is being turned on', async ({ adminPage: page, visitorPage, php }) => {
        const image = await addMedia(php, 'header-on.png', png(433, 50));
        const id = await php(`return attachment_url_to_postid('${image}');`);
        const forget = `foreach (array('enable', 'image', 'image_alt', 'image_link', 'breadcrumb_name') as $key) remove_theme_mod("header_row_$key"); return null;`;
        await php(forget);
        // With the logo and the texts of the theme it can be turned on right away.
        await customize(page);
        await set(page, { header_row_enable: true });
        expect(await publish(page)).toEqual([]);
        // The image was removed while the row was off. It isn't changed now, so WordPress itself doesn't check it.
        await php(`${forget.replace(' return null;', '')} set_theme_mod('header_row_image', 0); return null;`);
        await customize(page);
        await set(page, { header_row_enable: true, header_row_image_alt: '' });
        expect((await publish(page)).sort()).toEqual(['Header Image Alt Text is required when header row is enabled.', 'Header image is required when header row is enabled.']);
        expect(await php(`return get_theme_mod('header_row_enable');`)).toBeFalsy();
        // The fields to fill in stay, and then it can be published.
        await page.evaluate(() => (window as any).wp.customize.section('header_row_section').expand());
        await expect(page.locator('#customize-control-header_row_image')).toBeVisible();
        await expect(page.locator('#customize-control-header_row_enable')).toContainText('Header image is required when header row is enabled.');
        await set(page, { header_row_image: id, header_row_image_alt: 'Our sea' });
        expect(await publish(page)).toEqual([]);
        await visitorPage.goto('/');
        await expect(visitorPage.locator('#top-bar img')).toHaveAttribute('alt', 'Our sea');
        await php(forget);
    });

    test('a header image of the wrong size, set another way, gives a warning', async ({ adminPage: page, php }) => {
        const big = await addMedia(php, 'wrong-header.png', png(600, 100));
        await php(`set_theme_mod('header_row_enable', '1'); set_theme_mod('header_row_image', attachment_url_to_postid('${big}'));`);
        await page.goto('/wp-admin/index.php');
        await expect(page.locator('.notice-warning')).toContainText(['Warning: Header image dimensions are 600x100 pixels, but should be exactly 433x50 pixels.']);
        await php(`remove_theme_mod('header_row_enable'); remove_theme_mod('header_row_image');`);
    });

    test('the row with the logo and name of the site can be turned off', async ({ adminPage: page, visitorPage }) => {
        test.fail(true, 'B29: nothing uses this setting, nor "Header Name Within Breadcrumb Row"');
        for (const on of [true, false]) {
            await customize(page);
            await set(page, { breadcrumb_row_enable: on });
            expect(await publish(page)).toEqual([]);
            await visitorPage.goto('/');
            await expect(visitorPage.locator('#site-name-logo-banner')).toBeVisible({ visible: on, timeout: 5_000 });
        }
    });

    test('the site can show a single instance', async ({ adminPage: page, visitorPage, php, tutorial }) => {
        const instance = await tutorial('instance', 4);
        const scene = await tutorial('scene', 10);
        await customize(page);
        const choices = await page.evaluate(() => [...document.querySelectorAll('#customize-control-single_instance_id option')].map((option) => (option as HTMLOptionElement).text.trim()));
        expect(choices).toEqual(['Show all instances', 'Example Instance 1', 'Example Instance 2', 'Example Instance 3']);
        await set(page, { single_instance_id: String(instance.id) });
        expect(await publish(page)).toEqual([]);

        await visitorPage.goto('/');
        await expect(visitorPage).toHaveURL(scene.url);
        await expect(visitorPage.locator('footer.site-footer .footer-column-title')).toHaveText(['First column', 'Second column', 'Third column', 'Sitewide Footer Title']);
        const response = await visitorPage.request.get('/', { maxRedirects: 0 });
        expect(response.status()).toBe(302);

        // Once its overview is a draft, all instances are back, and it can no longer be chosen.
        await php(`update_post_meta(${scene.id}, 'scene_published', 'draft');`);
        await visitorPage.goto('/');
        await expect(visitorPage).toHaveURL(/:\d+\/$/);
        await customize(page);
        await set(page, { single_instance_id: '0' });
        await set(page, { single_instance_id: String(instance.id) });
        expect(await publish(page)).toEqual(['Choose a published instance with a published overview scene or page.']);
        await php(`update_post_meta(${scene.id}, 'scene_published', 'published'); set_theme_mod('single_instance_id', 0);`);
    });

    test('the colours of the theme', async ({ adminPage: page, visitorPage, tutorial }) => {
        const colors = ['#101010', '#fafa10', '#303030', '#404040', '#505050', '#f6f6e0'];
        const rgb = (i: number) => `rgb(${[1, 3, 5].map((at) => parseInt(colors[i - 1].slice(at, at + 2), 16)).join(', ')})`;
        await customize(page);
        await set(page, Object.fromEntries(colors.map((color, i) => [`theme_color_${i + 1}`, color])));
        expect(await publish(page)).toEqual([]);

        await visitorPage.goto('/');
        await expect(visitorPage.locator('#navbar-inner')).toHaveCSS('background-color', rgb(1));
        await expect(visitorPage.locator('footer.site-footer')).toHaveCSS('background-color', rgb(1));
        await expect(visitorPage.locator('.instance_published_button').first()).toHaveCSS('color', rgb(2));
        await expect(visitorPage.locator('.footer-column-title').first()).toHaveCSS('color', rgb(2));
        await expect(visitorPage.locator('.instance_type_title').first()).toHaveCSS('color', rgb(3));
        await expect(visitorPage.locator('#site-name-logo-banner')).toHaveCSS('background-color', rgb(4));
        await expect(visitorPage.locator('#entire_thing')).toHaveCSS('background-color', rgb(6));

        await visitorPage.goto((await tutorial('scene', 7)).url);
        await expect(visitorPage.locator('#title-container h1')).toHaveCSS('color', rgb(3));
        await expect(visitorPage.locator('#toc-container a').first()).toHaveCSS('color', rgb(5));
        await expect(visitorPage.locator('#title-container .accordion-button').first()).toHaveCSS('background-color', rgb(1));
    });

    test('opening the Customizer gives no PHP notice', async ({ adminPage: page, allowed }) => {
        test.fail(true, 'B33: the menus are taken out in a way that WordPress warns about');
        allowed.php = [];
        await customize(page);
    });
});

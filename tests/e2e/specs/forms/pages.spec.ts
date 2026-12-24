import type { Page } from '@playwright/test';
import { test, expect } from '../../fixtures/playground';

/** WordPress pages that belong to an instance (PAG-01 to PAG-04). */

async function openEditor(page: Page, url: string): Promise<void> {
    await page.goto(url);
    await page.waitForFunction(() => (window as any).wp?.data?.select('core/editor')?.getCurrentPostId?.());
    // Its welcome guide lies over everything.
    await page.evaluate(() => (window as any).wp.data.dispatch('core/preferences').set('core/edit-post', 'welcomeGuide', false));
    await expect(page.locator('select[name="graphic_data_page_instance"]')).toBeAttached();
}

/** Click Save, and wait until the box with the instance is saved too. */
async function save(page: Page): Promise<void> {
    // The editor saves if something of its own has changed too.
    await page.evaluate(() => (window as any).wp.data.dispatch('core/editor').editPost({ excerpt: String(Math.random()) }));
    const box = page.waitForResponse((response) => response.request().method() === 'POST' && response.url().includes('meta-box-loader'));
    await page.getByRole('region', { name: 'Editor top bar' }).getByRole('button', { name: 'Save', exact: true }).click();
    await box;
    await page.waitForFunction(() => !(window as any).wp.data.select('core/edit-post').isSavingMetaBoxes());
}

test('a page can be put in an instance and its menu', async ({ adminPage: page, visitorPage, php, tutorial }) => {
    test.setTimeout(150_000);
    const { id } = await tutorial('page', 100);
    const instance = await tutorial('instance', 4);
    await openEditor(page, `/wp-admin/post.php?post=${id}&action=edit`);
    const select = page.locator('select[name="graphic_data_page_instance"]');
    const box = page.locator('#graphic_data_page_instance_in_navbar');
    const order = page.locator('#scene_order');
    expect((await select.locator('option').allInnerTexts()).map((text) => text.trim())).toEqual(expect.arrayContaining(['Example Instance 1', 'Example Instance 2', 'Example Instance 3']));

    await box.uncheck();
    await expect(order).toBeHidden();
    await box.check();
    await expect(order).toBeVisible();
    await select.selectOption(String(instance.id));
    await order.selectOption('3');
    await save(page);
    const meta = () => php(`return array(get_post_meta(${id}, 'scene_location', true), get_post_meta(${id}, 'graphic_data_page_instance_in_navbar', true), (int) get_post_meta(${id}, 'scene_order', true));`);
    expect(await meta()).toEqual([String(instance.id), '1', 3]);
    await openEditor(page, `/wp-admin/post.php?post=${id}&action=edit`);
    await expect(select).toHaveValue(String(instance.id));
    await expect(box).toBeChecked();
    await expect(order).toHaveValue('3');

    // It moves to the address and the menu of the instance.
    const link = await php(`return get_permalink(${id});`);
    expect(link).toMatch(/\/example-instance-2\/example-page-1\/$/);
    expect((await visitorPage.goto(link))?.status()).toBe(200);
    await expect(visitorPage.locator('.graphic-data-page-title, h1').first()).toHaveText('Example Page 1');
    await expect(visitorPage.locator('#navbar-inner').getByRole('link', { name: 'Example Page 1' })).toHaveCount(1);

    // The old address no longer has it.
    const old = await visitorPage.request.get('/example-instance-1/example-page-1/', { maxRedirects: 0 });
    expect(old.status()).not.toBe(200);

    await box.uncheck();
    await save(page);
    expect((await meta())[1]).toBeFalsy();
    await visitorPage.goto(link);
    await expect(visitorPage.locator('#navbar-inner').getByRole('link', { name: 'Example Page 1' })).toHaveCount(0);
});

test('a page without an instance leads to the front page', async ({ visitorPage: page, php, tutorial }) => {
    const { id } = await tutorial('page', 101);
    await php(`update_post_meta(${id}, 'scene_location', 'none');`);
    await page.goto(`/?page_id=${id}`);
    await expect(page).toHaveURL(/:\d+\/$/);
});

test('values that are not on offer are not saved', async ({ adminPage: page, php, tutorial }) => {
    const { id } = await tutorial('page', 102);
    await openEditor(page, `/wp-admin/post.php?post=${id}&action=edit`);
    await page.evaluate(() => {
        document.querySelector('select[name="graphic_data_page_instance"]')!.innerHTML = '<option value="99999" selected>x</option>';
        document.querySelector('#scene_order')!.innerHTML = '<option value="77" selected>x</option>';
    });
    await page.locator('#graphic_data_page_instance_in_navbar').check();
    await save(page);
    expect(await php(`return array(get_post_meta(${id}, 'scene_location', true), (int) get_post_meta(${id}, 'scene_order', true));`)).toEqual(['none', 1]);
});

test('the editor says so when a page is the overview of its instance', async ({ adminPage: page, php, tutorial }) => {
    const { id } = await tutorial('page', 100);
    const instance = await tutorial('instance', 5);
    const notice = page.getByText('This page is the overview scene for the "Example Instance 3" Instance and serves as its landing page.').first();
    await php(`update_post_meta(${id}, 'scene_location', '${instance.id}');`);
    await openEditor(page, `/wp-admin/post.php?post=${id}&action=edit`);
    await expect(notice).toHaveCount(0);
    await php(`update_post_meta(${instance.id}, 'instance_overview_scene', ${id});`);
    await openEditor(page, `/wp-admin/post.php?post=${id}&action=edit`);
    await expect(notice).toBeVisible();
    // The list of pages marks it too.
    await page.goto('/wp-admin/edit.php?post_type=page');
    await expect(page.locator(`#post-${id} .column-scene_overview .dashicons-yes`)).toBeVisible();
    await expect(page.locator('.column-scene_overview .dashicons-yes')).toHaveCount(1);
    await expect(page.locator(`#post-${id} .column-scene_location`)).toHaveText('Example Instance 3');
});

import type { Page } from '@playwright/test';
import { expect } from './playground';

/** Put a block in a page of the tutorial. The theme only shows pages that belong to an Instance. */
export const pageWith = (php: (code: string) => Promise<any>, block: string): Promise<string> =>
    php(`
        $page = get_page_by_path('example-page-1') ?: get_posts(array('post_type' => 'page', 'name' => 'example-page-1'))[0];
        wp_update_post(array('ID' => $page->ID, 'post_content' => '${block}'));
        return get_permalink($page->ID);`);

/** Open a page in the block editor. */
export async function openEditor(page: Page, url: string): Promise<void> {
    await page.goto(url);
    await page.waitForFunction(() => (window as any).wp?.data?.select('core/editor')?.getCurrentPostId?.());
    // Its welcome guide lies over everything.
    await page.evaluate(() => (window as any).wp.data.dispatch('core/preferences').set('core/edit-post', 'welcomeGuide', false));
    await expect(page.locator('select[name="graphic_data_page_instance"]')).toBeAttached();
}

/** Click Save, and wait until the box with the instance is saved too. */
export async function saveInEditor(page: Page): Promise<void> {
    // The editor saves if something of its own has changed too.
    await page.evaluate(() => (window as any).wp.data.dispatch('core/editor').editPost({ excerpt: String(Math.random()) }));
    const box = page.waitForResponse((response) => response.request().method() === 'POST' && response.url().includes('meta-box-loader'));
    await page.getByRole('region', { name: 'Editor top bar' }).getByRole('button', { name: 'Save', exact: true }).click();
    await box;
    await page.waitForFunction(() => !(window as any).wp.data.select('core/edit-post').isSavingMetaBoxes());
}

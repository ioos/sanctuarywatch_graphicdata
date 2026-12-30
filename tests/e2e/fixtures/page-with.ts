import type { Page } from '@playwright/test';
import { expect } from './playground';

/** Put a block in a page of the tutorial. The theme only shows pages that belong to an Instance. */
export const pageWith = (php: (code: string) => Promise<any>, block: string): Promise<string> =>
    php(`
        $page = get_page_by_path('example-page-1') ?: get_posts(array('post_type' => 'page', 'name' => 'example-page-1'))[0];
        wp_update_post(array('ID' => $page->ID, 'post_content' => '${block}'));
        return get_permalink($page->ID);`);

/** Open a page in the block editor, as the administrator. */
export async function openEditor(page: Page, php: (code: string) => Promise<any>, url: string): Promise<void> {
    // Its welcome guide lies over everything. Switched off in the open editor, it comes back
    // when the server answers late, so the site has to know beforehand that it was seen.
    await php(`
        $settings = get_user_option('persisted_preferences') ?: array();
        $settings['core/edit-post']['welcomeGuide'] = false;
        $settings['_modified'] = gmdate('Y-m-d\\TH:i:s.000\\Z');
        update_user_option(get_current_user_id(), 'persisted_preferences', $settings);
        return null;`);
    await page.goto(url);
    await page.waitForFunction(() => (window as any).wp?.data?.select('core/editor')?.getCurrentPostId?.());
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

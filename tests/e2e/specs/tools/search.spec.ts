import type { Page } from '@playwright/test';
import { test, expect } from '../../fixtures/playground';
import { settle } from '../../fixtures/scene-page';

/** Graphic Data → Search (TL-02): finds content of the plugin by title and by the text in its fields. */

const rows = (page: Page) => page.locator('table.wp-list-table tbody tr');
async function search(page: Page, text: string): Promise<void> {
    await page.goto('/wp-admin/admin.php?page=graphic-data-search');
    await page.locator('input[name="s"]:visible').fill(text);
    await page.locator('#submit').click();
    await expect(page.locator('input[name="s"]:visible')).toHaveValue(text);
}
async function column(page: Page, number: number): Promise<string[]> {
    // The top of a page can be there before its last rows.
    await page.waitForLoadState('domcontentloaded');
    return rows(page).locator(`td:nth-child(${number})`).allInnerTexts();
}

test('finds each type of content by its title, and leads to its edit screen', async ({ adminPage: page, tutorial }) => {
    for (const [type, id] of [['instance', 3], ['scene', 10], ['modal', 16], ['figure', 45]] as const) {
        const post = await tutorial(type, id);
        await search(page, post.title);
        const link = rows(page).filter({ has: page.locator('td', { hasText: new RegExp(`^${type}$`) }) }).locator(`a[href*="post=${post.id}&"]`);
        await expect(link, type).toHaveText(post.title);
        await link.click();
        await expect(page.locator('#title')).toHaveValue(post.title);
        await settle(page); // Leaving earlier cuts off what the form still loads.
    }
});

test('finds text in a field, also with special characters, and nothing else', async ({ adminPage: page, php, tutorial }) => {
    const modal = await tutorial('modal', 16);
    await php(`update_post_meta(${modal.id}, 'modal_tagline', '<p>100%_sure it\\'s "unique" here</p>'); return null;`);
    for (const text of ['100%_sure', "it's", '"unique"']) {
        await search(page, text);
        await expect(page.getByRole('heading', { level: 2 })).toHaveText(`1 result(s) for "${text}"`);
        await expect(rows(page).locator('a')).toHaveAttribute('href', new RegExp(`post=${modal.id}&`));
    }
    await search(page, 'no%such_text');
    await expect(page.getByText('No matching posts found.')).toBeVisible();
    // Tags are left out of what is searched for.
    await page.goto(`/wp-admin/admin.php?page=graphic-data-search&s=${encodeURIComponent('"><b class="mine">sure it')}`);
    await expect(page.locator('#wpbody-content b.mine')).toHaveCount(0);

    await php(`wp_trash_post(${modal.id}); return null;`);
    await search(page, '100%_sure');
    await expect(page.getByText('No matching posts found.')).toBeVisible();
    await php(`wp_untrash_post(${modal.id}); wp_publish_post(${modal.id}); return null;`);
});

test('the columns sort both ways', async ({ adminPage: page }) => {
    await search(page, 'Image');
    for (const [name, number] of [['Post Type', 2], ['Instance', 3], ['Title', 1]] as const) {
        for (const direction of [1, -1]) {
            await page.locator('table.wp-list-table thead').getByRole('link', { name }).click();
            await expect(page.locator('table.wp-list-table thead th').nth(number - 1)).toHaveText(new RegExp(direction === 1 ? '↑' : '↓'));
            const values = (await column(page, number)).map((text) => text.toLowerCase());
            expect(values.length).toBeGreaterThan(5);
            expect(values, `${name} ${direction}`).toEqual([...values].sort((a, b) => (a < b ? -direction : a > b ? direction : 0)));
        }
    }
});

test('an Author finds only what is in their instance', async ({ authorPage: page, tutorial }) => {
    await search(page, 'Image');
    const instances = new Set(await column(page, 3));
    expect([...instances]).toEqual([(await tutorial('instance', 4)).title]);
});

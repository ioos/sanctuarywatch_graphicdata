import type { Page } from '@playwright/test';
import { test, expect } from '../../fixtures/playground';

/** Graphic Data → Instance Types (ITY-01 to ITY-05): the kinds of instance, and their order on the public site. */

const row = (page: Page, name: string) => page.locator('table.wp-list-table tbody tr').filter({ has: page.locator('td:first-child', { hasText: new RegExp(`^${name}$`) }) });
const open = (page: Page) => page.goto('/wp-admin/admin.php?page=manage-instance-types');
const typeId = (name: string) => `$t = get_term_by('name', '${name}', 'instance_type'); return $t ? $t->term_id : 0;`;

test('the list shows each type with its order and menu name', async ({ adminPage: page }) => {
    await open(page);
    await expect(row(page, 'First Instance Type').locator('td')).toContainText(['First Instance Type', 'tutorial-instance-example-1', '', '2', 'Example 1']);
    await expect(row(page, 'Second Instance Type').locator('td')).toContainText(['Second Instance Type', 'tutorial-instance-example-2', '', '3', 'Example 2']);
});

test('a new type needs a name, order and menu name, and can then be chosen for an instance', async ({ adminPage: page, tutorial, php }) => {
    await open(page);
    const values = { term_name: "Research & 'Field' Sites", instance_order: '7', instance_navbar_name: 'Research & "Field"' };
    for (const [field, value] of Object.entries(values)) {
        await page.getByRole('button', { name: 'Add New Instance Type' }).click();
        expect(await page.locator(`#${field}`).evaluate((el: HTMLInputElement) => el.validity.valueMissing), field).toBe(true);
        await page.locator(`#${field}`).fill(value);
    }
    await page.locator('#term_slug').fill('Research Sites');
    await page.locator('#term_description').fill('Where we work <b>outside</b>');
    await page.getByRole('button', { name: 'Add New Instance Type' }).click();
    const added = page.locator('table.wp-list-table tbody tr', { hasText: 'research-sites' });
    await expect(added.locator('td')).toContainText([values.term_name, 'research-sites', 'Where we work', '7', values.instance_navbar_name]);

    const id = await php(`return get_term_by('slug', 'research-sites', 'instance_type')->term_id;`);
    await page.goto((await tutorial('instance', 3)).editUrl);
    await expect(page.locator(`[name="instance_type"] option[value="${id}"]`)).toBeAttached();

    await open(page);
    await added.getByRole('button', { name: 'Edit' }).click();
    await expect(page.locator('#edit_term_name')).toHaveValue(values.term_name);
    await expect(page.locator('#edit_instance_navbar_name')).toHaveValue(values.instance_navbar_name);
});

test('the form of an instance lists the types by name', async ({ adminPage: page, tutorial }) => {
    test.fail(true, 'B49: it shows their slugs, such as "Tutorial-instance-example-1"');
    await page.goto((await tutorial('instance', 3)).editUrl);
    await expect(page.locator('[name="instance_type"] option', { hasText: 'First Instance Type' })).toBeAttached({ timeout: 5_000 });
});

test('a type with a name that is taken says so', async ({ adminPage: page, php }) => {
    test.fail(true, 'B48: the page loads again without a message, and nothing is added');
    await open(page);
    await page.locator('#term_name').fill('First Instance Type');
    await page.locator('#instance_order').fill('9');
    await page.locator('#instance_navbar_name').fill('Again');
    await page.getByRole('button', { name: 'Add New Instance Type' }).click();
    await expect(row(page, 'First Instance Type')).toHaveCount(1);
    expect(await php(`return count(get_terms(array('taxonomy' => 'instance_type', 'name' => 'First Instance Type', 'hide_empty' => false)));`)).toBe(1);
    await expect(page.locator('.notice, .error').filter({ hasText: /exists|already/i })).toBeVisible({ timeout: 5_000 });
});

test('editing changes the menu and the front page', async ({ adminPage: page, visitorPage }) => {
    await open(page);
    await row(page, 'First Instance Type').getByRole('button', { name: 'Edit' }).click();
    await expect(page.locator('#edit-form')).toBeVisible();
    await expect(page.locator('#edit_term_name')).toHaveValue('First Instance Type');
    await expect(page.locator('#edit_instance_order')).toHaveValue('2');
    await expect(page.locator('#edit_instance_navbar_name')).toHaveValue('Example 1');
    await page.locator('#edit_term_name').fill('Renamed Type');
    await page.locator('#edit_instance_navbar_name').fill('Renamed');
    await page.getByRole('button', { name: 'Update Instance Type' }).click();
    await expect(row(page, 'Renamed Type')).toContainText('Renamed');

    await visitorPage.goto('/');
    await expect(visitorPage.locator('#navbarColor01 .dropdown-toggle').first()).toHaveText(/^\s*Renamed\s*$/);
    await expect(visitorPage.locator('#entire_thing h2').first()).toHaveText('Renamed Type');
});

test('the order decides the order on the front page and in the menu', async ({ adminPage: page, visitorPage }) => {
    const orders = async () => {
        await visitorPage.goto('/');
        return { page: await visitorPage.locator('#entire_thing h2').allInnerTexts(), menu: await visitorPage.locator('#navbarColor01 .dropdown-toggle').allInnerTexts() };
    };
    const before = await orders();
    await open(page);
    await row(page, before.page[0]).getByRole('button', { name: 'Edit' }).click();
    await page.locator('#edit_instance_order').fill('5'); // Between the second and the one added above.
    await page.getByRole('button', { name: 'Update Instance Type' }).click();
    await expect(row(page, before.page[0]).locator('td').nth(3)).toHaveText('5');
    const swapped = ([first, second, ...rest]: string[]) => [second, first, ...rest];
    expect(await orders()).toEqual({ page: swapped(before.page), menu: swapped(before.menu) });
});

test('deleting a type asks first; its instances stay, but are no longer listed', async ({ adminPage: page, visitorPage, php, tutorial }) => {
    const instance = await tutorial('instance', 3);
    const name: string = await php(`return get_term((int) get_post_meta(${instance.id}, 'instance_type', true))->name;`);
    await open(page);
    page.once('dialog', (dialog) => dialog.dismiss());
    await row(page, name).getByRole('button', { name: 'Delete' }).click();
    expect(await php(typeId(name))).not.toBe(0);

    page.once('dialog', (dialog) => dialog.accept());
    await row(page, name).getByRole('button', { name: 'Delete' }).click();
    await expect(row(page, name)).toHaveCount(0);
    expect(await php(typeId(name))).toBe(0);

    expect(await php(`return get_post_status(${instance.id});`)).toBe('publish');
    await visitorPage.goto('/');
    await expect(visitorPage.locator('#entire_thing h2', { hasText: name })).toHaveCount(0);
    await expect(visitorPage.locator('#entire_thing')).not.toContainText(instance.title);
    // Its scenes still open, and it can be given another type.
    expect((await visitorPage.goto((await tutorial('scene', 6)).url))?.status()).toBe(200);
    await page.goto(instance.editUrl);
    await expect(page.locator('[name="instance_type"]')).toBeVisible();
});

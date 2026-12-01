import { test, expect } from '../../fixtures/playground';

/**
 * Tier 2: the "icon already claimed" warning on the Modal edit screen
 * (Graphic_Data_Validation::validate_modal()).
 *
 * Icon IDs are text, such as "Code-Block", and must be compared as text:
 *   - Saving a Modal with its own icon gives no warning
 *   - Saving it with an icon of another Modal in the Scene warns, and saves
 *   - Going back to its own icon clears the warning
 *   - Messages are shown once, on that Modal only (Graphic_Data_Utility)
 *
 * Uses the Interactive Bar Chart modal in Example Scene 2 (Table), and leaves
 * it with the icon it started with.
 */

const WARNING = 'This icon has already been claimed by one or more other modals.';

test.describe('Modal: icon already claimed', () => {
    test('warns only when another Modal of the Scene has the icon', async ({ adminPage }) => {
        test.slow(); // Several saves and page loads.
        await adminPage.goto('/wp-admin/edit.php?post_type=modal&s=Code+Block');
        const otherUrl = (await adminPage.locator('#the-list tr')
            .filter({ hasText: 'Example Scene 2 (Table)' }).locator('.row-title').first().getAttribute('href'))!;
        await adminPage.goto('/wp-admin/edit.php?post_type=modal&s=Interactive+Bar');
        const row = adminPage.locator('#the-list tr').filter({ hasText: 'Example Scene 2 (Table)' });
        await expect(row).toHaveCount(1);
        await row.locator('.row-title').click();
        await adminPage.waitForURL(/post\.php\?post=\d+/);

        const icons = adminPage.locator('select[name="modal_icons"]');
        const saveWithIcon = async (icon: string) => {
            await adminPage.waitForLoadState('networkidle');
            await expect(icons.locator(`option[value="${icon}"]`)).toHaveCount(1);
            await adminPage.waitForTimeout(1200); // admin-modal.js page-load grace period.
            await icons.selectOption(icon);
            await adminPage.waitForLoadState('networkidle');
            const loaded = adminPage.waitForEvent('load', { timeout: 60_000 });
            await adminPage.locator('#publish').click();
            await loaded;
            await adminPage.waitForLoadState('networkidle');
            await expect(adminPage.locator('body')).toContainText(/Modal created or updated/i);
            await expect(icons).toHaveValue(icon);
        };

        await adminPage.waitForLoadState('networkidle');
        const own = await icons.inputValue();
        expect(own).not.toMatch(/^\d*$/);
        expect(own).not.toBe('Code-Block');

        await saveWithIcon(own);
        await expect(adminPage.locator('body')).not.toContainText(WARNING);

        await saveWithIcon('Code-Block');
        await expect(adminPage.locator('body')).toContainText(WARNING);

        // Messages are shown once: neither a reload nor another Modal repeats them.
        const editUrl = adminPage.url();
        await adminPage.reload({ waitUntil: 'networkidle' });
        await expect(adminPage.locator('body')).not.toContainText(WARNING);
        await expect(adminPage.locator('body')).not.toContainText(/Modal created or updated/i);

        // Messages a save left unseen belong to this Modal only, and the next
        // save replaces them. So post the form without following the redirect.
        const saveUnseen = async () => {
            const saved = await adminPage.evaluate(async () => {
                const form = document.querySelector('form#post') as HTMLFormElement;
                const body = new FormData(form);
                body.set('save', 'Save');
                const response = await fetch('/wp-admin/post.php', { method: 'POST', body, redirect: 'manual' });
                return response.type;
            });
            expect(saved).toBe('opaqueredirect');
        };
        await saveUnseen();
        await adminPage.goto(otherUrl, { waitUntil: 'networkidle' });
        await expect(adminPage.locator('body')).not.toContainText(WARNING);
        await expect(adminPage.locator('body')).not.toContainText(/Modal created or updated/i);
        await adminPage.goto(editUrl, { waitUntil: 'networkidle' });
        await expect(adminPage.locator('body')).toContainText(WARNING);

        await saveUnseen();
        await saveWithIcon(own);
        await expect(adminPage.locator('body')).not.toContainText(WARNING);
    });
});

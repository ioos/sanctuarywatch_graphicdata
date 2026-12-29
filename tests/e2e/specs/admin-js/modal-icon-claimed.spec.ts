import { clickSave } from '../../fixtures/edit-form';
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
 * Uses the Bar Chart modal in Example Scene 2 (tutorial ID 25) and the icon of
 * that scene's Code Block modal (27), and leaves it with its own icon.
 */

const WARNING = 'This icon has already been claimed by one or more other modals.';

test.describe('Modal: icon already claimed', () => {
    test('warns only when another Modal of the Scene has the icon', async ({ adminPage, tutorial }) => {
        test.slow(); // Several saves and page loads.
        const { editUrl: otherUrl } = await tutorial('modal', 27);
        await adminPage.goto((await tutorial('modal', 25)).editUrl);

        const icons = adminPage.locator('select[name="modal_icons"]');
        const saveWithIcon = async (icon: string) => {
            await adminPage.waitForLoadState('networkidle');
            await expect(icons.locator(`option[value="${icon}"]`)).toHaveCount(1);
            await adminPage.waitForTimeout(1200); // admin-modal.js page-load grace period.
            await icons.selectOption(icon);
            await adminPage.waitForLoadState('networkidle');
            const loaded = adminPage.waitForEvent('load', { timeout: 60_000 });
            await clickSave(adminPage);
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

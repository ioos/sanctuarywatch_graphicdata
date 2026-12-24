import type { Page } from '@playwright/test';
import { test, expect } from '../../fixtures/playground';

/** Everything a visitor does with a mouse, with the keyboard only (QA-02). */

const focused = (page: Page) =>
    page.evaluate(() => {
        const el = document.activeElement as HTMLElement;
        return { text: el.innerText?.trim() || el.getAttribute('aria-label') || '', id: el.id, inModal: Boolean(el.closest('#myModal')) };
    });
/** Press Tab until what has the focus fits, as someone who looks for it does. */
async function tabTo(page: Page, fits: (now: Awaited<ReturnType<typeof focused>>) => boolean, most = 60): Promise<void> {
    const passed: string[] = [];
    for (let i = 0; i < most; i++) {
        await page.keyboard.press('Tab');
        const now = await focused(page);
        if (fits(now)) return;
        passed.push(now.text.slice(0, 20) || now.id || '?');
    }
    throw new Error(`Not reached with ${most} presses of Tab. Passed: ${passed.join(' > ')}`);
}

test('a modal opens, stays under the keys, and closes', async ({ scene, tutorial }) => {
    await scene.open((await tutorial('scene', 7)).url);
    const { page } = scene;
    await tabTo(page, ({ text }) => text === 'Image');
    await page.keyboard.press('Enter');
    await scene.expectModal('Image');
    // The focus goes into the modal and around in it, forwards and backwards.
    await expect.poll(async () => (await focused(page)).inModal).toBe(true);
    for (const key of ['Tab', 'Shift+Tab']) {
        const seen = new Set<string>();
        for (let i = 0; i < 25; i++) {
            await page.keyboard.press(key);
            const now = await focused(page);
            expect(now.inModal, `${key} left the modal after ${[...seen].join(' > ')}`).toBe(true);
            seen.add(now.id || now.text.slice(0, 20));
        }
        expect(seen.size, key).toBeGreaterThan(3);
    }
    await page.keyboard.press('Escape');
    await expect(scene.modal).toBeHidden();
});

test('after a modal closes, the focus is back where it was', async ({ scene, tutorial }) => {
    await scene.open((await tutorial('scene', 7)).url);
    const { page } = scene;
    await tabTo(page, ({ text }) => text === 'Image');
    await page.keyboard.press('Enter');
    await scene.expectModal('Image');
    await page.keyboard.press('Escape');
    await expect(scene.modal).toBeHidden();
    expect((await focused(page)).text).toBe('Image');
});

test('tabs of a modal change with the keyboard', async ({ scene, tutorial }) => {
    await scene.open((await tutorial('scene', 7)).url);
    await scene.openModal('Image');
    const { page } = scene;
    const second = scene.modal.locator('#myTab button[role="tab"]').nth(1);
    const label = (await second.innerText()).trim();
    const first = scene.modal.locator('#myTab button[role="tab"]').first();
    await tabTo(page, ({ text }) => text === label);
    await page.keyboard.press('Enter');
    await expect(second).toHaveAttribute('aria-selected', 'true');
    await expect(scene.modal.locator('[role="tabpanel"][id$="-2-pane"]')).toBeVisible();
    // From then on the arrow keys move between them, as in other tabs on the web.
    await page.keyboard.press('ArrowLeft');
    await expect(first).toHaveAttribute('aria-selected', 'true');
    await expect(scene.modal.locator('[role="tabpanel"][id$="-1-pane"]')).toBeVisible();
});

test('sections of an accordion open with the keyboard', async ({ scene, tutorial }) => {
    await scene.open((await tutorial('scene', 11)).url);
    const { page } = scene;
    const heading = scene.toc.locator('.accordion-button').first();
    const name = (await heading.innerText()).trim();
    const open = await heading.getAttribute('aria-expanded');
    await tabTo(page, ({ text }) => text === name);
    await page.keyboard.press('Enter');
    await expect(heading).toHaveAttribute('aria-expanded', open === 'true' ? 'false' : 'true');
});

test('the menu of the site opens with the keyboard', async ({ visitorPage: page }) => {
    await page.goto('/');
    const dropdown = page.locator('#navbarColor01 .dropdown-toggle').first();
    const name = (await dropdown.innerText()).trim();
    await tabTo(page, ({ text }) => text === name);
    await page.keyboard.press('Enter');
    const item = page.locator('#navbarColor01').getByRole('link', { name: 'Example Instance 1' });
    await expect(item).toBeVisible();
    await tabTo(page, ({ text }) => text === 'Example Instance 1', 5);
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/example-instance-1\/overview\/?$/);
});

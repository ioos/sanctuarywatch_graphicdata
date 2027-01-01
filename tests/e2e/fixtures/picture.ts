import type { Page } from '@playwright/test';
import { test as base, expect, type PlaygroundSite } from './playground';
import { settle } from './scene-page';

/**
 * Pictures of screens, compared with earlier ones (README.md, "Pictures").
 * pictures.config.ts says with which.
 *
 * Only the plugin and theme may change a picture. So what changes by itself is
 * made the same every time: dates here, addresses and times in picture(), and
 * the rest is hidden by pictures/picture.css.
 */

const frozen = new WeakSet<PlaygroundSite>();

export const test = base.extend<{ sameDates: void }>({
    sameDates: [
        async ({ site, php }, use) => {
            if (!frozen.has(site)) {
                // Seconds apart, so that lists keep their order.
                await php(`
                    global $wpdb;
                    foreach ($wpdb->get_col("SELECT ID FROM $wpdb->posts") as $id) {
                        $date = gmdate('Y-m-d H:i:s', strtotime('2026-01-15 10:00:00') + $id);
                        $wpdb->update($wpdb->posts, array('post_date' => $date, 'post_date_gmt' => $date, 'post_modified' => $date, 'post_modified_gmt' => $date), array('ID' => $id));
                    }
                    return null;`);
                frozen.add(site);
            }
            await use();
        },
        { auto: true },
    ],
});
export { expect };

/** Compare the page, or with `window` only what the window shows of it, with its earlier picture. */
export async function picture(page: Page, name: string, { window = false } = {}): Promise<void> {
    await settle(page);
    for (const frame of page.frames()) {
        await frame.evaluate(async () => {
            await document.fonts.ready;
            // Each copy of the test site has another address, and was made at another time.
            const same = (text: string) =>
                text
                    .replace(/127\.0\.0\.1:\d{5}/g, 'example.org')
                    .replace(/127\.0\.0\.1%3A\d{5}/g, 'example.org')
                    .replace(/\/uploads\/\d{4}\/\d{2}\//g, '/uploads/2026/01/')
                    // Always in the morning: the pictures must not depend on when they are taken.
                    .replace(/\b\d{1,2}:\d{2} (am|pm)\b/gi, (_, half: string) => (half === half.toUpperCase() ? '10:00 AM' : '10:00 am'))
                    // What a test has just made.
                    .replace(/\b[A-Z][a-z]+ \d{1,2}, \d{4} @/g, 'January 15, 2026 @')
                    .replace(/Last edited .+ ago/g, 'Last edited a while ago');
            const texts = document.createTreeWalker(document.documentElement, NodeFilter.SHOW_TEXT);
            for (let node = texts.nextNode(); node; node = texts.nextNode()) {
                const text = same(node.nodeValue!);
                if (text !== node.nodeValue) node.nodeValue = text;
            }
            for (const field of document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('input:not([type="file"]), textarea')) {
                const value = same(field.value);
                if (value !== field.value) field.value = value;
            }
        });
    }
    // Filling in a field scrolls to it. WordPress's menu stays in the window, and would lie across the middle of the picture.
    if (!window) {
        await page.evaluate(() => {
            (document.activeElement as HTMLElement | null)?.blur();
            scrollTo({ top: 0, behavior: 'instant' });
        });
    }
    await expect(page).toHaveScreenshot(`${name}.png`, { fullPage: !window });
}

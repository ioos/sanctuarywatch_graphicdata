import { expect, type Page } from '@playwright/test';

/** Presses a modal's Close button once its first chart has found its place, before it is drawn there. */
export async function closeWhenChartsStart(page: Page, closeButton: string): Promise<void> {
    await page.evaluate((selector) => {
        const watch = new MutationObserver(() => {
            if (!document.querySelector('[id^="javascript_figure_target"]')) return;
            watch.disconnect();
            // Not at once: a modal that is closed before that doesn't start its charts.
            setTimeout(() => document.querySelector<HTMLElement>(selector)!.click(), 0);
        });
        watch.observe(document.body, { childList: true, subtree: true });
    }, closeButton);
}

/**
 * The charts are gone, and so is what waited for them. Lets a minute pass on the page's
 * clock, which needs `page.clock.install()`: an error that one logs then fails the test.
 */
export async function expectChartsStopped(page: Page): Promise<void> {
    await expect(page.locator('[id^="javascript_figure_target"], [id^="plotlyFigure_"]')).toHaveCount(0);
    await page.clock.runFor(60_000);
}

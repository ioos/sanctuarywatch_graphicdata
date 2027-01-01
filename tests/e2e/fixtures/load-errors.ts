import type { Locator, Page } from '@playwright/test';

/** Two ways in which something doesn't load. */
export const FAILURES = ['an error from the server', 'a lost connection'] as const;

/** Keep what matches from loading, until the function that this returns is called. */
export async function breakLoading(page: Page, url: RegExp, failure: (typeof FAILURES)[number]): Promise<() => Promise<void>> {
    await page.route(url, (route) => (failure === 'a lost connection' ? route.abort('connectionfailed') : route.fulfill({ status: 500, contentType: 'text/html', body: 'Error' })));
    return () => page.unroute(url);
}

/** The messages for visitors, as screen readers announce them. */
export const loadError = (place: Page | Locator): Locator => place.locator('.figure-error').getByRole('alert');

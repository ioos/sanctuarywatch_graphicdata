import type { BrowserContext, Page, Request } from '@playwright/test';

/**
 * What each page is loading. Playwright's "networkidle" can't tell: it comes
 * once per page that is opened, so after that, waiting for it takes no time,
 * even if a click has just made the page load something else.
 */
const loading = new WeakMap<Page, Set<Request>>();

/** The page a request belongs to; service workers have none. */
function pageOf(request: Request): Page | null {
    try {
        return request.frame().page();
    } catch {
        return null;
    }
}

export function trackLoading(context: BrowserContext): void {
    context.on('page', (page) => {
        const requests = new Set<Request>();
        loading.set(page, requests);
        // What the page before it was loading doesn't always end.
        page.on('framenavigated', (frame) => frame === page.mainFrame() && requests.clear());
    });
    context.on('request', (request) => {
        const page = pageOf(request);
        if (page && /^https?:/.test(request.url())) loading.get(page)?.add(request);
    });
    const done = (request: Request) => {
        const page = pageOf(request);
        if (page) loading.get(page)?.delete(request);
    };
    context.on('requestfinished', done);
    context.on('requestfailed', done);
}

/** Wait until a page has loaded nothing for half a second, or until the time is up. */
export async function finishedLoading(page: Page, timeout: number): Promise<void> {
    const end = Date.now() + timeout;
    await page.waitForLoadState('load', { timeout }).catch(() => {});
    for (let quiet = Date.now(); Date.now() < end && Date.now() - quiet < 500; ) {
        await page.waitForTimeout(50);
        if (loading.get(page)?.size) quiet = Date.now();
    }
}

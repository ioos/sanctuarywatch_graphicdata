import type { Page } from '@playwright/test';
import { test, expect } from '../../fixtures/playground';

/**
 * What a page costs a visitor (QA-03). Time depends on the computer, so these
 * count what doesn't: requests and bytes. Time only has a generous limit.
 */

function count(page: Page) {
    const urls: string[] = [];
    const sizes: Promise<number>[] = [];
    page.on('request', (request) => request.url().startsWith('http') && urls.push(request.url()));
    page.on('response', (response) => sizes.push(response.body().then((body) => body.length, () => 0)));
    return { urls, kilobytes: async () => Math.round((await Promise.all(sizes)).reduce((sum, size) => sum + size, 0) / 1024) };
}
const plotly = (urls: string[]) => urls.filter((url) => /plotly/i.test(new URL(url).pathname) && !/graphic_data_plugin/.test(url));

test('a scene loads quickly, and without what only its figures need', async ({ scene, tutorial }, testInfo) => {
    const { page } = scene;
    const seen = count(page);
    const started = Date.now();
    await scene.open((await tutorial('scene', 7)).url);
    const milliseconds = Date.now() - started;
    await page.waitForLoadState('networkidle');
    const cost = { milliseconds, requests: seen.urls.length, kilobytes: await seen.kilobytes() };
    testInfo.annotations.push({ type: 'cost', description: JSON.stringify(cost) });
    // 24 Dec 2026: 43 requests and 1932 kB, without compression, which the test site doesn't do.
    expect(cost.requests).toBeLessThan(55);
    expect(cost.kilobytes).toBeLessThan(2_500);
    expect(cost.milliseconds).toBeLessThan(30_000);
    expect(plotly(seen.urls)).toEqual([]);
    expect(seen.urls.filter((url) => /leaflet|tabulator/i.test(url) && !/graphic_data_plugin/.test(url))).toEqual([]);

    // Images need no Plotly either; the first chart brings it, once.
    await scene.openModal('Image');
    await scene.close();
    expect(plotly(seen.urls)).toEqual([]);
    for (const icon of ['Interactive-Bar-Chart', 'Interactive-Line-Chart', 'Interactive-Bar-Chart'] as const) {
        await scene.openModal(icon);
        await scene.close();
    }
    expect(plotly(seen.urls)).toHaveLength(1);
});

test('the front page is light', async ({ visitorPage: page }, testInfo) => {
    const seen = count(page);
    const started = Date.now();
    await page.goto('/', { waitUntil: 'networkidle' });
    const cost = { milliseconds: Date.now() - started, requests: seen.urls.length, kilobytes: await seen.kilobytes() };
    testInfo.annotations.push({ type: 'cost', description: JSON.stringify(cost) });
    // 24 Dec 2026: 18 requests and 1066 kB.
    expect(cost.requests).toBeLessThan(25);
    expect(cost.kilobytes).toBeLessThan(1_500);
    expect(cost.milliseconds).toBeLessThan(20_000);
});

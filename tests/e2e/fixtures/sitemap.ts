import type { Page } from '@playwright/test';

/** The addresses that the site tells search engines about, by list: "posts-scene", "taxonomies-category". */
export async function readSitemap(page: Page): Promise<Record<string, string[]>> {
    const addresses = async (url: string) => [...(await (await page.request.get(url)).text()).matchAll(/<loc>(.*?)<\/loc>/g)].map(([, address]) => address);
    const lists: Record<string, string[]> = {};
    for (const list of await addresses('/wp-sitemap.xml')) lists[list.match(/wp-sitemap-(.*)-\d+\.xml/)![1]] = await addresses(list);
    return lists;
}

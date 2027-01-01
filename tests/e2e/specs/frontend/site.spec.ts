import type { Page } from '@playwright/test';
import { test, expect } from '../../fixtures/playground';
import { expectNoSidewaysScroll } from '../../fixtures/scene-page';

/**
 * The parts around the scenes (TEST-PLAN.md, N1): front page, navigation,
 * search, footer, About and WordPress pages.
 */

/** Open the menu where the window is too narrow to show it. */
async function openMenu(page: Page): Promise<void> {
	const toggler = page.locator('.navbar-toggler');
	if (await toggler.isVisible()) await toggler.click();
	await expect(page.locator('#navbarColor01')).toBeVisible();
	await expect(page.locator('#navbarColor01')).not.toHaveClass(/collapsing/);
}

test('the front page shows the introduction, code block and a tile for each instance', async ({ visitorPage: page, tutorial }) => {
	await page.goto('/');
	await expect(page.locator('body')).toContainText('Welcome to Graphic Data');
	await expect(page.locator('#front-page-code-block canvas')).toHaveCount(3);

	const content = page.locator('#entire_thing');
	await expect(content.getByRole('heading', { level: 2 })).toHaveText(['First Instance Type', 'Second Instance Type']);
	// Each tile leads to the overview scene of its instance.
	for (const [instance, scene] of [[3, 6], [4, 10], [5, 11]]) {
		const { pathname } = new URL((await tutorial('scene', scene)).url);
		await expect(content.locator(`a[href$="${pathname.replace(/\/$/, '')}"], a[href$="${pathname}"]`).first(), (await tutorial('instance', instance)).title).toBeVisible();
	}
	const images = content.locator('img');
	expect(await images.count()).toBeGreaterThanOrEqual(3);
	for (const image of await images.all()) {
		await image.scrollIntoViewIfNeeded();
		await expect.poll(() => image.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
	}
});

test('a tile opens the overview scene', async ({ visitorPage: page, tutorial }) => {
	const overview = await tutorial('scene', 6);
	await page.goto('/');
	await page.locator('#entire_thing a[href*="/overview"]').first().click();
	await expect(page).toHaveURL(overview.url);
	await expect(page.getByRole('heading', { level: 1, name: overview.title })).toBeVisible();
});

test('the menu of the site lists instances by type', async ({ visitorPage: page }) => {
	await page.goto('/');
	await openMenu(page);
	const menu = page.locator('#navbarColor01');
	await expect(menu.getByRole('button', { name: 'About', exact: true })).toBeVisible();
	const dropdowns = menu.locator('.dropdown-toggle');
	await expect(dropdowns).toHaveText([/Example 1/, /Example 2/]);

	const item = menu.getByRole('link', { name: 'Example Instance 1' });
	await expect(item).toBeHidden();
	await dropdowns.first().click();
	await expect(item).toBeVisible();
	await item.click();
	await expect(page).toHaveURL(/\/example-instance-1\/overview\/?$/);
});

test('the menu of an instance lists its scenes in order, then its pages', async ({ visitorPage: page, tutorial }) => {
	await page.goto((await tutorial('scene', 7)).url);
	await expect(page.locator('#navbar-inner .navbar-brand')).toHaveText('Example Instance 1');
	await openMenu(page);
	const links = page.locator('#navbarColor01 a.nav-link');
	await expect(links).toHaveText(['Overview', 'Example Scene 1 (Default)', 'Example Scene 2 (Table)', 'Example Scene 3 (Space)', 'Example Page 1']);
	await links.nth(4).click();
	await expect(page.getByRole('heading', { level: 1, name: 'Example Page 1' })).toBeVisible();
});

test('the menu closes again', async ({ visitorPage: page }, testInfo) => {
	test.skip(!/phone|tablet/.test(testInfo.project.name), 'The menu is always open there.');
	await page.goto('/');
	await openMenu(page);
	await page.locator('.navbar-toggler').click();
	await expect(page.locator('#navbarColor01')).toBeHidden();
});

test('a long name of the site fits the window, and leaves room for the menu button (B75)', async ({ visitorPage: page, php }) => {
	const name = await php(`return get_option('blogname');`);
	try {
		// The first one is too long for a line on any device; on a phone, so is the first word of the second one.
		for (const long of ['Florida Keys National Marine Sanctuary and the Waters around It, from Key Largo to the Dry Tortugas', 'Papahanaumokuakea Marine National Monument']) {
			await php(`update_option('blogname', '${long}'); return null;`);
			await page.goto('/');
			await expect(page.locator('#site-name-logo-banner')).toContainText(long);
			await expectNoSidewaysScroll(page);
			const toggler = page.locator('.navbar-toggler');
			// Wide windows always show the menu, and have no button.
			if (page.viewportSize()!.width < 992) await expect(toggler).toBeInViewport({ ratio: 1 });
			else await expect(toggler).toBeHidden();
			await openMenu(page);
		}
	} finally {
		await php(`update_option('blogname', '${name}'); return null;`);
	}
});

test('search finds text in captions, and can be limited to an instance', async ({ visitorPage: page }) => {
	await page.goto('/');
	await openMenu(page);
	const dialog = page.locator('#graphic-data-search-dialog');
	const trigger = page.locator('#graphic-data-search-trigger');

	await trigger.click();
	await expect(dialog).toBeVisible();
	await page.locator('#graphic-data-search-cancel').click();
	await expect(dialog).toBeHidden();
	await trigger.click();
	// Beside the dialog.
	await page.mouse.click(5, 5);
	await expect(dialog).toBeHidden();

	await trigger.click();
	// These words are in a figure's caption, not in any title.
	await page.locator('#graphic-data-search').fill('merely hungry');
	await dialog.getByRole('button', { name: 'Search' }).click();
	await expect(page.getByRole('heading', { level: 1 })).toContainText('merely hungry');
	const results = page.getByRole('link', { name: 'Catalog of Known Alien Species' });
	await expect(results).toHaveCount(5);

	await page.locator('#graphic-data-instance-filter').selectOption({ label: 'Example Instance 2' });
	await page.getByRole('button', { name: 'Filter' }).click();
	await expect(results).toHaveCount(1);

	// A result opens the figure's modal and tab.
	await results.first().click();
	await expect(page).toHaveURL(/\/example-instance-2\/space-base\/#table\/2/);
	await expect(page.locator('#modal-title')).toHaveText('Table');
	await expect(page.locator('#table-2-pane')).toBeVisible();
});

test('the footer has the columns of the instance and of the site', async ({ visitorPage: page, tutorial }, testInfo) => {
	const titles = page.locator('footer.site-footer .footer-column-title');
	await page.goto('/');
	await expect(titles).toHaveText(['Sitewide Footer Title']);
	await page.goto((await tutorial('scene', 7)).url);
	await expect(titles).toHaveText(['First column', 'Second column', 'Third column', 'Sitewide Footer Title']);

	const tops = await titles.evaluateAll((all) => all.map((el) => Math.round(el.getBoundingClientRect().top)));
	// Side by side, or stacked on phones.
	expect(new Set(tops).size).toBe(testInfo.project.name === 'phone' ? 4 : 1);
});

test('the About page shows its boxes', async ({ visitorPage: page }) => {
	const response = await page.goto('/about/');
	expect(response?.status()).toBe(200);
	for (const name of ['About Graphic Data', 'Graphic Data Credits', 'Learn More']) {
		await expect(page.getByRole('heading', { name })).toBeVisible();
	}
});

test('the text of the About page has a margin on both sides (B91)', async ({ visitorPage: page }) => {
	await page.goto('/about/');
	const width = await page.evaluate(() => document.documentElement.clientWidth);
	const content = page.locator('#entire_thing');
	for (const text of [content.getByRole('heading', { name: 'About Graphic Data' }), content.locator('.tagline-content > p').first(), content.locator('.tagline-content > details')]) {
		const box = (await text.boundingBox())!;
		expect.soft(box.x, 'left').toBeGreaterThanOrEqual(12);
		expect.soft(width - box.x - box.width, 'right').toBeGreaterThanOrEqual(12);
	}
});

test('WordPress pages belong to their instance', async ({ visitorPage: page }) => {
	for (const number of [1, 2, 3]) {
		await page.goto(`/example-instance-${number}/example-page-${number}/`);
		await expect(page.getByRole('heading', { level: 1, name: `Example Page ${number}` })).toBeVisible();
		await expect(page.locator('#navbar-inner .navbar-brand')).toHaveText(`Example Instance ${number}`);
	}
});

test('an address that does not exist gives a 404', async ({ visitorPage: page, allowConsoleErrors }) => {
	allowConsoleErrors([/status of 404/]);
	// The theme has no pages for categories, authors and dates.
	for (const url of ['/no-such-page/', '/example-instance-1/no-such-scene/', '/category/uncategorized/', '/author/admin/', `/${new Date().getUTCFullYear()}/`]) {
		const response = await page.goto(url);
		expect(response?.status(), url).toBe(404);
	}
});

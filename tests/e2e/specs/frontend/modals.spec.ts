import type { Page } from '@playwright/test';
import { closeWhenChartsStart, expectChartsStopped } from '../../fixtures/close-early';
import { test, expect } from '../../fixtures/playground';
import { expectAccordionsWork, expectNoSidewaysScroll, settle, toggleAccordion } from '../../fixtures/scene-page';

/** Modals (TEST-PLAN.md, N3), on a computer, a phone and a tablet. */

/** Go back to the page before. The browser logs an error for what a page is still loading when it is left. */
async function leave(page: Page): Promise<void> {
	await settle(page);
	await page.goBack();
}

test('a modal opens from the list as from its icon, with everything in it', async ({ scene, tutorial }, testInfo) => {
	await scene.open((await tutorial('scene', 7)).url);
	const phone = testInfo.project.name === 'phone';
	if (phone) await scene.activate('Image');
	else await scene.listItem('Image').click();
	await scene.expectModal('Image');

	const { modal, page } = scene;
	const tagline = modal.getByText('Scenes contain multiple Modals');
	if (phone) await toggleAccordion(modal.getByRole('button', { name: 'Tagline' }));
	await expect(tagline).toBeVisible();
	if (phone) {
		await toggleAccordion(modal.getByRole('button', { name: 'Tagline' }));
		await expect(tagline).toBeHidden();
	}
	for (const name of ['More Info', 'Media']) {
		await toggleAccordion(modal.getByRole('button', { name }));
		const link = modal.locator('.accordion-collapse.show a[href^="http"]').filter({ visible: true });
		await expect(link.first()).toBeVisible();
		await toggleAccordion(modal.getByRole('button', { name }));
		await expect(link).toHaveCount(0);
	}
	await expectAccordionsWork(modal.locator('#accordion-container'), [...(phone ? ['Tagline'] : []), 'More Info', 'Media']);
	await expect(modal.locator('.graphic-data-modal-edit-links')).toHaveCount(0);
	await expectNoSidewaysScroll(page);
});

test('tabs switch between figures, and the address follows', async ({ scene, tutorial }) => {
	await scene.open((await tutorial('scene', 7)).url);
	await scene.openModal('Table');
	await expect(scene.page).toHaveURL(/#table\/1$/);
	for (const [tab, title] of [
		[2, 'Catalog of Known Alien Species'],
		[3, 'Starship Perihelion Mission Telemetry'],
		[1, 'Galactic Freighter Fleet Registry'],
	] as const) {
		await scene.selectTab(tab);
		await expect(scene.pane).toHaveCount(1);
		await expect(scene.pane.locator('.figureTitle')).toHaveText(title);
		await expect(scene.pane.locator('.tabulator-row').first()).toBeVisible();
		await expect(scene.page).toHaveURL(new RegExp(`#table/${tab}$`));
	}
	await scene.close();
	await expect(scene.page).not.toHaveURL(/#/);
});

test('phones pick a topic from a list, other devices have tabs', async ({ scene, tutorial }, testInfo) => {
	await scene.open((await tutorial('scene', 7)).url);
	await scene.openModal('Table');
	const picker = scene.modal.locator('.gd-modal-topic-picker select');
	const tabs = scene.modal.locator('#myTab button[role="tab"]').filter({ visible: true });
	// The width decides here, not the device: an iPad held upright is 768 pixels wide.
	if ((scene.page.viewportSize()?.width ?? 0) <= 768) {
		await expect(picker).toBeVisible();
		await expect(picker.locator('option')).toHaveText(['Simple Table', 'Filter and Sort', 'Download Data']);
		await expect(tabs).toHaveCount(0);
	} else {
		await expect(picker).toBeHidden();
		await expect(tabs).toHaveText(['Simple Table', 'Filter and Sort', 'Download Data']);
	}
	expect(!/phone|tablet/.test(testInfo.project.name)).toBe(await tabs.count() > 0);
});

test('an address with a modal and tab opens them', async ({ scene, tutorial }) => {
	const { url } = await tutorial('scene', 10);
	await scene.page.goto(`${url}#table/3`);
	await scene.expectModal('Table');
	await expect(scene.modal.locator('#table-3-pane')).toBeVisible();
	await expect(scene.pane.locator('.figureTitle')).toHaveText('Starship Perihelion Mission Telemetry');
});

test('on a phone, the address of a modal also opens the section of its tile (B93)', async ({ scene, tutorial }, testInfo) => {
	test.skip(testInfo.project.name !== 'phone', 'Only phones have tiles.');
	const { page } = scene;
	await page.goto(`${(await tutorial('scene', 10)).url}#table`);
	await scene.expectModal('Table');
	await settle(page);
	await scene.close();
	await expect(scene.icon('Table')).toBeVisible();
	await expect(page.getByRole('button', { name: 'Second Section' })).toHaveAttribute('aria-expanded', 'true');
	await expect(page.getByRole('button', { name: 'First Section' })).toHaveAttribute('aria-expanded', 'false');
});

test('Back closes a modal, Forward opens it again, and the next Back leaves the page', async ({ scene, tutorial }, testInfo) => {
	const { page } = scene;
	const { url } = await tutorial('scene', 7);
	const icon = async () => scene.openModal('Table');
	const listEntry = async () => {
		await scene.listItem('Table').click();
		await scene.expectModal('Table');
	};
	for (const open of testInfo.project.name === 'phone' ? [icon] : [icon, listEntry]) {
		await page.goto('/about/');
		await scene.open(url);
		await open();
		await scene.selectTab(3);
		await scene.selectTab(2);
		await expect(page).toHaveURL(/#table\/2$/);

		await page.goBack();
		await expect(scene.modal).toBeHidden();
		await expect(page).not.toHaveURL(/#/);

		await page.goForward();
		await scene.expectModal('Table');
		await expect(scene.modal.locator('#table-2-pane')).toBeVisible();
		await expect(page).toHaveURL(/#table\/2$/);

		await page.goBack();
		await expect(scene.modal).toBeHidden();
		await leave(page);
		await expect(page).toHaveURL(/\/about\/$/);
	}
});

test('closing a modal leaves nothing to go back through', async ({ scene, tutorial }) => {
	const { page } = scene;
	await page.goto('/about/');
	await scene.open((await tutorial('scene', 7)).url);
	// One after the other, without a pause: the browser takes a moment to go back.
	await scene.openModal('Table');
	await scene.close();
	await scene.openModal('Image');
	await expect(page).toHaveURL(/#image\/1$/);
	await scene.close();
	await expect(page).not.toHaveURL(/#/);
	await leave(page);
	await expect(page).toHaveURL(/\/about\/$/);
});

test('Back from a link to a modal returns to where it was; its X stays on the scene', async ({ scene, tutorial }) => {
	const { page } = scene;
	const { url } = await tutorial('scene', 10);
	const follow = async () => {
		await page.goto('/about/');
		await page.evaluate((href) => { window.location.href = href; }, `${url}#table/3`);
		await scene.expectModal('Table');
		await expect(scene.modal.locator('#table-3-pane')).toBeVisible();
		await expect(page).toHaveURL(/#table\/3$/);
	};
	await follow();
	await leave(page);
	await expect(page).toHaveURL(/\/about\/$/);

	await follow();
	await scene.close();
	await expect(page).toHaveURL(url);
	await scene.openModal('Image');
	await page.goBack();
	await expect(scene.modal).toBeHidden();
	await expect(page).toHaveURL(url);
	await leave(page);
	await expect(page).toHaveURL(/\/about\/$/);
});

test('Back closes a modal after the page was loaded again', async ({ scene, tutorial }) => {
	const { page } = scene;
	await page.goto('/about/');
	await scene.open((await tutorial('scene', 7)).url);
	await scene.openModal('Table');
	await scene.selectTab(2);
	await settle(page);
	await page.reload();
	await scene.expectModal('Table');
	await expect(scene.modal.locator('#table-2-pane')).toBeVisible();
	await page.goBack();
	await expect(scene.modal).toBeHidden();
	await expect(page).not.toHaveURL(/#/);
	await leave(page);
	await expect(page).toHaveURL(/\/about\/$/);
});

test('Back closes the full scene on phones', async ({ scene, tutorial }, testInfo) => {
	test.skip(testInfo.project.name !== 'phone', 'Only phones have this button.');
	const { page } = scene;
	await scene.open((await tutorial('scene', 7)).url);
	const full = page.locator('#mobileModal');
	await page.getByRole('button', { name: 'View Full Scene' }).tap();
	await expect(full).toBeVisible();
	await page.goBack();
	await expect(full).toBeHidden();
	await page.goForward();
	await expect(full).toBeVisible();
	await full.locator('#close1').tap();
	await expect(full).toBeHidden();
	await scene.openModal('Image');
	await page.goBack();
	await expect(scene.modal).toBeHidden();
});

test('on phones, a modal fills the window and its X is within reach', async ({ scene, tutorial }, testInfo) => {
	test.skip(testInfo.project.name !== 'phone', 'For phones.');
	await scene.open((await tutorial('scene', 7)).url);
	await scene.openModal('Image');
	expect((await scene.modal.locator('.modal-content').boundingBox())!.width).toBeGreaterThan(scene.page.viewportSize()!.width * 0.9);
	await expect(scene.modal.locator('#close')).toBeInViewport();
	// Reading on down to the last figure, the X of the figure is.
	await scene.pane.locator('.figure').last().scrollIntoViewIfNeeded();
	await scene.pane.getByRole('button', { name: 'Close modal' }).last().tap();
	await expect(scene.modal).toBeHidden();
});

test('a button leads to the figures where the window does not show them', async ({ scene, tutorial }, testInfo) => {
	test.skip(/phone|tablet/.test(testInfo.project.name), 'Narrow screens have the topic picker instead.');
	await scene.page.setViewportSize({ width: 1000, height: 420 });
	await scene.open((await tutorial('scene', 7)).url);
	await scene.openModal('Image');
	const figure = scene.pane.locator('.figureTitle').first();
	const jump = scene.modal.getByRole('button', { name: /^View \d+ figures?/ });
	await expect(figure).not.toBeInViewport();
	await jump.click();
	await expect(figure).toBeInViewport();
	await expect(jump).toBeHidden();
});

test('short links open the modal, and the tab with the figure', async ({ scene, tutorial }) => {
	const { page } = scene;
	const modal = await tutorial('modal', 212); // Table, in Space Base.
	await page.goto(`/m/${modal.id}/`);
	await scene.expectModal('Table');
	await expect(page).toHaveURL(/\/example-instance-2\/space-base\/#table/);

	await settle(page);
	const figure = await tutorial('figure', 311); // In the third tab of Table, in Example Scene 2.
	await page.goto(`/f/${figure.id}/`);
	await scene.expectModal('Table');
	// The figure's number is dropped from the address once it is in view.
	await expect(page).toHaveURL(/\/example-scene-2-table\/#table\/3$/);
	await expect(scene.modal.locator(`#figure-${figure.id}`)).toBeInViewport();
});

test('a copied figure link opens the same figure', async ({ scene, tutorial, browserName }) => {
	test.skip(browserName !== 'chromium', 'Reads the clipboard.');
	const { page } = scene;
	await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
	page.on('dialog', (dialog) => dialog.accept());
	await scene.open((await tutorial('scene', 7)).url);
	await scene.openModal('Interactive-Bar-Chart');
	await scene.selectTab(2);
	const id = (await scene.pane.locator('.figure').first().getAttribute('id'))!.replace('figure-', '');
	await scene.pane.locator('.figure-share-dropdown summary').first().click();
	await scene.pane.getByText('Copy Figure Link').first().click();
	await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toMatch(/^http/);
	const link = await page.evaluate(() => navigator.clipboard.readText());

	await settle(page);
	await page.goto('about:blank');
	await page.goto(link);
	await scene.expectModal('Bar Chart');
	await expect(scene.modal.locator(`#figure-${id}`)).toBeInViewport();
});

test('a modal closes with its X, the Close button of a figure and a click beside it', async ({ scene, tutorial }) => {
	await scene.open((await tutorial('scene', 7)).url);
	const closed = async () => {
		await expect(scene.modal).toBeHidden();
		await expect(scene.page).not.toHaveURL(/#/);
	};
	await scene.openModal('Table');
	await scene.modal.locator('#close').click();
	await closed();

	await scene.openModal('Table');
	await scene.pane.getByRole('button', { name: 'Close modal' }).first().click();
	await closed();

	await scene.openModal('Table');
	await scene.modal.click({ position: { x: 3, y: 3 } });
	await closed();
});

test('after closing a modal, the page is where it was', async ({ scene, tutorial }, testInfo) => {
	const { page } = scene;
	await scene.open((await tutorial('scene', 7)).url);
	const position = () => page.evaluate(() => Math.round(window.scrollY));
	for (const close of [() => scene.close(), () => page.goBack()]) {
		if (testInfo.project.name === 'phone') await scene.showTile('Table');
		// With the icon near the middle of the window, and room to move up and down.
		await scene.icon('Table').evaluate((icon) => {
			const end = document.documentElement.scrollHeight - window.innerHeight;
			const middle = window.scrollY + icon.getBoundingClientRect().top - window.innerHeight / 2;
			window.scrollTo({ top: Math.min(middle, end - 100), behavior: 'instant' });
		});
		const before = await position();
		expect(before).toBeGreaterThan(50);
		await scene.openModal('Table');
		await scene.pane.locator('.figure').last().scrollIntoViewIfNeeded();
		await close();
		await expect(scene.modal).toBeHidden();
		await settle(page);
		expect(await position()).toBe(before);
	}
});

for (const [length, height] of [['long', 700], ['short', 1_600]] as const) {
	test(`the page behind a ${length} modal stays where it is`, async ({ scene, tutorial }, testInfo) => {
		test.skip(/phone|tablet/.test(testInfo.project.name), 'Needs a mouse wheel.');
		const { page } = scene;
		await page.setViewportSize({ width: 1440, height });
		await scene.open((await tutorial('scene', 7)).url);
		await page.addStyleTag({ content: 'body { min-height: 4000px; }' }); // Room to move, also in a high window.
		await page.evaluate(() => window.scrollTo({ top: 300, behavior: 'instant' }));
		const position = () => page.evaluate(() => Math.round(window.scrollY));
		const wheel = async (down: number) => {
			for (let i = 0; i < 5; i++) {
				await page.mouse.wheel(0, down);
				await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
			}
			await settle(page);
		};
		await scene.openModal('Table');
		await settle(page); // The modal is short until its table is there.
		const rest = () => scene.modal.evaluate((el) => Math.round(el.scrollHeight - el.clientHeight - el.scrollTop));
		// Safari treats modals that can't scroll differently.
		if (length === 'long') expect(await rest()).toBeGreaterThan(50);
		else expect(await rest()).toBe(0);
		await scene.modal.hover({ position: { x: 720, y: 400 } });
		await page.mouse.wheel(0, 5_000);
		await expect.poll(rest, 'the modal is at its end').toBeLessThan(2);
		await wheel(200);
		expect(await position()).toBe(300);

		await scene.close();
		await settle(page);
		expect(await position()).toBe(300);
		await wheel(100);
		await expect.poll(position, 'the page can move again').toBeGreaterThan(400);
	});
}

test('Escape closes a modal', async ({ scene, tutorial }, testInfo) => {
	test.skip(/phone|tablet/.test(testInfo.project.name), 'Needs a keyboard.');
	await scene.open((await tutorial('scene', 7)).url);
	await scene.openModal('Image');
	await scene.page.keyboard.press('Escape');
	await expect(scene.modal).toBeHidden({ timeout: 2_000 });
	await expect(scene.page).not.toHaveURL(/#/);
});

test('Escape first closes what is open in a modal', async ({ scene, tutorial, browserName }, testInfo) => {
	test.skip(/phone|tablet/.test(testInfo.project.name), 'Needs a keyboard.');
	const { page } = scene;
	await scene.open((await tutorial('scene', 7)).url);
	await scene.openModal('Image');
	await scene.pane.locator('.figure img').first().click();
	const viewer = page.locator('dialog[open]');
	await expect(viewer).toBeVisible();
	await page.keyboard.press('Escape');
	await expect(viewer).toHaveCount(0);
	await expect(scene.modal).toBeVisible();
	await scene.close();

	// In a search field, Escape empties it.
	await scene.openModal('Table');
	await scene.selectTab(2);
	const filter = scene.pane.locator('input[type="search"]').first();
	await filter.fill('zzz');
	await filter.press('Escape');
	await expect(scene.modal).toBeVisible();
	if (browserName === 'webkit') await filter.fill(''); // Playwright's WebKit doesn't do it. Whether Safari does wasn't checked.
	await expect(filter).toHaveValue('');
	await filter.press('Escape');
	await expect(scene.modal).toBeHidden();
});

test('Back returns the focus too', async ({ scene, tutorial }, testInfo) => {
	test.skip(/phone|tablet/.test(testInfo.project.name), 'Needs a keyboard.');
	await scene.open((await tutorial('scene', 7)).url);
	await scene.listItem('Table').click();
	await scene.expectModal('Table');
	await scene.page.goBack();
	await expect(scene.modal).toBeHidden();
	await expect(scene.listItem('Table')).toBeFocused();
});

test('after closing a modal, the focus is back on what opened it', async ({ scene, tutorial }, testInfo) => {
	test.skip(/phone|tablet/.test(testInfo.project.name), 'Needs a keyboard.');
	await scene.open((await tutorial('scene', 7)).url);
	await scene.listItem('Image').focus();
	await scene.page.keyboard.press('Enter');
	await scene.expectModal('Image');
	await expect(scene.modal.locator('#close')).toBeFocused();
	await scene.page.keyboard.press('Enter');
	await expect(scene.modal).toBeHidden();
	await expect(scene.listItem('Image')).toBeFocused({ timeout: 2_000 });
});

test('Tab stays inside an open modal', async ({ scene, tutorial }, testInfo) => {
	test.skip(/phone|tablet/.test(testInfo.project.name), 'Needs a keyboard.');
	await scene.open((await tutorial('scene', 7)).url);
	await scene.openModal('Image');
	await scene.modal.locator('#close').focus();
	await scene.page.keyboard.press('Shift+Tab');
	for (let i = 0; i < 5; i++) {
		expect(await scene.page.evaluate(() => !!document.activeElement?.closest('#myModal'))).toBe(true);
		await scene.page.keyboard.press('Tab');
	}
});

test('opening many modals in a row leaves nothing behind', async ({ scene, tutorial }) => {
	test.slow();
	await scene.open((await tutorial('scene', 7)).url);
	const { page } = scene;
	const elements = () => page.evaluate(() => document.querySelectorAll('body *').length);
	await scene.openModal('Interactive-Bar-Chart');
	await scene.close();
	const before = await elements();
	for (const icon of ['Table', 'Map', 'Image', 'Interactive-Line-Chart', 'Slider', 'Gallery', 'Interactive-Bar-Chart', 'Video', 'Table', 'Interactive-Bar-Chart'] as const) {
		await scene.openModal(icon);
		await scene.close();
	}
	await expect(scene.modal.locator('.figure, .js-plotly-plot')).toHaveCount(0);
	// A few shared elements, such as Plotly's hidden measuring area, may come once.
	expect(await elements()).toBeLessThan(before + 60);
});

for (const request of ['modal', 'figure'] as const) {
	test(`a modal that is closed while it loads its ${request === 'modal' ? 'texts' : 'figures'} leaves nothing in the next one`, async ({ scene, tutorial }) => {
		await scene.open((await tutorial('scene', 7)).url);
		const { page } = scene;
		let answer = () => {};
		const held = new Promise<void>((resolve) => (answer = resolve));
		// The answer for the first modal comes after the second has opened.
		await page.route(`**/wp-json/wp/v2/${request}${request === 'modal' ? '/*' : '?*'}`, async (route) => {
			await held;
			await route.continue();
		}, { times: 1 });
		const asked = page.waitForRequest(`**/wp-json/wp/v2/${request}${request === 'modal' ? '/*' : '?*'}`);
		await scene.activate('Table');
		const late = (await asked).response();
		await scene.close();
		await scene.openModal('Image');
		const shown = () => scene.modal.locator('#myTab button[role="tab"], .figure, .accordion-item').evaluateAll((all) => all.map((el) => el.id));
		await settle(page);
		const before = await shown();
		answer();
		await (await late)?.finished();
		await settle(page);
		expect(await shown()).toEqual(before);
		await expect(scene.modalTitle).toHaveText('Image');
	});
}

// The console errors came after 1 second, or after 45 when Plotly was still loading.
test('charts that are about to be drawn stop quietly when their modal closes (B89)', async ({ scene, tutorial }) => {
	const { page } = scene;
	await page.clock.install();
	await scene.open((await tutorial('scene', 7)).url);
	await closeWhenChartsStart(page, '#close');
	await scene.activate('Interactive-Bar-Chart');
	await expect(scene.modal).toBeHidden();
	await expectChartsStopped(page);
});

test('charts that wait for Plotly stop quietly when their modal closes (B89)', async ({ scene, tutorial }) => {
	const { page } = scene;
	await page.clock.install();
	let answer = () => {};
	const held = new Promise<void>((resolve) => (answer = resolve));
	await page.route(/cdn\.plot\.ly/, async (route) => {
		await held;
		await route.fallback();
	});
	await scene.open((await tutorial('scene', 7)).url);
	await scene.activate('Interactive-Bar-Chart');
	await expect(page.locator('[id^="plotlyFigure_"]').first()).toBeAttached();
	await scene.close();
	answer();
	// A slow computer needs a while for a file this large, also after it has arrived.
	await expect.poll(() => page.evaluate(() => 'Plotly' in window), { message: 'Plotly came', timeout: 60_000 }).toBe(true);
	await settle(page);
	await expectChartsStopped(page);
});

// Each kind of figure needs a clean-up of its own (figure-cleanup.js). The code of the Code Block has its own.
for (const icon of ['Image', 'Code-Block', 'Interactive-Bar-Chart', 'Interactive-Line-Chart', 'Table', 'Map', 'Slider', 'Gallery'] as const) {
	test(`a closed modal is not kept in memory: ${icon}`, async ({ scene, tutorial }, testInfo) => {
		test.skip(testInfo.project.name !== 'desktop' || testInfo.project.use.defaultBrowserType !== 'chromium', 'Only Chromium tells.');
		await scene.open((await tutorial('scene', 7)).url);
		const browser = await scene.page.context().newCDPSession(scene.page);
		/** Event listeners that are still in use. */
		const listeners = async () => {
			await browser.send('HeapProfiler.collectGarbage');
			return (await browser.send('Memory.getDOMCounters')).jsEventListeners;
		};
		const openAndClose = async () => {
			await scene.openModal(icon);
			await expect(scene.modal.locator('.figure').first()).toBeVisible();
			await scene.close();
		};
		await openAndClose(); // Loads what the figures share.
		await openAndClose();
		const second = await listeners();
		await openAndClose();
		await openAndClose();
		// The browser lets go of the last modal a moment after it closes.
		await expect.poll(async () => (await listeners()) - second).toBeLessThan(25);
	});
}

test('people who may edit a modal get links to it', async ({ adminPage: page, tutorial }, testInfo) => {
	test.skip(testInfo.project.name !== 'desktop', 'The same for every device.');
	const modal = await tutorial('modal', 16);
	await page.goto((await tutorial('scene', 7)).url);
	await page.locator('#toc-container').getByRole('link', { name: 'Image', exact: true }).click();
	const link = page.locator('#myModal').getByRole('link', { name: 'Edit Modal' });
	await expect(link).toHaveAttribute('href', new RegExp(`post=${modal.id}&action=edit`));
	await settle(page); // Leaving earlier cuts off the check for the figures' links.
	await link.click();
	await expect(page.locator('#title')).toHaveValue(modal.title);
});

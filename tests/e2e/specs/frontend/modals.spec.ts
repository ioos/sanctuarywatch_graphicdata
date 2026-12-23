import { test, expect } from '../../fixtures/playground';
import { expectNoSidewaysScroll, settle, toggleAccordion } from '../../fixtures/scene-page';

/** Modals (TEST-PLAN.md, N3), on a computer, a phone and a tablet. */

test('a modal opens from the list as from its icon, with everything in it', async ({ scene, tutorial }, testInfo) => {
	await scene.open((await tutorial('scene', 7)).url);
	const phone = testInfo.project.name === 'phone';
	if (phone) await scene.activate('Image');
	else await scene.listItem('Image').click();
	await scene.expectModal('Image');

	const { modal, page } = scene;
	if (phone) await modal.getByRole('button', { name: 'Tagline' }).tap();
	await expect(modal.getByText('Scenes contain multiple Modals')).toBeVisible();
	for (const name of ['More Info', 'Media']) {
		await toggleAccordion(modal.getByRole('button', { name }));
		const link = modal.locator('.accordion-collapse.show a[href^="http"]').filter({ visible: true });
		await expect(link.first()).toBeVisible();
		await toggleAccordion(modal.getByRole('button', { name }));
		await expect(link).toHaveCount(0);
	}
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
	expect(testInfo.project.name === 'desktop').toBe(await tabs.count() > 0);
});

test('an address with a modal and tab opens them', async ({ scene, tutorial }) => {
	const { url } = await tutorial('scene', 10);
	await scene.page.goto(`${url}#table/3`);
	await scene.expectModal('Table');
	await expect(scene.modal.locator('#table-3-pane')).toBeVisible();
	await expect(scene.pane.locator('.figureTitle')).toHaveText('Starship Perihelion Mission Telemetry');
});

test('Back closes a modal', async ({ scene, tutorial }) => {
	test.fail(true, 'B14: Back changes the address, but the modal stays open until the visitor leaves the page.');
	await scene.open((await tutorial('scene', 7)).url);
	await scene.openModal('Image');
	await scene.page.goBack();
	await expect(scene.page).not.toHaveURL(/#image/);
	await expect(scene.modal).toBeHidden({ timeout: 2_000 });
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
	test.skip(testInfo.project.name !== 'desktop', 'Narrow screens have the topic picker instead.');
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

test('Escape closes a modal', async ({ scene, tutorial }, testInfo) => {
	test.skip(testInfo.project.name !== 'desktop', 'Needs a keyboard.');
	test.fail(true, 'B13: Escape does nothing in a modal.');
	await scene.open((await tutorial('scene', 7)).url);
	await scene.openModal('Image');
	await scene.page.keyboard.press('Escape');
	await expect(scene.modal).toBeHidden({ timeout: 2_000 });
});

test('after closing a modal, the focus is back on what opened it', async ({ scene, tutorial }, testInfo) => {
	test.skip(testInfo.project.name !== 'desktop', 'Needs a keyboard.');
	test.fail(true, 'B13: the focus goes to the start of the page.');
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
	test.skip(testInfo.project.name !== 'desktop', 'Needs a keyboard.');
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

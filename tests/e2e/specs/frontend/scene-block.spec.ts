import type { Page } from '@playwright/test';
import { pageWith } from '../../fixtures/page-with';
import { closeWhenChartsStart, expectChartsStopped } from '../../fixtures/close-early';
import { keepPost, restorePost } from '../../fixtures/edit-form';
import { test, expect } from '../../fixtures/playground';
import { expectAccordionsWork, settle } from '../../fixtures/scene-page';

/** Back, Forward and closing in pages with Insert Scene blocks. */

const sceneBlock = (id: number) => `<!-- wp:create-block/graphic-data-insert-scene {"sceneId":${id}} /-->`;
const dialog = (page: Page) => page.locator('dialog.graphic-data-scene-root-modal');
const steps = (page: Page) => page.evaluate(() => window.history.length);

// The theme scrolls smoothly. Playwright doesn't notice that a page around an iframe is
// still moving, and on a slow computer it then clicks beside its target, again and again.
test.beforeEach(({ visitorPage }) => visitorPage.emulateMedia({ reducedMotion: 'reduce' }));

/** Open a modal from a scene: from its list, or on phones its tiles. */
async function openModal(page: Page, title: string, block = 0) {
	const frame = page.frameLocator('.graphic-data-frontend-scene iframe').nth(block);
	const phone = await frame.locator('body').evaluate(() => /Android|iPhone/.test(navigator.userAgent));
	const opener = phone
		? // The whole tile: the drawing on it can have the title in it too, which is too small to hit.
			frame.locator(`#${title.toLowerCase()}-container`)
		: frame.locator('#toc-container').getByRole('link', { name: title, exact: true });
	await opener.first().click();
	await expectModal(page, title);
}

async function expectModal(page: Page, title: string) {
	await expect(dialog(page).locator('.modal-title')).toHaveText(title);
	await expect(dialog(page).locator('.figure').first()).toBeVisible();
	// Leaving while something loads logs an error.
	await settle(page);
}

test('the page behind a short modal stays where it is', async ({ visitorPage: page, php, tutorial }, testInfo) => {
	test.skip(/phone|tablet/.test(testInfo.project.name), 'Needs a mouse wheel.');
	await page.setViewportSize({ width: 1440, height: 1_600 });
	await page.goto(await pageWith(php, sceneBlock((await tutorial('scene', 7)).id)));
	await page.addStyleTag({ content: 'body { min-height: 4000px; }' });
	await openModal(page, 'Table');
	expect(await dialog(page).evaluate((el) => el.scrollHeight - el.clientHeight)).toBe(0);
	const position = () => page.evaluate(() => Math.round(window.scrollY));
	const before = await position();
	await dialog(page).hover({ position: { x: 720, y: 400 } });
	for (let i = 0; i < 5; i++) {
		await page.mouse.wheel(0, 200);
		await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
	}
	await settle(page);
	expect(await position()).toBe(before);
	await dialog(page).locator('.scene-modal-close').click();
	await expect(dialog(page)).toHaveCount(0);
	await settle(page);
	await page.mouse.wheel(0, 300);
	await expect.poll(position, 'the page can move again').toBeGreaterThan(before + 50);
});

for (const title of ['Image', 'Bar Chart', 'Table', 'Map']) {
	test(`a closed modal of a block is not kept in memory: ${title}`, async ({ visitorPage: page, php, tutorial }, testInfo) => {
		test.skip(testInfo.project.name !== 'desktop' || testInfo.project.use.defaultBrowserType !== 'chromium', 'Only Chromium tells.');
		await page.goto(await pageWith(php, sceneBlock((await tutorial('scene', 7)).id)));
		const browser = await page.context().newCDPSession(page);
		/** Event listeners that are still in use. */
		const listeners = async () => {
			await browser.send('HeapProfiler.collectGarbage');
			return (await browser.send('Memory.getDOMCounters')).jsEventListeners;
		};
		const openAndClose = async () => {
			await openModal(page, title);
			await dialog(page).locator('.scene-modal-close').click();
			await expect(dialog(page)).toHaveCount(0);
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

test('charts that are about to be drawn stop quietly when the modal of a block closes (B89)', async ({ visitorPage: page, php, tutorial }, testInfo) => {
	test.skip(testInfo.project.name !== 'desktop', 'The same for every device.');
	await page.clock.install();
	await page.goto(await pageWith(php, sceneBlock((await tutorial('scene', 7)).id)));
	await closeWhenChartsStart(page, 'dialog.graphic-data-scene-root-modal .scene-modal-close');
	await page.frameLocator('.graphic-data-frontend-scene iframe').locator('#toc-container').getByRole('link', { name: 'Bar Chart', exact: true }).click();
	await expect(dialog(page)).toHaveCount(0);
	await expectChartsStopped(page);
});

test('a title with reserved characters is shown as it was entered (B81)', async ({ visitorPage: page, php, tutorial }, testInfo) => {
	const { id } = await tutorial('modal', 16);
	await keepPost(php, id);
	try {
		await php(`wp_update_post(array('ID' => ${id}, 'post_title' => "It's kelp & crabs")); return null;`);
		const title = 'It\u2019s kelp & crabs';
		await page.goto(await pageWith(php, sceneBlock((await tutorial('scene', 7)).id)));
		const frame = page.frameLocator('.graphic-data-frontend-scene iframe');
		if (testInfo.project.name === 'phone') {
			await frame.locator('#image-container').click();
		} else {
			await expect(frame.locator('#toc-container').getByRole('link', { name: title, exact: true })).toBeVisible();
			if (testInfo.project.name === 'desktop') {
				await frame.locator('#svg1 g#icons > g[id="Image"]').dispatchEvent('mouseover');
				await expect(frame.locator('#hoverKeyTooltip')).toHaveText(title);
				await frame.locator('#svg1 g#icons > g[id="Image"]').dispatchEvent('mouseout');
			}
			await frame.locator('#toc-container').getByRole('link', { name: title, exact: true }).click();
		}
		await expectModal(page, title);
	} finally {
		await restorePost(php, id);
	}
});

test('Back closes a modal, Forward opens it again, and the next Back leaves', async ({ visitorPage: page, php, tutorial }) => {
	const url = await pageWith(php, sceneBlock((await tutorial('scene', 7)).id));
	await page.goto('/about/');
	await page.goto(url);
	const before = await steps(page);
	await openModal(page, 'Image');
	expect(await steps(page)).toBe(before + 1);
	// Narrow screens hide the tabs behind the topic picker.
	await dialog(page).getByRole('tab', { includeHidden: true }).last().evaluate((tab: HTMLElement) => tab.click());
	expect(await steps(page)).toBe(before + 1);
	await page.goBack();
	await expect(dialog(page)).toHaveCount(0);
	await expect(page).toHaveURL(url);
	await page.goForward();
	await expectModal(page, 'Image');
	await page.goBack();
	await expect(dialog(page)).toHaveCount(0);
	await page.goBack();
	await expect(page).toHaveURL(/\/about\/$/);
});

test('closing a modal leaves no steps behind, however it is closed', async ({ visitorPage: page, php, tutorial }) => {
	const url = await pageWith(php, sceneBlock((await tutorial('scene', 7)).id));
	await page.goto('/about/');
	await page.goto(url);
	const ways: [string, () => Promise<unknown>][] = [
		['Image', () => dialog(page).locator('.scene-modal-close').click()],
		['Table', () => page.keyboard.press('Escape')],
		['Image', () => dialog(page).locator('.scene-figure-close').first().click()],
		['Table', () => dialog(page).evaluate((element) => element.dispatchEvent(new MouseEvent('click', { bubbles: true })))],
	];
	for (const [title, close] of ways) {
		await openModal(page, title);
		await close();
		await expect(dialog(page)).toHaveCount(0);
		await expect.poll(() => page.evaluate(() => window.history.state?.graphicDataModal ?? null)).toBeNull();
	}
	await expect(page).toHaveURL(url);
	await page.goBack();
	await expect(page).toHaveURL(/\/about\/$/);
});

test('a reloaded page shows its modal again, and Back closes it', async ({ visitorPage: page, php, tutorial }) => {
	const url = await pageWith(php, sceneBlock((await tutorial('scene', 7)).id));
	await page.goto('/about/');
	await page.goto(url);
	await openModal(page, 'Image');
	await page.reload();
	await expectModal(page, 'Image');
	await page.goBack();
	await expect(dialog(page)).toHaveCount(0);
	await expect(page).toHaveURL(url);
	await page.goBack();
	await expect(page).toHaveURL(/\/about\/$/);
});

test('the address of a section of the page stays as it is', async ({ visitorPage: page, php, tutorial }) => {
	const url = await pageWith(php, sceneBlock((await tutorial('scene', 7)).id));
	await page.goto('/about/');
	await page.goto(`${url}#section`);
	await openModal(page, 'Image');
	await expect(page).toHaveURL(`${url}#section`);
	await page.goBack();
	await expect(dialog(page)).toHaveCount(0);
	await expect(page).toHaveURL(`${url}#section`);
	await openModal(page, 'Image');
	await dialog(page).locator('.scene-modal-close').click();
	await expect(dialog(page)).toHaveCount(0);
	await expect(page).toHaveURL(`${url}#section`);
	await page.goBack();
	await expect(page).toHaveURL(/\/about\/$/);
});

test('two scenes in a page share its history', async ({ visitorPage: page, php, tutorial }) => {
	const block = sceneBlock((await tutorial('scene', 7)).id);
	const url = await pageWith(php, block + block);
	await page.goto('/about/');
	await page.goto(url);
	for (const [index, title] of ['Image', 'Table'].entries()) {
		await openModal(page, title, index);
		await page.goBack();
		await expect(dialog(page)).toHaveCount(0);
		await page.goForward();
		await expectModal(page, title);
		await page.goBack();
		await expect(dialog(page)).toHaveCount(0);
	}
	await page.goBack();
	await expect(page).toHaveURL(/\/about\/$/);
});

test('an image that links to a page does so in the modal of a block', async ({ visitorPage: page, php, tutorial }) => {
	const { id } = await tutorial('figure', 45);
	await php(`update_post_meta(${id}, 'figure_internal_url_checkbox', 'yes'); update_post_meta(${id}, 'figure_internal_url', 'https://example.com/more'); return null;`);
	await page.goto(await pageWith(php, sceneBlock((await tutorial('scene', 7)).id)));
	await openModal(page, 'Image');
	await expect(dialog(page).locator(`#figure-${id} a:has(img)`)).toHaveAttribute('href', 'https://example.com/more');
});

// This modal has accordion code of its own (root-modal.js).
test('the tagline, links and media of a modal open and close', async ({ visitorPage: page, php, tutorial }) => {
	await page.goto(await pageWith(php, sceneBlock((await tutorial('scene', 7)).id)));
	await openModal(page, 'Image');
	const links = dialog(page).locator('.graphic-data-modal-accordion');
	// On narrow screens, the tagline is one of them.
	const narrow = await page.evaluate(() => window.matchMedia('(max-width: 768px)').matches);
	await expect(dialog(page).getByText('Scenes contain multiple Modals')).toBeVisible({ visible: !narrow });
	await expectAccordionsWork(links, [...(narrow ? ['Tagline'] : []), 'More Info', 'Media']);
	for (const name of ['More Info', 'Media']) {
		await links.getByRole('button', { name, exact: true }).click();
		const link = links.getByRole('region', { name, exact: true }).getByRole('link').first();
		await expect(link).toBeVisible();
		await expect(link).toHaveAttribute('href', /^https?:\/\/./);
	}
});

test('Back closes the full scene on phones', async ({ visitorPage: page, php, tutorial }, testInfo) => {
	test.skip(testInfo.project.name !== 'phone', 'Only phones have this button.');
	const url = await pageWith(php, sceneBlock((await tutorial('scene', 7)).id));
	await page.goto('/about/');
	await page.goto(url);
	const frame = page.frameLocator('.graphic-data-frontend-scene iframe');
	const full = frame.locator('#mobileModal');
	await frame.getByRole('button', { name: 'View Full Scene' }).tap();
	await expect(full).toBeVisible();
	await page.goBack();
	await expect(full).toBeHidden();
	await page.goForward();
	await expect(full).toBeVisible();
	await full.locator('#close1').tap();
	await expect(full).toBeHidden();
	await openModal(page, 'Image');
	await page.goBack();
	await expect(dialog(page)).toHaveCount(0);
	await page.goBack();
	await expect(page).toHaveURL(/\/about\/$/);
});

test('tiles of a scene open with the keyboard', async ({ visitorPage: page, php, tutorial }, testInfo) => {
	test.skip(testInfo.project.name !== 'phone', 'Only phones have tiles.');
	await page.goto(await pageWith(php, sceneBlock((await tutorial('scene', 10)).id)));
	const frame = page.frameLocator('.graphic-data-frontend-scene iframe');
	const tile = frame.getByRole('button', { name: 'Image', exact: true });
	await expect(tile).toBeHidden();
	await frame.getByRole('button', { name: 'First Section' }).press('Enter');
	await tile.press('Enter');
	await expectModal(page, 'Image');
	await page.keyboard.press('Escape');
	await expect(dialog(page)).toHaveCount(0);
	await expect(tile).toBeFocused();
});

test('sections of a scene stay open on a phone held sideways', async ({ visitorPage: page, php, tutorial }, testInfo) => {
	test.skip(testInfo.project.name !== 'phone', 'Only phones have tiles.');
	const { width, height } = page.viewportSize()!;
	await page.setViewportSize({ width: height, height: width });
	for (const id of [10, 11]) {
		await page.goto(await pageWith(php, sceneBlock((await tutorial('scene', id)).id)));
		const frame = page.frameLocator('.graphic-data-frontend-scene iframe');
		// Opening a section makes the iframe taller than it is wide. The scene once
		// took that for a turned phone, and drew its tiles again with all sections closed.
		for (const [section, title] of [['First Section', 'Image'], ['Second Section', 'Slider']]) {
			await frame.locator('.accordion-header > button[data-target]', { hasText: section }).tap();
			await openModal(page, title);
			await page.goBack();
			await expect(dialog(page)).toHaveCount(0);
			await expect(frame.locator(`#${title.toLowerCase()}-container`)).toBeVisible();
		}
	}
});

test('a section stays open when a phone is turned', async ({ visitorPage: page, php, tutorial }, testInfo) => {
	test.skip(testInfo.project.name !== 'phone', 'Only phones have tiles.');
	const { width, height } = page.viewportSize()!;
	await page.goto(await pageWith(php, sceneBlock((await tutorial('scene', 10)).id)));
	const frame = page.frameLocator('.graphic-data-frontend-scene iframe');
	await frame.locator('.accordion-header > button[data-target]', { hasText: 'First Section' }).tap();
	for (const size of [{ width: height, height: width }, { width, height }]) {
		await page.setViewportSize(size);
		await openModal(page, 'Image');
		await page.goBack();
		await expect(dialog(page)).toHaveCount(0);
		await expect(frame.locator('#image-container')).toBeVisible();
		// Three tiles fit beside each other. Rows of four would leave one alone on a line.
		await expect(frame.locator('#accordion-body-0 #row-0 > [id$="-container"]')).toHaveCount(3);
	}
});

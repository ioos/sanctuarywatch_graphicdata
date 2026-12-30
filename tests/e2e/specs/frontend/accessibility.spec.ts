import AxeBuilder from '@axe-core/playwright';
import type { Page, TestInfo } from '@playwright/test';
import { test, expect } from '../../fixtures/playground';

/**
 * Accessibility (QA-01): axe looks for problems that keep people with a screen
 * reader, a keyboard or poor eyesight from using a page.
 *
 * What it finds is attached to the test in full; only *serious* and *critical*
 * problems fail it. A problem that can't be solved yet goes in KNOWN, by the
 * name of the page, with the number of its bug.
 */
const KNOWN: Record<string, string[]> = {};

async function scan(page: Page, name: string, testInfo: TestInfo): Promise<void> {
	// Drawings with their own colours, such as charts, and pages of other sites are not ours to judge.
	const { violations } = await new AxeBuilder({ page }).exclude('.js-plotly-plot').exclude('iframe').exclude('#wpadminbar').analyze();
	const found = violations.map(({ id, impact, help, nodes }) => ({ id, impact, help, count: nodes.length, where: nodes.slice(0, 5).map(({ target }) => target.join(' ')) }));
	await testInfo.attach(`accessibility of ${name}.json`, { body: JSON.stringify(found, null, 2), contentType: 'application/json' });
	const bad = found.filter(({ impact }) => impact === 'serious' || impact === 'critical').map(({ id }) => id);
	if (process.env.GD_SHOW_AXE) console.log('AXE', testInfo.project.name, name, JSON.stringify(found));
	expect.soft(found.filter(({ id }) => bad.includes(id) && !(KNOWN[name] ?? []).includes(id)), `new accessibility problems of ${name}`).toEqual([]);
}

test('front page, About and a page', async ({ visitorPage: page, tutorial }, testInfo) => {
	await page.goto('/');
	await scan(page, 'the front page', testInfo);
	await page.goto((await tutorial('about', 1000)).url);
	await scan(page, 'the About page', testInfo);
	await page.goto((await tutorial('page', 100)).url);
	await scan(page, 'a page', testInfo);
});

for (const [toc, id] of [['a list', 7], ['a sectioned list', 10], ['an accordion', 11]] as const) {
	test(`a scene with ${toc}`, async ({ scene, tutorial }, testInfo) => {
		await scene.open((await tutorial('scene', id)).url);
		await scan(scene.page, `a scene with ${toc}`, testInfo);
	});
}

test('an open modal with each kind of figure', async ({ scene, tutorial }, testInfo) => {
	test.slow();
	await scene.open((await tutorial('scene', 7)).url);
	for (const icon of ['Image', 'Video', 'Interactive-Bar-Chart', 'Code-Block', 'Table', 'Map', 'Slider', 'Gallery'] as const) {
		await scene.openModal(icon);
		await scan(scene.page, `the modal ${icon}`, testInfo);
		await scene.close();
	}
});

test('a modal is a dialog with a name, and so is its X', async ({ scene, tutorial }) => {
	await scene.open((await tutorial('scene', 7)).url);
	await scene.openModal('Image');
	await expect(scene.modal).toHaveRole('dialog');
	await expect(scene.modal).toHaveAccessibleName('Image');
	await expect(scene.modal.locator('#close')).toHaveAccessibleName('Close');
});

test('a table with pages, and one that folds columns away', async ({ scene, tutorial, php }, testInfo) => {
	const { id } = await tutorial('figure', 300);
	const { url } = await tutorial('scene', 7);
	for (const [name, table] of [['a table with pages', "'pageSize' => 2"], ['a table that folds', "'narrow' => 'collapse'"]] as const) {
		await php(`
			$spec = json_decode(get_post_meta(${id}, 'figure_interactive_args_rendered', true), true);
			$spec['table'] = array_merge($spec['table'], array(${table}));
			update_post_meta(${id}, 'figure_interactive_args_rendered', wp_slash(wp_json_encode($spec)));
			return null;`);
		await scene.open(url);
		await scene.openModal('Table');
		await expect(scene.pane.getByRole('grid').getByRole('row').nth(1)).toBeVisible();
		await scan(scene.page, name, testInfo);
	}
});

test('sections on a phone open with the keyboard', async ({ scene, tutorial }, testInfo) => {
	test.skip(testInfo.project.name !== 'phone', 'Only phones have tiles.');
	const { url } = await tutorial('scene', 10);
	await scene.open(url);
	const { page } = scene;
	const section = page.getByRole('heading', { name: 'First Section' }).getByRole('button');
	await expect(section).toHaveAttribute('aria-expanded', 'false');
	await expect(scene.icon('Image')).toBeHidden();
	await section.press('Enter');
	await expect(section).toHaveAttribute('aria-expanded', 'true');
	await expect(scene.icon('Image')).toBeVisible();
	await scan(page, 'a scene with an open section', testInfo);
	await section.press('Space');
	await expect(section).toHaveAttribute('aria-expanded', 'false');
	await expect(scene.icon('Image')).toBeHidden();
	await expect(page.getByRole('button', { name: 'Second Section' })).toHaveAttribute('aria-expanded', 'false');
});

for (const [toc, id] of [['a list', 7], ['sections', 10]] as const) {
	test(`tiles on a phone open with the keyboard: ${toc}`, async ({ scene, tutorial }, testInfo) => {
		test.skip(testInfo.project.name !== 'phone', 'Only phones have tiles.');
		await scene.open((await tutorial('scene', id)).url);
		const { page } = scene;
		await scene.showTile('Image');
		const tile = page.getByRole('button', { name: 'Image', exact: true });
		await expect(tile).toHaveAttribute('id', 'image-container');
		for (const key of ['Enter', 'Space']) {
			await tile.press(key);
			await scene.expectModal('Image');
			await page.keyboard.press('Escape');
			await expect(scene.modal).toBeHidden();
			await expect(tile).toBeFocused();
		}
		// The Tab key goes from one tile to the next.
		await page.keyboard.press('Tab');
		await expect(page.locator('.gd-scene-tile:focus')).toHaveCount(1);
		await expect(tile).not.toBeFocused();

		const link = page.getByRole('link', { name: 'Page', exact: true });
		const before = page.url();
		await link.press('Enter');
		await expect(page).not.toHaveURL(before);
	});
}

test('sections and tiles on a phone get an outline from the keyboard, not from a tap', async ({ scene, tutorial }, testInfo) => {
	test.skip(testInfo.project.name !== 'phone', 'Only phones have tiles.');
	await scene.open((await tutorial('scene', 10)).url);
	const section = scene.page.getByRole('button', { name: 'First Section' });
	const tile = scene.icon('Image');
	await scene.showTile('Image');
	await section.tap();
	await expect(tile).toBeHidden();
	await expect(section).toHaveCSS('outline-style', 'none');
	await section.tap();
	await tile.tap();
	await scene.expectModal('Image');
	await scene.close();
	await expect(tile).toHaveCSS('outline-style', 'none');
	await section.press('Enter');
	await expect(section).toHaveCSS('outline-style', 'solid');
});

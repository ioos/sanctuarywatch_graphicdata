import AxeBuilder from '@axe-core/playwright';
import type { Page, TestInfo } from '@playwright/test';
import { test, expect } from '../../fixtures/playground';

/**
 * Accessibility (QA-01): axe looks for problems that keep people with a screen
 * reader, a keyboard or poor eyesight from using a page.
 *
 * What it finds is attached to the test in full. Only *serious* and *critical*
 * problems that are not in KNOWN fail it. KNOWN is the state of 24 Dec 2026:
 * take a rule out once it is solved.
 */
const CONTRAST = 'color-contrast'; // Links, the number and Share button of a figure, and headings of sections on phones.
const MODAL = [CONTRAST, 'button-name', 'listitem']; // The X has no name (B56); the list of topics on phones is no list.
const KNOWN: Record<string, string[]> = {
	'the About page': [CONTRAST],
	'a scene with a list': [CONTRAST],
	'a scene with a sectioned list': [CONTRAST],
	'a scene with an accordion': [CONTRAST],
	'the modal Image': MODAL,
	'the modal Video': MODAL,
	'the modal Interactive-Bar-Chart': MODAL,
	'the modal Code-Block': MODAL,
	'the modal Table': [...MODAL, 'aria-required-children'],
	'the modal Map': MODAL,
	'the modal Slider': MODAL,
	'the modal Gallery': [...MODAL, 'label-content-name-mismatch'],
};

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

test('the button that closes a modal has a name', async ({ scene, tutorial }) => {
	test.fail(true, 'B56: a screen reader says only "button"');
	await scene.open((await tutorial('scene', 7)).url);
	await scene.openModal('Image');
	await expect(scene.modal.locator('#close')).toHaveAccessibleName(/close/i, { timeout: 3_000 });
});

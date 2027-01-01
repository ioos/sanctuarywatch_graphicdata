import { addMedia, svg } from '../../fixtures/files';
import { keepPost, restorePost } from '../../fixtures/edit-form';
import { test, expect } from '../../fixtures/playground';
import { expectAccordionsWork, expectNoSidewaysScroll, MODAL_ICONS, settle, toggleAccordion } from '../../fixtures/scene-page';

/**
 * The scene itself (TEST-PLAN.md, N2), for each of the tutorial's scenes, on
 * a computer, a phone and a tablet, and at night on a computer with a touchscreen.
 */

const SCENES = [
	{ id: 6, name: 'Overview', toc: 'list', fullScreen: true, text: 'off' },
	{ id: 7, name: 'Default', toc: 'list', fullScreen: false, text: 'none' },
	{ id: 8, name: 'Table', toc: 'list', fullScreen: false, text: 'none' },
	{ id: 9, name: 'Space', toc: 'list', fullScreen: true, text: 'off' },
	{ id: 10, name: 'Space Base', toc: 'sectioned_list', fullScreen: true, text: 'on' },
	{ id: 11, name: 'Space Dome', toc: 'accordion', fullScreen: true, text: 'on' },
] as const;

const TITLES = ['Bar Chart', 'Code Block', 'External Link', 'Image', 'Image Gallery', 'Line Chart', 'Map', 'Page', 'Slider', 'Table', 'Video'];
const FIRST_SECTION = ['Bar Chart', 'Code Block', 'Image', 'Image Gallery', 'Map', 'Page'];
const SECOND_SECTION = ['External Link', 'Line Chart', 'Slider', 'Table', 'Video'];
const OVERVIEW = ['Example Scene 1 (Default)', 'Example Scene 2 (Table)', 'Example Scene 3 (Space)'];

for (const { id, name, toc, fullScreen, text } of SCENES) {
	test(`${name}: every icon is there and in the list`, async ({ scene, tutorial }, testInfo) => {
		await scene.open((await tutorial('scene', id)).url);
		const { page } = scene;
		const titles: readonly string[] = id === 6 ? OVERVIEW : TITLES;

		if (testInfo.project.name === 'phone') {
			const tiles = page.locator('div.container-fluid [id$="-container"]:has(> svg)');
			await expect(tiles).toHaveCount(titles.length);
			const captions = await tiles.evaluateAll((all) => all.map((tile) => (tile.lastElementChild as HTMLElement).textContent!.trim()));
			// In sections, the order is within each section.
			expect([...captions].sort()).toEqual([...titles].sort());
			const sections = page.locator('.accordion-header > button[data-target]');
			await expect(sections).toHaveText(toc === 'list' ? [] : [/First Section/, /Second Section/]);
			return;
		}

		const { toc: list } = scene;
		if (toc === 'list') {
			await expect(list.locator('li')).toHaveText([...titles]);
		} else {
			await expect(list.locator('ul[id="1"] li')).toHaveText(FIRST_SECTION);
			await expect(list.locator('ul[id="2"] li')).toHaveText(SECOND_SECTION);
			// The "No Section" group is only for icons without one.
			await expect(list.locator('ul[id="None"] li')).toHaveCount(0);
			await expect(list.getByText('No Section')).toHaveCount(0);
		}
		if (toc === 'accordion') {
			const first = list.getByRole('button', { name: 'First Section' });
			await expect(scene.listItem('Image')).toBeHidden();
			await toggleAccordion(first);
			await expect(scene.listItem('Image')).toBeVisible();
			await toggleAccordion(first);
			await expect(scene.listItem('Image')).toBeHidden();
		}

		// Browsers that can't show a full screen get no button.
		const can = await page.evaluate(() => document.fullscreenEnabled);
		await expect(page.locator('#svg1').getByText('Full Screen', { exact: true })).toHaveCount(fullScreen && can ? 1 : 0);
		await expect(page.locator('#svg1').getByText(/^(Show|Hide) Text$/)).toHaveText(text === 'none' ? [] : [text === 'on' ? 'Hide Text' : 'Show Text']);
	});

	test(`${name}: the icon without content is dimmed and does nothing`, async ({ scene, tutorial }, testInfo) => {
		test.skip(id === 6 || testInfo.project.name === 'phone', 'No such icon.');
		await scene.open((await tutorial('scene', id)).url);
		const icon = scene.icon('Nothing');
		await expect(icon).toHaveCSS('opacity', '0.25');
		await expect(scene.icon('Image')).toHaveCSS('opacity', '1');
		const url = scene.page.url();
		await icon.dispatchEvent('click');
		await icon.dispatchEvent('mouseenter');
		await expect(scene.page.getByText('Not currently available')).toBeVisible();
		await expect(scene.modal).toBeHidden();
		expect(scene.page.url()).toBe(url);
	});
}

test('pointing at an icon or its list entry highlights the icon', async ({ scene, tutorial }, testInfo) => {
	test.skip(testInfo.project.name !== 'desktop', 'Needs a mouse.');
	const stroke = (name: string) => scene.icon(name).evaluate((icon) => (icon.querySelector('*') as SVGElement).style.stroke);

	// One colour for the scene, and one for each section.
	for (const [id, icon, title, color] of [[7, 'Image', 'Image', null], [10, 'Image', 'Image', 'rgb(255, 17, 0)'], [10, 'Table', 'Table', 'rgb(34, 0, 255)']] as const) {
		await scene.open((await tutorial('scene', id)).url);
		expect(await stroke(icon)).toBe('');
		await scene.listItem(title).hover();
		await expect.poll(() => stroke(icon)).not.toBe('');
		if (color) expect(await stroke(icon)).toBe(color);
		await scene.page.mouse.move(0, 0);
		await expect.poll(() => stroke(icon)).toBe('');

		await scene.icon(icon).dispatchEvent('mouseover');
		await expect(scene.page.locator('#hoverKeyTooltip')).toHaveText(title);
		expect(await stroke(icon)).not.toBe('');
		await scene.icon(icon).dispatchEvent('mouseout');
		await expect(scene.page.locator('#hoverKeyTooltip')).toHaveCount(0);
	}
});

test('a title with reserved characters is shown as it was entered (B81)', async ({ scene, tutorial, php }, testInfo) => {
	const { id } = await tutorial('modal', 16);
	// WordPress gives "&" as "&#038;" and "'" as "&#8217;", a curly one.
	await keepPost(php, id);
	try {
		await php(`wp_update_post(array('ID' => ${id}, 'post_title' => "It's kelp & crabs")); return null;`);
		const title = 'It\u2019s kelp & crabs';
		await scene.open((await tutorial('scene', 7)).url);
		if (testInfo.project.name === 'phone') {
			await scene.showTile('Image');
			await expect(scene.icon('Image')).toContainText(title);
		} else {
			await expect(scene.listItem(title)).toBeVisible();
		}
		if (testInfo.project.name === 'desktop') {
			await scene.icon('Image').dispatchEvent('mouseover');
			await expect(scene.page.locator('#hoverKeyTooltip')).toHaveText(title);
			await scene.icon('Image').dispatchEvent('mouseout');
		}
		await scene.activate('Image');
		await scene.expectModal(title);
	} finally {
		await restorePost(php, id);
	}
});

test('on a touchscreen the icons pulse, and a tap on one opens its modal', async ({ scene, tutorial }, testInfo) => {
	test.skip(testInfo.project.name === 'desktop' || testInfo.project.name === 'phone', 'Computers without a touchscreen highlight icons, phones have tiles.');
	const { page } = scene;
	const stroke = (name: string) => scene.icon(name).evaluate((icon: SVGElement) => icon.style.stroke);
	for (const [id, icon, color] of [[7, 'Image', /^rgb/], [10, 'Image', 'rgb(255, 17, 0)'], [10, 'Table', 'rgb(34, 0, 255)']] as const) {
		await scene.open((await tutorial('scene', id)).url);
		// On and off again.
		if (typeof color === 'string') await expect.poll(() => stroke(icon), { intervals: [200] }).toBe(color);
		else await expect.poll(() => stroke(icon), { intervals: [200] }).toMatch(color);
		await expect.poll(() => stroke(icon), { intervals: [200] }).toBe('');

		// A finger touches a point of the screen. Drawings overlap, so take the point nearest to the middle where this icon is on top.
		await scene.icon(icon).scrollIntoViewIfNeeded();
		const point = await scene.icon(icon).evaluate((el) => {
			const { left, top, width, height } = el.getBoundingClientRect();
			const steps = [0.5, 0.4, 0.6, 0.3, 0.7, 0.2, 0.8];
			const points = steps.flatMap((x) => steps.map((y) => ({ x: left + width * x, y: top + height * y, off: Math.hypot(x - 0.5, y - 0.5) })));
			return points.sort((a, b) => a.off - b.off).find(({ x, y }) => el.contains(document.elementFromPoint(x, y))) ?? null;
		});
		expect(point, `${icon} can be touched`).not.toBeNull();
		await page.touchscreen.tap(point!.x, point!.y);
		await scene.expectModal(icon);
		await expect(page.locator('#hoverKeyTooltip')).toHaveCount(0);
		await scene.close();
	}
});

test('the text button hides and shows the text', async ({ scene, tutorial }, testInfo) => {
	test.skip(testInfo.project.name === 'phone', 'Phones have no such button.');
	await scene.open((await tutorial('scene', 10)).url);
	const text = scene.page.locator('#svg1 g#text');
	await expect(text).toHaveCSS('display', 'inline');
	await scene.page.locator('#svg1').getByText('Hide Text').click();
	await expect(text).toHaveCSS('display', 'none');
	await scene.page.locator('#svg1').getByText('Show Text').click();
	await expect(text).toHaveCSS('display', 'inline');
});

test('the text button shows text that starts hidden', async ({ scene, tutorial }, testInfo) => {
	test.skip(testInfo.project.name === 'phone', 'Phones have no such button.');
	await scene.open((await tutorial('scene', 9)).url);
	const text = scene.page.locator('#svg1 g#text');
	await expect(text).toHaveCSS('display', 'none');
	await scene.page.locator('#svg1').getByText('Show Text').click();
	await expect(text).toHaveCSS('display', 'inline', { timeout: 2_000 });
	await expect(scene.page.locator('#svg1').getByText('Hide Text')).toBeVisible();
});

test('a picture without a text layer gives a scene without the text button', async ({ scene, tutorial, php }) => {
	const { id, url } = await tutorial('scene', 7);
	const picture = await addMedia(php, 'no-text.svg', svg(['Image', 'Table']));
	const set = (image: string, toggle: string) =>
		php(`$was = array(get_post_meta(${id}, 'scene_infographic', true), get_post_meta(${id}, 'scene_text_toggle', true)); update_post_meta(${id}, 'scene_infographic', '${image}'); update_post_meta(${id}, 'scene_text_toggle', '${toggle}'); return $was;`);
	const was = await set(picture, 'toggle_on');
	try {
		for (const toggle of ['toggle_on', 'toggle_off']) {
			await set(picture, toggle);
			await scene.open(url);
			await expect(scene.page.getByText(/^(Show|Hide) Text$/)).toHaveCount(0);
			await scene.openModal('Image');
			await scene.close();
			await settle(scene.page);
		}
	} finally {
		await set(was[0], was[1]);
	}
});

test('full screen shows the scene, with its modals, and ends', async ({ scene, tutorial }, testInfo) => {
	test.skip(testInfo.project.name === 'phone', 'Phones have no such button.');
	await scene.open((await tutorial('scene', 9)).url);
	test.skip(!(await scene.page.evaluate(() => document.fullscreenEnabled)), 'This browser has no full screen.');
	const element = () => scene.page.evaluate(() => document.fullscreenElement?.id ?? null);
	await scene.page.locator('#svg1').getByText('Full Screen').click();
	await expect.poll(element).toBe('svg1');
	await scene.openModal('Image');
	await scene.close();
	await scene.page.locator('#svg1').getByText('Exit', { exact: true }).locator('..').click();
	await expect.poll(element).toBeNull();
	await expect(scene.page.locator('#svg1').getByText('Full Screen')).toBeVisible();
});

test('the tagline, links and media of a scene', async ({ scene, tutorial }, testInfo) => {
	await scene.open((await tutorial('scene', 7)).url);
	const { page } = scene;
	const container = page.locator('#title-container');
	if (testInfo.project.name === 'phone') {
		await toggleAccordion(container.getByRole('button', { name: 'Tagline' }));
	}
	await expect(container.getByText('Here we are, Orbital Lieutenant')).toBeVisible();
	if (testInfo.project.name === 'phone') {
		await toggleAccordion(container.getByRole('button', { name: 'Tagline' }));
	}
	for (const button of ['More Info', 'Media']) {
		await toggleAccordion(container.getByRole('button', { name: button }));
		const links = container.locator('.accordion-collapse.show a').filter({ visible: true });
		await expect(links.first()).toBeVisible();
		for (const link of await links.all()) {
			expect(await link.getAttribute('href'), button).toMatch(/^https?:\/\/./);
			expect((await link.textContent())?.trim(), button).not.toBe('');
			// As the setting says, tested below.
			expect(await link.getAttribute('target'), button).toBeNull();
		}
		await toggleAccordion(container.getByRole('button', { name: button }));
		await expect(links).toHaveCount(0);
	}
	await expectAccordionsWork(container, [...(testInfo.project.name === 'phone' ? ['Tagline'] : []), 'More Info', 'Media']);
});

test('links open in a new tab if the setting says so', async ({ scene, tutorial, php }, testInfo) => {
	test.skip(testInfo.project.name !== 'desktop', 'The same for every device.');
	const set = (on: boolean) => php(`$options = (array) get_option('graphic_data_settings'); $options['links_new_tab_by_default'] = ${on}; update_option('graphic_data_settings', $options);`);
	await set(true);
	await scene.open((await tutorial('scene', 7)).url);
	const container = scene.page.locator('#title-container');
	for (const button of ['More Info', 'Media']) {
		await toggleAccordion(container.getByRole('button', { name: button }));
		const links = container.locator('.accordion-collapse.show a').filter({ visible: true });
		for (const link of await links.all()) await expect(link).toHaveAttribute('target', '_blank');
		await toggleAccordion(container.getByRole('button', { name: button }));
	}
	await set(false);
});

test('icons lead to a modal, a page, a scene or another site', async ({ scene, tutorial }) => {
	const { page } = scene;
	const { url } = await tutorial('scene', 7);
	await page.route('https://ioos.github.io/**', (route) => route.fulfill({ contentType: 'text/html', body: '<h1>Another site</h1>' }));

	await scene.open(url);
	await scene.activate('Page');
	await expect(page).toHaveURL(/\/example-instance-1\/example-page-1\/$/);

	await scene.open(url);
	await scene.activate('External-Link');
	await expect(page).toHaveURL('https://ioos.github.io/sanctuarywatch_graphicdata/');

	await scene.open((await tutorial('scene', 6)).url);
	await scene.activate('Table');
	await expect(page).toHaveURL((await tutorial('scene', 8)).url);
	await scene.ready();
});

for (const { id, name } of SCENES.slice(1)) {
	test(`${name}: every icon opens its modal`, async ({ scene, tutorial }) => {
		test.slow();
		await scene.open((await tutorial('scene', id)).url);
		for (const icon of Object.keys(MODAL_ICONS) as (keyof typeof MODAL_ICONS)[]) {
			await scene.openModal(icon);
			await scene.close();
		}
	});
}

test('View Full Scene shows the whole picture on a phone', async ({ scene, tutorial }, testInfo) => {
	test.skip(testInfo.project.name !== 'phone', 'Only phones have this button.');
	for (const { id } of SCENES) {
		await scene.open((await tutorial('scene', id)).url);
		const dialog = scene.page.locator('#mobileModal');
		await expect(dialog).toBeHidden();
		await scene.page.getByRole('button', { name: 'View Full Scene' }).tap();
		await expect(dialog.locator('svg').first()).toBeVisible();
		expect((await dialog.locator('svg').first().boundingBox())!.height).toBeGreaterThan(100);
		await dialog.locator('#close1').tap();
		await expect(dialog).toBeHidden();
	}
});

test('turning a phone keeps one tile for each icon', async ({ scene, tutorial }, testInfo) => {
	test.skip(testInfo.project.name !== 'phone', 'Only phones have tiles.');
	const { page } = scene;
	const { width, height } = page.viewportSize()!;
	const tiles = page.locator('div.container-fluid [id$="-container"]:has(> svg)');
	for (const id of [7, 10]) {
		await scene.open((await tutorial('scene', id)).url);
		for (const size of [{ width: height, height: width }, { width, height }]) {
			await page.setViewportSize(size);
			await expect(tiles).toHaveCount(TITLES.length);
		}
		await scene.openModal('Image');
	}
});

test('resizing the window keeps the scene in order', async ({ scene, tutorial }, testInfo) => {
	test.skip(/phone|tablet/.test(testInfo.project.name), 'Only windows on a computer are resized.');
	await scene.open((await tutorial('scene', 7)).url);
	for (const width of [900, 500, 1440]) {
		await scene.page.setViewportSize({ width, height: 900 });
		await expect(scene.page.locator('#svg1 > svg')).toHaveCount(1);
		await expect(scene.toc.locator('li')).toHaveText(TITLES);
	}
	await scene.openModal('Image');
	await expect(scene.modal.locator('#myTab button[role="tab"]')).toHaveCount(2);
});

test('tiles have the colors of their instance', async ({ scene, tutorial, php }, testInfo) => {
	test.skip(testInfo.project.name !== 'phone', 'Only phones have tiles.');
	const { id } = await tutorial('instance', 3);
	const before = await php(`$old = array(get_post_meta(${id}, 'instance_mobile_tile_background_color', true), get_post_meta(${id}, 'instance_mobile_tile_text_color', true));
		update_post_meta(${id}, 'instance_mobile_tile_background_color', '#123456'); update_post_meta(${id}, 'instance_mobile_tile_text_color', '#fedcba'); return $old;`);
	await scene.open((await tutorial('scene', 7)).url);
	const looks = await scene.page.locator('div.container-fluid [id$="-container"]:has(svg)').evaluateAll((tiles) => tiles.map((tile) => `${getComputedStyle(tile).backgroundColor} ${getComputedStyle(tile).color}`));
	expect(looks.length).toBeGreaterThan(8);
	expect([...new Set(looks)]).toEqual(['rgb(18, 52, 86) rgb(254, 220, 186)']);
	await php(`update_post_meta(${id}, 'instance_mobile_tile_background_color', '${before[0]}'); update_post_meta(${id}, 'instance_mobile_tile_text_color', '${before[1]}'); return null;`);
});

test('a very narrow window on a computer keeps the title and the scene in view', async ({ scene, tutorial }, testInfo) => {
	test.skip(/phone|tablet/.test(testInfo.project.name), 'Phones and tablets have layouts of their own.');
	const { page } = scene;
	const post = await tutorial('scene', 7);
	await page.setViewportSize({ width: 480, height: 900 });
	await scene.open(post.url);
	const title = page.locator('#title-container');
	await expect(title.getByRole('heading', { level: 1 })).toHaveText(post.title);
	await expect(title).toHaveCSS('margin-left', '0px');
	await expect(title).toBeInViewport();
	await expect(page.locator('#svg1 > svg')).toBeVisible();
	await expectNoSidewaysScroll(page);
	await scene.openModal('Image');
	await scene.close();
});

import { test, expect } from '../../fixtures/playground';
import { MODAL_ICONS, toggleAccordion } from '../../fixtures/scene-page';

/**
 * Icons without a usable section (SC-14): blank, or of a section the scene
 * doesn't have. They once broke the whole scene (B6): the list and modals
 * failed on computers and tablets, and phones showed no icons.
 */

const GONE = ['Image', 'Table'] as const;

for (const [style, id] of [['sectioned_list', 10], ['accordion', 11]] as const) {
	test(`${style}: icons without a section are under "No Section", and all work`, async ({ scene, tutorial, php }, testInfo) => {
		test.slow();
		const { id: sceneId, url } = await tutorial('scene', id);
		await php(`
			foreach (get_posts(array('post_type' => 'modal', 'numberposts' => -1, 'meta_key' => 'modal_scene', 'meta_value' => ${sceneId})) as $modal) {
				if ('Image' === $modal->post_title) update_post_meta($modal->ID, 'icon_toc_section', '');
				if ('Table' === $modal->post_title) update_post_meta($modal->ID, 'icon_toc_section', '9');
			}`);
		await scene.open(url);
		const { page, toc } = scene;

		if (testInfo.project.name === 'phone') {
			await expect(page.locator('.accordion-header > button[data-target]')).toHaveText([/First Section/, /Second Section/, /No Section/]);
		} else {
			await expect(toc.getByText(/^(First Section|Second Section|No Section)$/)).toHaveText(['First Section', 'Second Section', 'No Section']);
			await expect(toc.locator('ul[id="None"] li')).toHaveText([...GONE]);
			await expect(toc.locator('ul[id="1"] li')).toHaveText(['Bar Chart', 'Code Block', 'Image Gallery', 'Map', 'Page']);
			await expect(toc.locator('ul[id="2"] li')).toHaveText(['External Link', 'Line Chart', 'Slider', 'Video']);
			if (style === 'accordion') await toggleAccordion(toc.getByRole('button', { name: 'No Section' }));
			// Without errors, in the scene's own colour.
			await scene.listItem('Image').hover();
			await expect.poll(() => scene.icon('Image').evaluate((icon) => (icon.querySelector('*') as SVGElement).style.stroke)).not.toBe('');
			await page.mouse.move(0, 0);
		}
		for (const icon of [...GONE, 'Slider'] as (keyof typeof MODAL_ICONS)[]) {
			await scene.openModal(icon);
			await scene.close();
		}
	});
}

test('a scene switched from a list to sections still works', async ({ scene, tutorial, php }) => {
	const { id, url } = await tutorial('scene', 7);
	// As the scene form saves it: its modals have never had a section.
	await php(`
		update_post_meta(${id}, 'scene_toc_style', 'sectioned_list');
		update_post_meta(${id}, 'scene_section_number', '1');
		update_post_meta(${id}, 'scene_section1', array('scene_section_title1' => 'Only Section', 'scene_section_hover_color1' => '#ff1100', 'scene_section_hover_text_color1' => '#ffffff'));`);
	await scene.open(url);
	await expect(scene.page.getByText('No Section', { exact: true }).first()).toBeVisible();
	await scene.openModal('Image');
	await scene.close();
});

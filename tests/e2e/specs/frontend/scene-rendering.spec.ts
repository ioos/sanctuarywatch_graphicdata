import { test, expect } from '../../fixtures/playground';

/**
 * What a signed-out visitor sees of the theme: the front page and scenes
 * (single-scene.php), on a computer, a phone and a tablet.
 */

test('home page loads without errors', async ({ visitorPage }) => {
	const response = await visitorPage.goto('/');
	expect(response?.status()).toBe(200);
	// The tutorial content sets this introduction.
	await expect(visitorPage.locator('body')).toContainText(/Welcome to Graphic Data/i);
});

// One scene of each layout: a plain list, a table and, in Space Base, sections.
for (const tutorialId of [7, 8, 10]) {
	test(`scene ${tutorialId} shows its icons and opens a modal`, async ({ visitorPage: page, tutorial }, testInfo) => {
		const image = await tutorial('modal', (tutorialId - 6) * 7 + 9);
		const response = await page.goto((await tutorial('scene', tutorialId)).url);
		expect(response?.status()).toBe(200);

		if (testInfo.project.name === 'phone') {
			// Phones show a grid of icons in place of the scene. Where the
			// scene has sections, each opens when its heading is tapped. All
			// of them show for a moment while the icons are measured, so a
			// tap that comes too early is repeated.
			const icon = page.locator('#image-container');
			await expect(icon).toBeAttached();
			await expect(async () => {
				if (!(await icon.isVisible())) {
					const section = await icon.evaluate((el) => el.closest('.accordion-body')?.id);
					await page.locator(`[data-target="${section}"]`).tap({ timeout: 2_000 });
				}
				await icon.tap({ timeout: 2_000 });
				await expect(page.locator('#myModal')).toBeVisible({ timeout: 2_000 });
			}).toPass({ timeout: 20_000 });
		} else {
			await expect(page.locator('#svg1 svg').first()).toBeVisible();
			await page.locator('#toc-container').getByText(image.title, { exact: true }).click();
		}
		await expect(page.locator('#myModal')).toBeVisible();
		await expect(page.locator('#modal-title')).toHaveText(image.title);
		// Leaving while the modal's images are still loading logs an error for each.
		await page.waitForLoadState('networkidle');
	});
}

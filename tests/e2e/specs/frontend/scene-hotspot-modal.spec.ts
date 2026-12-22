import { test, expect } from '../../fixtures/playground';

/**
 * Exercises the central scene→hotspot→modal flow:
 *   1. Load a seeded scene page on the public frontend
 *   2. Click a hotspot inside the Interactive-Bar-Chart SVG group
 *   3. Verify the modal opens with the expected title
 *
 * This is the single most important frontend test in the suite — if this
 * flow breaks, the theme's primary purpose is broken.
 */

test.describe('Frontend: scene hotspot opens the correct modal', () => {
	test('clicking the bar chart icon opens the Bar Chart modal', async ({ visitorPage: page, tutorial }, testInfo) => {
		test.skip(testInfo.project.name === 'phone', 'Phones have no scene to click.');
		await page.goto((await tutorial('scene', 9)).url);

		// Step 1: the scene rendered at all.
		// If the custom rewrite rules didn't flush, we'd 404 here with a
		// "Page not found" title. Assert the SVG container is present as a
		// quick reality check.
		await expect(page.locator('#svg1')).toBeVisible({ timeout: 15_000 });

		// Step 2: the specific hotspot group exists. The SVG is fetched and
		// injected dynamically, so this is our signal that the SVG has loaded.
		await expect(page.locator('#Interactive-Bar-Chart')).toBeAttached({
			timeout: 15_000,
		});

		// Steps 3-5: click the hotspot until the modal opens.
		//
		// The theme's scripts attach a click handler to each SVG group once the
		// scene data is processed. They are ES modules now, so there is no
		// global (such as child_obj) to wait for; a click that lands before the
		// handler exists does nothing, so it is retried.
		//
		// <g> elements don't have native click hitboxes, so Playwright's .click()
		// is intercepted by overlay paths. The theme's own handleHashNavigation
		// uses dispatchEvent for this same reason.
		//
		// The theme opens modals by setting modal.style.display = "block", NOT
		// by adding Bootstrap's .show class.
		const hotspotGroup = page.locator('#Interactive-Bar-Chart');
		const modal = page.locator('#myModal');
		await expect(async () => {
			await hotspotGroup.dispatchEvent('click');
			await expect(modal).toHaveCSS('display', 'block', { timeout: 1_000 });
		}).toPass({ timeout: 20_000 });

		// Step 6: correct modal content.
		const modalTitle = modal.locator('#modal-title');
		await expect(modalTitle).toHaveText((await tutorial('modal', 32)).title);

		// Step 7: the Plotly chart inside the modal has rendered.
		//
		// render_modal() in scene-render.js invokes Plotly.newPlot() to draw
		// the interactive chart, which creates a .plot-container.plotly wrapper
		// containing an SVG. This is asynchronous — Plotly fetches config,
		// initializes, and then renders the SVG in a subsequent tick. We wait
		// for the SVG to appear rather than assume it's there immediately.
		//
		// The modal has a chart in each of its tabs, so look in the open one:
		// hidden tabs have no tabpanel role.
		const plotlyContainer = modal.getByRole('tabpanel').locator('.plot-container.plotly');
		await expect(plotlyContainer).toBeVisible({ timeout: 10_000 });

		// The container exists early (Plotly creates it before drawing), so
		// the more meaningful assertion is that the SVG inside has been
		// drawn. That's the signal that the chart actually rendered.
		const plotlySvg = plotlyContainer.locator('svg').first();
		await expect(plotlySvg).toBeVisible({ timeout: 10_000 });
	});
});

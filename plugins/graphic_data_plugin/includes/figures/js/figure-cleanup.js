/**
 * Shut down the interactive figures in an element that is about to be removed.
 *
 * Plotly, Tabulator and Leaflet, and the galleries' timers, hold on to what they
 * draw. Without this, a removed figure stays in the browser's memory until the
 * page is loaded again.
 *
 * @param {Element} container Element with the figures, for example a modal's content.
 */
export function destroyFigures(container) {
	const attempt = (action) => {
		try {
			action();
		} catch (error) {
			// One figure must not keep the others, or a modal that closes.
			console.error('Unable to clean up a figure:', error);
		}
	};
	for (const plot of container.querySelectorAll('.js-plotly-plot')) {
		attempt(() => window.Plotly?.purge(plot));
	}
	for (const [selector, handle] of [
		['.graphic-data-tabulator', 'graphicDataTable'],
		['.graphic-data-leaflet-map', 'graphicDataMap'],
		['.gd-carousel', 'graphicDataCarousel'],
		['.gd-comparison-stack', 'graphicDataComparison'],
	]) {
		for (const figure of container.querySelectorAll(selector)) {
			attempt(() => figure[handle]?.destroy());
		}
	}
}

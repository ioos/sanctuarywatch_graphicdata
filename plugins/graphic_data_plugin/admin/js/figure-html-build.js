/**
 * Finishing Figures that were not made on the Figure edit screen (imported ones,
 * and the tutorial's) in the browser:
 *
 * - renderSavedFigure() builds an Interactive figure's saved figure
 *   (figure_interactive_args_rendered) from its settings with the edit
 *   screen's chart, table, map, slider and gallery builders.
 * - buildFigureHtml() has the server write each Figure's two standalone HTML
 *   files, after building its saved figure if it has none yet. It can also
 *   redraw line and bar charts that have one.
 *
 * Used by the Content Transfer page (content-transfer.js) and by the
 * Graphic Data Settings page after it creates the tutorial content
 * (tutorial-figures.js). The AJAX actions are handled by
 * Graphic_Data_Content_Transfer.
 *
 * @module @graphic-data/figure-html-build
 * @package
 */

import { producePlotlyBarFigure } from '@graphic-data/plotly-bar';
import { producePlotlyLineFigure } from '@graphic-data/plotly-timeseries-line';
import {
	TABULATOR_GRAPH_TYPE,
	buildTabulatorSpecForFigure,
	parseInteractiveArguments as parseTableSettings,
} from '@graphic-data/tabulator-table';
import {
	LEAFLET_MAP_GRAPH_TYPE,
	buildLeafletMapSpecForFigure,
	parseInteractiveArguments as parseMapSettings,
} from '../../includes/figures/js/interactive/leaflet-map.js';
import {
	CAROUSEL_TYPE,
	buildCarouselSpec,
	carouselSettings,
} from '../../includes/figures/js/interactive/image-carousel.js';
import {
	COMPARISON_TYPE,
	buildComparisonSpec,
} from '../../includes/figures/js/interactive/image-comparison.js';

/**
 * Post to admin-ajax.php and return the `data` of a successful response.
 *
 * @param {string}              nonce  Content Transfer nonce.
 * @param {string}              action AJAX action.
 * @param {Object<string, any>} fields Form fields (Blobs allowed).
 * @return {Promise<any>} Response data.
 */
export async function ajaxRequest(nonce, action, fields) {
	const body = new FormData();
	body.set('action', action);
	body.set('_ajax_nonce', nonce);
	Object.entries(fields).forEach(([name, value]) => {
		if (value instanceof Blob) {
			body.set(name, value, name + '.bin');
		} else {
			body.set(name, String(value));
		}
	});
	const response = await fetch(window.ajaxurl, {
		method: 'POST',
		credentials: 'same-origin',
		body,
	});
	let json;
	try {
		json = await response.json();
	} catch (error) {
		throw new Error(
			'The server returned an unexpected response (HTTP ' +
				response.status +
				').'
		);
	}
	if (!json.success) {
		const error = new Error(
			json.data && json.data.message
				? json.data.message
				: 'The request failed.'
		);
		error.details = (json.data && json.data.errors) || [];
		throw error;
	}
	return json.data;
}

/**
 * Build an Interactive figure's saved figure (figure_interactive_args_rendered)
 * from its settings, with the same code and in the same form as the Figure
 * edit screen's preview.
 *
 * @param {number} figureId Figure ID.
 * @param {string} settings Settings (figure_interactive_arguments).
 * @return {Promise<string>} The saved figure, as the edit screen writes it.
 */
export async function renderSavedFigure(figureId, settings) {
	const graphType = carouselSettings(settings).graphType;

	if (
		graphType === 'Plotly bar graph' ||
		graphType === 'Plotly line graph (time series)'
	) {
		// Plotly needs a laid-out element to draw in; keep it off screen.
		const holder = document.createElement('div');
		holder.id = 'graphic-data-transfer-render-' + figureId;
		holder.className = 'graphic-data-content-transfer__render';
		holder.style.cssText =
			'position:absolute;top:0;left:-10000px;width:900px';
		document.body.append(holder);
		try {
			const produce =
				graphType === 'Plotly bar graph'
					? producePlotlyBarFigure
					: producePlotlyLineFigure;
			const savedFigure = await produce(
				holder.id,
				settings,
				figureId,
				document,
				holder.id + '-plot'
			);
			if (!savedFigure) {
				throw new Error(
					'The chart could not be drawn from its settings and data.'
				);
			}
			return JSON.stringify(savedFigure, null, 2);
		} finally {
			// The chart builders finish drawing overlays after they return,
			// so remove the chart a little later.
			setTimeout(() => {
				const plot = document.getElementById(holder.id + '-plot');
				if (plot && window.Plotly) {
					window.Plotly.purge(plot);
				}
				holder.remove();
			}, 5000);
		}
	}
	if (graphType === TABULATOR_GRAPH_TYPE) {
		const { spec } = await buildTabulatorSpecForFigure(
			figureId,
			parseTableSettings(settings)
		);
		return JSON.stringify(spec, null, 2);
	}
	if (graphType === LEAFLET_MAP_GRAPH_TYPE) {
		const { spec } = await buildLeafletMapSpecForFigure(
			figureId,
			parseMapSettings(settings)
		);
		return JSON.stringify(spec, null, 2);
	}
	if (graphType === CAROUSEL_TYPE) {
		return JSON.stringify(buildCarouselSpec(carouselSettings(settings)))
			.replace(/</g, '\\u003c')
			.replace(/>/g, '\\u003e');
	}
	if (graphType === COMPARISON_TYPE) {
		return JSON.stringify(buildComparisonSpec(carouselSettings(settings)));
	}
	throw new Error(
		'Interactive figures of type "' +
			graphType +
			'" cannot be built here. Open the figure and preview it.'
	);
}

/**
 * Have the standalone HTML of Figures written, one at a time. A Figure that
 * fails is reported and the rest carry on.
 *
 * @param {string}                             nonce      Content Transfer nonce.
 * @param {Array<{id: number, title: string}>} figures    Figures to build.
 * @param {function(number, number): void}     onProgress Called before each Figure.
 * @param {boolean}                            redraw     Whether to redraw line and bar charts first (administrators only).
 * @return {Promise<{built: number, redrawn: number, failed: Array<{title: string, message: string}>, notRedrawn: Array<{title: string, message: string}>}>} Outcome.
 */
export async function buildFigureHtml(
	nonce,
	figures,
	onProgress,
	redraw = false
) {
	const result = { built: 0, redrawn: 0, failed: [], notRedrawn: [] };
	for (let i = 0; i < figures.length; i++) {
		const figure = figures[i];
		const describe = (error) => ({
			title: figure.title || '(no title)',
			message: error.message,
		});
		const build = (fields = {}) =>
			ajaxRequest(nonce, 'graphic_data_transfer_html_build', {
				figure: figure.id,
				...fields,
			});
		// Build the saved figure from the settings, and save it.
		const render = async (settings, fields) => {
			const rendered = await renderSavedFigure(figure.id, settings);
			await ajaxRequest(nonce, 'graphic_data_transfer_render_save', {
				figure: figure.id,
				rendered: new Blob([rendered], {
					type: 'application/json',
				}),
				...fields,
			});
		};
		onProgress(i, figures.length);
		try {
			const data = await build(redraw ? { redraw: 1 } : {});
			if (data?.settings) {
				if (data.redraw) {
					// A chart that can't be redrawn keeps the one it has.
					try {
						await render(data.settings, { redraw: 1 });
						result.redrawn++;
					} catch (error) {
						result.notRedrawn.push(describe(error));
					}
				} else {
					// It has no saved figure yet.
					await render(data.settings, {});
				}
				await build();
			}
			result.built++;
		} catch (error) {
			result.failed.push(describe(error));
		}
	}
	onProgress(figures.length, figures.length);
	return result;
}

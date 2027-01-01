import apiFetch from '@wordpress/api-fetch';
import { __ } from '@wordpress/i18n';
import {
	renderInteractivePlots,
	renderTabInfo,
} from '@graphic-data/figure-render';
import { createLoadError } from '../../../includes/figures/js/load-error.js';
import { setPictureHeight } from './picture-height';

function formatFigureMeta(meta = {}, figureId) {
	return {
		code: meta.figure_code || '',
		iframeCode: meta.figure_iframe_code || '',
		dataLink: meta.figure_data_link_url || '',
		dataText: meta.figure_data_link_text || '',
		externalAlt: meta.figure_external_alt || '',
		figureInternalUrl: meta.figure_internal_url || '',
		figureInternalUrlCheckbox: meta.figure_internal_url_checkbox || '',
		figureTitle: meta.figure_title || '',
		figure_title_alignment: meta.figure_title_alignment,
		figure_title_bold: meta.figure_title_bold,
		figure_title_large: meta.figure_title_large,
		figureType: meta.figure_path || '',
		figure_interactive_arguments:
			typeof meta.figure_interactive_arguments === 'string'
				? meta.figure_interactive_arguments
				: JSON.stringify(meta.figure_interactive_arguments || []),
		figure_interactive_args_rendered:
			meta.figure_interactive_args_rendered || '',
		figure_published: meta.figure_published || '',
		imageLink:
			meta.figure_path === 'External'
				? meta.figure_external_url || ''
				: meta.figure_image || '',
		longCaption: meta.figure_caption_long || '',
		postID: Number(figureId || meta.id || meta.postID || 0),
		scienceLink: meta.figure_science_link_url || '',
		scienceText: meta.figure_science_link_text || '',
		shortCaption: meta.figure_caption_short || '',
	};
}

function focusLinkedFigure(block, figureId) {
	if (window.location.hash !== `#figure-${figureId}`) {
		return;
	}

	window.requestAnimationFrame(() => {
		block.scrollIntoView({ block: 'start' });
		block.setAttribute('tabindex', '-1');
		block.focus({ preventScroll: true });
	});
}

async function renderFigureBlock(block) {
	if (
		block.dataset.rendering === 'true' ||
		block.dataset.rendered === 'true'
	) {
		return;
	}

	const figureId = Number(block.dataset.figureId || 0);

	if (!figureId) {
		return;
	}

	const figureHeight = Math.max(Number(block.dataset.figureHeight || 0), 0);

	block.dataset.rendering = 'true';
	block.setAttribute('aria-busy', 'true');
	const loading = document.createElement('span');
	loading.className = 'graphic-data-loading-circle';
	loading.setAttribute('role', 'status');
	loading.setAttribute(
		'aria-label',
		__('Loading figure', 'graphic-data-plugin')
	);
	block.prepend(loading);

	try {
		const meta = await apiFetch({
			path: `/graphic-data/v1/figure/${figureId}`,
			method: 'GET',
		});
		const infoObj = formatFigureMeta(meta, figureId);
		const targetId = block.dataset.targetId;
		const targetDiv = targetId
			? block.querySelector(`#${CSS.escape(targetId)}`)
			: block.querySelector('.graphic-data-block-plotly-target');

		if (!targetDiv) {
			throw new Error(`Missing frontend target for figure ${figureId}.`);
		}

		targetDiv.innerHTML = '';

		const interactiveTargetId = await renderTabInfo(
			targetDiv,
			block,
			infoObj,
			0,
			true,
			null,
			null,
			1
		);

		const figureContainer = targetDiv.querySelector('.figure');

		await renderInteractivePlots(
			figureContainer,
			infoObj,
			document,
			interactiveTargetId
		);

		await new Promise((resolve) => {
			window.requestAnimationFrame(() => {
				window.requestAnimationFrame(resolve);
			});
		});

		const plotDiv = targetDiv.querySelector('.js-plotly-plot');
		setPictureHeight(targetDiv, figureId, figureHeight);

		const comparison = targetDiv.querySelector(
			'.gd-comparison-stack'
		)?.graphicDataComparison;
		if (comparison && figureHeight > 0) {
			comparison.setHeight(figureHeight);
		}
		const carousel =
			targetDiv.querySelector('.gd-carousel')?.graphicDataCarousel;
		if (carousel && figureHeight > 0) {
			carousel.setHeight(figureHeight);
		}

		// Tabulator tables: apply the block's fixed height, if any.
		const tableHandle = targetDiv.querySelector(
			'.graphic-data-tabulator'
		)?.graphicDataTable;
		if (tableHandle && figureHeight > 0) {
			tableHandle.setHeight(figureHeight);
		}

		// Leaflet maps: apply the block's fixed height, if any.
		const mapHandle = targetDiv.querySelector(
			'.graphic-data-leaflet-map'
		)?.graphicDataMap;
		if (mapHandle && figureHeight > 0) {
			mapHandle.setHeight(figureHeight);
		}

		if (plotDiv && window.Plotly?.Plots?.resize) {
			window.Plotly.Plots.resize(plotDiv);
		}

		if (plotDiv && window.Plotly?.relayout) {
			const layout = {
				autosize: figureHeight === 0,
				width: targetDiv.clientWidth,
				paper_bgcolor: 'rgba(0, 0, 0, 0)',
				plot_bgcolor: 'rgba(0, 0, 0, 0)',
			};

			if (figureHeight > 0) {
				layout.height = figureHeight;
			}

			await window.Plotly.relayout(plotDiv, layout);
		}

		if (typeof ResizeObserver !== 'undefined') {
			let previousWidth = block.clientWidth;
			const resizeObserver = new ResizeObserver(() => {
				const nextWidth = block.clientWidth;
				if (!nextWidth || nextWidth === previousWidth) {
					return;
				}
				previousWidth = nextWidth;

				const currentPlot = targetDiv.querySelector('.js-plotly-plot');
				if (!currentPlot || !window.Plotly) {
					return;
				}

				window.Plotly.Plots?.resize?.(currentPlot);
				window.Plotly.relayout?.(currentPlot, {
					autosize: figureHeight === 0,
					width: targetDiv.clientWidth,
					paper_bgcolor: 'rgba(0, 0, 0, 0)',
					plot_bgcolor: 'rgba(0, 0, 0, 0)',
					...(figureHeight > 0 ? { height: figureHeight } : {}),
				});
			});

			resizeObserver.observe(block);
		}

		block.dataset.rendered = 'true';
		focusLinkedFigure(block, figureId);
	} finally {
		loading.remove();
		block.setAttribute('aria-busy', 'false');
		delete block.dataset.rendering;
	}
}

/**
 * Draws the figure of a block, or a message if it doesn't load.
 *
 * @param {HTMLElement} block
 * @return {Promise<void>}
 */
function renderFigure(block) {
	return renderFigureBlock(block).catch((error) => {
		console.error('Frontend figure render failed:', error);

		const target =
			block.querySelector('.graphic-data-block-plotly-target') || block;
		target.replaceChildren(
			createLoadError(
				document,
				__('The figure could not be loaded.', 'graphic-data-plugin'),
				() => renderFigure(block)
			)
		);
	});
}

function renderGraphicDataInsertFigures() {
	document
		.querySelectorAll('.graphic-data-frontend-figure[data-figure-id]')
		.forEach(renderFigure);
}

if (document.readyState === 'loading') {
	document.addEventListener(
		'DOMContentLoaded',
		renderGraphicDataInsertFigures,
		{ once: true }
	);
} else {
	renderGraphicDataInsertFigures();
}

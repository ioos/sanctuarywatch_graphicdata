/**
 * The script of a figure's own page (figure-<ID>.html and
 * figure-<ID>_figure_only.html), which is opened directly or shown in an iframe
 * on other sites.
 *
 * The server writes the page (admin/class-figure-page.php) with the title and
 * captions as HTML, and everything the figure is drawn from as JSON, never as
 * code. This script draws the figure and the links from that JSON. The server
 * copies its build into each page, so that a page keeps working on its own, also
 * in an iframe that its site has sandboxed. After changing this file or a module
 * it imports, run `npm run build:figure-page`; existing pages get the change when
 * they are written again.
 */
import {
	CONDENSED_FIGURE_RESOURCE_CSS,
	FIGURE_RESOURCE_ICONS,
	createFigureResourceLinks,
} from '../../js/figure-info-bar.js';
import { appendFigureCode } from '../../js/figure-code.js';
import { enableFigureImageViewer } from '../../js/image-viewer.js';
import {
	createEvaluationPeriodTrends,
	enableEvaluationPeriodInfoDismissal,
} from '../../js/interactive/evaluation-period-trends.js';
import {
	PINNED_PLOTLY_MODEBAR_CLASS,
	PINNED_PLOTLY_MODEBAR_CSS,
	fitCartesianPlotlyRightMargin,
	placePlotlyLegend,
} from '../../js/interactive/plotly-utility.js';

const PLOTLY_URL = 'https://cdn.plot.ly/plotly-2.35.2.min.js';

/** Interactive figures whose drawing code the page loads from the plugin, by the type in their saved figure. */
const MODULES = {
	'image-comparison': {
		mount: 'mountImageComparison',
		failed: 'The image comparison could not be loaded.',
	},
	'image-carousel': {
		mount: 'mountImageCarousel',
		failed: 'The image carousel could not be loaded.',
	},
	tabulator: {
		mount: 'mountTabulatorTable',
		failed: 'The table could not be loaded.',
	},
	'leaflet-map': {
		mount: 'mountLeafletMap',
		failed: 'The map could not be loaded.',
	},
};

const readJson = (id) =>
	JSON.parse(document.getElementById(id)?.textContent || 'null');

/** What the page is made from; see get_page_data() in class-figure-page.php. */
const page = readJson('graphic-data-figure-page');

/** Tell the page that shows this one in an iframe how high it is. */
function sendHeight() {
	const { body, documentElement } = document;
	window.parent.postMessage(
		{
			type: 'figure-embed-resize',
			figureID: page.id,
			height: Math.max(
				body.scrollHeight,
				body.offsetHeight,
				documentElement.clientHeight,
				documentElement.scrollHeight,
				documentElement.offsetHeight
			),
		},
		'*'
	);
}

const sendHeightTwice = () => {
	sendHeight();
	window.requestAnimationFrame(sendHeight);
};

function addStyles(css) {
	const style = document.createElement('style');
	style.textContent = css;
	document.head.append(style);
}

function showError(target, message) {
	const error = document.createElement('p');
	error.className = 'figure-error';
	error.setAttribute('role', 'alert');
	error.textContent = message;
	target.replaceChildren(error);
	sendHeight();
}

/** The links to the source and the data, in a bar above the figure or as icons in the top row. */
function addLinks() {
	const { sourceURL, sourceText, dataURL, dataText, condensed } = page.links;

	if (condensed) {
		const links = createFigureResourceLinks(
			document,
			page.siteUrl,
			page.links,
			true
		);
		if (!links.childElementCount) {
			return;
		}
		addStyles(`${CONDENSED_FIGURE_RESOURCE_CSS}
			.figure-footer-resources {
				display: flex; flex-wrap: wrap; justify-content: flex-end; align-items: center;
				gap: 4px 1rem; margin-inline-start: auto;
			}
			@media (max-width: 767px) {
				.figure-footer-resources { gap: clamp(3px, 1.65cqi, 10px); }
				.figure-footer-resources svg { width: 1em; height: 1em; }
			}`);
		const visit = document.querySelector('.figure-visit-link');
		const row = document.createElement('div');
		row.className = 'figure-footer-resources';
		visit.replaceWith(row);
		row.append(links, visit);
		return;
	}

	const side = (name, url, text, icon) => {
		const box = document.createElement('div');
		box.className = `figure-information-${name}`;
		if (url) {
			const link = document.createElement('a');
			link.href = /^(https?:|mailto:|tel:|\/|#|\.\/|\.\.\/)/i.test(url)
				? url
				: '#';
			link.target = '_blank';
			link.rel = 'noopener noreferrer';
			link.className = 'figure-information-link';
			link.innerHTML = icon;
			const label = document.createElement('span');
			label.textContent = text;
			link.append(label);
			box.append(link);
		}
		return box;
	};
	if (sourceURL || dataURL) {
		const bar = document.createElement('div');
		bar.className = 'figure-information-bar';
		bar.append(
			side(
				'left',
				sourceURL,
				sourceText || 'Source',
				FIGURE_RESOURCE_ICONS.source
			),
			side(
				'right',
				dataURL,
				dataText || 'Data',
				FIGURE_RESOURCE_ICONS.data
			)
		);
		document.querySelector('.figure-content-wrapper').before(bar);
	}
}

/**
 * An image from the Media Library or another site.
 *
 * @param {HTMLImageElement} image
 */
function showImage(image) {
	const error = document.getElementById(`${image.id}-error`);
	if (page.imageViewer) {
		enableFigureImageViewer(image);
	}
	const loaded = () => {
		image.hidden = false;
		error.hidden = true;
		sendHeightTwice();
	};
	const failed = () => {
		image.hidden = true;
		error.hidden = false;
		sendHeight();
	};
	image.addEventListener('load', loaded);
	image.addEventListener('error', failed);

	if (page.altTextUrl) {
		window
			.fetch(page.altTextUrl + encodeURIComponent(image.src), {
				credentials: 'same-origin',
			})
			.then((response) => (response.ok ? response.json() : null))
			.then((data) => {
				if (data?.alt_text) {
					image.alt = data.alt_text;
				}
			})
			.catch(() => {});
	}

	if (image.complete) {
		if (image.naturalWidth > 0) {
			loaded();
		} else {
			failed();
		}
	}
}

/**
 * A bar or line chart.
 *
 * @param {HTMLElement} chart
 * @param {Object}      figure
 */
function drawChart(chart, figure) {
	const traces = figure?.data || [];
	const layout = fitCartesianPlotlyRightMargin(figure?.layout || {}, traces);
	delete layout.width;
	delete layout.height;
	layout.autosize = true;
	const config = { ...(figure?.config || {}), responsive: true };

	chart.classList.add('plotly-figure');
	chart.setAttribute('role', 'img');
	chart.setAttribute('aria-label', page.title);

	const trends = createEvaluationPeriodTrends(
		document,
		page.settings,
		chart.id
	);
	const trendsAbove = trends?.dataset.position === 'above';
	const pinned = trends || traces.some((trace) => trace.type === 'bar');
	if (pinned) {
		chart.classList.add(PINNED_PLOTLY_MODEBAR_CLASS);
	}
	if (trends) {
		chart[trendsAbove ? 'before' : 'after'](trends);
		enableEvaluationPeriodInfoDismissal(trends);
	} else if (pinned) {
		addStyles(PINNED_PLOTLY_MODEBAR_CSS);
	}

	const resize = () => {
		if (chart.classList.contains('js-plotly-plot')) {
			window.Plotly.Plots.resize(chart);
			sendHeight();
		}
	};
	const draw = () =>
		window.Plotly.react(chart, traces, layout, config)
			.then(() => {
				if (pinned) {
					placePlotlyLegend(chart, window.Plotly, trendsAbove);
				}
				resize();
				window.requestAnimationFrame(resize);
			})
			.catch((error) => {
				window.console.error('Unable to render Plotly figure:', error);
				showError(chart, 'The chart could not be loaded.');
			});

	const library = document.createElement('script');
	library.src = PLOTLY_URL;
	library.async = true;
	library.addEventListener('load', draw, { once: true });
	library.addEventListener(
		'error',
		() => showError(chart, 'The chart could not be loaded.'),
		{ once: true }
	);
	document.head.append(library);

	let timer = null;
	window.addEventListener('resize', () => {
		window.clearTimeout(timer);
		timer = window.setTimeout(resize, 100);
	});
}

/**
 * A table, map, slider or gallery, drawn by the module that also draws it on the site.
 *
 * @param {HTMLElement} target
 * @param {Object}      figure
 */
function mountModule(target, figure) {
	const { mount, failed } = MODULES[figure.type];
	import(/* webpackIgnore: true */ page.modules[figure.type])
		.then((module) =>
			module[mount](target, figure, {
				figureId: page.id,
				label: page.title,
			})
		)
		.catch((error) => {
			window.console.error(failed, error);
			showError(target, failed);
		})
		.finally(sendHeight);
}

/**
 * Code, which only administrators can enter.
 *
 * @param {HTMLElement} target
 */
async function runCode(target) {
	if (!page.code.trim()) {
		showError(target, 'No embed code was supplied for this figure.');
		return;
	}
	try {
		await appendFigureCode(target, page.code);
		sendHeightTwice();
	} catch (error) {
		window.console.error('Unable to render code figure:', error);
		showError(target, 'The code figure could not be rendered.');
	}
}

function start() {
	// Code in a figure may use this too.
	// @ts-expect-error -- Only on these pages.
	window.graphicDataFigureEmbed = { sendHeight };
	if (typeof window.ResizeObserver !== 'undefined') {
		new window.ResizeObserver(sendHeight).observe(document.body);
	}
	window.addEventListener('load', sendHeightTwice);
	window.addEventListener('resize', sendHeight);

	addLinks();

	/** @type {HTMLImageElement|null} */
	const image = document.querySelector('img.figure-image');
	const target = document.getElementById(page.targetId);
	if (image) {
		showImage(image);
	} else if (target && page.type === 'Code') {
		runCode(target);
	} else if (target) {
		const figure = readJson('graphic-data-figure');
		if (Object.prototype.hasOwnProperty.call(MODULES, figure?.type)) {
			mountModule(target, figure);
		} else {
			drawChart(target, figure);
		}
	}
	sendHeight();
}

start();

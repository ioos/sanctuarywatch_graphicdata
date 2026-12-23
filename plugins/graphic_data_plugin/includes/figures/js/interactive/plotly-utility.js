export const CARTESIAN_PLOTLY_RIGHT_MARGIN = 25;

export function isCartesianPlotlyChart(traces) {
	return traces?.some(({ type }) => type === 'bar' || type === 'scatter' || type === 'scattergl');
}

export function fitCartesianPlotlyRightMargin(layout, traces) {
	if (!isCartesianPlotlyChart(traces)) return layout;

	return {
		...layout,
		margin: {
			...layout.margin,
			r: Math.min(layout.margin?.r ?? CARTESIAN_PLOTLY_RIGHT_MARGIN, CARTESIAN_PLOTLY_RIGHT_MARGIN),
		},
	};
}

export const PINNED_PLOTLY_MODEBAR_CLASS = 'gd-plot-with-pinned-modebar';
export const PINNED_PLOTLY_MODEBAR_CSS = `
	.js-plotly-plot.${PINNED_PLOTLY_MODEBAR_CLASS} .modebar-container {
		top: 0 !important;
		margin-top: 0 !important;
	}
	.js-plotly-plot.${PINNED_PLOTLY_MODEBAR_CLASS} .modebar { top: 2px !important; }
	.js-plotly-plot.gd-plotly-figure-preview {
		position: relative; max-width: 100%; min-width: 0; padding-inline: 0 !important;
	}
	.js-plotly-plot.gd-plotly-figure-preview .plot-container,
	.js-plotly-plot.gd-plotly-figure-preview .svg-container { position: relative; width: 100% !important; }
	.js-plotly-plot.gd-plotly-figure-preview .modebar-container {
		inset-inline: 0 !important; width: 100% !important; pointer-events: none;
	}
	.js-plotly-plot.gd-plotly-figure-preview .modebar {
		left: auto; right: 2px; display: flex; flex-wrap: wrap; justify-content: flex-end;
		max-width: calc(100% - 4px); pointer-events: auto;
	}
`;

export function pinPlotlyModebar(plot, figurePreview = false) {
	plot.classList.add(PINNED_PLOTLY_MODEBAR_CLASS);
	const target = plot.closest('[data-figure-toolbar="compact"]');
	if (target) target.style.paddingTop = '0.2rem';
	if (figurePreview) {
		plot.classList.add('gd-plotly-figure-preview');
	}
	const doc = plot.ownerDocument;
	if (doc.getElementById('gd-pinned-plotly-modebar-styles')) {
		return;
	}
	const style = doc.createElement('style');
	style.id = 'gd-pinned-plotly-modebar-styles';
	style.textContent = PINNED_PLOTLY_MODEBAR_CSS;
	doc.head.append(style);
}

/**
 * Position the legend with room for the modebar and preserve the plotting area.
 * @param {*} plot
 * @param {*} plotly
 * @param {*} legendBelow
 */
export function placePlotlyLegend(plot, plotly, legendBelow = false) {
	const view = plot.ownerDocument.defaultView;
	const originalTopMargin = plot.layout?.margin?.t ?? 60;
	const originalBottomMargin = plot.layout?.margin?.b ?? 60;
	const legendGap = 10;
	const legendAnchor = legendBelow ? 'bottom' : 'top';
	let baseHeight;
	let expandedHeight;
	let inlineHeight = plot.style.height;
	let frame;
	let updating = false;

	const schedule = () => {
		if (!frame) {
			frame = view.requestAnimationFrame(update);
		}
	};
	const update = () => {
		frame = undefined;
		const chartWidth = plot.clientWidth;
		if (
			!plot.isConnected ||
			!chartWidth ||
			!plot.clientHeight ||
			updating
		) {
			return;
		}

		// The block can set a new chart height after Plotly finishes rendering.
		const layoutHeight = plot.layout?.height;
		if (Number.isFinite(layoutHeight) && layoutHeight !== expandedHeight) {
			baseHeight = layoutHeight;
		}
		if (plot.style.height !== inlineHeight) {
			inlineHeight = plot.style.height;
			if (inlineHeight.endsWith('px')) {
				baseHeight = parseFloat(inlineHeight);
			}
		}
		baseHeight ??= plot.clientHeight;

		const legendBox = plot.querySelector('.legend .bg');
		const legendHeight = Math.ceil(legendBox?.getBBox().height ?? 0);
		const modebarHeight = plot.querySelector('.modebar')?.offsetHeight ?? 0;
		const toolbarGap = plot.closest('[data-figure-toolbar="compact"]') && modebarHeight
			? parseFloat(view.getComputedStyle(plot.ownerDocument.documentElement).fontSize) * 0.1
			: 0;
		const modebarSpace = Math.max(36, modebarHeight + 12) + toolbarGap;
		const topMargin =
			!legendBelow && legendHeight
				? Math.max(
						originalTopMargin,
						modebarSpace + legendHeight + legendGap
					)
				: Math.max(originalTopMargin, modebarHeight + legendGap) + toolbarGap;
		const bottomMargin =
			originalBottomMargin +
			(legendBelow && legendHeight ? legendHeight + 2 * legendGap : 0);
		const chartHeight = Math.ceil(
			baseHeight +
				(topMargin - originalTopMargin) +
				(bottomMargin - originalBottomMargin)
		);
		const legendY = legendBelow
			? legendGap / chartHeight
			: 1 - modebarSpace / chartHeight;
		plot.style.minHeight = chartHeight + 'px';

		const legend = plot.layout?.legend;
		if (
			plot.layout?.width === chartWidth &&
			layoutHeight === chartHeight &&
			plot.layout?.margin?.t === topMargin &&
			plot.layout?.margin?.b === bottomMargin &&
			legend?.yref === 'container' &&
			legend.yanchor === legendAnchor &&
			legend.y === legendY
		) {
			return;
		}

		updating = true;
		expandedHeight = chartHeight;
		Promise.resolve(
			plotly.relayout(plot, {
				width: chartWidth,
				height: chartHeight,
				'margin.t': topMargin,
				'margin.b': bottomMargin,
				'legend.yref': 'container',
				'legend.yanchor': legendAnchor,
				'legend.y': legendY,
			})
		)
			.then(() => {
				updating = false;
				schedule();
			})
			.catch((error) => {
				updating = false;
				console.error('Unable to place the chart legend:', error);
			});
	};

	plot.on?.('plotly_afterplot', schedule);
	plot.addEventListener('graphic-data:refresh-plot-layout', (event) => {
		event.preventDefault();
		schedule();
	});
	if (view.ResizeObserver) {
		const observer = new view.ResizeObserver(() => {
			if (plot.isConnected) {
				schedule();
			} else {
				observer.disconnect();
			}
		});
		observer.observe(plot);
	}
	schedule();
}

/**
 * Fetch figure metadata with the editor's REST nonce when available.
 * @param {*} figureID
 */
export async function fetchFigureUploadMetadata(figureID) {
	const moduleData = JSON.parse(
		document.getElementById(
			'wp-script-module-data-@graphic-data/file-upload'
		)?.textContent ?? '{}'
	);
	const response = await fetch(
		`${window.location.origin}/wp-json/wp/v2/figure/${figureID}?_fields=uploaded_path_json`,
		{ headers: moduleData.nonce ? { 'X-WP-Nonce': moduleData.nonce } : {} }
	);
	const data = await response.json();
	if (!response.ok) {
		throw new Error(
			data.message ||
				`Unable to load Figure ${figureID} (${response.status}).`
		);
	}
	if (
		typeof data.uploaded_path_json !== 'string' ||
		!data.uploaded_path_json.trim()
	) {
		throw new Error(`Figure ${figureID} has no uploaded JSON file path.`);
	}
	return data;
}

/**
 * The optional live data URL of a Plotly line or bar figure: the `DataURL`
 * setting, when it is a full https URL. Empty otherwise.
 *
 * A figure with a live data URL reads its data from that URL each time it is
 * shown, so a chart kept up to date elsewhere (for example a daily indicator
 * file) stays current without uploading it again. The uploaded file is still
 * required: it gives the editor the data columns, and it is the fallback when
 * the URL cannot be read.
 *
 * @param {Object<string, string>} figureArguments The figure's settings as an object.
 * @return {string} The URL, or an empty string.
 */
export function liveDataUrl(figureArguments) {
	const value = String(figureArguments?.DataURL ?? '').trim();
	if (!value) {
		return '';
	}
	try {
		const url = new URL(value);
		return url.protocol === 'https:' ? url.href : '';
	} catch {
		return '';
	}
}

/**
 * Fetch the data of a Plotly line or bar figure: from its live data URL when it
 * has one, else (or when that fails) from the file uploaded to this site.
 *
 * @param {Object<string, string>} figureArguments The figure's settings as an object.
 * @param {number|string}          figureID        The figure's post ID.
 * @return {Promise<{data: Object, metadata?: Object}>} The parsed data file.
 */
export async function fetchFigureData(figureArguments, figureID) {
	const live = liveDataUrl(figureArguments);
	if (live) {
		try {
			// The file can change at the same URL, so always check with its server.
			const response = await fetch(live, { cache: 'no-cache' });
			if (!response.ok) {
				throw new Error(`${response.status} ${response.statusText}`);
			}
			const json = await response.json();
			if (!json || typeof json.data !== 'object') {
				throw new Error('the file has no "data" object');
			}
			return json;
		} catch (error) {
			console.warn(
				`Live data URL could not be read (${live}): ${error.message}. Showing the uploaded file instead.`
			);
		}
	}
	const meta = await fetchFigureUploadMetadata(figureID);
	const path = '/wp-content' + meta.uploaded_path_json.split('wp-content')[1];
	const response = await fetch(window.location.origin + path);
	if (!response.ok) {
		throw new Error('Network response was not ok');
	}
	return response.json();
}

/**
 * The "Live data URL" row of the line and bar settings form.
 *
 * @return {HTMLDivElement} The row, with its input named like the other settings.
 */
export function liveDataUrlField() {
	const row = document.createElement('div');
	row.classList.add('row', 'fieldPadding');
	const column1 = document.createElement('div');
	column1.classList.add('col-3');
	const column2 = document.createElement('div');
	column2.classList.add('col');

	const label = document.createElement('label');
	label.htmlFor = 'DataURL';
	label.textContent = 'Live data URL (optional)';
	const input = document.createElement('input');
	input.type = 'url';
	input.id = 'DataURL';
	input.name = 'plotFields';
	input.placeholder = 'https://…/data.json';
	input.style.width = '100%';
	input.value = fillFormFieldValues(input.id) ?? '';
	input.addEventListener('change', function () {
		input.value = input.value.trim();
		logFormFieldValues();
	});
	const help = document.createElement('p');
	help.classList.add('description');
	help.textContent =
		'A JSON file in the same layout as the uploaded file, with the same columns, read each time the figure is shown (https only; its server must allow other sites to read it). The uploaded file is shown if it cannot be read.';

	column1.appendChild(label);
	column2.append(input, help);
	row.append(column1, column2);
	return row;
}

// Needed to ensure Plotly is only loaded once
export let plotlyScriptPromise = null;

/**
 * Loads the Plotly.js library dynamically if it is not already loaded.
 *
 * This function ensures that the Plotly.js library is loaded and available for use.
 * If the library is already loaded, it resolves immediately. If the loading process
 * has already started, it reuses the same Promise to avoid multiple simultaneous loads.
 *
 * @return {Promise<void>} A Promise that resolves when the Plotly.js library is successfully loaded.
 *                          If the library fails to load or initialize, the Promise is rejected with an error.
 *
 * @throws {Error} If the Plotly.js library fails to initialize after loading.
 *
 * @example
 * loadPlotlyScript()
 *   .then(() => {
 *     console.log('Plotly.js is ready to use.');
 *     // You can now use Plotly to create charts
 *   })
 *   .catch((error) => {
 *     console.error('Failed to load Plotly.js:', error);
 *   });
 */
export function loadPlotlyScript() {
	if (window.Plotly) {
		return Promise.resolve();
	}

	// Reuse the same Promise if already started
	if (plotlyScriptPromise) {
		return plotlyScriptPromise;
	}

	plotlyScriptPromise = new Promise((resolve, reject) => {
		const existingScript = document.querySelector(
			'script[src="https://cdn.plot.ly/plotly-3.0.0.min.js"]'
		);
		if (existingScript) {
			existingScript.onload = () => {
				if (window.Plotly) {
					resolve();
				} else {
					reject(new Error('Plotly failed to initialize.'));
				}
			};
			existingScript.onerror = reject;
			return;
		}

		const script = document.createElement('script');
		script.src = 'https://cdn.plot.ly/plotly-3.0.0.min.js';
		script.onload = () => {
			if (window.Plotly) {
				resolve();
			} else {
				reject(new Error('Plotly failed to initialize.'));
			}
		};
		script.onerror = reject;
		document.head.appendChild(script);
	});

	return plotlyScriptPromise;
}

/**
 * Waits for an HTML element with the specified ID to appear in the DOM within a given timeout period.
 * Polls the DOM at regular intervals to check for the presence of the element.
 *
 * @function
 * @param {string} id             - The ID of the HTML element to wait for.
 * @param {number} [timeout=1000] - The maximum time (in milliseconds) to wait for the element to appear. Defaults to 1000ms.
 * @return {Promise<HTMLElement>} A promise that resolves with the found HTML element if it appears within the timeout period.
 * @throws {Error} If the element with the specified ID is not found within the timeout period.
 *
 * @example
 * waitForElementById('my-element', 2000)
 *   .then(element => {
 *     console.log('Element found:', element);
 *   })
 *   .catch(error => {
 *     console.error(error.message);
 *   });
 */
export function waitForElementById(id, timeout = 1000) {
	return new Promise((resolve, reject) => {
		const intervalTime = 50;
		let elapsedTime = 0;

		const interval = setInterval(() => {
			const element = document.getElementById(id);
			if (element) {
				clearInterval(interval);
				resolve(element);
			}
			elapsedTime += intervalTime;
			if (elapsedTime >= timeout) {
				clearInterval(interval);
				reject(
					new Error(
						`Element with id ${id} not found after ${timeout}ms`
					)
				);
			}
		}, intervalTime);
	});
}

/**
 * Computes the standard deviation of an array of numbers.
 *
 * The standard deviation is a measure of the amount of variation or dispersion
 * in a set of values. This function calculates the population standard deviation,
 * which divides by the number of elements (n) rather than (n - 1).
 *
 * @param {Array<number|string>} arr - The values (numbers or numeric strings; blanks and "NA" are skipped).
 *                                   Must be a non-empty array. If the array is empty or not an array,
 *                                   the function will return 0.
 * @return {number} The standard deviation of the numbers in the array. Returns 0 if the input
 *                   is not a valid array or is empty.
 */
export function computeStandardDeviation(arr) {
	if (!Array.isArray(arr) || arr.length === 0) {
		return 0;
	}

	// Filter out invalid or "NA" values
	const numericValues = arr
		.filter(
			(val) =>
				val !== null &&
				val !== undefined &&
				val !== '' &&
				!(
					typeof val === 'string' && val.trim().toUpperCase() === 'NA'
				) &&
				!isNaN(Number(val))
		)
		.map((val) => parseFloat(String(val)));

	if (numericValues.length === 0) {
		return 0;
	}

	const n = numericValues.length;
	const mean = numericValues.reduce((a, b) => a + b, 0) / n;
	const variance =
		numericValues.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / n;

	return Math.sqrt(variance);
}

/**
 * Computes the percentile value from an array of numbers.
 *
 * This function calculates the value at a given percentile in a numeric array.
 * The array is first sorted in ascending order. The percentile is specified as a number between 0 and 100.
 * If the array is empty, the function returns `undefined`. If the array contains only one element,
 * that element is returned. For arrays with more than one element, the function uses linear interpolation
 * between the two nearest ranks if the desired percentile falls between them.
 *
 * @param {number[]} arr        - The array of numbers from which to compute the percentile. Should be non-empty.
 * @param {number}   percentile - The percentile to compute (between 0 and 100).
 * @return {number|undefined} The value at the specified percentile, or `undefined` if the array is empty.
 *
 * @example
 * // For arr = [1, 2, 3, 4, 5], percentile = 50
 * // Returns 3 (the median)
 * computePercentile([1, 2, 3, 4, 5], 50);
 *
 * @example
 * // For arr = [10, 20, 30], percentile = 75
 * // Returns 25 (interpolated between 20 and 30)
 * computePercentile([10, 20, 30], 75);
 *
 * @example
 * // For arr = [], percentile = 90
 * // Returns undefined
 * computePercentile([], 90);
 */
export function computePercentile(arr, percentile) {
	if (arr.length === 0) {
		return undefined;
	}
	if (arr.length === 1) {
		return arr[0];
	}
	const sorted = [...arr].sort((a, b) => a - b);
	const index = (percentile / 100) * (sorted.length - 1);
	const lower = Math.floor(index);
	const upper = Math.ceil(index);
	if (lower === upper) {
		return sorted[lower];
	}
	return sorted[lower] + (index - lower) * (sorted[upper] - sorted[lower]);
}

/**
 * @file This file contains utility functions used for creating javascript figures - both in the display of those figures,
 * as well in getting the figure parameter values from the WordPress user
 * @version 1.0.0
 */

/**
 * Loads an external JavaScript file into the document.
 *
 * @async
 * @function loadExternalScript
 * @param {string} url - The URL of the external JavaScript file.
 * @return {Promise<void>} A promise that resolves when the script is loaded
 *   and appended to the document, or rejects if there's an error.
 * @throws {Error} Throws an error if the script fails to load.
 * @example
 * loadExternalScript('https://cdn.plot.ly/plotly-3.0.0.min.js')
 *   .then(() => console.log('Plotly loaded!'))
 *   .catch((error) => console.error('Failed to load Plotly:', error));
 */
export function loadExternalScript(url) {
	return new Promise((resolve, reject) => {
		// Check if script is already loaded
		if (document.querySelector(`script[src="${url}"]`)) {
			resolve();
			return;
		}

		const script = document.createElement('script');
		script.type = 'text/javascript';
		script.src = url;
		script.async = true;

		script.onload = () => {
			resolve();
		};

		script.onerror = () => {
			reject(new Error(`Failed to load script: ${url}`));
		};

		document.head.appendChild(script);
	});
}

/**
 * Logs the values of form fields (inputs, selects, etc.) associated with
 * JavaScript figure parameters to a hidden input field, so that they are saved in the WordPress database.
 * This function finds all elements with the name "plotFields",
 * extracts their ID and value, and stores them as a JSON string in the
 * "figure_interactive_arguments" field.
 *
 * @function logFormFieldValues
 * Listens for `change` events.
 * @example
 * // Assuming you have the following HTML:
 * // <input type="text" name="plotFields" id="xAxisTitle" value="Date">
 * // <input type="hidden" name="figure_interactive_arguments" value="">
 * logFormFieldValues(); // After a change to one of the above plotFields, the hidden input will be updated
 */
export function logFormFieldValues() {
	// TinyMCE content may be newer than its backing textarea (e.g. just before preview).
	document
		.querySelectorAll('textarea[data-carousel-rich-caption]')
		.forEach((field) => {
			const editor = window.tinymce?.get(field.id);
			// TinyMCE registers instances before their content has finished loading.
			if (editor?.initialized && !editor.isHidden()) {
				field.value = editor.getContent();
			}
		});
	const allFields = document.getElementsByName('plotFields');
	const fieldValues = [];
	// Preserve inactive image-figure rows if their settings UI is temporarily unmounted.
	try {
		const saved = JSON.parse(
			document.getElementsByName('figure_interactive_arguments')[0]
				.value || '[]'
		);
		const currentIds = new Set(Array.from(allFields, (field) => field.id));
		saved.forEach(([id, value]) => {
			if (/^(Carousel|Comparison)/.test(id) && !currentIds.has(id)) {
				fieldValues.push([id, value]);
			}
		});
	} catch {
		/* New figures have no saved settings. */
	}
	allFields.forEach((uniqueField) => {
		fieldValues.push([uniqueField.id, uniqueField.value]);
	});
	document.getElementsByName('figure_interactive_arguments')[0].value =
		JSON.stringify(fieldValues)
			.replace(/</g, '\\u003c')
			.replace(/>/g, '\\u003e');
}

/**
 * Fills in the values of form fields associated with JavaScript figure
 * parameters. It retrieves the values from the hidden
 * "figure_interactive_arguments" field and populates the corresponding
 * form fields.
 *
 * @function fillFormFieldValues
 * @param {string} elementID - The ID of the form field to fill.
 * @return {string|undefined} The value of the form field if found, or
 *   `undefined` if the field or its value is not found.
 * @example
 * // Assuming you have the following HTML:
 * // <input type="text" name="plotFields" id="xAxisTitle" value="">
 * // <input type="hidden" name="figure_interactive_arguments" value="[['xAxisTitle', 'Date'], ['yAxisTitle', 'Value']]">
 * const xAxisTitle = fillFormFieldValues('xAxisTitle'); // xAxisTitle will be set to "Date"
 */
export function fillFormFieldValues(elementID) {
	let interactiveFields = document.getElementsByName(
		'figure_interactive_arguments'
	)[0].value;

	// CHECK FOR "\" AND REMOVE IF EXISTS, This is to fix escaping issues for existing figures
	if (interactiveFields.includes('\\')) {
		interactiveFields = interactiveFields.replace(/\\/g, '');
	}

	if (
		interactiveFields !== '' &&
		interactiveFields !== null &&
		interactiveFields !== undefined
	) {
		const resultJSON = Object.fromEntries(JSON.parse(interactiveFields));

		if (
			resultJSON[elementID] !== null &&
			resultJSON[elementID] !== undefined &&
			resultJSON[elementID] !== ''
		) {
			return resultJSON[elementID];
		}
	}
}

/**
 * Create a Plotly toolbar button that toggles full-screen viewing.
 *
 * Pass the Plotly instance used to render the chart.
 * @param {*} Plotly
 */
export function createFullscreenButton(Plotly) {
	let active = false;

	return {
		name: 'Toggle full screen',

		icon: {
			width: 24,
			height: 24,
			path: [
				'M3 3H10V5H5V10H3Z',
				'M14 3H21V10H19V5H14Z',
				'M21 14V21H14V19H19V14Z',
				'M10 21H3V14H5V19H10Z',
			].join(' '),
		},

		async click(gd) {
			const doc = gd.ownerDocument;
			const win = doc.defaultView;

			// Clicking the button again exits full screen.
			if (doc.fullscreenElement === gd) {
				await doc.exitFullscreen();
				return;
			}

			if (active) {
				return;
			}

			if (!doc.fullscreenEnabled || !gd.requestFullscreen) {
				console.warn('Full-screen viewing is unavailable here.');
				return;
			}

			active = true;

			const originalStyle = gd.getAttribute('style');
			const originalLayout = {
				width: gd.layout.width ?? null,
				height: gd.layout.height ?? null,
				autosize: gd.layout.autosize ?? true,
			};

			let entered = false;
			let restored = false;
			let resizeFrame;

			function resizeChart() {
				win.cancelAnimationFrame(resizeFrame);

				resizeFrame = win.requestAnimationFrame(() => {
					if (doc.fullscreenElement !== gd) {
						return;
					}

					Plotly.relayout(gd, {
						width: gd.clientWidth,
						height: gd.clientHeight,
					}).catch(console.error);
				});
			}

			async function restoreChart() {
				if (restored) {
					return;
				}
				restored = true;

				win.cancelAnimationFrame(resizeFrame);
				win.removeEventListener('resize', resizeChart);
				doc.removeEventListener('fullscreenchange', onFullscreenChange);

				if (originalStyle === null) {
					gd.removeAttribute('style');
				} else {
					gd.setAttribute('style', originalStyle);
				}

				try {
					await Plotly.relayout(gd, originalLayout);

					if (originalLayout.autosize) {
						await Plotly.Plots.resize(gd);
					}
				} catch (error) {
					console.error('Could not restore chart size:', error);
				} finally {
					active = false;
				}
			}

			function onFullscreenChange() {
				if (doc.fullscreenElement === gd) {
					entered = true;

					gd.style.setProperty('width', '100vw', 'important');
					gd.style.setProperty('height', '100vh', 'important');
					gd.style.setProperty('max-width', 'none', 'important');
					gd.style.setProperty('max-height', 'none', 'important');
					gd.style.setProperty('margin', '0', 'important');
					gd.style.setProperty('background-color', '#fff');

					resizeChart();
				} else if (entered) {
					void restoreChart();
				}
			}

			doc.addEventListener('fullscreenchange', onFullscreenChange);
			win.addEventListener('resize', resizeChart);

			try {
				await gd.requestFullscreen();
			} catch (error) {
				await restoreChart();
				console.error('Could not open full-screen chart:', error);
			}
		},
	};
}

/**
 * Builds an inline HTML snippet that renders a Plotly figure directly in a page (not inside an iframe).
 *
 * Produces a `<div>` wrapper and an immediately-invoked `<script>` block. The script inlines the
 * figure JSON, loads Plotly from CDN if needed (reusing any already-loading CDN script to avoid
 * duplicate requests), and calls `Plotly.react` once the library is ready. Width/height are removed
 * from the layout so the chart fills its container responsively.
 *
 * @param {Object} savedFigure - Plotly figure object with `data`, `layout`, and `config` properties.
 * @param {string} embedID     - Unique element ID for the chart `<div>`. A wrapper `<div>` with ID
 *                             `${embedID}-wrap` is also created around it.
 * @return {string} An HTML string containing the wrapper div and self-executing script tag, ready
 *   to be injected into a page.
 */
// export function buildPlotlySnippetEmbedCode(savedFigure, embedID) {
// 	const cleanFigure = {
// 	  data: savedFigure.data || [],
// 	  layout: JSON.parse(JSON.stringify(savedFigure.layout || {})),
// 	  config: savedFigure.config || {}
// 	};

// 	delete cleanFigure.layout.width;
// 	delete cleanFigure.layout.height;

// 	cleanFigure.layout.autosize = true;
// 	cleanFigure.config.responsive = true;

// 	const jsonString = JSON
// 	  .stringify(cleanFigure)
// 	  .replace(/<\/script/gi, "<\\/script");

// 	return `
// 	<div id="${embedID}-wrap" style="width:100%; min-height:400px; height:500px; position:relative;">
// 		<div id="${embedID}" style="width:100%; height:100%; min-height:400px;"></div>
// 	</div>

// 	<script>
// 	(function () {
// 		const fig = ${jsonString};
// 		const target = document.getElementById("${embedID}");

// 		function renderPlot() {
// 		const target2 = document.getElementById("${embedID}");

// 		if (!target || typeof Plotly === "undefined") return;

// 		Plotly.react(
// 		  target,
// 		  fig.data || [],
// 		  fig.layout || {},
// 		  fig.config || {}
// 		).then(function () {
// 		  Plotly.Plots.resize(target2);
// 		});

// 		window.addEventListener("resize", function () {
// 		  Plotly.Plots.resize(target);
// 		});
// 	  }

// 	  if (typeof Plotly !== "undefined") {
// 		renderPlot();
// 		return;
// 	  }

// 	  const existing = document.querySelector('script[src*="cdn.plot.ly"]');

// 	  if (existing) {
// 		const waitForPlotly = setInterval(function () {
// 		  if (typeof Plotly !== "undefined") {
// 			clearInterval(waitForPlotly);
// 			renderPlot();
// 		  }
// 		}, 50);

// 		setTimeout(function () {
// 		  clearInterval(waitForPlotly);
// 		}, 10000);

// 		return;
// 	  }

// 	  const script = document.createElement("script");
// 	  script.src = "https://cdn.plot.ly/plotly-2.35.2.min.js";
// 	  script.onload = renderPlot;
// 	  document.head.appendChild(script);
// 	})();
// 	</script>
// 	`;
// }

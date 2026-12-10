import {
	fetchFigureUploadMetadata,
	loadPlotlyScript,
	placePlotlyLegend,
	waitForElementById,
	computeStandardDeviation,
	computePercentile,
	logFormFieldValues,
	fillFormFieldValues,
} from '@graphic-data/plotly-utility';
import {
	createEvaluationPeriodTrends,
	createEvaluationPeriodTransparencyField,
	EVALUATION_PERIOD_FILL_TRANSPARENCY,
	evaluationPeriodColors,
	EVALUATION_PERIOD_INDICATORS,
	EVALUATION_PERIOD_TREND_POSITION,
	mountEvaluationPeriodTrends,
} from './evaluation-period-trends.js';

const _lineDataEl = document.getElementById(
	'wp-script-module-data-@graphic-data/plotly-timeseries-line'
);
let _lineDefaults = {};
if (_lineDataEl?.textContent) {
	try {
		_lineDefaults = JSON.parse(_lineDataEl.textContent);
	} catch {}
}

/**
 * Adds overlay elements (such as evaluation periods and event markers) to a Plotly time series line chart.
 *
 * This function modifies the provided Plotly layout and data by injecting overlays that visually represent
 * special periods (e.g., evaluation periods) and event markers (vertical or horizontal lines) on the chart.
 * Overlays are constructed based on the configuration in `figureArguments` and the data in `dataToBePlotted`.
 * The function supports both shaded regions (for evaluation periods) and lines (for event markers on x or y axes).
 * After constructing the overlays, the function calls `Plotly.react` to update the chart with the overlays and main data traces.
 *
 * @function injectOverlays
 * @param {HTMLElement} plotDiv         - The DOM element where the Plotly chart is rendered.
 * @param {Object}      layout          - The Plotly layout object, which will be modified to include overlay settings.
 * @param {Array}       mainDataTraces  - The main data traces to be plotted (typically lines).
 * @param {Object}      figureArguments - An object containing user-specified arguments for overlays, such as:
 *                                      - 'EvaluationPeriod': 'on' to enable evaluation period overlay.
 *                                      - 'EvaluationPeriodStartDate', 'EvaluationPeriodEndDate': Date strings for the evaluation period.
 *                                      - 'EvaluationPeriodFillColor': Color for the evaluation period overlay.
 *                                      - 'EvaluationPeriodText': Label for the evaluation period.
 *                                      - 'EventMarkers': 'on' to enable event markers.
 *                                      - 'EventMarkersField': Number of event markers.
 *                                      - 'EventMarkersEventAxis{n}': 'x' or 'y' for each marker.
 *                                      - 'EventMarkersEventText{n}': Label for each marker.
 *                                      - 'EventMarkersEventColor{n}': Color for each marker.
 *                                      - 'EventMarkersEventDate{n}': Date for x-axis marker.
 *                                      - 'EventMarkersEventYValue{n}': Y value for y-axis marker.
 * @param {Object}      dataToBePlotted - The data object containing arrays for each column, used for plotting overlays.
 *
 * @description
 * - If the evaluation period is enabled, a shaded region is added to the chart between the specified start and end dates.
 * - If event markers are enabled, vertical or horizontal lines are added at specified positions, with labels and colors.
 * - The function ensures overlays are drawn using the current y-axis range and x-axis data.
 * - The overlays are combined with the main data traces and rendered using `Plotly.react`.
 *
 * @modifies
 * - Modifies the `layout` object to ensure correct axis types.
 * - Updates the chart in `plotDiv` by calling `Plotly.react`.
 *
 * @example
 * injectOverlays(plotDiv, layout, mainDataTraces, figureArguments, dataToBePlotted);
 *
 * @return {void}
 */
function injectOverlays(
	plotDiv,
	layout,
	mainDataTraces,
	figureArguments,
	dataToBePlotted
) {
	if (!plotDiv || !layout || !layout.yaxis || !layout.yaxis.range) {
		console.warn('[Overlay] Missing layout or y-axis range');
		return;
	}

	const columnXHeader = figureArguments.XAxis;
	const plotlyX = dataToBePlotted[columnXHeader];

	layout.xaxis = layout.xaxis || {};
	layout.xaxis.type = 'date';

	layout.yaxis = layout.yaxis || {};
	layout.yaxis.type = 'linear';

	const [yMin, yMax] = layout.yaxis.range || [0, 1];
	const overlays = [];

	const dateFormat = figureArguments.XAxisFormat;
	let xHoverFormat = '';

	switch (dateFormat) {
		case 'YYYY':
			xHoverFormat = '%Y';
			break;
		case 'YYYY-MM':
			xHoverFormat = '%Y-%m';
			break;
		case 'YYYY-MM-DD':
			xHoverFormat = '%Y-%m-%d';
			break;
		default:
			xHoverFormat = ''; // fallback to raw
	}

	// Then build your hovertemplate:
	const xHoverValue = xHoverFormat ? `%{x|${xHoverFormat}}` : `%{x}`;

	// === Evaluation Period ===
	if (figureArguments.EvaluationPeriod === 'on') {
		const start = figureArguments.EvaluationPeriodStartDate;
		const end = figureArguments.EvaluationPeriodEndDate;
		const { tint: fillColor } = evaluationPeriodColors(figureArguments);
		const EvalDisplayText = figureArguments.EvaluationPeriodText;

		overlays.push({
			x: [start, end, end, start],
			y: [yMax, yMax, yMin, yMin],
			fill: 'toself',
			fillcolor: fillColor,
			type: 'scatter',
			mode: 'lines',
			line: { color: fillColor, width: 0 },
			// hoverinfo: EvalDisplayText,
			// hovertemplate:
			// `${startDate}<br>` +
			// `${endDate}<extra></extra>`,
			name: EvalDisplayText,
			showlegend: true,
			yaxis: 'y',
			xaxis: 'x',
		});
	}

	for (let i = 0; i <= Number(figureArguments.EventMarkersField); i++) {
		// === Event Markers ===
		if (figureArguments.EventMarkers === 'on') {
			const axisType = figureArguments[`EventMarkersEventAxis${i}`];
			const label = figureArguments[`EventMarkersEventText${i}`];
			const color =
				figureArguments[`EventMarkersEventColor${i}`] || '#000';
			const lineType =
				figureArguments[`EventMarkersLineType${i}`] || 'solid';

			if (axisType === 'x') {
				const date = figureArguments[`EventMarkersEventDate${i}`];
				overlays.push({
					x: [date, date],
					y: [yMin, yMax],
					type: 'scatter',
					mode: 'lines',
					line: { color, width: 2, dash: lineType },
					name: label,
					showlegend: true,
					yaxis: 'y',
					xaxis: 'x',
					//hoverinfo: `x`,
					hovertemplate: `${label}: ${xHoverValue}<extra></extra>`,
				});
			}
			if (axisType === 'y') {
				const yValue = parseFloat(
					figureArguments[`EventMarkersEventYValue${i}`],
					10
				);
				const yArray = Array(plotlyX.length).fill(yValue);
				overlays.push({
					x: plotlyX,
					y: yArray,
					type: 'scatter',
					mode: 'lines',
					line: { color, width: 2, dash: lineType },
					name: label,
					showlegend: true,
					yaxis: 'y',
					xaxis: 'x',
					//hoverinfo: `${label} y`,
					hovertemplate: `${label}: %{y}<extra></extra>`,
				});
			}
			if (axisType === 'x') {
				const date = figureArguments[`EventMarkersEventDate${i}`];
				layout.shapes = layout.shapes || [];
				layout.shapes.push({
					type: 'line',
					xref: 'x',
					yref: 'paper', // "paper" makes it stretch top-to-bottom
					x0: date,
					x1: date,
					y0: 0, // bottom edge of the plotting area
					y1: 1, // top edge of the plotting area
					line: {
						color,
						width: 2,
						dash: lineType,
					},
				});
			}
			if (axisType === 'y') {
				const yValue = parseFloat(
					figureArguments[`EventMarkersEventYValue${i}`],
					10
				);
				// const yArray = Array(plotlyX.length).fill(yValue);
				layout.shapes = layout.shapes || [];
				layout.shapes.push({
					type: 'line',
					xref: 'paper', // "paper" means 0–1 relative to full width
					yref: 'y',
					x0: 0, // start at left edge of plot
					x1: 1, // end at right edge of plot
					y0: yValue,
					y1: yValue,
					line: {
						color,
						width: 2,
						dash: lineType,
					},
				});
			}
		}
	}
	return Plotly.react(plotDiv, [...overlays, ...mainDataTraces], layout);
}

/**
 * Asynchronously generates and renders a Plotly time series line chart with interactive features and overlays.
 *
 * This function loads the necessary Plotly library, retrieves figure configuration and data via REST API calls,
 * constructs the chart's data traces and layout based on user-specified arguments, and injects overlays such as
 * evaluation periods, event markers, standard deviation fills, error bars, mean and percentile lines. It supports
 * both admin and theme contexts for retrieving the figure's post ID.
 *
 * @async
 * @function producePlotlyLineFigure
 * @param {string}             targetFigureElement  - The ID of the DOM element where the chart should be rendered.
 * @param {string}             interactiveArguments - A JSON string (array of key-value pairs) representing user-specified chart configuration.
 * @param {string|number|null} postID               - The WordPress post ID for the figure. If null, the function attempts to retrieve it from the admin page.
 * @param {Document}           [targetDocument]     - The document to render into. Defaults to `document`.
 * @param {string}             [plotlyDivID]        - Optional ID for the Plotly div.
 *
 * @description
 * - Ensures Plotly.js is loaded before proceeding.
 * - Retrieves the figure's configuration and data file path via a REST API call.
 * - Fetches the actual data to be plotted from the resolved file URL.
 * - Dynamically creates a container div for the Plotly chart and appends it to the target element.
 * - Constructs Plotly data traces for each line, including options for error bars, standard deviation fills, mean and percentile lines, and legend visibility.
 * - Configures the chart layout, including axis titles, bounds, grid lines, tick settings, and legend position.
 * - Renders the chart using Plotly.newPlot, then injects overlays (evaluation periods and event markers) using the `injectOverlays` function.
 * - Handles both admin and theme contexts for post ID resolution.
 * - Catches and logs errors related to script loading or network requests.
 *
 * @modifies
 * - Appends a new div to the target DOM element for rendering the chart.
 * - Updates the chart in the DOM with Plotly.
 *
 * Requires:
 * - loadPlotlyScript: Ensures Plotly.js is loaded.
 * - waitForElementById: Waits for the target DOM element to be available.
 * - computeStandardDeviation: Computes standard deviation for error bars and fills.
 * - computePercentile: Computes percentiles for percentile lines.
 * - injectOverlays: Adds overlays such as evaluation periods and event markers to the chart.
 *
 * @example
 * // Render a Plotly line chart in the element with ID 'figure_123' using saved arguments and post ID 123:
 * producePlotlyLineFigure('figure_123', '[["XAxisTitle","Date"],["YAxisTitle","Value"],...]', 123);
 *
 * @throws {Error} Logs errors to the console if Plotly fails to load, network requests fail, or data cannot be parsed.
 *
 * Variables:
 * - figureID: The resolved post ID for the figure.
 * - figureArguments: Object containing parsed chart configuration.
 * - rootURL: The root URL of the current site.
 * - figureRestCall: REST API endpoint for retrieving the figure's data file path.
 * - uploaded_path_json: Path to the uploaded data file.
 * - finalURL: Full URL to the data file.
 * - dataToBePlotted: The parsed data object used for plotting.
 * - plotlyDivID: The ID assigned to the Plotly chart container div.
 * - allLinesPlotly: Array of Plotly trace objects for each line and overlay.
 * - layout: Plotly layout object for axis, legend, and display settings.
 * - config: Plotly configuration object for rendering options.
 */
export async function producePlotlyLineFigure(
	targetFigureElement,
	interactiveArguments,
	postID,
	targetDocument,
	plotlyDivID
) {
	try {
		await loadPlotlyScript(); // ensures Plotly is ready

		const rawField = interactiveArguments;
		const figureArguments = Object.fromEntries(JSON.parse(rawField));
		const rootURL = window.location.origin;
		let figureID = '';

		//Rest call to get uploaded_path_json
		if (postID === null || postID === undefined) {
			// ADMIN SIDE POST ID GRAB
			figureID = document.getElementsByName('post_ID')[0].value;
			//console.log("figureID ADMIN:", figureID);
		}
		if (postID !== null && postID !== undefined) {
			// THEME SIDE POST ID GRAB
			figureID = postID;
			//console.log("figureID THEME:", figureID);
		}

		// in fetch_tab_info in script.js, await render_tab_info & await new Promise were added to give each run of producePlotlyLineFigure a chance to finish running before the next one kicked off
		// producePlotlyLineFigure used to fail here because the script was running before the previous iteration finished.
		const data = await fetchFigureUploadMetadata(figureID);
		const uploadedPathJson = data.uploaded_path_json;

		const restOfURL =
			'/wp-content' + uploadedPathJson.split('wp-content')[1];
		const finalURL = rootURL + restOfURL;

		const rawResponse = await fetch(finalURL);
		if (!rawResponse.ok) {
			throw new Error('Network response was not ok');
		}

		const responseJson = await rawResponse.json();
		//console.log('[GD] responseJson keys:', Object.keys(responseJson), 'type:', Array.isArray(responseJson) ? 'array' : typeof responseJson);

		const dataToBePlotted = responseJson.data;
		//console.log('[GD] dataToBePlotted:', dataToBePlotted?.length, 'rows, first row:', JSON.stringify(dataToBePlotted?.[0]));

		//Important for blocks to work - We need one to work with the document from the block and one for the regular document the function normally runs in.
		const newDiv = document.createElement('div');
		// let newDiv;
		// if (!targetDocument || targetDocument === null) {
		// 	newDiv = document.createElement('div');
		// }
		// if (targetDocument) {
		// 	newDiv = renderDocument.createElement('div');
		// }

		newDiv.id = plotlyDivID;
		newDiv.classList.add('container', `figure_interactive${figureID}`);

		//Important for blocks to work - We need one to work with the document from the block and one for the regular document the function normally runs in.

		const targetElement = await waitForElementById(targetFigureElement);
		targetElement.appendChild(newDiv);
		// let targetElement;
		// if (!targetDocument) {
		// 	targetElement = await waitForElementById(targetFigureElement);
		// 	targetElement.appendChild(newDiv);
		// }
		// if (targetDocument) {
		// 	targetElement = renderDocument.getElementById(targetFigureElement);
		// 	targetElement.appendChild(newDiv);
		// }

		const allLinesPlotly = [];

		//Shows the grid lines if it is set to 'on' in the figure arguments
		const showGrid = figureArguments.showGrid;
		const showGridBool = showGrid === 'on';

		//Shows the graph ticks on the outside if it is set to 'on' in the figure arguments
		const graphTicks = figureArguments.graphTicks;
		const graphTickModeBool = graphTicks === 'on' ? '' : 'auto';
		const graphTickPositionBool = graphTicks === 'on' ? '' : 'outside';
		//console.log('graphTicks', graphTicks);
		//console.log('graphTickModeBool', graphTickModeBool);
		//console.log('graphTickPositionBool', graphTickPositionBool);

		// Plotly figure production logic
		for (let i = 1; i <= figureArguments.NumberOfLines; i++) {
			const targetLineColumn = 'Line' + i;
			const columnXHeader = figureArguments.XAxis;
			const columnYHeader = figureArguments[targetLineColumn];

			const plotlyX = dataToBePlotted[columnXHeader];
			const plotlyY = dataToBePlotted[columnYHeader];

			const stdDev = computeStandardDeviation(plotlyY);

			const dateFormat = figureArguments.XAxisFormat;
			let xHoverFormat = '';

			switch (dateFormat) {
				case 'YYYY':
					xHoverFormat = '%Y';
					break;
				case 'YYYY-MM':
					xHoverFormat = '%Y-%m';
					break;
				case 'YYYY-MM-DD':
					xHoverFormat = '%Y-%m-%d';
					break;
				default:
					xHoverFormat = ''; // fallback to raw
			}

			// Then build your hovertemplate:
			const xHoverValue = xHoverFormat ? `%{x|${xHoverFormat}}` : `%{x}`;

			// Line type, marker type, and marker size
			const savedLineType =
				figureArguments[targetLineColumn + 'LineType'];
			const lineType =
				savedLineType === undefined ? 'solid' : savedLineType;
			//console.log('lineType', lineType);
			const markerType = figureArguments[targetLineColumn + 'MarkerType'];
			const markerSize = parseInt(
				figureArguments[targetLineColumn + 'MarkerSize'],
				10
			);

			//Turn off line if needed
			let graphModeSetting = 'lines+markers';
			const removeLine = figureArguments[targetLineColumn + 'RemoveLine'];
			if (removeLine === 'on') {
				graphModeSetting = 'markers';
			} else {
				graphModeSetting = 'lines+markers';
			}

			//Shows the legend if it is set to 'on' in the figure arguments
			const showLegend = figureArguments[targetLineColumn + 'Legend'];
			const showLegendBool = showLegend === 'on';

			//Connects gaps in line where there is missing data
			const connectGapsOpt =
				figureArguments[targetLineColumn + 'ConnectGaps'] === 'on';

			// Error values are distances above and below each data point.
			const showError = figureArguments[targetLineColumn + 'ErrorBars'];
			const asymmetricError =
				figureArguments[targetLineColumn + 'ErrorBarsType'] ===
				'asymmetric';
			let errorBarY = {};
			if (showError === 'on') {
				const readErrorValues = (field) => {
					const column =
						figureArguments[targetLineColumn + field] || 'auto';
					if (column === 'auto') {
						return new Array(plotlyY.length).fill(stdDev);
					}
					return (dataToBePlotted[column] || []).map((val) =>
						parseFloat(val)
					);
				};
				errorBarY = {
					type: 'data',
					visible: true,
					color: figureArguments[targetLineColumn + 'ErrorBarsColor'],
					thickness: 1.5,
					width: 8,
				};
				if (asymmetricError) {
					// Separate error distances above and below the line.
					errorBarY.symmetric = false;
					errorBarY.array = readErrorValues(
						'ErrorBarsUpperInputValues'
					);
					errorBarY.arrayminus = readErrorValues(
						'ErrorBarsLowerInputValues'
					);
				} else {
					// Use the same error distance in both directions (also for older saved figures).
					errorBarY.symmetric = true;
					errorBarY.array = readErrorValues('ErrorBarsInputValues');
				}
			}

			// Main line with or w/o error bars
			const singleLinePlotly = {
				x: plotlyX,
				y: plotlyY,
				mode: graphModeSetting,
				type: 'scatter',
				name: `${figureArguments[targetLineColumn + 'Title']}`,
				showlegend: showLegendBool,
				line: {
					dash: lineType, // e.g., 'dash', 'dot', etc.
				},
				marker: {
					color: figureArguments[targetLineColumn + 'Color'],
					symbol: markerType,
					size: markerSize, // Convert markerSize to integer
				},
				error_y: errorBarY,
				connectgaps: connectGapsOpt,
				hovertemplate:
					`${figureArguments.XAxisTitle}: ${xHoverValue}<br>` +
					`${figureArguments.YAxisTitle}: %{y}<extra></extra>`,
				//figureArguments['XAxisTitle'] + ': %{x}<br>' +
				//figureArguments['YAxisTitle'] + ': %{y}'
			};
			allLinesPlotly.push(singleLinePlotly);

			//Show Standard Deviation Lines
			const showSD = figureArguments[targetLineColumn + 'StdDev'];
			const showSDInputValuesOpt =
				figureArguments[targetLineColumn + 'StdDevInputValues'];
			//Standard Deviation of dataset based on dataset Y-axis values (AutoCalculated)
			if (showSD === 'on' && showSDInputValuesOpt === 'auto') {
				const plotlyYSanitized = plotlyY.map((val) => {
					if (
						val === null ||
						val === undefined ||
						val === '' ||
						(typeof val === 'string' &&
							val.trim().toUpperCase() === 'NA') ||
						isNaN(val)
					) {
						return 0;
					}
					return parseFloat(val);
				});
				const plotlyYSafeArrayLength = plotlyY.filter(
					(value) => value !== null && value !== 'NA'
				).length;
				const mean =
					plotlyYSanitized.reduce((a, b) => a + b, 0) /
					plotlyYSafeArrayLength;
				//console.log('mean', mean);
				//console.log('stdDev', stdDev);
				const upperY = plotlyY.map(() => mean + stdDev);
				const lowerY = plotlyY.map(() => mean - stdDev);
				const filteredX = plotlyX.filter((item) => item !== '');
				// Shared legend group name
				const legendGroupName = `${figureArguments[targetLineColumn + 'Title']} ±1 SD`;

				// Upper SD line
				const stdUpperLine = {
					x: filteredX,
					y: upperY,
					type: 'scatter',
					mode: 'lines',
					name: legendGroupName,
					legendgroup: legendGroupName,
					line: {
						dash: 'dash',
						color: figureArguments[
							targetLineColumn + 'StdDevColor'
						],
					},
					hoverinfo: 'skip',
					showlegend: showLegendBool, // only the first one shows in legend
					visible: true,
				};

				// Lower SD line
				const stdLowerLine = {
					x: filteredX,
					y: lowerY,
					type: 'scatter',
					mode: 'lines',
					name: legendGroupName, // same name, but hidden in legend
					legendgroup: legendGroupName,
					line: {
						dash: 'dash',
						color: figureArguments[
							targetLineColumn + 'StdDevColor'
						],
					},
					hoverinfo: 'skip',
					showlegend: false, // hides duplicate legend entry
					visible: true,
				};

				// Push both to plot
				allLinesPlotly.push(stdUpperLine, stdLowerLine);
			}
			//Standard Deviation (values imported from spreadsheet per point in dataset)
			//Do we want high and low bounds here?
			if (showSD === 'on' && showSDInputValuesOpt !== 'auto') {
				const stdSingleValue =
					dataToBePlotted[showSDInputValuesOpt]
						.filter((item) => item !== 'NA')
						.reduce((a, b) => a + b, 0) /
					dataToBePlotted[showSDInputValuesOpt].length;
				//console.log('stdSingleValue', stdSingleValue);
				const plotlyYSanitized = plotlyY.map((val) => {
					if (
						val === null ||
						val === undefined ||
						val === '' ||
						(typeof val === 'string' &&
							val.trim().toUpperCase() === 'NA') ||
						isNaN(val)
					) {
						return 0;
					}
					return parseFloat(val);
				});
				const plotlyYSafeArrayLength = plotlyY.filter(
					(value) => value !== null && value !== 'NA'
				).length;
				const mean =
					plotlyYSanitized.reduce((a, b) => a + b, 0) /
					plotlyYSafeArrayLength;
				const upperY = plotlyY.map(() => mean + stdSingleValue);
				const lowerY = plotlyY.map(() => mean - stdSingleValue);
				const filteredX = plotlyX.filter((item) => item !== '');
				// Shared legend group name
				const legendGroupName = `${figureArguments[targetLineColumn + 'Title']} ±1 SD`;

				// Upper SD line
				const stdUpperLine = {
					x: filteredX,
					y: upperY,
					type: 'scatter',
					mode: 'lines',
					name: legendGroupName,
					legendgroup: legendGroupName,
					line: {
						dash: 'dash',
						color: figureArguments[
							targetLineColumn + 'StdDevColor'
						],
					},
					hoverinfo: 'skip',
					showlegend: showLegendBool, // only the first one shows in legend
					visible: true,
				};

				// Lower SD line
				const stdLowerLine = {
					x: filteredX,
					y: lowerY,
					type: 'scatter',
					mode: 'lines',
					name: legendGroupName, // same name, but hidden in legend
					legendgroup: legendGroupName,
					line: {
						dash: 'dash',
						color: figureArguments[
							targetLineColumn + 'StdDevColor'
						],
					},
					hoverinfo: 'skip',
					showlegend: false, // hides duplicate legend entry
					visible: true,
				};

				// Push both to plot
				allLinesPlotly.push(stdUpperLine, stdLowerLine);
			}

			//Percentiles and Mean lines
			const showPercentiles =
				figureArguments[targetLineColumn + 'Percentiles'];
			const showMean = figureArguments[targetLineColumn + 'Mean'];
			const showMeanValuesOpt =
				figureArguments[targetLineColumn + 'MeanField'];
			if (showPercentiles === 'on' || showMean === 'on') {
				//Calculate Percentiles (Auto Calculated) based on dataset Y-axis values
				//Do we want to be able to set high and low bounds per point here? (That wouldn't make sense to me)
				const p10 = computePercentile(plotlyY, 10);
				const p90 = computePercentile(plotlyY, 90);
				const filteredX = plotlyX.filter((item) => item !== '');
				const xMinPercentile = Math.min(...filteredX);
				const xMaxPercentile = Math.max(...filteredX);
				if (showPercentiles === 'on') {
					allLinesPlotly.push({
						x: [xMinPercentile, xMaxPercentile],
						y: [p10, p10],
						mode: 'lines',
						line: {
							dash: 'dot',
							color:
								figureArguments[targetLineColumn + 'Color'] +
								'60',
						},
						name: `${figureArguments[targetLineColumn + 'Title']} 10th Percentile (Bottom)`,
						type: 'scatter',
						visible: true,
						showlegend: false,
					});
					allLinesPlotly.push({
						x: [xMinPercentile, xMaxPercentile],
						y: [p90, p90],
						mode: 'lines',
						line: {
							dash: 'dot',
							color:
								figureArguments[targetLineColumn + 'Color'] +
								'60',
						},
						name: `${figureArguments[targetLineColumn + 'Title']} 10th & 90th Percentile`,
						type: 'scatter',
						visible: true,
						showlegend: showLegendBool,
					});
				}

				// Calculate mean

				//Calculate mean (Auto Calculated) based on dataset Y-axis values
				if (showMeanValuesOpt === 'auto' && showMean === 'on') {
					const plotlyYSafeArray = plotlyY.map((value) =>
						value === 'NA' ? 0 : value
					);
					const plotlyYSafeArrayLength = plotlyY.filter(
						(value) => value !== null && value !== 'NA'
					).length;
					const mean =
						plotlyYSafeArray.reduce((a, b) => a + b, 0) /
						plotlyYSafeArrayLength;
					//console.log('mean', mean);
					//console.log('plotlyY', plotlyY);
					const nonEmptyX = plotlyX.filter((item) => item !== '');
					//console.log('filteredX', filteredX);

					let xMin;
					let xMax;
					xMin = Math.min(...nonEmptyX);
					xMax = Math.max(...nonEmptyX);
					if (isNaN(xMin) || isNaN(xMax)) {
						xMin = new Date(nonEmptyX[0]);
						xMax = new Date(nonEmptyX[nonEmptyX.length - 1]);
					}

					allLinesPlotly.push({
						x: [xMin, xMax],
						y: [mean, mean],
						mode: 'lines',
						line: {
							dash: 'solid',
							color:
								figureArguments[targetLineColumn + 'Color'] +
								'60',
						},
						name: `${figureArguments[targetLineColumn + 'Title']} Mean`,
						type: 'scatter',
						visible: true,
						showlegend: showLegendBool,
					});
				}
				//Get mean from the spreadsheet (values imported from spreadsheet per point in dataset)
				if (showMeanValuesOpt !== 'auto' && showMean === 'on') {
					const ExistingMeanValue = dataToBePlotted[
						showMeanValuesOpt
					].filter((item) => item !== '');
					const mean =
						ExistingMeanValue.reduce((a, b) => a + b, 0) /
						ExistingMeanValue.length;
					const nonEmptyX = plotlyX.filter((item) => item !== '');

					let xMin;
					let xMax;
					xMin = Math.min(...nonEmptyX);
					xMax = Math.max(...nonEmptyX);
					if (isNaN(xMin) || isNaN(xMax)) {
						xMin = new Date(nonEmptyX[0]);
						xMax = new Date(nonEmptyX[nonEmptyX.length - 1]);
					}

					allLinesPlotly.push({
						x: [xMin, xMax],
						y: [mean, mean],
						mode: 'lines',
						line: {
							dash: 'solid',
							color:
								figureArguments[targetLineColumn + 'Color'] +
								'60',
						},
						name: `${figureArguments[targetLineColumn + 'Title']} Mean`,
						type: 'scatter',
						visible: true,
						showlegend: showLegendBool,
					});
				}
			}
		}

		console.log('figureArguments', figureArguments);

		//const container = document.getElementById(plotlyDivID);

		//GRAPH DISPLAY SETTINGS
		const layout = {
			xaxis: {
				title: {
					text: figureArguments.XAxisTitle,
				},
				linecolor: 'black',
				linewidth: 1,
				range: [
					figureArguments.XAxisLowBound,
					figureArguments.XAxisHighBound,
				],
				tickmode: graphTickModeBool,
				ticks: graphTickPositionBool,
				showgrid: showGridBool,
			},
			yaxis: {
				title: {
					text: figureArguments.YAxisTitle,
				},
				linecolor: 'black',
				linewidth: 1,
				range: [
					figureArguments.YAxisLowBound,
					figureArguments.YAxisHighBound,
				],
				tickmode: graphTickModeBool,
				ticks: graphTickPositionBool,
				showgrid: showGridBool,
			},
			legend: {
				orientation: 'h', // horizontal layout
				y: 1.1, // position legend above the plot
				x: 0.5, // center the legend
				xanchor: 'center',
				yanchor: 'bottom',
			},
			autosize: true,
			margin: { t: 60, b: 60, l: 60, r: 60 },
			hovermode: 'closest',
			//width: container.clientWidth,
			//height: container.clientHeight,
			cliponaxis: true,
		};

		const config = {
			responsive: true, // This makes the plot resize with the browser window
			renderer: 'svg',
			displayModeBar: true,
			displaylogo: false,
			modeBarButtonsToRemove: [
				'zoom2d',
				'lasso2d',
				'autoScale2d',
				'hoverClosestCartesian',
				'hoverCompareCartesian', //'toImage', 'resetScale2d', 'select2d'
			],
			// modeBarButtonsToAdd: [
			// 	createFullscreenButton(Plotly),
			// ]
		};

		// Set up the plotlyDiv (The div the the plot will be rendered in)
		//Important for blocks to work - We need one to work with the document from the block and one for the regular document the function normally runs in.

		const plotDiv = document.getElementById(plotlyDivID);
		// let plotDiv;
		// if (!targetDocument) {
		// 	plotDiv = document.getElementById(plotlyDivID);
		// }
		// if (targetDocument) {
		// 	plotDiv = renderDocument.getElementById(plotlyDivID);
		// }
		plotDiv.style.setProperty('width', '100%', 'important');
		plotDiv.style.setProperty('max-width', 'none', 'important');

		// Create the plot with all lines
		// await Plotly.newPlot(plotlyDivID, allLinesPlotly, layout, config);

		const trends = createEvaluationPeriodTrends(
			plotDiv.ownerDocument,
			figureArguments,
			plotlyDivID
		);
		if (trends) {
			const start = figureArguments.EvaluationPeriodStartDate;
			layout.shapes = [
				{
					type: 'line',
					xref: 'x',
					yref: 'paper',
					x0: start,
					x1: start,
					y0: 0,
					y1: 1,
					layer: 'below',
					line: {
						color: evaluationPeriodColors(figureArguments).accent,
						width: 1,
					},
				},
			];
		}

		if (trends) {
			mountEvaluationPeriodTrends(plotDiv, trends);
		}
		await Plotly.newPlot(plotDiv, allLinesPlotly, layout, config);
		await injectOverlays(
			plotDiv,
			layout,
			allLinesPlotly,
			figureArguments,
			dataToBePlotted
		);

		Plotly.Plots.resize(plotDiv);

		const savedFigure = {
			data: plotDiv.data,
			layout: plotDiv.layout,
			config,
		};

		//When the graph is rendered in preview save the full arguments into the field.
		if (window.location.href.includes('post.php')) {
			//Save the plotly figure as an html file.
			const figureInteractiveArgsRendered = document.querySelector(
				'textarea[data-depend-id="figure_interactive_args_rendered"]'
			);
			figureInteractiveArgsRendered.value = JSON.stringify(
				savedFigure,
				null,
				2
			);
		}
		// Also returned, for building bulk-imported figures on the Content Transfer page.
		if (trends) {
			placePlotlyLegend(
				plotDiv,
				Plotly,
				trends.dataset.position === 'above'
			);
		}
		return savedFigure;
	} catch (error) {
		console.error('Error loading scripts:', error);
	}
}

/**
 * Loads and merges default interactive line arguments with the current arguments,
 * ensuring proper handling of line-specific keys and other configuration options.
 * Updates the value of the "figure_interactive_arguments" field and displays
 * the line fields accordingly.
 *
 * @function loadDefaultInteractiveLineArguments
 * @param {Object} jsonColumns - JSON object representing the columns of the line chart.
 *
 * @description
 * This function is designed to handle the merging of default and current arguments
 * for an interactive line chart. It ensures that line-specific keys are updated based
 * on the number of lines specified, while also preserving the original order of keys
 * in the current arguments. Non-line-specific keys are always updated with default values.
 * The merged arguments are written back to the "figure_interactive_arguments" field
 * as a JSON string and used to display the line fields.
 *
 * The function uses several helper functions:
 * - `safeParseJSON(s)`: Safely parses a JSON string, returning `null` if parsing fails.
 * - `pairsToObject(pairs)`: Converts an array of key-value pairs to an object.
 * - `kvStringToObject(str)`: Converts a key-value string to an object.
 * - `toObjectFlexible(s)`: Converts a string to an object, supporting JSON and key-value formats.
 * - `toPairsFlexible(s)`: Converts a string to an array of key-value pairs, supporting JSON and key-value formats.
 * - `objectToPairsPreserveOrder(obj, currentPairs)`: Converts an object to an array of key-value pairs,
 *    preserving the order of keys from the current pairs.
 *
 * @modifies
 * - Reads and updates the value of the "figure_interactive_arguments" field in the DOM.
 * - Reads the value of the "NumberOfLines" input field to determine the number of lines.
 * - Calls `displayLineFields` to update the line fields in the UI.
 *
 * Variables:
 * - `field`: The DOM element representing the "figure_interactive_arguments" field.
 * - `currentStr`: The current value of the "figure_interactive_arguments" field.
 * - `defaultsStr`: The default arguments for the interactive line chart.
 * - `currentPairs`: The current arguments as an array of key-value pairs.
 * - `currentObj`: The current arguments as an object.
 * - `defaultsObj`: The default arguments as an object.
 * - `numEl`: The DOM element representing the "NumberOfLines" input field.
 * - `numberOfLines`: The number of lines specified in the "NumberOfLines" input field.
 * - `mergedPairs`: The merged arguments as an array of key-value pairs.
 * - `mergedPairs_string`: The merged arguments as a JSON string.
 *
 * @return {void}
 *
 * @example
 * // Assuming `argumentsDefaultsLine.interactive_line_arguments` contains default arguments
 * // and the "figure_interactive_arguments" field exists in the DOM:
 * loadDefaultInteractiveLineArguments(jsonColumns);
 *
 * @throws {Error} This function does not throw errors but may fail silently if
 * required DOM elements are not present.
 *
 * Globals:
 * - `argumentsDefaultsLine` (optional): A global object containing default arguments
 *   for the interactive line chart.
 */
function loadDefaultInteractiveLineArguments(jsonColumns) {
	const interactiveArguments = document.getElementsByName(
		'figure_interactive_arguments'
	)[0].value;

	// ---------- helpers ----------
	function safeParseJSON(s) {
		try {
			return JSON.parse(s);
		} catch {
			return null;
		}
	}

	function pairsToObject(pairs) {
		const o = {};
		if (Array.isArray(pairs)) {
			for (const p of pairs) {
				if (Array.isArray(p) && p.length >= 2) {
					o[String(p[0])] = String(p[1] ?? '');
				}
			}
		}
		return o;
	}
	function kvStringToObject(str) {
		const o = {};
		if (!str) {
			return o;
		}
		for (const part of str.split(/[;,]/)) {
			const [k, v] = part.split(/[:=]/).map((s) => (s || '').trim());
			if (k) {
				o[k] = v ?? '';
			}
		}
		return o;
	}
	function toObjectFlexible(s) {
		if (!s) {
			return {};
		}
		const asJSON = safeParseJSON(s);
		if (asJSON && typeof asJSON === 'object') {
			return Array.isArray(asJSON) ? pairsToObject(asJSON) : asJSON;
		}
		return kvStringToObject(s);
	}
	function toPairsFlexible(s) {
		const asJSON = safeParseJSON(s);
		if (Array.isArray(asJSON)) {
			return asJSON;
		}
		const obj = toObjectFlexible(s);
		return Object.entries(obj).map(([k, v]) => [k, v]);
	}
	// preserve original order from currentPairs; append unseen keys at the end
	function objectToPairsPreserveOrder(obj, currentPairs) {
		const seen = new Set();
		const out = [];
		for (const [k] of currentPairs) {
			if (!seen.has(k) && k in obj) {
				out.push([k, String(obj[k] ?? '')]);
				seen.add(k);
			}
		}
		// append any remaining keys (e.g., required keys not in original)
		for (const k of Object.keys(obj)) {
			if (!seen.has(k)) {
				out.push([k, String(obj[k] ?? '')]);
			}
		}
		return out;
	}

	// ---------- main ----------
	// Use the passed interactive_arguments parameter (works in preview modal context
	// where the form field may not be in the document). Fall back to DOM read for
	// the settings-page context where the parameter is not passed.
	const field = document.getElementsByName('figure_interactive_arguments')[0];
	const currentStr = interactiveArguments || (field ? field.value : '') || '';
	// console.log('[GD] currentStr length:', currentStr.length, 'preview:', currentStr.substring(0, 100));
	// if (!currentStr) {
	// 	console.log('[GD] EARLY RETURN — no currentStr');
	// 	return;
	// }

	//console.log('_lineDefaults', _lineDefaults);
	//console.log('_lineDefaults.interactive_line_arguments', _lineDefaults.interactive_line_arguments);
	const defaultsStr = _lineDefaults.interactive_line_arguments || '';

	// Parse both to objects and keep original pair order from current
	const currentPairs = toPairsFlexible(currentStr);
	const currentObj = toObjectFlexible(currentStr);
	const defaultsObj = toObjectFlexible(defaultsStr);

	// How many lines should be considered?
	const numEl = document.getElementById('NumberOfLines');
	const numberOfLines = numEl && numEl.value ? parseInt(numEl.value, 10) : 0;
	if (numberOfLines > 0) {
		currentObj.NumberOfLines = String(numberOfLines);
	}

	// Overwrite ONLY keys that:
	//  - start with Line1..Line{N}, AND
	//  - already exist in currentObj, AND
	//  - also exist in defaultsObj
	if (numberOfLines > 0) {
		const linePrefixes = Array.from(
			{ length: numberOfLines },
			(_, i) => `Line${i + 1}`
		);
		for (const key of Object.keys(currentObj)) {
			const isWithinLines = linePrefixes.some((prefix) =>
				key.startsWith(prefix)
			);
			if (isWithinLines && key in defaultsObj) {
				currentObj[key] = defaultsObj[key];
			}
		}
	}

	// Ensure/overwrite these non-line keys regardless of line count
	currentObj.showGrid = defaultsObj.showGrid ?? 'on';
	currentObj.graphTicks = defaultsObj.graphTicks ?? 'on';
	currentObj.XAxisFormat = defaultsObj.XAxisFormat ?? 'YYYY';

	// Convert back to array-of-pairs, preserving the original order from currentPairs
	const mergedPairs = objectToPairsPreserveOrder(currentObj, currentPairs);

	// Write back EXACTLY as array-of-pairs JSON
	const mergedPairsString = JSON.stringify(mergedPairs);

	console.log('interactive_arguments', currentStr);
	console.log('default_interactive_line_arguments', defaultsStr);
	console.log('mergedPairs_string', mergedPairsString);

	document.getElementsByName('figure_interactive_arguments')[0].value =
		mergedPairsString;

	displayLineFields(numberOfLines, jsonColumns, mergedPairsString);
}

/**
 * Dynamically generates and appends form fields for configuring Plotly time series line chart parameters in the UI.
 *
 * This function creates a set of HTML form controls (checkboxes, text inputs, color pickers, and select dropdowns)
 * for customizing various aspects of a Plotly time series line chart, such as grid lines, axis titles, axis bounds,
 * number of lines, axis date format, and line-specific options (color, type, marker, error bars, standard deviation, mean, percentiles, legend, etc.).
 * The generated fields are appended to the element with ID 'graphGUI'.
 * The function also prepopulates field values using the provided interactive arguments and attaches event listeners
 * to update the underlying data model when fields are changed.
 *
 * @function plotlyLineParameterFields
 * @param {Object}        jsonColumns          - An object representing available data columns, where keys are column identifiers and values are column names.
 * @param {Object|string} interactiveArguments - An object or JSON string containing previously saved form field values, used to prepopulate the GUI fields.
 *
 * @description
 * The function performs the following steps:
 * 1. Creates a container div for the parameter fields.
 * 2. Adds checkboxes for toggling grid lines and graph ticks.
 * 3. Adds input fields for X and Y axis titles and their low/high bounds.
 * 4. Adds a select dropdown for the number of lines to be plotted (1–14).
 * 5. Adds a select dropdown for the X axis date format.
 * 6. Appends all generated fields to the 'graphGUI' element in the DOM.
 * 7. Calls `displayLineFields` to generate additional line-specific configuration fields based on the selected number of lines.
 * 8. Attaches event listeners to all fields to update the hidden input storing the configuration as a JSON string.
 *
 * @modifies
 * - Appends a new div with ID 'secondaryGraphFields' to the element with ID 'graphGUI'.
 * - Updates the value of the hidden input field named 'figure_interactive_arguments' when any field is changed.
 * - Calls `displayLineFields` to update line-specific fields dynamically.
 *
 * Requires:
 * - fillFormFieldValues: Function to retrieve saved values for form fields.
 * - logFormFieldValues: Function to update the hidden input with current form values.
 * - displayLineFields: Function to generate line-specific configuration fields.
 *
 * Listens for `change` events: updates the hidden input and UI when any field is changed.
 *
 * @example
 * // Example usage:
 * const jsonColumns = { col1: "Column 1", col2: "Column 2" };
 * const interactive_arguments = { XAxisTitle: "Year", NumberOfLines: 2 };
 * plotlyLineParameterFields(jsonColumns, interactive_arguments);
 *
 * Globals:
 * - Assumes the existence of a DOM element with ID 'graphGUI'.
 * - Assumes the existence of a hidden input named 'figure_interactive_arguments'.
 */
function plotlyLineParameterFields(jsonColumns, interactiveArguments) {
	const newDiv = document.createElement('div');
	newDiv.id = 'secondaryGraphFields';
	const targetElement = document.getElementById('graphGUI');

	let newRow;
	let newColumn1;
	let newColumn2;

	//Add checkboxes for showgrid and graphTicks
	const features = ['showGrid', 'graphTicks'];
	const featureNames = [
		'Show X&Y Lines on Grid',
		'Remove Outside Graph Ticks',
	];
	for (let i = 0; i < features.length; i++) {
		const feature = features[i];
		const featureName = featureNames[i];

		const fieldRow = document.createElement('div');
		fieldRow.classList.add('row', 'fieldPadding');

		const fieldLabelColumn = document.createElement('div');
		fieldLabelColumn.classList.add('col-3');
		const fieldInputColumn = document.createElement('div');
		fieldInputColumn.classList.add('col');

		const label = document.createElement('label');
		label.for = feature;
		label.innerHTML = `${featureName}`;
		const checkbox = document.createElement('input');
		checkbox.type = 'checkbox';
		checkbox.id = feature;
		checkbox.name = 'plotFields';

		const fieldValueSaved = fillFormFieldValues(
			checkbox.id,
			interactiveArguments
		);
		checkbox.value = fieldValueSaved === 'on' ? 'on' : '';
		checkbox.checked = fieldValueSaved === 'on';

		// Toggle visibility dynamically
		checkbox.addEventListener('change', function () {
			checkbox.value = checkbox.checked ? 'on' : '';
			logFormFieldValues();
		});

		fieldLabelColumn.appendChild(label);
		fieldInputColumn.appendChild(checkbox);
		fieldRow.append(fieldLabelColumn, fieldInputColumn);
		newDiv.append(fieldRow);

		if (feature === 'graphTicks') {
			fieldRow.style.display = 'none';
		} else {
			fieldRow.dataset.lineAxisControl = 'grid-lines';
		}
	}

	// Create input fields for X and Y Axis Titles
	const axisTitleArray = ['X', 'Y'];

	axisTitleArray.forEach((axisTitle) => {
		newRow = document.createElement('div');
		newRow.classList.add('row', 'fieldPadding');
		newRow.dataset.lineAxisControl =
			axisTitle === 'X' ? 'options' : 'y-options';
		newColumn1 = document.createElement('div');
		newColumn1.classList.add('col-3');
		const axisHeading = document.createElement('div');
		axisHeading.textContent = axisTitle + ' Axis Options';
		axisHeading.style.cssText =
			'font-weight: 540; font-size: 1rem; margin-top: 15px';
		newColumn1.appendChild(axisHeading);
		newRow.appendChild(newColumn1);
		newDiv.appendChild(newRow);

		newRow = document.createElement('div');
		newRow.classList.add('row', 'fieldPadding');
		newRow.dataset.lineAxisControl =
			axisTitle === 'X' ? 'options' : 'y-options';
		newColumn1 = document.createElement('div');
		newColumn1.classList.add('col-3');
		newColumn2 = document.createElement('div');
		newColumn2.classList.add('col');

		const labelInputAxisTitle = document.createElement('label');
		labelInputAxisTitle.htmlFor = axisTitle + 'AxisTitle';
		labelInputAxisTitle.textContent = 'Title';

		const inputAxisTitle = document.createElement('input');
		inputAxisTitle.id = axisTitle + 'AxisTitle';
		inputAxisTitle.name = 'plotFields';
		inputAxisTitle.size = '70';
		inputAxisTitle.classList.add('gd-chart-title-input');
		newColumn2.classList.add('gd-chart-title-column');
		let fieldValueSaved = fillFormFieldValues(
			inputAxisTitle.id,
			interactiveArguments
		);
		if (fieldValueSaved !== null && fieldValueSaved !== undefined) {
			inputAxisTitle.value = fieldValueSaved;
		}
		inputAxisTitle.addEventListener('change', function () {
			logFormFieldValues();
		});

		newColumn1.appendChild(labelInputAxisTitle);
		newColumn2.appendChild(inputAxisTitle);
		newRow.append(newColumn1, newColumn2);
		newDiv.append(newRow);

		const rangeBound = ['Low', 'High'];
		newRow = document.createElement('div');
		newRow.classList.add('row', 'fieldPadding');
		newRow.dataset.lineAxisControl =
			axisTitle === 'X' ? 'options' : 'y-options';
		newColumn1 = document.createElement('div');
		newColumn1.classList.add('col-3');
		newColumn2 = document.createElement('div');
		newColumn2.classList.add('col');

		const boundsWrapper = document.createElement('div');
		boundsWrapper.classList.add('row');

		rangeBound.forEach((bound) => {
			const boundColumn = document.createElement('div');
			boundColumn.classList.add('col');
			if (axisTitle === 'X') {
				boundColumn.style.paddingLeft = '0';
			}

			const inputBound = document.createElement('input');
			inputBound.id = axisTitle + 'Axis' + bound + 'Bound';
			inputBound.name = 'plotFields';
			inputBound.type = 'number';

			const labelBound = document.createElement('label');
			labelBound.for = axisTitle + bound + 'Bound';
			labelBound.innerHTML = bound + ' Bound (both required)';

			fieldValueSaved = fillFormFieldValues(
				inputBound.id,
				interactiveArguments
			);
			if (fieldValueSaved !== null && fieldValueSaved !== undefined) {
				inputBound.value = fieldValueSaved;
			}

			inputBound.addEventListener('change', function () {
				logFormFieldValues();
			});

			boundColumn.append(
				labelBound,
				document.createElement('br'),
				inputBound
			);

			boundsWrapper.appendChild(boundColumn);
		});
		newColumn2.appendChild(boundsWrapper);
		newRow.append(newColumn1, newColumn2);
		newDiv.append(newRow);
	});

	// Create select field for number of lines to be plotted
	const labelSelectNumberLines = document.createElement('label');
	labelSelectNumberLines.for = 'NumberOfLines';
	labelSelectNumberLines.innerHTML = 'Number of Lines to Be Plotted';
	const selectNumberLines = document.createElement('select');
	selectNumberLines.id = 'NumberOfLines';
	selectNumberLines.name = 'plotFields';
	selectNumberLines.addEventListener('change', function () {
		logFormFieldValues();
		displayLineFields(
			selectNumberLines.value,
			jsonColumns,
			document.getElementsByName('figure_interactive_arguments')[0].value
		);
	});
	selectNumberLines.addEventListener('change', function () {
		logFormFieldValues();
	});

	for (let i = 1; i < 15; i++) {
		const selectNumberLinesOption = document.createElement('option');
		selectNumberLinesOption.value = i;
		selectNumberLinesOption.innerHTML = i;
		selectNumberLines.appendChild(selectNumberLinesOption);
	}
	let fieldValueSaved = fillFormFieldValues(
		selectNumberLines.id,
		interactiveArguments
	);
	if (fieldValueSaved !== null && fieldValueSaved !== undefined) {
		selectNumberLines.value = fieldValueSaved;
	}
	newRow = document.createElement('div');
	newRow.classList.add('row', 'fieldPadding');
	newColumn1 = document.createElement('div');
	newColumn1.classList.add('col-3');
	newColumn2 = document.createElement('div');
	newColumn2.classList.add('col');

	newRow.dataset.lineAxisControl = 'line-count';
	newColumn1.appendChild(labelSelectNumberLines);
	newColumn2.appendChild(selectNumberLines);
	newRow.append(newColumn1, newColumn2);
	newDiv.append(newRow);

	//X Axis Date Format
	const labelSelectXAxisFormat = document.createElement('label');
	labelSelectXAxisFormat.for = 'XAxisFormat';
	labelSelectXAxisFormat.innerHTML = 'X Axis Date Format';
	const selectXAxisFormat = document.createElement('select');
	selectXAxisFormat.id = 'XAxisFormat';
	selectXAxisFormat.name = 'plotFields';
	selectXAxisFormat.addEventListener('change', function () {
		logFormFieldValues();
	});

	const dateFormats = ['None', 'YYYY', 'YYYY-MM', 'YYYY-MM-DD'];

	dateFormats.forEach((dateFormat) => {
		const selectXAxisFormatOption = document.createElement('option');
		selectXAxisFormatOption.value = dateFormat;
		selectXAxisFormatOption.innerHTML = dateFormat;
		selectXAxisFormat.appendChild(selectXAxisFormatOption);
	});
	fieldValueSaved = fillFormFieldValues(
		selectXAxisFormat.id,
		interactiveArguments
	);
	if (fieldValueSaved !== null && fieldValueSaved !== undefined) {
		selectXAxisFormat.value = fieldValueSaved;
	}

	newRow = document.createElement('div');
	newRow.classList.add('row', 'fieldPadding');
	newColumn1 = document.createElement('div');
	newColumn1.classList.add('col-3');
	newColumn2 = document.createElement('div');
	newColumn2.classList.add('col');

	newRow.dataset.lineAxisControl = 'format';
	newColumn1.appendChild(labelSelectXAxisFormat);
	newColumn2.appendChild(selectXAxisFormat);
	newRow.append(newColumn1, newColumn2);
	newDiv.append(newRow);

	targetElement.appendChild(newDiv);

	// Run display line fields
	displayLineFields(
		selectNumberLines.value,
		jsonColumns,
		interactiveArguments
	);
}

/**
 * Dynamically generates and appends form fields for configuring line-specific and overlay parameters
 * for a Plotly time series line chart in the UI.
 *
 * This function creates a set of HTML form controls for each line to be plotted, including dropdowns for
 * selecting data columns, line and marker styles, and checkboxes for enabling features such as legend display,
 * connecting gaps, mean lines, standard deviation fills, error bars, and percentile lines. It also generates
 * controls for overlays such as evaluation periods and event markers, including their specific configuration fields.
 * The generated fields are appended to the element with ID 'graphGUI'.
 * The function prepopulates field values using the provided interactive arguments and attaches event listeners
 * to update the underlying data model when fields are changed.
 *
 * @function displayLineFields
 * @param {number}        numLines             - The number of lines to generate configuration fields for.
 * @param {Object}        jsonColumns          - An object representing available data columns, where keys are column identifiers and values are column names.
 * @param {Object|string} interactiveArguments - An object or JSON string containing previously saved form field values, used to prepopulate the GUI fields.
 *
 * @description
 * The function performs the following steps:
 * 1. Removes any existing line assignment container from the DOM.
 * 2. For each line, generates dropdowns for selecting the data column, line title, color, line type, marker type, and marker size.
 * 3. Adds checkboxes for enabling/disabling legend, connecting gaps, mean line, standard deviation fill, error bars, and percentile lines.
 * 4. For features that require additional configuration (mean, error bars, standard deviation), generates dropdowns for selecting the source column and color pickers.
 * 5. Generates controls for overlays, including evaluation period and event markers, with their own configuration fields (dates, colors, labels, axis, etc.).
 * 6. Adds a button to apply default line styles to all lines.
 * 7. Appends all generated fields to the 'graphGUI' element in the DOM.
 * 8. Prepopulates all fields using the provided interactive arguments and attaches event listeners to update the hidden input storing the configuration as a JSON string.
 *
 * @modifies
 * - Appends a new div with ID 'assignColumnsToPlot' to the element with ID 'graphGUI'.
 * - Updates the value of the hidden input field named 'figure_interactive_arguments' when any field is changed.
 *
 * Requires:
 * - fillFormFieldValues: Function to retrieve saved values for form fields.
 * - logFormFieldValues: Function to update the hidden input with current form values.
 * - loadDefaultInteractiveLineArguments: Function to apply default line styles.
 *
 * Listens for `change` events: updates the hidden input and UI when any field is changed.
 *
 * @example
 * // Example usage:
 * const jsonColumns = { col1: "Column 1", col2: "Column 2" };
 * const interactive_arguments = { XAxisTitle: "Year", NumberOfLines: 2 };
 * displayLineFields(2, jsonColumns, interactive_arguments);
 *
 * Globals:
 * - Assumes the existence of a DOM element with ID 'graphGUI'.
 * - Assumes the existence of a hidden input named 'figure_interactive_arguments'.
 */
function displayLineFields(numLines, jsonColumns, interactiveArguments) {
	const axisControls = Array.from(
		document.querySelectorAll('[data-line-axis-control]')
	);
	axisControls.forEach((row) => row.remove());
	const assignColumnsToPlot = document.getElementById('assignColumnsToPlot');
	// If the element exists
	if (assignColumnsToPlot) {
		// Remove the scene window
		assignColumnsToPlot.parentNode.removeChild(assignColumnsToPlot);
	}

	if (numLines > 0) {
		const newDiv = document.createElement('div');
		newDiv.id = 'assignColumnsToPlot';

		//"EvaluationPeriod" & "EventMarkers"
		const features = ['EvaluationPeriod', 'EventMarkers'];
		const featureNames = ['Evaluation Period', 'Event Markers'];
		for (let i = 0; i < features.length; i++) {
			const feature = features[i];
			const featureName = featureNames[i];

			const newRow = document.createElement('div');
			newRow.classList.add('row', 'fieldPadding');

			const newColumn1 = document.createElement('div');
			newColumn1.classList.add('col-3');
			const newColumn2 = document.createElement('div');
			newColumn2.classList.add('col');

			const label = document.createElement('label');
			label.for = feature;
			label.innerHTML = `${featureName}`;
			const checkbox = document.createElement('input');
			checkbox.type = 'checkbox';
			checkbox.id = feature;
			checkbox.name = 'plotFields';

			const fieldValueSaved = fillFormFieldValues(
				checkbox.id,
				interactiveArguments
			);
			checkbox.value = fieldValueSaved === 'on' ? 'on' : '';
			checkbox.checked = fieldValueSaved === 'on';

			newColumn1.appendChild(label);
			newColumn2.appendChild(checkbox);
			newRow.append(newColumn1, newColumn2);
			// newRow.style.marginTop = '20px';
			newRow.style.marginBottom = '15px';
			newDiv.append(newRow);

			// === Add dropdowns for feature-specific data ===
			if (['EvaluationPeriod', 'EventMarkers'].includes(feature)) {
				const dropdownContainer = document.createElement('div');
				dropdownContainer.classList.add('row', 'fieldPadding');

				const dropdownLabelCol = document.createElement('div');
				dropdownLabelCol.classList.add('col-3');
				const dropdownInputCol = document.createElement('div');
				dropdownInputCol.classList.add('col');

				function createDropdown(labelText, selectId) {
					const fieldLabelEl = document.createElement('label');
					fieldLabelEl.innerHTML = labelText;
					const select = document.createElement('select');
					select.id = selectId;
					select.name = 'plotFields';

					if (feature === 'EventMarkers') {
						for (const col of [1, 2, 3, 4, 5, 6]) {
							const opt = document.createElement('option');
							opt.value = col;
							opt.innerHTML = col;
							select.appendChild(opt);
						}

						const saved = fillFormFieldValues(
							select.id,
							interactiveArguments
						);
						if (saved) {
							select.value = saved;
						}

						select.addEventListener('change', logFormFieldValues);
						return { label: fieldLabelEl, select };
					}
				}

				function createDatefield(labelText, inputId) {
					const fieldLabelEl = document.createElement('label');
					fieldLabelEl.textContent = labelText;
					fieldLabelEl.htmlFor = inputId; // Link label to input

					const input = document.createElement('input'); // Correct element
					input.type = 'date';
					input.id = inputId;
					input.name = 'plotFields';

					const saved = fillFormFieldValues(
						input.id,
						interactiveArguments
					);
					if (saved) {
						input.value = saved;
					}

					input.addEventListener('change', logFormFieldValues);
					return { label: fieldLabelEl, input };
				}

				function createTextfield(labelText, inputId) {
					const fieldLabelEl = document.createElement('label');
					fieldLabelEl.textContent = labelText;
					fieldLabelEl.htmlFor = inputId; // Link label to input

					const input = document.createElement('input'); // Correct element
					input.type = 'text';
					input.id = inputId;
					input.name = 'plotFields';
					input.style.width = '200px';

					const saved = fillFormFieldValues(
						input.id,
						interactiveArguments
					);
					if (saved) {
						input.value = saved;
					}

					input.addEventListener('change', logFormFieldValues);
					return { label: fieldLabelEl, input };
				}

				function createColorfield(labelText, inputId) {
					const fieldLabelEl = document.createElement('label');
					fieldLabelEl.textContent = labelText;
					fieldLabelEl.htmlFor = inputId; // Link label to input

					const input = document.createElement('input'); // Correct element
					input.type = 'color';
					input.id = inputId;
					input.name = 'plotFields';

					const saved = fillFormFieldValues(
						input.id,
						interactiveArguments
					);
					if (saved) {
						input.value = saved;
					}

					input.addEventListener('change', logFormFieldValues);
					return { label: fieldLabelEl, input };
				}

				const controls = [];

				if (feature === 'EvaluationPeriod') {
					const { label: labelStartDate, input: StartDateValues } =
						createDatefield(`Start Date`, feature + 'StartDate');
					const { label: labelEndDate, input: EndDateValues } =
						createDatefield('End Date', feature + 'EndDate');
					const { label: labelColor, input: ColorValue } =
						createColorfield(`Fill Color`, feature + 'FillColor');
					const {
						label: transparencyLabel,
						input: transparencyInput,
					} = createEvaluationPeriodTransparencyField(
						document,
						fillFormFieldValues(
							EVALUATION_PERIOD_FILL_TRANSPARENCY
						),
						logFormFieldValues
					);
					const { label: textLabel, input: textInput } =
						createTextfield(`Display Text`, feature + 'Text');
					controls.push(
						labelStartDate,
						document.createElement('br'),
						StartDateValues,
						document.createElement('br'),
						document.createElement('br'),
						labelEndDate,
						document.createElement('br'),
						EndDateValues,
						document.createElement('br'),
						document.createElement('br'),
						labelColor,
						document.createElement('br'),
						ColorValue,
						document.createElement('br'),
						document.createElement('br'),
						transparencyLabel,
						document.createElement('br'),
						transparencyInput,
						document.createElement('br'),
						document.createElement('br'),
						textLabel,
						document.createElement('br'),
						textInput
					);
					const trendDivider = document.createElement('hr');
					trendDivider.className = 'gd-admin-trend-divider';
					const trendFields = document.createElement('div');
					trendFields.className = 'gd-admin-trend-fields';
					trendFields.setAttribute('role', 'group');
					trendFields.setAttribute(
						'aria-labelledby',
						'gd-admin-trend-heading'
					);
					const trendHeading = document.createElement('div');
					trendHeading.id = 'gd-admin-trend-heading';
					trendHeading.textContent = 'Trend indicators';
					trendFields.append(trendHeading);

					const trendSettings = [
						...EVALUATION_PERIOD_INDICATORS,
						EVALUATION_PERIOD_TREND_POSITION,
					];
					for (const {
						key,
						label: labelText,
						choices,
					} of trendSettings) {
						const field = document.createElement('div');
						const fieldLabelEl = document.createElement('label');
						fieldLabelEl.htmlFor = key;
						fieldLabelEl.textContent = labelText;
						const select = document.createElement('select');
						select.id = key;
						select.name = 'plotFields';
						if (key !== EVALUATION_PERIOD_TREND_POSITION.key) {
							select.add(new Option('Not set', ''));
						}
						for (const { value, label: optionLabel } of choices) {
							select.add(new Option(optionLabel, value));
						}
						const saved = fillFormFieldValues(
							key,
							interactiveArguments
						);
						if (choices.some(({ value }) => value === saved)) {
							select.value = saved;
						}
						select.addEventListener('change', logFormFieldValues);
						field.append(fieldLabelEl, select);
						trendFields.append(field);
					}
					controls.push(trendDivider, trendFields);
				}

				if (feature === 'EventMarkers') {
					const { label: fieldLabelEl, select } = createDropdown(
						'Number of Event Markers',
						feature + 'Field'
					);
					controls.push(fieldLabelEl, select);

					// A wrapper that we'll (re)fill with the N sets of fields
					const wrapper = document.createElement('div');
					wrapper.id = feature + 'FieldsWrapper';
					controls.push(wrapper);

					const renderEventMarkerFields = (n) => {
						wrapper.innerHTML = ''; // Clear previous

						for (let j = 0; j < n; j++) {
							// === Axis Selector ===
							const axisLabel = document.createElement('label');
							axisLabel.textContent = `Event Marker Axis ${j + 1}`;
							const axisSelect = document.createElement('select');
							axisSelect.id = `${feature}EventAxis${j}`;
							axisSelect.name = 'plotFields';

							['x', 'y'].forEach((axis) => {
								const opt = document.createElement('option');
								opt.value = axis;
								opt.textContent = axis.toUpperCase() + ' Axis';
								axisSelect.appendChild(opt);
							});
							const savedAxis = fillFormFieldValues(
								axisSelect.id,
								interactiveArguments
							);
							if (savedAxis) {
								axisSelect.value = savedAxis;
							}

							// === Line Type Selector ===
							const lineTypeLabel =
								document.createElement('label');
							lineTypeLabel.textContent = `Line Type ${j + 1}`;
							lineTypeLabel.htmlFor = `${feature}LineType${j}`;

							const lineTypeSelect =
								document.createElement('select');
							lineTypeSelect.id = `${feature}LineType${j}`;
							lineTypeSelect.name = 'plotFields';

							[
								'solid',
								'dash',
								'dot',
								'dashdot',
								'longdash',
								'longdashdot',
							].forEach((type) => {
								const opt = document.createElement('option');
								opt.value = type;
								opt.textContent =
									type.charAt(0).toUpperCase() +
									type.slice(1);
								lineTypeSelect.appendChild(opt);
							});

							const savedLineType = fillFormFieldValues(
								lineTypeSelect.id,
								interactiveArguments
							);

							// Important: force a default value even if nothing is saved yet
							lineTypeSelect.value = savedLineType || 'solid';

							lineTypeSelect.addEventListener(
								'change',
								logFormFieldValues
							);

							// === Shared Inputs ===
							const { label: textLabel, input: textInput } =
								createTextfield(
									`Display Text ${j + 1}`,
									`${feature}EventText${j}`
								);
							const { label: colorLabel, input: colorInput } =
								createColorfield(
									`Line Color ${j + 1}`,
									`${feature}EventColor${j}`
								);
							fillFormFieldValues(
								textInput.id,
								interactiveArguments
							);
							fillFormFieldValues(
								colorInput.id,
								interactiveArguments
							);

							// === X-axis Fields ===
							const xWrapper = document.createElement('div');
							const { label: dateLabel, input: dateInput } =
								createDatefield(
									`Event Date ${j + 1} (X-Axis)`,
									`${feature}EventDate${j}`
								);
							fillFormFieldValues(
								dateInput.id,
								interactiveArguments
							);
							xWrapper.append(
								dateLabel,
								document.createElement('br'),
								dateInput,
								document.createElement('br')
							);

							// === Y-axis Fields ===
							const yWrapper = document.createElement('div');
							const { label: yLabel, input: yInput } =
								createTextfield(
									`Event Y Value ${j + 1}`,
									`${feature}EventYValue${j}`
								);
							fillFormFieldValues(
								yInput.id,
								interactiveArguments
							);
							yWrapper.append(
								yLabel,
								document.createElement('br'),
								yInput,
								document.createElement('br')
							);

							// === Container & Toggle Logic ===
							const block = document.createElement('div');
							block.append(
								document.createElement('hr'),
								axisLabel,
								document.createElement('br'),
								axisSelect,
								document.createElement('br'),
								document.createElement('br'),
								lineTypeLabel,
								document.createElement('br'),
								lineTypeSelect,
								document.createElement('br'),
								document.createElement('br'),
								xWrapper,
								yWrapper,
								document.createElement('br'),
								textLabel,
								document.createElement('br'),
								textInput,
								document.createElement('br'),
								document.createElement('br'),
								colorLabel,
								document.createElement('br'),
								colorInput,
								document.createElement('br')
							);

							// Handle visibility
							const toggleAxisFields = (val) => {
								xWrapper.style.display =
									val === 'x' ? 'block' : 'none';
								yWrapper.style.display =
									val === 'y' ? 'block' : 'none';
							};
							toggleAxisFields(axisSelect.value); // Initial state
							axisSelect.addEventListener('change', (e) => {
								toggleAxisFields(e.target.value);
								logFormFieldValues();
							});

							wrapper.appendChild(block);
						}
					};

					// Initial render using saved or current value
					const initialN = parseInt(select.value, 10) || 0;
					renderEventMarkerFields(initialN);

					// Re-render on change
					select.addEventListener('change', (e) => {
						const n = parseInt(e.target.value, 10) || 0;
						renderEventMarkerFields(n);
					});
				}

				// Initially hide the dropdown container
				dropdownContainer.style.display = checkbox.checked
					? 'flex'
					: 'none';

				controls.forEach((control) =>
					dropdownInputCol.appendChild(control)
				);
				dropdownContainer.append(dropdownLabelCol, dropdownInputCol);
				newDiv.append(dropdownContainer);

				// Toggle visibility dynamically
				checkbox.addEventListener('change', function () {
					checkbox.value = checkbox.checked ? 'on' : '';
					dropdownContainer.style.display = checkbox.checked
						? 'flex'
						: 'none';
					logFormFieldValues();
				});
			} else {
				checkbox.addEventListener('change', function () {
					checkbox.value = checkbox.checked ? 'on' : '';
					logFormFieldValues();
				});
			}
		}
		const overlayRows = Array.from(newDiv.children);
		const newHR = document.createElement('hr');
		newHR.style.cssText = 'margin-bottom:15px;margin-top:0';
		newDiv.append(newHR);

		// Create the button for default styles
		const labelApplyDefaults = document.createElement('label');
		labelApplyDefaults.for = 'ApplyLineDefaults';
		labelApplyDefaults.innerHTML = 'Apply Custom Line Styles to All Lines';
		labelApplyDefaults.style.marginBottom = '15px';

		const btnApplyDefaults = document.createElement('button');
		btnApplyDefaults.id = 'ApplyLineDefaults';
		btnApplyDefaults.type = 'button'; // prevent accidental form submit
		btnApplyDefaults.classList.add('button', 'button-primary'); // WP admin button style
		btnApplyDefaults.innerHTML = 'Click to Apply Styles';

		// Add event listener
		btnApplyDefaults.addEventListener('click', function () {
			// Call your function here
			loadDefaultInteractiveLineArguments(jsonColumns);
		});

		// Wrap in row/col just like your select
		const newRowBtn = document.createElement('div');
		newRowBtn.classList.add('row', 'fieldPadding');
		const newColumn1Btn = document.createElement('div');
		newColumn1Btn.classList.add('col-3');
		const newColumn2Btn = document.createElement('div');
		newColumn2Btn.classList.add('col');
		newColumn1Btn.appendChild(labelApplyDefaults);
		newColumn2Btn.appendChild(btnApplyDefaults);
		newRowBtn.append(newColumn1Btn, newColumn2Btn);
		newDiv.append(newRowBtn);

		const fieldLabels = [['XAxis', 'X Axis Column']];
		for (let i = 1; i <= numLines; i++) {
			fieldLabels.push(['Line' + i, '', i]);
		}

		fieldLabels.forEach((fieldLabel) => {
			//Select the data source from dropdown menu
			const labelSelectColumn = document.createElement('label');
			labelSelectColumn.htmlFor = fieldLabel[0];
			if (fieldLabel[2] !== undefined) {
				labelSelectColumn.innerHTML = `Line Column ${fieldLabel[2]}`;
				labelSelectColumn.style.fontWeight = '540';
				labelSelectColumn.style.fontSize = '1rem';
				labelSelectColumn.style.marginTop = '15px';
			} else {
				labelSelectColumn.innerHTML = fieldLabel[1];
			}
			const selectColumn = document.createElement('select');
			selectColumn.id = fieldLabel[0];
			if (fieldLabel[0] !== 'XAxis') {
				selectColumn.style.marginTop = '15px';
			}
			selectColumn.name = 'plotFields';
			selectColumn.addEventListener('change', function () {
				logFormFieldValues();
			});

			let selectColumnOption = document.createElement('option');
			selectColumnOption.value = 'None';
			selectColumnOption.innerHTML = 'No Series Selected...';
			selectColumn.appendChild(selectColumnOption);

			Object.entries(jsonColumns).forEach(([, jsonColumnsValue]) => {
				selectColumnOption = document.createElement('option');
				selectColumnOption.value = jsonColumnsValue; // jsonColumnsKey;
				selectColumnOption.innerHTML = jsonColumnsValue;
				selectColumn.appendChild(selectColumnOption);
			});

			let fieldValueSaved = fillFormFieldValues(
				selectColumn.id,
				interactiveArguments
			);
			if (fieldValueSaved !== null && fieldValueSaved !== undefined) {
				selectColumn.value = fieldValueSaved;
			}

			let newRow = document.createElement('div');
			newRow.classList.add('row', 'fieldPadding');
			newRow.style.borderTop = '1px solid #ccc';

			let fieldLabelNumber = '';

			if (fieldLabel[0] !== 'XAxis') {
				fieldLabelNumber = parseInt(fieldLabel[0].slice(-1));
				if (fieldLabelNumber % 2 !== 0) {
					newRow.classList.add('row', 'fieldBackgroundColor');
				}
			}

			let newColumn1 = document.createElement('div');
			newColumn1.classList.add('col-3');
			let newColumn2 = document.createElement('div');
			newColumn2.classList.add('col');

			if (fieldLabel[0] === 'XAxis') {
				newColumn1.classList.add('align-self-center');
			}
			newColumn1.appendChild(labelSelectColumn);
			newColumn2.appendChild(selectColumn);
			newRow.append(newColumn1, newColumn2);
			newDiv.append(newRow);
			if (fieldLabel[0] !== 'XAxis') {
				const reorderRow = document.createElement('div');
				reorderRow.className = newRow.className;
				const reorderLabel = document.createElement('div');
				reorderLabel.className = 'col-3 align-self-center';
				reorderLabel.textContent = 'Reorder Line up/down';
				const reorderControls = document.createElement('div');
				reorderControls.className = 'col';
				reorderControls.style.cssText = 'display:flex;gap:6px';
				const position = Number(fieldLabel[0].slice(4));
				for (const [direction, symbol, name] of [
					[-1, '↑', 'up'],
					[1, '↓', 'down'],
				]) {
					const button = document.createElement('button');
					button.type = 'button';
					button.className = 'button button-medium';
					button.textContent = symbol;
					button.dataset.lineMove = name;
					button.dataset.linePosition = String(position);
					button.setAttribute(
						'aria-label',
						'Move line ' + position + ' ' + name
					);
					button.title = 'Move line ' + position + ' ' + name;
					button.disabled =
						position + direction < 1 ||
						position + direction > Number(numLines);
					button.addEventListener('click', () => {
						// Capture edits before exchanging complete numbered settings groups.
						logFormFieldValues();
						const saved = document.getElementsByName(
							'figure_interactive_arguments'
						)[0];
						const destination = position + direction;
						const moved = JSON.parse(saved.value).map(
							([id, value]) => {
								const match = /^Line(\d+)(.*)$/.exec(id);
								if (!match) {
									return [id, value];
								}
								const index = Number(match[1]);
								if (index === position) {
									return [
										'Line' + destination + match[2],
										value,
									];
								}
								if (index === destination) {
									return [
										'Line' + position + match[2],
										value,
									];
								}
								return [id, value];
							}
						);
						saved.value = JSON.stringify(moved);
						displayLineFields(numLines, jsonColumns, saved.value);
						logFormFieldValues();
						const buttons = document.querySelectorAll(
							'[data-line-position="' + destination + '"]'
						);
						const preferred = Array.from(buttons).find(
							(item) =>
								item.dataset.lineMove === name && !item.disabled
						);
						(
							preferred ||
							Array.from(buttons).find((item) => !item.disabled)
						)?.focus();
					});
					reorderControls.append(button);
				}
				reorderRow.append(reorderLabel, reorderControls);
				newDiv.append(reorderRow);
			}
			if (fieldLabel[0] === 'XAxis') {
				const axisSection = document.createElement('div');
				axisSection.className = 'gd-line-x-axis-section';
				axisSection.style.cssText =
					'background-color:#F5F5F5;display:flow-root;border-top:1px solid #ccc';
				newRow.style.borderTop = '0';
				const sectionStyle = document.createElement('style');
				sectionStyle.textContent =
					'.gd-line-x-axis-section .row { margin-left:0; margin-right:0; }';
				axisSection.append(sectionStyle);
				newDiv.insertBefore(axisSection, newRow);
				axisControls
					.filter((row) => row.dataset.lineAxisControl === 'options')
					.forEach((row) => axisSection.append(row));
				axisSection.append(newRow);
				for (const kind of ['format']) {
					axisControls
						.filter((row) => row.dataset.lineAxisControl === kind)
						.forEach((row) => axisSection.append(row));
				}
				axisSection.append(...overlayRows);
				newDiv.append(newHR);
				for (const kind of ['y-options', 'line-count', 'grid-lines']) {
					axisControls
						.filter((row) => row.dataset.lineAxisControl === kind)
						.forEach((row) => newDiv.append(row));
				}
				newDiv.append(newRowBtn);
			}

			// Add line label and color fields, line type, marker type, and marker size
			if (fieldLabel[0] !== 'XAxis') {
				// Add line label field
				newRow = document.createElement('div');
				newRow.classList.add('row', 'fieldPadding');

				if (fieldLabelNumber % 2 !== 0) {
					newRow.classList.add('row', 'fieldBackgroundColor');
				}

				newColumn1 = document.createElement('div');
				newColumn1.classList.add('col-3');
				newColumn2 = document.createElement('div');
				newColumn2.classList.add('col');

				const labelInputTitle = document.createElement('label');
				labelInputTitle.htmlFor = fieldLabel[0] + 'Title';
				labelInputTitle.innerHTML = fieldLabel[1] + ' Title';
				const inputTitle = document.createElement('input');
				inputTitle.id = fieldLabel[0] + 'Title';
				inputTitle.size = '70';
				inputTitle.classList.add('gd-chart-title-input');
				newColumn2.classList.add('gd-chart-title-column');
				newRow.classList.add('gd-chart-series-title-row');
				inputTitle.name = 'plotFields';

				inputTitle.addEventListener('change', function () {
					logFormFieldValues();
				});
				fieldValueSaved = fillFormFieldValues(
					inputTitle.id,
					interactiveArguments
				);
				if (fieldValueSaved !== null && fieldValueSaved !== undefined) {
					inputTitle.value = fieldValueSaved;
				}
				if (fieldValueSaved === undefined) {
					// Make each line's default title set to the name of the column name that is selected for that line. Only if the line title is not already set.
					//const DropdownValueSaved = fillFormFieldValues(selectColumn.id, interactive_arguments);
					if (fieldLabel[0].includes('Line')) {
						selectColumn.addEventListener('change', function () {
							const DropdownValueSaved = selectColumn.value;
							if (
								DropdownValueSaved !== 'None' &&
								fieldValueSaved === undefined
							) {
								inputTitle.value = DropdownValueSaved;
								logFormFieldValues();
							}
						});
					}
				}

				newColumn1.appendChild(labelInputTitle);
				newColumn2.appendChild(inputTitle);
				newRow.append(newColumn1, newColumn2);
				newDiv.append(newRow);

				// Add color field
				newRow = document.createElement('div');
				newRow.classList.add('row', 'fieldPadding');
				if (fieldLabelNumber % 2 !== 0) {
					newRow.classList.add('row', 'fieldBackgroundColor');
				}
				newColumn1 = document.createElement('div');
				newColumn1.classList.add('col-3');
				newColumn2 = document.createElement('div');
				newColumn2.classList.add('col');

				const labelInputColor = document.createElement('label');
				labelInputColor.for = fieldLabel[0] + 'Color';
				labelInputColor.innerHTML = fieldLabel[1] + ' Color';
				const inputColor = document.createElement('input');
				inputColor.id = fieldLabel[0] + 'Color';
				inputColor.name = 'plotFields';
				inputColor.type = 'color';
				fieldValueSaved = fillFormFieldValues(
					inputColor.id,
					interactiveArguments
				);
				if (fieldValueSaved !== null && fieldValueSaved !== undefined) {
					inputColor.value = fieldValueSaved;
				}
				inputColor.addEventListener('change', function () {
					logFormFieldValues();
				});

				newColumn1.appendChild(labelInputColor);
				newColumn2.appendChild(inputColor);
				newRow.append(newColumn1, newColumn2);
				newDiv.append(newRow);

				// Add lineType type dropdown
				const lineTypeRow = document.createElement('div');
				lineTypeRow.classList.add('row', 'fieldPadding');
				if (fieldLabelNumber % 2 !== 0) {
					lineTypeRow.classList.add('fieldBackgroundColor');
				}

				const lineTypeCol1 = document.createElement('div');
				lineTypeCol1.classList.add('col-3');
				const lineTypeCol2 = document.createElement('div');
				lineTypeCol2.classList.add('col');

				const lineTypeLabel = document.createElement('label');
				lineTypeLabel.textContent = fieldLabel[1] + ' Line Type';
				lineTypeLabel.htmlFor = fieldLabel[0] + 'LineType';
				const lineTypeSelect = document.createElement('select');
				lineTypeSelect.id = fieldLabel[0] + 'LineType';
				lineTypeSelect.name = 'plotFields';

				//line types
				[
					'solid',
					'dash',
					'dot',
					'dashdot',
					'longdash',
					'longdashdot',
				].forEach((type) => {
					const opt = document.createElement('option');
					opt.value = type;
					opt.innerHTML =
						type.charAt(0).toUpperCase() + type.slice(1);
					lineTypeSelect.appendChild(opt);
				});

				const lineTypeSaved = fillFormFieldValues(
					lineTypeSelect.id,
					interactiveArguments
				);
				if (lineTypeSaved) {
					lineTypeSelect.value = lineTypeSaved;
				}

				lineTypeSelect.addEventListener('change', logFormFieldValues);
				lineTypeCol1.appendChild(lineTypeLabel);
				lineTypeCol2.appendChild(lineTypeSelect);
				lineTypeRow.append(lineTypeCol1, lineTypeCol2);
				newDiv.append(lineTypeRow);

				// Add marker type dropdown
				const markerRow = document.createElement('div');
				markerRow.classList.add('row', 'fieldPadding');
				if (fieldLabelNumber % 2 !== 0) {
					markerRow.classList.add('fieldBackgroundColor');
				}

				const markerCol1 = document.createElement('div');
				markerCol1.classList.add('col-3');
				const markerCol2 = document.createElement('div');
				markerCol2.classList.add('col');

				const markerLabel = document.createElement('label');
				markerLabel.textContent = fieldLabel[1] + ' Marker Type';
				markerLabel.htmlFor = fieldLabel[0] + 'MarkerType';
				const markerSelect = document.createElement('select');
				markerSelect.id = fieldLabel[0] + 'MarkerType';
				markerSelect.name = 'plotFields';

				[
					'circle',
					'square',
					'diamond',
					'x',
					'triangle-up',
					'triangle-down',
					'pentagon',
					'hexagon',
					'star',
					'hourglass',
					'bowtie',
					'cross',
				].forEach((type) => {
					const opt = document.createElement('option');
					opt.value = type;
					opt.innerHTML =
						type.charAt(0).toUpperCase() + type.slice(1);
					markerSelect.appendChild(opt);
				});

				const markerSaved = fillFormFieldValues(
					markerSelect.id,
					interactiveArguments
				);
				if (markerSaved) {
					markerSelect.value = markerSaved;
				}

				markerSelect.addEventListener('change', logFormFieldValues);
				markerCol1.appendChild(markerLabel);
				markerCol2.appendChild(markerSelect);
				markerRow.append(markerCol1, markerCol2);
				newDiv.append(markerRow);

				// Add markerSize type dropdown
				const markerSizeRow = document.createElement('div');
				markerSizeRow.classList.add('row', 'fieldPadding');
				if (fieldLabelNumber % 2 !== 0) {
					markerSizeRow.classList.add('fieldBackgroundColor');
				}

				const markerSizeCol1 = document.createElement('div');
				markerSizeCol1.classList.add('col-3');
				const markerSizeCol2 = document.createElement('div');
				markerSizeCol2.classList.add('col');

				const markerSizeLabel = document.createElement('label');
				markerSizeLabel.textContent = fieldLabel[1] + ' Marker Size';
				markerSizeLabel.htmlFor = fieldLabel[0] + 'MarkerSize';
				const markerSizeSelect = document.createElement('select');
				markerSizeSelect.id = fieldLabel[0] + 'MarkerSize';
				markerSizeSelect.name = 'plotFields';

				// Sizes 1 through 20
				[0, 1, 2, 3, 4, 6, 8, 10, 12, 14, 16, 18, 20].forEach(
					(size) => {
						const opt = document.createElement('option');
						opt.value = size;
						opt.innerHTML = size + ' px';
						markerSizeSelect.appendChild(opt);
					}
				);

				markerSizeSelect.value = 10;

				const markerSizeSaved = fillFormFieldValues(
					markerSizeSelect.id,
					interactiveArguments
				);
				if (markerSizeSaved) {
					markerSizeSelect.value = markerSizeSaved;
				}

				markerSizeSelect.addEventListener('change', logFormFieldValues);
				markerSizeCol1.appendChild(markerSizeLabel);
				markerSizeCol2.appendChild(markerSizeSelect);
				markerSizeRow.append(markerSizeCol1, markerSizeCol2);
				newDiv.append(markerSizeRow);

				//Add checkboxes for error bars, standard deviation, mean, and percentiles
				const overlayFeatures = [
					'RemoveLine',
					'Legend',
					'ConnectGaps',
					'Mean',
					'StdDev',
					'ErrorBars',
					'Percentiles',
				];
				const overlayFeatureNames = [
					'Scatter Mode (Remove Line)',
					'Add Line to Legend',
					'Connect Missing Data Gaps',
					'Mean Line',
					'+-1 Std Dev Lines ',
					'Error Bars',
					'90th & 10th Percentile Lines',
				];
				for (let i = 0; i < overlayFeatures.length; i++) {
					const feature = overlayFeatures[i];
					const featureName = overlayFeatureNames[i];

					const fieldRow = document.createElement('div');
					fieldRow.classList.add('row', 'fieldPadding');
					if (fieldLabelNumber % 2 !== 0) {
						fieldRow.classList.add('row', 'fieldBackgroundColor');
					}

					const fieldLabelColumn = document.createElement('div');
					fieldLabelColumn.classList.add('col-3');
					const fieldInputColumn = document.createElement('div');
					fieldInputColumn.classList.add('col');

					const label = document.createElement('label');
					label.for = fieldLabel[0] + feature;
					label.innerHTML = `${featureName}`;
					const checkbox = document.createElement('input');
					checkbox.type = 'checkbox';
					checkbox.id = fieldLabel[0] + feature;
					checkbox.name = 'plotFields';

					if (feature === 'Percentiles') {
						label.style.marginBottom = '15px';
					}

					const savedFieldValue = fillFormFieldValues(
						checkbox.id,
						interactiveArguments
					);
					checkbox.value = savedFieldValue === 'on' ? 'on' : '';
					checkbox.checked = savedFieldValue === 'on';

					fieldLabelColumn.appendChild(label);
					fieldInputColumn.appendChild(checkbox);
					fieldRow.append(fieldLabelColumn, fieldInputColumn);
					newDiv.append(fieldRow);

					// === Add dropdowns for feature-specific data ===
					if (['Mean', 'ErrorBars', 'StdDev'].includes(feature)) {
						const dropdownContainer = document.createElement('div');
						dropdownContainer.classList.add('row', 'fieldPadding');
						if (fieldLabelNumber % 2 !== 0) {
							dropdownContainer.classList.add(
								'row',
								'fieldBackgroundColor'
							);
						}

						const dropdownLabelCol = document.createElement('div');
						dropdownLabelCol.classList.add('col-3');
						const dropdownInputCol = document.createElement('div');
						dropdownInputCol.classList.add('col');

						//---------------------------------------------------------------- START FUNCTIONS

						function createDropdown(labelText, selectId) {
							const fieldLabelEl =
								document.createElement('label');
							fieldLabelEl.innerHTML = labelText;
							fieldLabelEl.htmlFor = selectId;
							const select = document.createElement('select');
							select.id = selectId;
							select.name = 'plotFields';

							if (
								feature === 'Mean' ||
								feature === 'ErrorBars' ||
								feature === 'StdDev'
							) {
								const autoOpt =
									document.createElement('option');

								if (feature !== 'ErrorBars') {
									autoOpt.value = 'auto';
									autoOpt.innerHTML =
										'Auto Calculate Based on Line Column Selection';
									select.appendChild(autoOpt);
								}
								if (feature === 'ErrorBars') {
									autoOpt.value = 'auto';
									autoOpt.innerHTML = 'Example Error Bars';
									select.appendChild(autoOpt);
								}

								for (const col of Object.values(jsonColumns)) {
									const opt =
										document.createElement('option');
									opt.value = col;
									opt.innerHTML = col;
									select.appendChild(opt);
								}

								const saved = fillFormFieldValues(
									select.id,
									interactiveArguments
								);
								if (saved) {
									select.value = saved;
								}

								select.addEventListener(
									'change',
									logFormFieldValues
								);
								return { label: fieldLabelEl, select };
							}
						}

						function createColorfield(labelText, inputId) {
							const fieldLabelEl =
								document.createElement('label');
							fieldLabelEl.textContent = labelText;
							fieldLabelEl.htmlFor = inputId; // Link label to input

							const input = document.createElement('input'); // Correct element
							input.type = 'color';
							input.id = inputId;
							input.name = 'plotFields';

							const saved = fillFormFieldValues(
								input.id,
								interactiveArguments
							);
							if (saved) {
								input.value = saved;
							}

							input.addEventListener(
								'change',
								logFormFieldValues
							);
							return { label: fieldLabelEl, input };
						}

						//---------------------------------------------------------------- END FUNCTIONS

						const controls = [];

						// Add features for Mean
						if (feature === 'Mean') {
							const { label: fieldLabelEl, select } =
								createDropdown(
									'Mean Source Column',
									fieldLabel[0] + feature + 'Field'
								);
							controls.push(fieldLabelEl, select);
						}

						// Choose symmetric or separate upper/lower error columns.
						if (feature === 'ErrorBars') {
							const typeLabel = document.createElement('label');
							const typeSelect = document.createElement('select');
							typeSelect.id = fieldLabel[0] + 'ErrorBarsType';
							typeSelect.name = 'plotFields';
							typeLabel.htmlFor = typeSelect.id;
							typeLabel.textContent = 'Error Bar Type';
							for (const type of ['symmetric', 'asymmetric']) {
								const option = document.createElement('option');
								option.value = type;
								option.textContent =
									type.charAt(0).toUpperCase() +
									type.slice(1);
								typeSelect.appendChild(option);
							}
							typeSelect.value =
								fillFormFieldValues(
									typeSelect.id,
									interactiveArguments
								) === 'asymmetric'
									? 'asymmetric'
									: 'symmetric';
							controls.push(
								typeLabel,
								document.createElement('br'),
								typeSelect
							);

							const columnFields = [
								[
									'Error Bars Input Column Values',
									'InputValues',
									false,
								],
								[
									'Upper Error Bars Input Column Values',
									'UpperInputValues',
									true,
								],
								[
									'Lower Error Bars Input Column Values',
									'LowerInputValues',
									true,
								],
							].map(([text, suffix, asymmetric]) => {
								const container = document.createElement('div');
								const { label: dropdownLabel, select } =
									createDropdown(
										text,
										fieldLabel[0] + feature + suffix
									);
								container.append(
									dropdownLabel,
									document.createElement('br'),
									select
								);
								controls.push(container);
								return { container, asymmetric };
							});
							const updateErrorFields = () => {
								columnFields.forEach(
									({ container, asymmetric }) => {
										container.style.display =
											asymmetric ===
											(typeSelect.value === 'asymmetric')
												? 'block'
												: 'none';
									}
								);
							};
							updateErrorFields();
							typeSelect.addEventListener('change', () => {
								updateErrorFields();
								logFormFieldValues();
							});
							const { label: fieldLabelEl, input } =
								createColorfield(
									'Color',
									fieldLabel[0] + feature + 'Color'
								);
							controls.push(
								fieldLabelEl,
								document.createElement('br'),
								input
							);
						}

						// Add features for ErrorBars
						if (feature === 'StdDev') {
							const { label: labelValues, select: selectValues } =
								createDropdown(
									`${featureName} Input Column Values`,
									fieldLabel[0] + feature + 'InputValues'
								);
							const { label: labelColor, input: ColorValue } =
								createColorfield(
									`Color`,
									fieldLabel[0] + feature + 'Color'
								);
							controls.push(
								labelValues,
								document.createElement('br'),
								selectValues,
								document.createElement('br'),
								labelColor,
								document.createElement('br'),
								ColorValue
							);
						}

						// Initially hide the dropdown container becasue the box hasnt been checked
						dropdownContainer.style.display = checkbox.checked
							? 'flex'
							: 'none';

						controls.forEach((control) =>
							dropdownInputCol.appendChild(control)
						);
						dropdownContainer.append(
							dropdownLabelCol,
							dropdownInputCol
						);
						newDiv.append(dropdownContainer);

						// Toggle visibility dynamically
						checkbox.addEventListener('change', function () {
							checkbox.value = checkbox.checked ? 'on' : '';
							dropdownContainer.style.display = checkbox.checked
								? 'flex'
								: 'none';
							logFormFieldValues();
						});
					} else {
						checkbox.addEventListener('change', function () {
							checkbox.value = checkbox.checked ? 'on' : '';
							logFormFieldValues();
						});
					}
				}
			}

			const targetElement = document.getElementById('graphGUI');
			targetElement.appendChild(newDiv);
		});
	}
}
// Bridge for classic scripts until they are modularized.
window.plotlyLineParameterFields = plotlyLineParameterFields;

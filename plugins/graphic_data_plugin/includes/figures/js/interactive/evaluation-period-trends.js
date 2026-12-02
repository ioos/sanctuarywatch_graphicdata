export const EVALUATION_PERIOD_TREND_POSITION = {
	key: 'EvaluationPeriodTrendPosition',
	label: 'Position',
	choices: [
		{ value: 'below', label: 'Below the graph' },
		{ value: 'above', label: 'Above the graph (legend below)' },
	],
};

export const EVALUATION_PERIOD_INDICATORS = [
	{
		key: 'EvaluationPeriodPercentileStatus',
		label: 'Percentile Status',
		choices: [
			{ value: 'above', icon: new URL('../../graphics/percentile-above.svg', import.meta.url).href, label: 'Above the 90th percentile', display: 'Above 90th', description: "The evaluation-period average is above the series 90th percentile." },
			{ value: 'within', icon: new URL('../../graphics/percentile-within.svg', import.meta.url).href, label: 'Within the 10th–90th percentile range', display: 'Within 10th & 90th', description: "The evaluation-period average is within the series 10th–90th percentile range." },
			{ value: 'below', icon: new URL('../../graphics/percentile-below.svg', import.meta.url).href, label: 'Below the 10th percentile', display: 'Below 10th', description: "The evaluation-period average is below the series 10th percentile." },
		],
	},
	{
		key: 'EvaluationPeriodSlope',
		label: 'Slope',
		choices: [
			{ value: 'up', icon: new URL('../../graphics/trend-increasing.svg', import.meta.url).href, label: 'Increase greater than 1 S.D.', display: 'Increasing', threshold: '', description: 'The evaluation period trend is an increase greater than one standard deviation.' },
			{ value: 'flat', icon: new URL('../../graphics/trend-flat.svg', import.meta.url).href, label: 'Within ±1 S.D.', display: 'No clear trend', description: 'The evaluation period trend is within plus or minus one standard deviation.' },
			{ value: 'down', icon: new URL('../../graphics/trend-decreasing.svg', import.meta.url).href, label: 'Decrease greater than 1 S.D.', display: 'Decreasing', threshold: '', description: 'The evaluation period trend is a decrease greater than one standard deviation.' },
		],
	},
];

const DEFAULT_FILL_TRANSPARENCY = 91.8;
export const EVALUATION_PERIOD_FILL_TRANSPARENCY = 'EvaluationPeriodFillTransparency';

function fillTransparency(value) {
	if (value == null || String(value).trim() === '') return DEFAULT_FILL_TRANSPARENCY;
	const percent = Number(value);
	return Number.isFinite(percent) ? Math.min(100, Math.max(0, percent)) : DEFAULT_FILL_TRANSPARENCY;
}

export function createEvaluationPeriodTransparencyField(doc, savedValue, onChange) {
	const label = doc.createElement('label');
	label.htmlFor = EVALUATION_PERIOD_FILL_TRANSPARENCY;
	label.textContent = 'Fill Transparency (%)';

	const input = doc.createElement('input');
	input.type = 'number';
	input.id = EVALUATION_PERIOD_FILL_TRANSPARENCY;
	input.name = 'plotFields';
	input.min = '0';
	input.max = '100';
	input.step = 'any';
	input.value = fillTransparency(savedValue);
	input.addEventListener('change', () => {
		input.value = fillTransparency(input.value);
		onChange();
	});

	return { label, input };
}

export function evaluationPeriodColors(settings) {
	const savedColor = settings.EvaluationPeriodFillColor;
	const accent = /^#(?:[\da-f]{3}|[\da-f]{6})$/i.test(savedColor) ? savedColor : '#999';
	const hex = accent.length === 4 ? accent.replace(/[\da-f]/gi, (digit) => digit.repeat(2)) : accent;
	const transparency = fillTransparency(settings[EVALUATION_PERIOD_FILL_TRANSPARENCY]);
	const alpha = Math.round((100 - transparency) * 255 / 100).toString(16).padStart(2, '0');
	return { accent, tint: hex + alpha };
}

function formatPeriodDate(value) {
	const date = new Date(value + 'T00:00:00Z');
	return Number.isNaN(date.getTime())
		? value
		: new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeZone: 'UTC' }).format(date);
}

export function createEvaluationPeriodTrends(doc, settings, chartId) {
	if (typeof settings === 'string') {
		try {
			settings = Object.fromEntries(JSON.parse(settings));
		} catch {
			return null;
		}
	}
	if (
		settings?.graphType !== 'Plotly line graph (time series)' ||
		settings.EvaluationPeriod !== 'on' ||
		!settings.EvaluationPeriodStartDate ||
		!settings.EvaluationPeriodEndDate
	) return null;

	const selected = EVALUATION_PERIOD_INDICATORS.map(({ key, label, choices }) => ({
		key, label, choice: choices.find(({ value }) => value === settings[key]),
	})).filter(({ choice }) => choice);
	if (!selected.length) return null;

	const section = doc.createElement('section');
	section.className = 'gd-evaluation-trends';
	section.dataset.position = settings[EVALUATION_PERIOD_TREND_POSITION.key] === 'above' ? 'above' : 'below';
	const { tint } = evaluationPeriodColors(settings);
	section.style.setProperty('--gd-period-tint', tint);
	const style = doc.createElement('style');
	style.textContent = `
		.gd-evaluation-trends { margin: 1rem; padding: .75rem 1rem; background: var(--gd-period-tint); border-radius: 4px; container: gd-period / inline-size; }
		.gd-evaluation-trends[data-position="above"] { margin: 0; }
		.js-plotly-plot.gd-plot-with-period-trends .modebar-container {
			top: 0 !important; margin-top: 0 !important;
		}
		.js-plotly-plot.gd-plot-with-period-trends .modebar { top: 2px !important; }
		.gd-evaluation-trends .gd-period-layout {
			display: grid; grid-template-columns: minmax(0, 2fr) repeat(var(--gd-period-indicators), minmax(0, 1fr));
			align-items: start; gap: .75rem 2rem;
		}
		.gd-evaluation-trends .gd-period-layout:where(:has(> :nth-child(3))) {
			grid-template-columns: minmax(0, 1.625fr) minmax(0, 1.25fr) minmax(0, 1.125fr);
		}
		@container gd-period (max-width: 36rem) {
			.gd-evaluation-trends .gd-period-layout { grid-template-columns: repeat(var(--gd-period-indicators), minmax(0, 1fr)); }
			.gd-evaluation-trends .gd-period-heading { grid-column: 1 / -1; }
		}
		@container gd-period (max-width: 20rem) {
			.gd-evaluation-trends .gd-period-layout { grid-template-columns: minmax(0, 1fr); }
		}
		.gd-evaluation-trends .gd-period-title { position: relative; font-weight: 500; }
		.gd-evaluation-trends .gd-period-title-end { display: inline-flex; align-items: center; gap: .25rem; }
		.gd-evaluation-trends .gd-period-info summary {
			display: grid; place-items: center; width: 1.5rem; height: 1.5rem; list-style: none; cursor: pointer;
		}
		.gd-evaluation-trends .gd-period-info summary::-webkit-details-marker { display: none; }
		.gd-evaluation-trends .gd-period-info-icon {
			display: grid; place-items: center; width: 1rem; height: 1rem; box-sizing: border-box;
			border: 1px solid currentColor; border-radius: 50%; font-size: .75rem; font-weight: 600; line-height: 1;
		}
		.gd-evaluation-trends .gd-period-info-copy {
			position: absolute; z-index: 10; inset-block-start: 100%; inset-inline-start: 0;
			width: min(20rem, 100%); box-sizing: border-box; margin: 0; padding: .65rem .75rem;
			border: 1px solid currentColor; border-radius: 4px; background: Canvas; color: CanvasText; font-size: .875rem; font-weight: 400;
		}
		.gd-evaluation-trends .gd-period-info-copy p { margin: 0; }
		.gd-evaluation-trends .gd-period-info-copy p + p { margin-block-start: .5rem; }
		.gd-evaluation-trends .gd-period-title, .gd-evaluation-trends .gd-period-label { font-size: 1rem; }
		.gd-evaluation-trends small { font-size: .75rem; }
		.gd-evaluation-trends .gd-period-readout {
			position: relative; max-width: 100%; display: grid; grid-template-columns: 2rem minmax(0, max-content);
			justify-content: center; align-items: start; text-align: left; gap: .25rem .5rem; min-height: 44px;
		}
		@container gd-period (max-width: 36rem) {
			.gd-evaluation-trends .gd-period-layout { text-align: left; }
			.gd-evaluation-trends .gd-period-readout { justify-content: start; }
		}
		.gd-evaluation-trends .gd-period-label, .gd-evaluation-trends .gd-period-readout small { display: block; }
		.gd-evaluation-trends .gd-period-label .gd-period-info-icon { display: inline-grid; margin-inline-start: .25rem; vertical-align: middle; }
		.gd-evaluation-trends .gd-period-icon { display: grid; align-self: center; place-items: center; height: 2rem; font-size: 1.75rem; line-height: 1; font-weight: 700; }
		.gd-evaluation-trends .gd-period-icon img { display: block; width: 100%; height: 100%; }
		.gd-evaluation-trends .gd-period-explanation {
			visibility: hidden; position: absolute; z-index: 2; inset-block-start: 100%; inset-inline: 0; pointer-events: none;
			margin: 0; padding: .35rem .55rem; border: 1px solid currentColor; border-radius: 4px;
			background: Canvas; color: CanvasText; font-size: .9em;
		}
		.gd-evaluation-trends .gd-period-explanation p { margin: 0; }
		.gd-evaluation-trends .gd-period-explanation p + p { margin-block-start: .5rem; }
		.gd-evaluation-trends .gd-period-readout:focus-visible .gd-period-explanation { visibility: visible; }
		@media (hover: hover) {
			.gd-evaluation-trends .gd-period-readout:hover .gd-period-explanation { visibility: visible; }
		}
	`;

	const heading = doc.createElement('div');
	heading.id = chartId + '-period-trends';
	heading.className = 'gd-period-title';
	heading.setAttribute('role', 'heading');
	heading.setAttribute('aria-level', '3');
	const periodTitle = String(settings.EvaluationPeriodText ?? '').trim();
	const titleStart = periodTitle ? periodTitle + ' Status and' : 'Status and';
	heading.setAttribute('aria-label', titleStart + ' Trends');
	section.setAttribute('aria-labelledby', heading.id);
	const dates = doc.createElement('small');
	dates.textContent = [settings.EvaluationPeriodStartDate, settings.EvaluationPeriodEndDate]
		.map(formatPeriodDate).join(' – ');
	const layout = doc.createElement('div');
	layout.className = 'gd-period-layout';
	layout.style.setProperty('--gd-period-indicators', String(selected.length));
	const headingGroup = doc.createElement('div');
	headingGroup.className = 'gd-period-heading';
	const titleEnd = doc.createElement('div');
	titleEnd.className = 'gd-period-title-end';
	const info = doc.createElement('details');
	info.className = 'gd-period-info';
	const infoToggle = doc.createElement('summary');
	infoToggle.setAttribute('aria-label', 'About Status and Trends');
	const infoIcon = doc.createElement('span');
	infoIcon.className = 'gd-period-info-icon';
	infoIcon.setAttribute('aria-hidden', 'true');
	infoIcon.textContent = 'i';
	infoToggle.append(infoIcon);
	const infoCopy = doc.createElement('div');
	infoCopy.className = 'gd-period-info-copy';
	const chartExplanation = doc.createElement('p');
	chartExplanation.textContent = 'The time-series chart shows how each series changes over the period of measurement. When shown, horizontal reference lines mark the median (middle value) and the 10th and 90th percentiles, calculated across the full measurement period.';
	infoCopy.append(chartExplanation);
	for (const [label, description] of [
		['Percentile Status', ' compares the evaluation-period average with the series 10th and 90th percentile thresholds.'],
		['Slope', ' shows whether the indicator increased, decreased, or had no clear trend during the evaluation period.'],
	]) {
		const explanation = doc.createElement('p');
		const name = doc.createElement('strong');
		name.textContent = label;
		explanation.append(name, description);
		infoCopy.append(explanation);
	}
	info.append(infoToggle, infoCopy);
	titleEnd.append('Trends', info);
	heading.append(titleStart + ' ', titleEnd);
	headingGroup.append(heading, dates);
	layout.append(headingGroup);

	for (const { key, label, choice } of selected) {
		const readout = doc.createElement('div');
		readout.className = 'gd-period-readout';
		readout.tabIndex = 0;
		const icon = doc.createElement('span');
		icon.className = 'gd-period-icon';
		icon.setAttribute('aria-hidden', 'true');
		const image = doc.createElement('img');
		image.src = choice.icon;
		image.alt = '';
		image.width = 32;
		image.height = 32;
		icon.append(image);

		const text = doc.createElement('span');
		const caption = doc.createElement('span');
		caption.className = 'gd-period-label';
		const indicatorInfoIcon = doc.createElement('span');
		indicatorInfoIcon.className = 'gd-period-info-icon';
		indicatorInfoIcon.setAttribute('aria-hidden', 'true');
		indicatorInfoIcon.textContent = 'i';
		caption.append(label, indicatorInfoIcon);
		const value = doc.createElement('small');
		value.textContent = choice.display;
		text.append(caption, value);
		if (choice.threshold) {
			const threshold = doc.createElement('small');
			threshold.textContent = choice.threshold;
			text.append(threshold);
		}
		const explanation = doc.createElement('div');
		explanation.className = 'gd-period-explanation';
		explanation.id = chartId + '-' + key;
		const description = doc.createElement('p');
		description.textContent = choice.description;
		explanation.append(description);
		if (key === 'EvaluationPeriodPercentileStatus') {
			const definition = doc.createElement('p');
			definition.textContent = "A percentile is a value that shows how a result compares with others in a group: the 90th percentile means the result is higher than about 90% of the group's results.";
			explanation.append(definition);
		}
		explanation.setAttribute('role', 'tooltip');
		readout.setAttribute('aria-describedby', explanation.id);
		readout.append(icon, text, explanation);
		layout.append(readout);
	}
	section.append(style, layout);
	enableEvaluationPeriodInfoDismissal(section);
	return section;
}

export function enableEvaluationPeriodInfoDismissal(trends) {
	const info = trends?.querySelector('.gd-period-info');
	if (!info) return;

	const doc = info.ownerDocument;
	let openedByHover = false;
	const close = () => {
		openedByHover = false;
		info.open = false;
	};
	const closeOnOutsideClick = (event) => {
		if (!info.contains(event.target)) close();
	};
	const closeOnEscape = (event) => {
		if (event.key !== 'Escape' || !info.open || !info.isConnected) return;
		event.preventDefault();
		event.stopPropagation();
		close();
	};

	info.addEventListener('pointerenter', (event) => {
		if (event.pointerType !== 'mouse' || info.open) return;
		openedByHover = true;
		info.open = true;
	});
	info.addEventListener('pointerleave', (event) => {
		if (event.pointerType === 'mouse' && openedByHover) close();
	});
	info.querySelector('summary').addEventListener('click', (event) => {
		if (!openedByHover) return;
		openedByHover = false;
		event.preventDefault();
	});

	info.addEventListener('toggle', () => {
		if (info.open && info.isConnected) {
			doc.addEventListener('click', closeOnOutsideClick, true);
			doc.addEventListener('keydown', closeOnEscape, true);
		} else {
			doc.removeEventListener('click', closeOnOutsideClick, true);
			doc.removeEventListener('keydown', closeOnEscape, true);
		}
	});
}

/** Keep the chart and its summary in one column even inside a flex-row figure target. */
export function mountEvaluationPeriodTrends(plot, trends) {
	const stack = plot.ownerDocument.createElement('div');
	plot.classList.add('gd-plot-with-period-trends');
	stack.className = 'gd-evaluation-period-stack';
	stack.style.cssText = 'position:relative;display:grid;grid-template-columns:minmax(0,1fr);width:100%;min-width:0;flex:0 0 100%;gap:.5rem';
	plot.before(stack);
	if (trends.dataset.position === 'above') {
		stack.append(trends, plot);
	} else {
		stack.append(plot, trends);
	}
}

/** Position the legend with room for the modebar and preserve the plotting area. */
export function placeEvaluationPeriodTrends(plot, trends, plotly) {
	if (!trends) return;

	const legendBelow = trends.dataset.position === 'above';
	const view = plot.ownerDocument.defaultView;
	const originalTopMargin = plot.layout?.margin?.t ?? 60;
	const originalBottomMargin = plot.layout?.margin?.b ?? 60;
	const legendGap = 10;
	const modebarSpace = 36;
	const legendAnchor = legendBelow ? 'bottom' : 'top';
	let baseHeight;
	let expandedHeight;
	let inlineHeight = plot.style.height;
	let frame;
	let updating = false;

	const schedule = () => {
		if (!frame) frame = view.requestAnimationFrame(update);
	};
	const update = () => {
		frame = undefined;
		const chartWidth = plot.clientWidth;
		if (!plot.isConnected || !chartWidth || !plot.clientHeight || updating) return;

		// The block can set a new chart height after Plotly finishes rendering.
		const layoutHeight = plot.layout?.height;
		if (Number.isFinite(layoutHeight) && layoutHeight !== expandedHeight) {
			baseHeight = layoutHeight;
		}
		if (plot.style.height !== inlineHeight) {
			inlineHeight = plot.style.height;
			if (inlineHeight.endsWith('px')) baseHeight = parseFloat(inlineHeight);
		}
		baseHeight ??= plot.clientHeight;

		const legendBox = plot.querySelector('.legend .bg');
		const legendHeight = Math.ceil(legendBox?.getBBox().height ?? 0);
		const topMargin = !legendBelow && legendHeight
			? Math.max(originalTopMargin, modebarSpace + legendHeight + legendGap)
			: originalTopMargin;
		const bottomMargin = originalBottomMargin + (legendBelow && legendHeight ? legendHeight + 2 * legendGap : 0);
		const chartHeight = Math.ceil(baseHeight + (topMargin - originalTopMargin) + (bottomMargin - originalBottomMargin));
		const legendY = legendBelow ? legendGap / chartHeight : 1 - modebarSpace / chartHeight;
		plot.style.minHeight = chartHeight + 'px';

		const legend = plot.layout?.legend;
		if (
			plot.layout?.width === chartWidth &&
			layoutHeight === chartHeight &&
			plot.layout?.margin?.t === topMargin && plot.layout?.margin?.b === bottomMargin &&
			legend?.yref === 'container' && legend.yanchor === legendAnchor && legend.y === legendY
		) {
			return;
		}

		updating = true;
		expandedHeight = chartHeight;
		Promise.resolve(plotly.relayout(plot, {
			width: chartWidth,
			height: chartHeight,
			'margin.t': topMargin,
			'margin.b': bottomMargin,
			'legend.yref': 'container',
			'legend.yanchor': legendAnchor,
			'legend.y': legendY,
		})).then(() => {
			updating = false;
			schedule();
		}).catch((error) => {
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
			if (plot.isConnected) schedule();
			else observer.disconnect();
		});
		observer.observe(plot);
	}
	schedule();
}

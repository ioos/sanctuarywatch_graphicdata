/* global gdSiteAnalytics */
(() => {
	'use strict';
	const config = gdSiteAnalytics;
	const $ = (selector, root = document) => root.querySelector(selector);
	const form = $('#gd-filters');
	if (!form) {
		return;
	}
	const state = {
		results: {},
		failures: {},
		pages: {},
		start: '',
		end: '',
		busy: false,
	};
	const number = new Intl.NumberFormat();
	const sectionNames = {
		scenes: 'Scene usage',
		figures: 'Figure usage',
		interactions: 'Content interactions',
	};
	const el = (name, text, className) => {
		const node = document.createElement(name);
		if (text !== undefined) {
			node.textContent = text;
		}
		if (className) {
			node.className = className;
		}
		return node;
	};
	async function request(action, values = {}) {
		const controller = new AbortController();
		// The timer must start before the request it limits.
		// eslint-disable-next-line @wordpress/no-unused-vars-before-return
		const timeout = setTimeout(() => controller.abort(), 90000);
		try {
			const response = await fetch(config.ajaxUrl, {
				method: 'POST',
				credentials: 'same-origin',
				signal: controller.signal,
				body: new URLSearchParams({
					action,
					nonce: config.nonce,
					...values,
				}),
			});
			const body = await response.json();
			if (!response.ok || !body.success) {
				throw new Error(
					body.data?.message ||
						'Request failed. Reload this page to renew your session and try again.'
				);
			}
			return body.data;
		} catch (error) {
			if (error.name === 'AbortError') {
				throw new Error(
					'The report took too long. Try a shorter date range.'
				);
			}
			if (error instanceof SyntaxError) {
				throw new Error(
					'The server returned an unexpected response. Reload and check your WordPress session.'
				);
			}
			throw error;
		} finally {
			clearTimeout(timeout);
		}
	}
	$('#gd-test').addEventListener('click', async () => {
		const button = $('#gd-test');
		const result = $('#gd-test-result');
		button.disabled = true;
		result.textContent = 'Checking property access and custom dimensions…';
		try {
			result.textContent = (await request('gd_analytics_test')).message;
		} catch (error) {
			result.textContent = error.message;
		} finally {
			button.disabled = false;
		}
	});
	function filtered(rows) {
		const instance = $('#gd-instance').value;
		return instance === 'all'
			? rows
			: rows.filter((row) => String(row.instance) === instance);
	}
	function dateLabel(day) {
		return `${day.slice(0, 4)}-${day.slice(4, 6)}-${day.slice(6, 8)}`;
	}
	function svgElement(name, attributes, text) {
		const node = document.createElementNS(
			'http://www.w3.org/2000/svg',
			name
		);
		Object.entries(attributes).forEach(([key, value]) =>
			node.setAttribute(key, String(value))
		);
		if (text !== undefined) {
			node.textContent = text;
		}
		return node;
	}
	function trend(root, rows, label) {
		root.replaceChildren();
		const daily = new Map();
		for (const row of rows) {
			daily.set(
				dateLabel(row.label),
				(daily.get(dateLabel(row.label)) || 0) + row.count
			);
		}
		const days = [];
		const day = new Date(`${state.start}T00:00:00Z`);
		const end = new Date(`${state.end}T00:00:00Z`);
		while (day <= end) {
			const key = day.toISOString().slice(0, 10);
			days.push([key, daily.get(key) || 0]);
			day.setUTCDate(day.getUTCDate() + 1);
		}
		if (!days.length) {
			return;
		}
		const width = 1000,
			height = 250,
			left = 65,
			right = 20,
			top = 20,
			bottom = 40;
		const max = Math.max(1, ...days.map(([, value]) => value));
		const x = (i) =>
			left + (i * (width - left - right)) / Math.max(1, days.length - 1);
		const y = (value) =>
			height - bottom - (value * (height - top - bottom)) / max;
		const svg = svgElement('svg', {
			viewBox: `0 0 ${width} ${height}`,
			role: 'img',
			'aria-label': `${label}: daily event counts from ${state.start} to ${state.end}`,
		});
		svg.append(svgElement('title', {}, `${label}: daily activity`));
		for (const value of [0, max / 2, max]) {
			svg.append(
				svgElement('line', {
					x1: left,
					x2: width - right,
					y1: y(value),
					y2: y(value),
					class: 'gd-grid',
				})
			);
			svg.append(
				svgElement(
					'text',
					{ x: left - 10, y: y(value) + 4, 'text-anchor': 'end' },
					number.format(Math.round(value))
				)
			);
		}
		svg.append(
			svgElement('polyline', {
				points: days
					.map(([, value], i) => `${x(i)},${y(value)}`)
					.join(' '),
				class: 'gd-line',
			})
		);
		for (const [i, [date, value]] of days.entries()) {
			const point = svgElement('circle', {
				cx: x(i),
				cy: y(value),
				r: days.length > 90 ? 2 : 3,
				fill: '#2271b1',
			});
			point.append(
				svgElement(
					'title',
					{},
					`${date}: ${number.format(value)} events`
				)
			);
			svg.append(point);
		}
		svg.append(
			svgElement('text', { x: left, y: height - 10 }, state.start)
		);
		svg.append(
			svgElement(
				'text',
				{ x: width - right, y: height - 10, 'text-anchor': 'end' },
				state.end
			)
		);
		root.append(svg);
		const details = el('details');
		details.append(el('summary', 'View daily counts'));
		const table = el('table', undefined, 'widefat striped');
		const head = el('thead'),
			tr = el('tr');
		for (const text of ['Date', 'Events']) {
			const th = el('th', text);
			th.scope = 'col';
			tr.append(th);
		}
		head.append(tr);
		table.append(head);
		const body = el('tbody');
		for (const [date, value] of days) {
			const row = el('tr');
			row.append(el('td', date), el('td', number.format(value)));
			body.append(row);
		}
		table.append(body);
		details.append(table);
		root.append(details);
	}
	function bars(root, rows) {
		root.replaceChildren();
		const totals = new Map();
		for (const row of rows) {
			const key = `${row.type}:${row.id}`;
			const record = totals.get(key) || {
				title: row.title,
				id: row.id,
				type: row.type,
				count: 0,
			};
			record.count += row.count;
			totals.set(key, record);
		}
		const top = [...totals.values()]
			.sort((a, b) => b.count - a.count)
			.slice(0, 10);
		const max = Math.max(1, ...top.map((row) => row.count));
		for (const row of top) {
			const line = el('div', undefined, 'gd-bar-row');
			line.append(
				el(
					'span',
					`${row.title} · ${row.type} #${row.id}`,
					'gd-bar-label'
				)
			);
			const track = el('div', undefined, 'gd-bar-track');
			track.setAttribute('aria-hidden', 'true');
			const fill = el('div', undefined, 'gd-bar-fill');
			fill.style.width = `${(100 * row.count) / max}%`;
			track.append(fill);
			line.append(
				track,
				el('span', number.format(row.count), 'gd-bar-count')
			);
			root.append(line);
		}
		if (!top.length) {
			root.append(
				el('p', 'No matching events for this selection.', 'gd-empty')
			);
		}
	}
	function renderSection(section) {
		const root = $(`#gd-${section}`);
		const keys = Object.keys(config.groups).filter(
			(key) => config.groups[key].section === section
		);
		const complete = keys.filter(
			(key) => state.results[key]?.details && state.results[key]?.series
		);
		const rows = filtered(
			complete.flatMap((key) => state.results[key].details.rows)
		).sort((a, b) => b.count - a.count || a.title.localeCompare(b.title));
		const series = filtered(
			complete.flatMap((key) => state.results[key].series.rows)
		);
		const partial = complete.length !== keys.length;
		const total = rows.reduce((sum, row) => sum + row.count, 0);
		$('.gd-total', root).textContent = complete.length
			? `${number.format(total)} events${partial ? ' (partial)' : ''}`
			: 'Unavailable';
		const unmapped = rows
			.filter((row) => !row.instance)
			.reduce((sum, row) => sum + row.count, 0);
		const seriesTotal = series.reduce((sum, row) => sum + row.count, 0);
		$('.gd-report-note', root).textContent = [
			section === 'interactions'
				? 'Includes modal opens, tab loads, and tracked link clicks.'
				: 'Counts recorded load events, including repeat views.',
			partial
				? 'Some event groups could not be loaded; this is not a complete total.'
				: '',
			unmapped
				? `${number.format(unmapped)} events have no current instance mapping.`
				: '',
			complete.length && seriesTotal !== total
				? 'Daily and period totals differ. Google processing or privacy thresholds may affect these reports.'
				: '',
		]
			.filter(Boolean)
			.join(' ');
		trend($('.gd-chart', root), series, sectionNames[section]);
		$('.gd-chart', root).hidden = !complete.length;
		bars($('.gd-bars', root), rows);
		const body = $('.gd-table-wrap tbody', root);
		body.replaceChildren();
		const pages = Math.max(1, Math.ceil(rows.length / 25));
		const page = Math.min(state.pages[section] || 0, pages - 1);
		state.pages[section] = page;
		for (const row of rows.slice(page * 25, (page + 1) * 25)) {
			const tr = el('tr'),
				title = el('td');
			if (row.url) {
				const link = el('a', row.title);
				link.href = row.url;
				title.append(link);
			} else {
				title.textContent = row.title;
			}
			title.append(el('div', `${row.type} #${row.id}`, 'description'));
			tr.append(
				title,
				el('td', row.instanceTitle),
				el('td', row.label),
				el('td', number.format(row.count)),
				el('td', number.format(row.users))
			);
			body.append(tr);
		}
		if (!rows.length) {
			const tr = el('tr'),
				td = el(
					'td',
					complete.length
						? 'No matching events.'
						: 'Resolve the connection or dimension errors above, then retry.'
				);
			td.colSpan = 5;
			tr.append(td);
			body.append(tr);
		}
		$('.gd-page', root).textContent =
			`Page ${page + 1} of ${pages} · ${number.format(rows.length)} rows`;
		$('.gd-prev', root).disabled = page === 0;
		$('.gd-next', root).disabled = page + 1 >= pages;
	}
	function render() {
		Object.keys(sectionNames).forEach(renderSection);
	}
	$('#gd-instance').addEventListener('change', () => {
		state.pages = {};
		if (state.start) {
			render();
		}
	});
	for (const section of Object.keys(sectionNames)) {
		$('.gd-prev', $(`#gd-${section}`)).addEventListener('click', () => {
			state.pages[section]--;
			renderSection(section);
		});
		$('.gd-next', $(`#gd-${section}`)).addEventListener('click', () => {
			state.pages[section]++;
			renderSection(section);
		});
	}
	form.addEventListener('submit', async (event) => {
		event.preventDefault();
		if (state.busy) {
			return;
		}
		if (!config.configured) {
			$('#gd-status').textContent =
				'Save your property and service-account connection first.';
			return;
		}
		const start = $('#gd-start').value,
			end = $('#gd-end').value;
		if (
			!start ||
			!end ||
			start > end ||
			(new Date(end) - new Date(start)) / 86400000 > 365
		) {
			$('#gd-status').textContent =
				'Choose dates in order, spanning at most 366 days.';
			return;
		}
		Object.assign(state, {
			start,
			end,
			results: {},
			failures: {},
			pages: {},
			busy: true,
		});
		$('#gd-results').hidden = true;
		$('#gd-errors').replaceChildren();
		for (const selector of [
			'#gd-generate',
			'#gd-instance',
			'#gd-start',
			'#gd-end',
			'#gd-fresh',
		]) {
			$(selector).disabled = true;
		}
		const fresh = $('#gd-fresh').checked ? '1' : '';
		const warnings = new Set(),
			fetched = [],
			zones = new Set();
		const keys = Object.keys(config.groups);
		try {
			for (const [index, group] of keys.entries()) {
				const spec = config.groups[group];
				$('#gd-status').textContent =
					`Loading ${sectionNames[spec.section]} (${index + 1} of ${keys.length} event groups)…`;
				state.results[group] = {};
				try {
					for (const mode of ['details', 'series']) {
						const result = await request('gd_analytics_report', {
							group,
							mode,
							start,
							end,
							fresh,
						});
						state.results[group][mode] = result;
						(result.warnings || []).forEach((warning) =>
							warnings.add(warning)
						);
						if (result.fetched) {
							fetched.push(result.fetched);
						}
						if (result.timezone) {
							zones.add(result.timezone);
						}
					}
				} catch (error) {
					state.failures[group] = error.message;
					$('#gd-errors').append(
						el(
							'p',
							`${sectionNames[spec.section]} (${spec.type} events): ${error.message}`,
							'gd-error'
						)
					);
				}
			}
			warnings.forEach((warning) =>
				$('#gd-errors').append(el('p', warning, 'gd-warning'))
			);
			$('#gd-results').hidden = false;
			render();
			const date = fetched.sort()[0];
			$('#gd-status').textContent =
				`${Object.keys(state.failures).length ? 'Reports loaded with errors.' : 'Reports ready.'} Period: ${start} to ${end}. ${zones.size ? 'GA4 timezone: ' + [...zones].join(', ') + '. ' : ''}${date ? 'Oldest source response: ' + new Date(date).toLocaleString() + '. ' : ''}Responses are cached for one hour.`;
		} finally {
			state.busy = false;
			for (const selector of [
				'#gd-generate',
				'#gd-instance',
				'#gd-start',
				'#gd-end',
				'#gd-fresh',
			]) {
				$(selector).disabled = false;
			}
		}
	});
})();

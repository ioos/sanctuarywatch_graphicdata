/**
 * Graphic Data Site Checker admin module.
 *
 * Loaded on the "Site Checker" submenu page under `graphic-data-search`.
 * Drives the broken-link scan end-to-end:
 *
 *   1. Requests the full URL inventory from the server in a single call.
 *   2. Dedupes URLs and probes them in fixed-size batches, updating a
 *      `<progress>` bar between batches.
 *   3. Fans each per-URL result back out across every (post, field)
 *      occurrence and renders a report grouped by post.
 *
 * Communicates with the PHP class `Graphic_Data_Site_Checker` via
 * admin-ajax.php using the actions `graphic_data_gather_urls` and
 * `graphic_data_check_url_batch`, both guarded by the shared nonce injected
 * on `window.graphicDataSiteChecker`.
 *
 * @module @graphic-data/site-checker
 * @package
 */

import { downloadReport } from '@graphic-data/site-checker-downloads';

/**
 * Configuration injected by the PHP side (see `print_inline_data()` in
 * `class-graphic-data-site-checker.php`) before this module loads.
 *
 * @typedef {Object} SiteCheckerConfig
 * @property {string} ajaxUrl   Absolute URL of admin-ajax.php.
 * @property {string} nonce     Nonce for the `graphic_data_site_checker` action.
 * @property {number} batchSize URLs to check per AJAX batch request.
 * @property {string} siteName  Name of the site, for the downloads.
 * @property {string} siteUrl   Address of the site, for the downloads.
 */

/**
 * A single URL occurrence returned by the gather endpoint. If the same URL
 * appears in multiple fields or multiple posts, it produces multiple items
 * — one per (post, meta key) location — so the report can name every place
 * a broken URL is referenced.
 *
 * @typedef {Object} UrlItem
 * @property {number} post_id     WordPress post ID.
 * @property {string} post_title  Post title; may be empty for untitled drafts.
 * @property {string} post_type   Post type slug: instance, scene, modal, or figure.
 * @property {string} edit_link   Absolute URL to the post editor, or empty string.
 * @property {string} meta_key    Raw postmeta key the URL was pulled from.
 * @property {string} field_label Human-readable label for that meta key.
 * @property {string} url         Absolute URL to check.
 */

/**
 * Reachability result for a single URL, returned by the batch check endpoint
 * keyed by URL string.
 *
 * @typedef {Object} UrlCheckResult
 * @property {boolean} ok     True when the URL responded with a 2xx or 3xx.
 * @property {number}  status HTTP status code, or 0 on transport failure.
 * @property {string}  error  Error message when the request could not complete.
 */

/**
 * A {@link UrlItem} enriched with its check result — the record shape used
 * to render each row of the broken-links report.
 *
 * @typedef {Object} BrokenLinkRow
 * @property {number} post_id     ID of the post that contains the URL.
 * @property {string} post_title  Title of that post.
 * @property {string} post_type   Post type of that post.
 * @property {string} edit_link   Link to the post's edit screen.
 * @property {string} meta_key    Meta key of the field that holds the URL.
 * @property {string} field_label Human-readable label of that field.
 * @property {string} url         The URL that was checked.
 * @property {number} status      HTTP status code, or 0 on transport failure.
 * @property {string} error       Error message when the request could not complete.
 */

/**
 * A Media Library image, referenced from Graphic Data postmeta, whose
 * attachment has no alt text set. Returned by the `graphic_data_check_alt_text`
 * AJAX action.
 *
 * @typedef {Object} AltTextItem
 * @property {number} post_id         WordPress post ID of the post referencing the image.
 * @property {string} post_title      Post title; may be empty for untitled drafts.
 * @property {string} post_type       Post type slug: instance, scene, modal, or figure.
 * @property {string} edit_link       Absolute URL to the referencing post's editor, or empty string.
 * @property {string} field_label     Human-readable label for the image field.
 * @property {string} url             Media Library URL of the image.
 * @property {number} attachment_id   Media Library attachment post ID.
 * @property {string} media_edit_link Absolute URL into the Media Library grid with this attachment's details panel open.
 */

/**
 * A single structural-integrity issue found on an Instance, Scene, or Modal
 * post, returned by the `graphic_data_check_content_structure` AJAX action.
 *
 * @typedef {Object} ContentIssue
 * @property {number} post_id    WordPress post ID the issue is attached to.
 * @property {string} post_title Post title; may be empty for untitled drafts.
 * @property {string} post_type  Post type slug: instance, scene, or modal.
 * @property {string} edit_link  Absolute URL to the post editor, or empty string.
 * @property {string} message    Human-readable description of the issue.
 */

/**
 * Runtime configuration injected by PHP just before this module loads.
 *
 * @type {SiteCheckerConfig}
 */
const config = window.graphicDataSiteChecker || {};

/**
 * Module-scoped mutable state: a re-entrancy guard so the "Run Content Checks"
 * button cannot start a second scan while one is already in flight, and the
 * reports on the page, for the downloads.
 *
 * @type {{ running: boolean, report: import('./site-checker-downloads.js').Report|null }}
 */
const state = {
	running: false,
	report: null,
};

/**
 * DOM element IDs used by this module. Kept in one place so the markup in
 * `render_page()` and this file stay in sync.
 *
 * @type {Object<string,string>}
 */
const IDS = {
	button: 'graphic-data-check-broken-links',
	status: 'graphic-data-broken-links-status',
	progress: 'graphic-data-broken-links-progress',
	report: 'graphic-data-broken-links-report',
	reportBlock: 'graphic-data-broken-links-block',
	altTextReport: 'graphic-data-alt-text-report',
	altTextBlock: 'graphic-data-alt-text-block',
	instanceIssuesReport: 'graphic-data-instance-issues-report',
	instanceIssuesBlock: 'graphic-data-instance-issues-block',
	sceneIssuesReport: 'graphic-data-scene-issues-report',
	sceneIssuesBlock: 'graphic-data-scene-issues-block',
	modalIssuesReport: 'graphic-data-modal-issues-report',
	modalIssuesBlock: 'graphic-data-modal-issues-block',
	targetInstance: 'target_instance',
	downloads: 'graphic-data-site-checker-downloads',
};

/**
 * Shorthand for `document.getElementById`.
 *
 * @param {string} id Element ID.
 * @return {HTMLElement|null} The matching element, or `null` if none exists.
 */
function byId(id) {
	return document.getElementById(id);
}

/**
 * Show the status region with a message and optionally an animated spinner.
 *
 * The status region is used during the gather phase (when the total URL
 * count is not yet known, so a determinate progress bar is impossible) and
 * to surface fatal errors from the AJAX layer.
 *
 * @param {string}  text       Message to display.
 * @param {boolean} spinning   When true, the WordPress `.is-active` spinner
 *                             animates alongside the text.
 * @param {string}  [statusId] ID of the status region. Defaults to the
 *                             broken-link checker's status region.
 * @return {void}
 */
function setStatus(text, spinning, statusId = IDS.status) {
	const el = byId(statusId);
	if (!el) {
		return;
	}
	el.hidden = false;
	const textEl = el.querySelector('.graphic-data-site-checker__status-text');
	if (textEl) {
		textEl.textContent = text;
	}
	const spinner = el.querySelector('.spinner');
	if (spinner) {
		spinner.classList.toggle('is-active', Boolean(spinning));
	}
}

/**
 * Hide a status region. No-op if the region is not on the page.
 *
 * @param {string} [statusId] ID of the status region. Defaults to the
 *                            broken-link checker's status region.
 * @return {void}
 */
function hideStatus(statusId = IDS.status) {
	const el = byId(statusId);
	if (el) {
		el.hidden = true;
	}
}

/**
 * Show the progress region and update the `<progress>` bar and its label.
 *
 * Used once the total URL count is known (i.e. after the gather phase) so
 * the operator sees concrete progress rather than an indefinite spinner.
 *
 * @param {number} done  Number of URLs already probed.
 * @param {number} total Total number of URLs that will be probed.
 * @return {void}
 */
function setProgress(done, total) {
	const el = byId(IDS.progress);
	if (!el) {
		return;
	}
	el.hidden = false;
	const progressEl = el.querySelector('progress');
	if (progressEl) {
		progressEl.max = total;
		progressEl.value = done;
	}
	const textEl = el.querySelector(
		'.graphic-data-site-checker__progress-text'
	);
	if (textEl) {
		textEl.textContent = `${done} / ${total} URLs checked`;
	}
}

/**
 * Hide the progress region. No-op if the region is not on the page.
 *
 * @return {void}
 */
function hideProgress() {
	const el = byId(IDS.progress);
	if (el) {
		el.hidden = true;
	}
}

/**
 * Show or hide a report block — the wrapper around a report's heading
 * and its content region. Headings stay hidden until a scan has actually
 * produced a result for that report, rather than being visible up front.
 *
 * @param {string}  blockId ID of the report block wrapper.
 * @param {boolean} hidden  Whether the block should be hidden.
 * @return {void}
 */
function setBlockHidden(blockId, hidden) {
	const el = byId(blockId);
	if (el) {
		el.hidden = hidden;
	}
}

/**
 * Reset the report region: hide it (and its heading) and empty its contents.
 *
 * Called at the start of every scan so a stale report from a previous run
 * never bleeds into a new one.
 *
 * @return {void}
 */
function clearReport() {
	const el = byId(IDS.report);
	if (el) {
		el.hidden = true;
		el.innerHTML = '';
	}
	setBlockHidden(IDS.reportBlock, true);
}

/**
 * Reset the alt-text report region: hide it (and its heading) and empty its
 * contents.
 *
 * @return {void}
 */
function clearAltTextReport() {
	const el = byId(IDS.altTextReport);
	if (el) {
		el.hidden = true;
		el.innerHTML = '';
	}
	setBlockHidden(IDS.altTextBlock, true);
}

/**
 * Reset a content-issues report region (instance/scene/modal): hide it (and
 * its heading) and empty its contents.
 *
 * @param {string} reportId ID of the report region.
 * @param {string} blockId  ID of the report region's block wrapper.
 * @return {void}
 */
function clearIssuesReport(reportId, blockId) {
	const el = byId(reportId);
	if (el) {
		el.hidden = true;
		el.innerHTML = '';
	}
	setBlockHidden(blockId, true);
}

/**
 * POST to admin-ajax.php with the shared nonce automatically attached.
 *
 * Thin `fetch` wrapper that normalizes error handling: non-2xx HTTP
 * responses and `wp_send_json_error()` payloads both surface as thrown
 * `Error` instances, so the caller only needs one `try`/`catch`.
 *
 * @param {string}                action   Registered `wp_ajax_*` action name.
 * @param {Object<string,string>} [params] Additional form fields to POST.
 * @return {Promise<Object>} Resolves to the server's `data` payload on success.
 * @throws {Error} On HTTP failure, invalid JSON, or a `success: false` response.
 */
async function ajax(action, params = {}) {
	const body = new URLSearchParams();
	body.append('action', action);
	body.append('nonce', config.nonce || '');
	for (const [key, value] of Object.entries(params)) {
		body.append(key, value);
	}

	const res = await fetch(config.ajaxUrl, {
		method: 'POST',
		credentials: 'same-origin',
		body,
	});

	if (!res.ok) {
		throw new Error(`HTTP ${res.status}`);
	}

	const payload = await res.json();
	if (!payload || !payload.success) {
		const message =
			payload && payload.data && payload.data.message
				? payload.data.message
				: 'Request failed.';
		throw new Error(message);
	}
	return payload.data;
}

/**
 * Escape a value for safe interpolation into HTML text or attribute contexts.
 *
 * Report markup is built with template literals rather than DOM APIs for
 * conciseness, so every dynamic value flows through this helper before it
 * touches `innerHTML`.
 *
 * @param {*} input Any value. `null` and `undefined` become the empty string.
 * @return {string} HTML-escaped string.
 */
function escapeHtml(input) {
	return String(input === null || input === undefined ? '' : input).replace(
		/[&<>"']/g,
		(c) => {
			switch (c) {
				case '&':
					return '&amp;';
				case '<':
					return '&lt;';
				case '>':
					return '&gt;';
				case '"':
					return '&quot;';
				case "'":
					return '&#39;';
				default:
					return c;
			}
		}
	);
}

/**
 * Produce a display-shortened version of a URL that keeps the host and the
 * tail of the path visible (both usually informative) and drops the middle
 * with an ellipsis. Falls back to plain end-truncation if the URL cannot be
 * parsed by the `URL` constructor.
 *
 * Purely visual — callers should still use the full URL for `href` and
 * `title` so hover, click, and copy-link all yield the real target.
 *
 * @param {string} url            Full URL.
 * @param {number} [maxLength=55] Approximate visible character budget.
 * @return {string} Shortened display string.
 */
function shortenUrl(url, maxLength = 55) {
	if (typeof url !== 'string' || url.length <= maxLength) {
		return url;
	}

	try {
		const parsed = new URL(url);
		const host = parsed.host;
		const path = parsed.pathname + parsed.search + parsed.hash;

		// If the host alone eats the budget, just end-truncate the whole URL.
		if (host.length + 4 >= maxLength) {
			return url.slice(0, maxLength - 1) + '…';
		}

		const budget = maxLength - host.length - 1; // room after "host…"
		if (path.length <= budget) {
			return host + path;
		}

		const startLen = Math.max(1, Math.floor(budget * 0.35));
		const endLen = Math.max(1, budget - startLen - 1);
		return host + path.slice(0, startLen) + '…' + path.slice(-endLen);
	} catch (e) {
		return url.slice(0, maxLength - 1) + '…';
	}
}

/**
 * Render the final report inside the report container.
 *
 * Three outcomes are supported:
 *
 *   - `totalChecked === 0`: no URLs were found in the scanned meta at all,
 *     shown as an info notice.
 *   - `totalChecked > 0` and `brokenItems` empty: all-clear success notice.
 *   - `brokenItems` non-empty: warning notice plus a table grouped by post,
 *     with clickable edit links and middle-truncated URLs.
 *
 * @param {number}          totalChecked Total number of URL occurrences examined.
 * @param {BrokenLinkRow[]} brokenItems  Items whose URL failed the reachability check.
 * @return {void}
 */
function renderReport(totalChecked, brokenItems) {
	const reportEl = byId(IDS.report);
	if (!reportEl) {
		return;
	}
	reportEl.hidden = false;
	reportEl.removeAttribute('hidden');
	reportEl.style.display = '';
	setBlockHidden(IDS.reportBlock, false);

	if (brokenItems.length === 0) {
		if (totalChecked === 0) {
			reportEl.innerHTML = `
				<div class="graphic-data-site-checker__notice graphic-data-site-checker__notice--info">
					<p><strong>No URLs were found</strong> in the scanned Graphic Data postmeta fields, so there is nothing to check.</p>
				</div>
			`;
		} else {
			reportEl.innerHTML = `
				<div class="graphic-data-site-checker__notice graphic-data-site-checker__notice--success">
					<p>
						<strong>No broken links found.</strong>
						All ${totalChecked} URL${totalChecked === 1 ? '' : 's'} across Graphic Data content responded successfully.
					</p>
				</div>
			`;
		}
		return;
	}

	// Group by post so the operator can jump to each affected post once.
	const groups = new Map();
	for (const item of brokenItems) {
		const key = `${item.post_type}:${item.post_id}`;
		if (!groups.has(key)) {
			groups.set(key, {
				post_title: item.post_title,
				post_type: item.post_type,
				edit_link: item.edit_link,
				rows: [],
			});
		}
		groups.get(key).rows.push(item);
	}

	let html = `
		<div class="graphic-data-site-checker__notice graphic-data-site-checker__notice--warning">
			<p>
				<strong>${brokenItems.length} broken link${brokenItems.length === 1 ? '' : 's'} found</strong>
				across ${groups.size} post${groups.size === 1 ? '' : 's'}
				(of ${totalChecked} total URL${totalChecked === 1 ? '' : 's'} checked).
			</p>
		</div>
		<table class="wp-list-table widefat striped graphic-data-site-checker__table">
			<thead>
				<tr>
					<th>Post</th>
					<th>Type</th>
					<th>Field</th>
					<th>URL</th>
					<th>Status</th>
				</tr>
			</thead>
			<tbody>
	`;

	for (const group of groups.values()) {
		const title = group.post_title || '(untitled)';
		const postCell = group.edit_link
			? `<a href="${escapeHtml(group.edit_link)}" target="_blank" rel="noopener noreferrer">${escapeHtml(title)}</a>`
			: escapeHtml(title);

		for (const row of group.rows) {
			const statusText = row.status
				? String(row.status)
				: row.error || 'Unreachable';
			const fieldLabel = row.field_label || row.meta_key;
			const displayUrl = shortenUrl(row.url);
			html += `
				<tr>
					<td>${postCell}</td>
					<td><code>${escapeHtml(row.post_type)}</code></td>
					<td>${escapeHtml(fieldLabel)}</td>
					<td class="graphic-data-site-checker__url-cell"><a href="${escapeHtml(row.url)}" target="_blank" rel="noopener noreferrer" title="${escapeHtml(row.url)}">${escapeHtml(displayUrl)}</a></td>
					<td>${escapeHtml(statusText)}</td>
				</tr>
			`;
		}
	}

	html += `
			</tbody>
		</table>
	`;

	reportEl.innerHTML = html;
}

/**
 * Render the missing-alt-text report inside its container.
 *
 * Mirrors {@link renderReport}'s grouped-by-post table, but links each row
 * straight to the Media Library attachment editor (rather than an external
 * URL) since these are, by definition, Media Library images.
 *
 * @param {AltTextItem[]} items Images referencing an attachment with no alt text.
 * @return {void}
 */
function renderAltTextReport(items) {
	const reportEl = byId(IDS.altTextReport);
	if (!reportEl) {
		return;
	}
	reportEl.hidden = false;
	setBlockHidden(IDS.altTextBlock, false);

	if (items.length === 0) {
		reportEl.innerHTML = `
			<div class="graphic-data-site-checker__notice graphic-data-site-checker__notice--success">
				<p><strong>No missing alt text found</strong> on Media Library images referenced by Graphic Data content.</p>
			</div>
		`;
		return;
	}

	// Group by post so the operator can jump to each affected post once.
	const groups = new Map();
	for (const item of items) {
		const key = `${item.post_type}:${item.post_id}`;
		if (!groups.has(key)) {
			groups.set(key, {
				post_title: item.post_title,
				post_type: item.post_type,
				edit_link: item.edit_link,
				rows: [],
			});
		}
		groups.get(key).rows.push(item);
	}

	let html = `
		<div class="graphic-data-site-checker__notice graphic-data-site-checker__notice--warning">
			<p>
				<strong>${items.length} image${items.length === 1 ? '' : 's'} missing alt text</strong>
				across ${groups.size} post${groups.size === 1 ? '' : 's'}.
			</p>
		</div>
		<table class="wp-list-table widefat striped graphic-data-site-checker__table">
			<thead>
				<tr>
					<th>Post</th>
					<th>Type</th>
					<th>Field</th>
					<th>Image</th>
				</tr>
			</thead>
			<tbody>
	`;

	for (const group of groups.values()) {
		const title = group.post_title || '(untitled)';
		const postCell = group.edit_link
			? `<a href="${escapeHtml(group.edit_link)}" target="_blank" rel="noopener noreferrer">${escapeHtml(title)}</a>`
			: escapeHtml(title);

		for (const row of group.rows) {
			const displayUrl = shortenUrl(row.url);
			const mediaCell = row.media_edit_link
				? `<a href="${escapeHtml(row.media_edit_link)}" target="_blank" rel="noopener noreferrer" title="${escapeHtml(row.url)}">${escapeHtml(displayUrl)}</a>`
				: escapeHtml(displayUrl);
			html += `
				<tr>
					<td>${postCell}</td>
					<td><code>${escapeHtml(row.post_type)}</code></td>
					<td>${escapeHtml(row.field_label)}</td>
					<td class="graphic-data-site-checker__url-cell">${mediaCell}</td>
				</tr>
			`;
		}
	}

	html += `
			</tbody>
		</table>
	`;

	reportEl.innerHTML = html;
}

/**
 * Render a content-structure issues report (instance/scene/modal) inside its
 * container.
 *
 * Simpler than {@link renderReport} and {@link renderAltTextReport}: each
 * issue is already a fully-formed, human-readable message rather than a
 * field/URL that needs a status column, so rows aren't grouped by post.
 *
 * @param {string}         reportId     ID of the report region.
 * @param {ContentIssue[]} issues       Issues found for this post type.
 * @param {string}         nounSingular Singular label for the issue's post type (e.g. "instance").
 * @param {string}         blockId      ID of the report region's block wrapper.
 * @return {void}
 */
function renderIssuesReport(reportId, issues, nounSingular, blockId) {
	const reportEl = byId(reportId);
	if (!reportEl) {
		return;
	}
	reportEl.hidden = false;
	setBlockHidden(blockId, false);

	if (issues.length === 0) {
		reportEl.innerHTML = `
			<div class="graphic-data-site-checker__notice graphic-data-site-checker__notice--success">
				<p><strong>No ${escapeHtml(nounSingular)} issues found.</strong></p>
			</div>
		`;
		return;
	}

	let html = `
		<div class="graphic-data-site-checker__notice graphic-data-site-checker__notice--warning">
			<p><strong>${issues.length} issue${issues.length === 1 ? '' : 's'} found.</strong></p>
		</div>
		<table class="wp-list-table widefat striped graphic-data-site-checker__table graphic-data-site-checker__table--issues">
			<thead>
				<tr>
					<th>Post</th>
					<th>Issue</th>
				</tr>
			</thead>
			<tbody>
	`;

	for (const issue of issues) {
		const title = issue.post_title || '(untitled)';
		const postCell = issue.edit_link
			? `<a href="${escapeHtml(issue.edit_link)}" target="_blank" rel="noopener noreferrer">${escapeHtml(title)}</a>`
			: escapeHtml(title);
		html += `
			<tr>
				<td>${postCell}</td>
				<td>${escapeHtml(issue.message)}</td>
			</tr>
		`;
	}

	html += `
			</tbody>
		</table>
	`;

	reportEl.innerHTML = html;
}

/**
 * Put the results of all checks together, for the downloads.
 *
 * @param {string}          scope  Name of the instance, or "All Instances".
 * @param {BrokenLinkRow[]} broken Broken links.
 * @param {AltTextItem[]}   images Images without alt text.
 * @param {ContentIssue[]}  issues Issues of instances, scenes and modals.
 * @return {import('./site-checker-downloads.js').Report} The report.
 */
function collectReport(scope, broken, images, issues) {
	const common = (
		/** @type {{ post_title: string, post_type: string, edit_link: string }} */ item
	) => ({
		post: item.post_title || '(untitled)',
		type: item.post_type,
		edit: item.edit_link,
		fix: item.edit_link,
		field: '',
		address: '',
		target: '',
	});
	const post = /** @type {const} */ ({ label: 'Post', key: 'post' });
	const type = /** @type {const} */ ({
		label: 'Type',
		key: 'type',
		width: 55,
	});
	const field = /** @type {const} */ ({
		label: 'Field',
		key: 'field',
		width: 90,
	});
	const issuesOf = (/** @type {string} */ postType) =>
		issues
			.filter((issue) => issue.post_type === postType)
			.map((issue) => ({ ...common(issue), problem: issue.message }));
	/** @type {import('./site-checker-downloads.js').ReportSection['columns']} */
	const issueColumns = [
		{ ...post, width: 200 },
		{ label: 'Issue', key: 'problem', width: 512 },
	];

	return {
		siteName: config.siteName,
		siteUrl: config.siteUrl,
		scope,
		date: new Date(),
		sections: [
			{
				title: 'Broken Links',
				columns: [
					{ ...post, width: 150 },
					type,
					field,
					{ label: 'Address', key: 'address', width: 290 },
					{ label: 'Status', key: 'problem', width: 127 },
				],
				rows: broken.map((item) => ({
					...common(item),
					field: item.field_label || item.meta_key,
					problem: item.status
						? String(item.status)
						: item.error || 'Unreachable',
					address: item.url,
					target: item.url,
				})),
			},
			{
				title: 'Missing Alt Text',
				columns: [
					{ ...post, width: 150 },
					type,
					field,
					{ label: 'Image', key: 'address', width: 417 },
				],
				rows: images.map((item) => ({
					...common(item),
					field: item.field_label,
					problem: 'Missing alt text',
					address: item.url,
					target: item.media_edit_link,
					fix: item.media_edit_link || item.edit_link,
				})),
			},
			{
				title: 'Instance Issues',
				columns: issueColumns,
				rows: issuesOf('instance'),
			},
			{
				title: 'Scene Issues',
				columns: issueColumns,
				rows: issuesOf('scene'),
			},
			{
				title: 'Modal Issues',
				columns: issueColumns,
				rows: issuesOf('modal'),
			},
		],
	};
}

/**
 * Kick off the whole broken-link scan and drive the UI through its phases.
 *
 * Sequence:
 *
 *   1. Disable the button, clear any prior report and progress state.
 *   2. Show the status spinner while the gather AJAX call runs.
 *   3. Dedupe URLs, slice into batches of `config.batchSize`, then probe
 *      each batch in sequence, advancing the progress bar after every
 *      batch.
 *   4. Re-associate each URL's result with every occurrence in the original
 *      item list and hand the result to {@link renderReport}.
 *   5. Run the missing-alt-text check (a single request; no external HTTP
 *      calls are involved) and hand its result to {@link renderAltTextReport}.
 *   6. Run the content-structure checks (instance overview scenes, scene
 *      icon/modal associations, modal tab/figure associations) and hand
 *      each post type's issues to {@link renderIssuesReport}.
 *   7. Offer all reports as a CSV or PDF file.
 *
 * Re-entrant guard: no-ops immediately if a scan is already in flight.
 *
 * @return {Promise<void>} Resolves once the scan finishes (or errors) and
 *                          the UI is back to an idle state.
 */
async function runBrokenLinkCheck() {
	if (state.running) {
		return;
	}
	state.running = true;

	const button = byId(IDS.button);
	if (button) {
		button.disabled = true;
	}

	clearReport();
	clearAltTextReport();
	clearIssuesReport(IDS.instanceIssuesReport, IDS.instanceIssuesBlock);
	clearIssuesReport(IDS.sceneIssuesReport, IDS.sceneIssuesBlock);
	clearIssuesReport(IDS.modalIssuesReport, IDS.modalIssuesBlock);
	hideProgress();
	state.report = null;
	setBlockHidden(IDS.downloads, true);

	try {
		const targetInstanceEl = byId(IDS.targetInstance);
		const targetInstance = targetInstanceEl ? targetInstanceEl.value : '';
		const instanceParams = targetInstance
			? { target_instance: targetInstance }
			: {};

		setStatus('Gathering URLs from Graphic Data posts…', true);

		/** @type {BrokenLinkRow[]} */
		const broken = [];
		const gathered = await ajax('graphic_data_gather_urls', instanceParams);
		const items = Array.isArray(gathered.items) ? gathered.items : [];

		if (items.length === 0) {
			hideStatus();
			renderReport(0, []);
		} else {
			// Dedupe URLs for the actual network probes — many posts may
			// reference the same URL, but we only need to check it once.
			const uniqueUrls = Array.from(new Set(items.map((i) => i.url)));
			const batchSize =
				Number(config.batchSize) > 0 ? Number(config.batchSize) : 10;
			const statuses = new Map();
			let done = 0;

			hideStatus();
			setProgress(0, uniqueUrls.length);

			for (let i = 0; i < uniqueUrls.length; i += batchSize) {
				const batch = uniqueUrls.slice(i, i + batchSize);
				const result = await ajax('graphic_data_check_url_batch', {
					urls: JSON.stringify(batch),
				});
				const results = result && result.results ? result.results : {};
				for (const [url, status] of Object.entries(results)) {
					statuses.set(url, status);
				}
				done += batch.length;
				setProgress(
					Math.min(done, uniqueUrls.length),
					uniqueUrls.length
				);
			}

			hideProgress();

			// Fan the URL-level results back out over every occurrence so the
			// report can name every post that references a broken URL.
			for (const item of items) {
				const status = statuses.get(item.url);
				if (status && !status.ok) {
					broken.push({
						...item,
						status: status.status,
						error: status.error,
					});
				}
			}

			renderReport(items.length, broken);
		}

		setStatus('Checking image alt text…', true);
		const altResult = await ajax(
			'graphic_data_check_alt_text',
			instanceParams
		);
		const altItems = Array.isArray(altResult.items) ? altResult.items : [];
		hideStatus();
		renderAltTextReport(altItems);

		setStatus('Checking instance, scene, and modal structure…', true);
		const structureResult = await ajax(
			'graphic_data_check_content_structure',
			instanceParams
		);
		hideStatus();
		const [instanceIssues, sceneIssues, modalIssues] = [
			structureResult.instance_issues,
			structureResult.scene_issues,
			structureResult.modal_issues,
		].map((issues) => (Array.isArray(issues) ? issues : []));
		renderIssuesReport(
			IDS.instanceIssuesReport,
			instanceIssues,
			'instance',
			IDS.instanceIssuesBlock
		);
		renderIssuesReport(
			IDS.sceneIssuesReport,
			sceneIssues,
			'scene',
			IDS.sceneIssuesBlock
		);
		renderIssuesReport(
			IDS.modalIssuesReport,
			modalIssues,
			'modal',
			IDS.modalIssuesBlock
		);

		const scope =
			targetInstanceEl instanceof HTMLSelectElement && targetInstance
				? targetInstanceEl.selectedOptions[0].text.trim()
				: 'All Instances';
		state.report = collectReport(scope, broken, altItems, [
			...instanceIssues,
			...sceneIssues,
			...modalIssues,
		]);
		setBlockHidden(IDS.downloads, false);
	} catch (err) {
		hideProgress();
		setStatus(`Error: ${err.message}`, false);
		// eslint-disable-next-line no-console
		console.error('[graphic-data/site-checker]', err);
	} finally {
		state.running = false;
		if (button) {
			button.disabled = false;
		}
	}
}

/**
 * Attach the handlers of the button that starts the checks, and of the downloads.
 *
 * No-op if the button is not on the page (e.g. if this module was
 * accidentally loaded on the wrong screen).
 *
 * @return {void}
 */
function init() {
	const button = byId(IDS.button);
	if (button) {
		button.addEventListener('click', runBrokenLinkCheck);
	}
	byId(IDS.downloads)
		?.querySelectorAll('button')
		.forEach((download) => {
			download.addEventListener('click', () => {
				if (state.report) {
					downloadReport(
						state.report,
						download.dataset.format === 'pdf' ? 'pdf' : 'csv'
					);
				}
			});
		});
}

/*
 * Bootstrap: run `init` as soon as the DOM is ready. Script Modules load
 * with `defer` semantics, so `readyState === 'loading'` is unlikely, but
 * the double-branch keeps the module safe if load order ever changes.
 */
if (document.readyState === 'loading') {
	document.addEventListener('DOMContentLoaded', init);
} else {
	init();
}

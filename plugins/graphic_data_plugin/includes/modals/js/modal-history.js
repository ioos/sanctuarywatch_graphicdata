/**
 * The browser's history and address while a scene's modal is open.
 *
 * An open modal is one step in the history, whatever its visitor looks at, so
 * that Back closes it. The step is marked in `history.state`:
 *   - modal:  'content' for the modal of an icon, 'scene' for a phone's full scene,
 *             or an object that says which one of a block it is
 *   - added:  whether opening the modal added the step. Someone who follows a
 *             link to a modal starts on it, and Back takes them to where they
 *             came from.
 *
 * A scene's own page does this, and a page with Insert Scene blocks. A block
 * shows its scene in an iframe, which leaves the history to the page around it:
 * see blocks/insert-scene/src/scene-history.js. In the previews of the edit
 * screens and in Insert Modal blocks, watchModalHistory() isn't called and
 * nothing happens.
 */

let handlers;
let isOpen = false;
// Whether modals have addresses. In a page with blocks, a hash isn't about them.
let addresses = true;
// Set while the browser goes back to the scene, which takes a moment.
let leaving;

function hasModalAddress() {
	return addresses && window.location.hash.length > 1;
}

function pageAddress(hash = '') {
	if (!addresses) {
		return window.location.href;
	}
	return (
		window.location.pathname +
		window.location.search +
		(hash ? `#${hash}` : '')
	);
}

function markStep(kind, hash) {
	const step = window.history.state;
	if (step?.graphicDataModal || hasModalAddress()) {
		// Already on a modal's step: a link was followed, or the page was reloaded.
		window.history.replaceState(
			{
				graphicDataModal: {
					modal: kind,
					added: Boolean(step?.graphicDataModal?.added),
				},
			},
			'',
			hash ? pageAddress(hash) : window.location.href
		);
		return;
	}
	window.history.pushState(
		{ graphicDataModal: { modal: kind, added: true } },
		'',
		pageAddress(hash)
	);
}

function finishLeaving() {
	clearTimeout(leaving.timeout);
	const { next } = leaving;
	leaving = undefined;
	if (next) {
		markStep(next.kind, next.hash);
	}
}

/**
 * Follow Back and Forward on this page.
 *
 * @param {Object}   callbacks
 * @param {Function} callbacks.hide        - Hides whichever modal is open.
 * @param {Function} callbacks.show        - Opens the modal of a step again. Receives its kind.
 * @param {boolean}  [callbacks.addresses] - Whether modals have addresses. They do on scene pages.
 * @return {void}
 */
export function watchModalHistory(callbacks) {
	if (window.sceneBlockModalHistory) {
		window.sceneBlockModalHistory.watch(callbacks);
		return;
	}
	addresses = callbacks.addresses ?? true;
	const watching = Boolean(handlers);
	handlers = callbacks;
	if (watching) {
		return;
	}
	window.addEventListener('popstate', () => {
		if (leaving) {
			finishLeaving();
			return;
		}
		const step = window.history.state?.graphicDataModal;
		if (!step && hasModalAddress()) {
			return; // An address that isn't a modal's step.
		}
		if (isOpen) {
			isOpen = false;
			handlers.hide();
		}
		if (step) {
			handlers.show(step.modal);
		}
	});
}

/**
 * A modal opens: give it its step in the history.
 *
 * @param {string|Object} kind   - 'content' or 'scene'. Blocks describe the modal in an object.
 * @param {string}        [hash] - Its address, without the #.
 * @return {void}
 */
export function modalOpened(kind, hash = '') {
	if (window.sceneBlockModalHistory) {
		window.sceneBlockModalHistory.opened();
		return;
	}
	if (!handlers) {
		return;
	}
	isOpen = true;
	if (leaving) {
		leaving.next = { kind, hash };
	} else {
		// An address that already names a modal may also name its tab and figure.
		markStep(kind, hasModalAddress() ? '' : hash);
	}
}

/**
 * The visitor sees another tab of the open modal: show its address, in the same step.
 *
 * @param {string} hash - The address, without the #.
 * @return {void}
 */
export function modalTabShown(hash) {
	if (!handlers || !isOpen) {
		return; // Closed before its content arrived.
	}
	if (leaving) {
		leaving.next.hash = hash;
	} else {
		window.history.replaceState(
			window.history.state,
			'',
			pageAddress(hash)
		);
	}
}

/**
 * The visitor closed the modal: leave its step.
 *
 * @return {void}
 */
export function modalClosed() {
	if (window.sceneBlockModalHistory) {
		window.sceneBlockModalHistory.closed();
		return;
	}
	if (!handlers || !isOpen) {
		return;
	}
	isOpen = false;
	if (leaving) {
		leaving.next = undefined;
	} else if (window.history.state?.graphicDataModal?.added) {
		leaving = { timeout: setTimeout(finishLeaving, 3000) };
		window.history.back();
	} else {
		window.history.replaceState(null, '', pageAddress());
	}
}

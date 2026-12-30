/**
 * Native ES module loaded only by frontend scene iframes.
 * @param {*} key
 * @param {*} children
 */
export function renderModal(key, children) {
	// The scene renderer reveals its local shell before invoking render_modal.
	// Hide that shell immediately; the actual modal belongs to the root page.
	const localModal = document.getElementById('myModal');
	if (localModal) {
		localModal.style.display = 'none';
	}
	window.openSceneRootModal?.(key, children);
}

/** The page itself stops its modal (root-modal.js); there is nothing in the scene's own. */
export function stopRenderingModal() {}

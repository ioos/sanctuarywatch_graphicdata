/**
 * The code of a Code figure, which only administrators can enter. Used in modals
 * and blocks (figure-render.js) and on the figure's own page (page/src/index.js).
 */

/**
 * Whether the browser runs a script, and so tells when it has loaded.
 *
 * @param {HTMLScriptElement} script
 * @return {boolean} False for data, and for scripts meant for old browsers.
 */
function runs(script) {
	return (
		!script.noModule &&
		/^$|^module$|(java|ecma)script/i.test(script.type.trim())
	);
}

/**
 * Append a node of the code. Scripts are made anew, because those from innerHTML
 * don't run, and one with an address is waited for, to keep their order.
 *
 * @param {HTMLElement} parent
 * @param {any}         source
 */
async function appendNode(parent, source) {
	if (source.nodeName === 'SCRIPT') {
		// In the editor, the figure can be in another document than this script.
		const script = parent.ownerDocument.createElement('script');
		for (const { name, value } of source.attributes) {
			if (name !== 'src' && name !== 'async') {
				script.setAttribute(name, value);
			}
		}
		const src = source.getAttribute('src');
		if (!src) {
			script.textContent = source.textContent;
			parent.append(script);
			return;
		}
		script.async = false;
		script.src = src;
		if (!runs(script)) {
			parent.append(script);
			return;
		}
		await new Promise((resolve) => {
			script.addEventListener('load', resolve, { once: true });
			script.addEventListener(
				'error',
				() => {
					window.console.error(
						'Unable to load code-figure script:',
						src
					);
					resolve(undefined);
				},
				{ once: true }
			);
			parent.append(script);
		});
		return;
	}
	if (
		source.nodeType !== window.Node.ELEMENT_NODE ||
		!source.querySelector('script')
	) {
		parent.append(source.cloneNode(true));
		return;
	}
	const element = source.cloneNode(false);
	parent.append(element);
	for (const child of [...source.childNodes]) {
		await appendNode(element, child);
	}
}

/**
 * Put the code in an element, in the order in which it was written, as if it were
 * part of the page: its scripts find the elements that come before them.
 *
 * @param {HTMLElement} target An element that is on the page. Elsewhere, scripts don't run.
 * @param {string}      code
 */
export async function appendFigureCode(target, code) {
	const template = document.createElement('template');
	template.innerHTML = code;
	for (const node of [...template.content.childNodes]) {
		await appendNode(target, node);
	}
}

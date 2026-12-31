/** The styles of sliders, galleries and trend panels, by the ID of their style element. */
const styles = new Map();

function add(doc, id, css) {
	if (doc.getElementById(id)) {
		return;
	}
	const style = doc.createElement('style');
	style.id = id;
	style.textContent = css;
	doc.head.append(style);
}

/**
 * Add styles to the head of a document, once. A style element isn't allowed
 * within a figure.
 *
 * @param {Document} doc The document that the figure is made in.
 * @param {string}   id  The ID for the style element.
 * @param {string}   css The styles.
 */
export function addFigureStyles(doc, id, css) {
	styles.set(id, css);
	add(doc, id, css);
}

/**
 * Give a document the styles of the figures made so far. They don't move along
 * with a figure that is moved into another document.
 *
 * @param {Document} doc The document that a figure is moved to.
 */
export function copyFigureStyles(doc) {
	styles.forEach((css, id) => add(doc, id, css));
}

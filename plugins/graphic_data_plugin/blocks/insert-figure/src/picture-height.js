/**
 * Give the picture of an Internal or External figure the height chosen for its block.
 * It keeps its proportions, and is centered if that leaves room beside it.
 * @param {*}      container Element with the figure in it.
 * @param {number} figureId  Figure ID.
 * @param {number} height    Height in pixels. With 0, the picture keeps its own.
 */
export function setPictureHeight(container, figureId, height) {
	const picture = container.querySelector(`#img_${figureId}`);
	if (!picture || !(height > 0)) {
		return;
	}
	picture.style.height = `${height}px`;
	// The figure gives its picture the full width, with !important.
	picture.style.setProperty('width', 'auto', 'important');
	picture.style.maxWidth = '100%';
	// For when the full width is too narrow for this height.
	picture.style.objectFit = 'contain';

	// What the picture is in holds the sign to enlarge it, or is its link.
	picture.parentElement.style.width = 'fit-content';
	picture.parentElement.style.marginInline = 'auto';
}

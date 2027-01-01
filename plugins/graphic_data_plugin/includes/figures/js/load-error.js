/**
 * The message visitors see in the place of something that didn't load.
 *
 * IMPORTANT: no imports here. The figures' own pages load this by URL, along
 * with the modules of tables, maps and galleries.
 */

const BOX =
	'box-sizing: border-box; width: auto; max-width: 40rem; margin: 1rem auto; padding: 1rem; border: 1px solid #b32d2e; border-radius: 4px; background: #fff; color: #b32d2e; text-align: center;';
const BUTTON =
	'margin-top: 0.75rem; padding: 0.4rem 1rem; border: 1px solid currentcolor; border-radius: 4px; background: #fff; color: inherit; font: inherit;';

/**
 * Makes a message. Screen readers announce it when it is added to the page.
 *
 * @param {Document}        doc     - Document it will be in.
 * @param {string}          message - What didn't load.
 * @param {function(): any} [retry] - Loads it again. Adds a "Try again" button.
 * @return {HTMLDivElement} The message.
 */
export function createLoadError(doc, message, retry) {
	const box = doc.createElement('div');
	box.className = 'figure-error graphic-data-load-error';
	box.style.cssText = BOX;
	const text = doc.createElement('p');
	text.setAttribute('role', 'alert');
	text.style.margin = '0';
	text.textContent = message;
	box.append(text);

	if (retry) {
		const button = doc.createElement('button');
		button.type = 'button';
		button.textContent = 'Try again';
		button.style.cssText = BUTTON;
		button.addEventListener('click', async () => {
			const container = box.parentElement;
			button.disabled = true;
			button.textContent = 'Loading…';
			await retry();
			box.remove();
			// Keyboard users would otherwise start at the top of the page again.
			if (container && doc.activeElement === doc.body) {
				/** @type {HTMLButtonElement|null} */
				const again = container.querySelector(
					'.graphic-data-load-error button'
				);
				if (!again) {
					container.tabIndex = -1;
					container.style.outline = 'none';
				}
				(again || container).focus({ preventScroll: true });
			}
		});
		box.append(button);
	}
	return box;
}

/**
 * Shows a message when an image doesn't load, in the place of the image and
 * what belongs to it, such as its link.
 *
 * @param {HTMLImageElement} img       - The image.
 * @param {Element}          container - Element that stays, with the image in it.
 * @return {void}
 */
export function watchImage(img, container) {
	img.addEventListener(
		'error',
		() => {
			/** @type {Element} */
			let part = img;
			while (part.parentElement && part.parentElement !== container) {
				part = part.parentElement;
			}
			if (part.parentElement) {
				part.replaceWith(
					createLoadError(
						img.ownerDocument,
						'The image could not be loaded.'
					)
				);
			}
		},
		{ once: true }
	);
}

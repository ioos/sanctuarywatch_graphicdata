/**
 * Export Figures Tool.
 *
 * Lets an admin pick an Instance, browse its Scenes > Modals > Figures as a
 * checkbox tree, and export the selected figures (title, captions and image)
 * as either an RTF document or a PPTX slide deck, generated client-side.
 *
 * @file
 */

import { editorTextToHtml } from '../../includes/figures/js/editor-text.js';

const instanceButton = document.getElementById('chooseInstance');
instanceButton.addEventListener('click', generateFigureOptions);

// Module-level replacement for wp_localize_script (this file is a script module).
const moduleData = JSON.parse(
	document.getElementById(
		'wp-script-module-data-@graphic-data/admin-export-figures'
	)?.textContent ?? '{}'
);
const figureNonce = moduleData.figureNonce ?? '';

// Shared export color palette (WP admin blue accent + neutral grays), so the
// PPTX and RTF exports read as one designed document instead of plain black
// text on white. Hex strings (no '#') for pptxgenjs; the RTF color table
// below uses the same values as RGB triples.
const EXPORT_COLOR_ACCENT = '2271B1';
const EXPORT_COLOR_LABEL = '50575E';
const EXPORT_COLOR_BODY = '3C434A';

/**
 * Renders a figure's standalone "figure only" HTML page in a hidden iframe, waits for its
 * Plotly chart to finish rendering, and snapshots it as a PNG saved to the figure's data
 * folder on the server.
 *
 * @param {string|number} figureID         The figure's post ID.
 * @param {string}        figureIframeCode The figure's full_figure standalone HTML path (the figure_iframe_code post meta field).
 * @return {Promise<string|null>} The public URL of the saved PNG, or null if the figure had no iframe path, no Plotly figure, or the snapshot/upload failed.
 */
async function getInteractiveFigureImageURL(figureID, figureIframeCode) {
	if (!figureIframeCode || typeof figureIframeCode !== 'string') {
		return null;
	}

	const figureOnlyURL = figureIframeCode.replace(
		/\.html$/,
		'_figure_only.html'
	);

	const iframe = document.createElement('iframe');
	iframe.style.position = 'fixed';
	iframe.style.left = '-9999px';
	iframe.style.top = '-9999px';
	iframe.style.width = '1200px';
	iframe.style.height = '800px';
	iframe.style.border = '0';

	const cleanup = () => {
		if (iframe.parentNode) {
			iframe.parentNode.removeChild(iframe);
		}
	};

	try {
		await new Promise((resolve, reject) => {
			iframe.addEventListener('load', resolve, { once: true });
			iframe.addEventListener(
				'error',
				() => reject(new Error(`Unable to load ${figureOnlyURL}`)),
				{ once: true }
			);
			iframe.src = figureOnlyURL;
			document.body.appendChild(iframe);
		});

		// Presence of this marker class is what tells us the page actually contains a
		// Plotly figure (see buildInteractiveFigureHTML in admin-preview-buttons.js).
		const chart = iframe.contentDocument?.querySelector('.plotly-figure');
		if (!chart) {
			cleanup();
			return null;
		}

		// Wait for Plotly.react(), which the page's own script triggers automatically,
		// to finish rendering.
		const renderTimeout = 15000;
		const pollInterval = 200;
		const start = Date.now();
		while (!chart.classList.contains('js-plotly-plot')) {
			if (Date.now() - start > renderTimeout) {
				console.error(
					`Timed out waiting for the Plotly chart to render: ${figureOnlyURL}`
				);
				cleanup();
				return null;
			}
			await new Promise((resolve) => setTimeout(resolve, pollInterval));
		}

		const win = iframe.contentWindow;
		if (!win || typeof win.Plotly === 'undefined') {
			cleanup();
			return null;
		}

		// Must use the iframe's own Plotly instance; chart state is scoped to the
		// window that rendered it.
		const dataURL = await win.Plotly.toImage(chart, {
			format: 'png',
			width: 1200,
			height: 800,
		});

		const pngBlob = await (await fetch(dataURL)).blob();

		cleanup();

		return await savePngToServer(
			pngBlob,
			`figure-${figureID}_snapshot.png`,
			figureID,
			figureNonce
		);
	} catch (error) {
		console.error('Unable to snapshot interactive figure:', error);
		cleanup();
		return null;
	}
}

/**
 * Uploads a PNG blob to the server via the same custom_file_upload AJAX action used to save
 * generated figure HTML files, saving it into the figure's wp-content/data/figure_{id}/
 * folder.
 *
 * @param {Blob}          pngBlob  The PNG image data.
 * @param {string}        fileName The filename (including extension) to save as.
 * @param {string|number} postId   The figure's post ID.
 * @param {string}        nonce    A nonce valid for the 'save_figure_fields' action.
 * @return {Promise<string|null>} The public URL the file was saved to, or null on failure.
 */
async function savePngToServer(pngBlob, fileName, postId, nonce) {
	if (!nonce) {
		console.error('Error: figure upload nonce is missing.');
		return null;
	}

	const pngFile = new File([pngBlob], fileName, {
		type: 'image/png',
	});

	const formData = new FormData();
	formData.append('action', 'custom_file_upload');
	formData.append('post_id', postId);
	formData.append('figure_nonce', nonce);
	formData.append('uploaded_file', pngFile);

	const ajaxUrl = window.location.origin + '/wp-admin/admin-ajax.php';

	try {
		const response = await fetch(ajaxUrl, {
			method: 'POST',
			body: formData,
			credentials: 'same-origin',
		});
		const result = await response.json();

		if (!result.success) {
			console.error('PNG upload failed:', result.data);
			return null;
		}

		// custom_file_upload_handler() returns 'path' as the server's absolute
		// filesystem path (ABSPATH + ...), not a browser-fetchable URL - build
		// the real public URL ourselves from the known upload location instead
		// (wp-content/data/figure_{postId}/{fileName}, same pattern the figure's
		// own figure_iframe_code URL uses).
		return `${window.location.origin}/wp-content/data/figure_${postId}/${fileName}`;
	} catch (error) {
		console.error('AJAX error uploading PNG:', error);
		return null;
	}
}

/**
 * Fetches the bytes for a figure's image, for embedding into an exported PPTX or
 * RTF file.
 *
 * External figures' images live on a third-party host (eg NASA's SDO) that
 * doesn't send an Access-Control-Allow-Origin header, so this page's own
 * fetch() of that URL is blocked by the browser's CORS policy. Server-side
 * HTTP requests aren't subject to that restriction, so External images are
 * routed through the proxy_external_image AJAX action instead. Internal
 * figure images and Interactive figures' server-rendered PNG snapshots are
 * same-origin and can be fetched directly.
 *
 * @param {string}  imageUrl   The image URL to fetch.
 * @param {boolean} isExternal Whether imageUrl points to a third-party host.
 * @return {Promise<{blob: Blob, contentType: string}>} The image bytes and MIME type.
 */
async function fetchFigureImage(imageUrl, isExternal) {
	if (!isExternal) {
		const response = await fetch(imageUrl);
		if (!response.ok) {
			throw new Error(
				`Network response was not ok: ${response.statusText}`
			);
		}
		return {
			blob: await response.blob(),
			contentType: response.headers.get('content-type'),
		};
	}

	const ajaxUrl = window.location.origin + '/wp-admin/admin-ajax.php';
	const params = new URLSearchParams({
		action: 'proxy_external_image',
		image_url: imageUrl,
		figure_nonce: figureNonce,
	});
	const response = await fetch(`${ajaxUrl}?${params.toString()}`, {
		credentials: 'same-origin',
	});
	const result = await response.json();

	if (!result.success) {
		throw new Error(
			(result.data && result.data.message) ||
				'Failed to proxy external image.'
		);
	}

	const byteString = atob(result.data.base64);
	const byteArray = new Uint8Array(byteString.length);
	for (let i = 0; i < byteString.length; i++) {
		byteArray[i] = byteString.charCodeAt(i);
	}

	return {
		blob: new Blob([byteArray], { type: result.data.contentType }),
		contentType: result.data.contentType,
	};
}

// What a report says in the place of an image that it can't show.
const IMAGE_MISSING = "The image of this figure couldn't be added.";

/**
 * Makes a PNG of an image of another kind, such as SVG, WebP or GIF, which an
 * RTF file can't hold.
 *
 * @param {HTMLImageElement} img  The image, loaded.
 * @param {string}           type Its MIME type.
 * @return {Promise<Blob>} The PNG.
 */
async function imageToPng(img, type) {
	const canvas = document.createElement('canvas');
	// A drawing (SVG) is sharp at any size: enough for 6 inches at 300 dpi.
	const scale = type.startsWith('image/svg')
		? Math.max(1, 1800 / img.naturalWidth)
		: 1;
	canvas.width = Math.round(img.naturalWidth * scale);
	canvas.height = Math.round(img.naturalHeight * scale);
	canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
	const png = await new Promise((resolve) =>
		canvas.toBlob(resolve, 'image/png')
	);
	if (!png) {
		throw new Error('Unable to convert the image.');
	}
	return png;
}

/**
 * Click handler for the "Export Figures" button.
 *
 * Collects the checked figure checkboxes, builds an intro sentence from the
 * selected Instance's name and today's date, and hands off to downloadRTF() or
 * downloadPPTX() depending on the chosen export format. The submit button is
 * disabled and the spinner shown until the export finishes. Alerts the user if
 * no Instance or no figures are selected.
 *
 * @return {Promise<void>}
 */
async function downloadFile() {
	const instanceSelect = document.getElementById('location');
	const instanceValue = instanceSelect.value.trim();
	if (instanceValue !== '') {
		// Find the option with the specified value
		let instanceValueText = '';
		for (const option of instanceSelect.options) {
			if (option.value === instanceValue) {
				instanceValueText = option.text; // Get the text associated with this option
				break;
			}
		}

		const selectedCheckBoxes = [];
		// Select all checkboxes associated with Figures
		const checkboxes = document.querySelectorAll('[name^="figure"]');
		// Loop through each checkbox and check it (or uncheck it)

		checkboxes.forEach((checkbox) => {
			if (checkbox.checked) {
				selectedCheckBoxes.push(checkbox.value);
			}
		});

		if (selectedCheckBoxes.length > 0) {
			const currentDate = getFormattedDate();
			const introSentence =
				'Selected figures for ' +
				instanceValueText +
				', ' +
				currentDate +
				'.';

			const fileType = document.querySelector(
				'input[name="exportFormat"]:checked'
			).value;

			const submitButton = document.getElementById('submit');
			const exportSpinner = document.getElementById('exportSpinner');
			submitButton.disabled = true;
			exportSpinner.classList.add('is-active');
			try {
				if (fileType === 'document') {
					await downloadRTF(introSentence, selectedCheckBoxes);
				} else {
					await downloadPPTX(introSentence, selectedCheckBoxes);
				}
			} finally {
				submitButton.disabled = false;
				exportSpinner.classList.remove('is-active');
			}
		} else {
			alert('No Figures selected.');
		}
	} else {
		alert('No Instance selected.');
	}
}

/**
 * The text of a title as the REST API gives it, where some letters are HTML
 * codes, such as "&#038;" for "&".
 *
 * @param {string} html The title.
 * @return {string} Plain text.
 */
function titleToText(html) {
	return new DOMParser().parseFromString(html, 'text/html').body.textContent;
}

const CAPTION_BLOCK =
	/^(P|DIV|UL|OL|LI|H[1-6]|BLOCKQUOTE|PRE|TABLE|TR|TD|TH|DL|DT|DD|FIGURE|FIGCAPTION|HR)$/;
const CAPTION_FORMATS = {
	STRONG: 'bold',
	B: 'bold',
	EM: 'italic',
	I: 'italic',
	U: 'underline',
	SUB: 'subscript',
	SUP: 'superscript',
};

/**
 * Reads a caption, for writing it in a kind of file that isn't HTML.
 *
 * @param {string|null|undefined} caption The caption, as the text editor stores it.
 * @return {{item: boolean, lines: Object[][]}[]} Its paragraphs. Each has lines, which are lists
 *                                                of pieces of text that look the same: { text,
 *                                                bold, italic, underline, subscript, superscript,
 *                                                href }. An item is a paragraph of a list.
 */
function readCaption(caption) {
	const paragraphs = [];
	let current = null;

	const add = (text, format) => {
		if (!current) {
			current = { item: false, lines: [[]] };
			paragraphs.push(current);
		}
		current.lines[current.lines.length - 1].push({ ...format, text });
	};

	const read = (parent, format) => {
		for (const node of parent.childNodes) {
			if (node.nodeType === Node.TEXT_NODE) {
				let text = node.textContent.replace(/[ \t\r\n]+/g, ' ');
				if (!current?.lines[current.lines.length - 1].length) {
					text = text.replace(/^ /, '');
				}
				if (text) {
					add(text, format);
				}
			}
			if (
				node.nodeType !== Node.ELEMENT_NODE ||
				['SCRIPT', 'STYLE'].includes(node.nodeName)
			) {
				continue;
			}
			if (node.nodeName === 'BR') {
				current?.lines.push([]);
				continue;
			}
			const isBlock = CAPTION_BLOCK.test(node.nodeName);
			if (isBlock) {
				current = null;
			}
			if (node.nodeName === 'LI') {
				const number = [...parent.children].indexOf(node) + 1;
				add(
					parent.nodeName === 'OL' ? `${number}. ` : '\u2022 ',
					format
				);
				current.item = true;
			}
			const own = { ...format };
			if (CAPTION_FORMATS[node.nodeName]) {
				own[CAPTION_FORMATS[node.nodeName]] = true;
			}
			// The editor's underline button makes a <span>.
			if (node.style?.textDecoration.includes('underline')) {
				own.underline = true;
			}
			if (
				node.nodeName === 'A' &&
				/^(https?|mailto):/.test(node.href) &&
				!node.getAttribute('href').startsWith('#')
			) {
				own.href = node.href;
			}
			read(node, own);
			if (isBlock) {
				current = null;
			}
		}
	};

	read(
		new DOMParser().parseFromString(editorTextToHtml(caption), 'text/html')
			.body,
		{}
	);
	const found = paragraphs.filter(({ lines }) =>
		lines.some((line) => line.some(({ text }) => text.trim()))
	);
	return found.length
		? found
		: [{ item: false, lines: [[{ text: 'None' }]] }];
}

/**
 * A caption as pieces of text for a PPTX slide. The text of links is kept, but
 * not their address.
 *
 * @param {string|null|undefined} caption The caption, as the text editor stores it.
 * @return {Object[]} Text for PptxGenJS's addText().
 */
function captionToPptx(caption) {
	const lines = [];
	readCaption(caption).forEach((paragraph, index, all) => {
		// An empty line between paragraphs, but not within a list.
		if (index && !(paragraph.item && all[index - 1].item)) {
			lines.push([]);
		}
		lines.push(...paragraph.lines);
	});
	return lines.flatMap((line, index) => {
		const pieces = (line.length ? line : [{ text: '' }]).map((piece) => ({
			text: piece.text,
			options: {
				color: EXPORT_COLOR_BODY,
				...(piece.bold && { bold: true }),
				...(piece.italic && { italic: true }),
				...(piece.underline && { underline: { style: 'sng' } }),
				...(piece.subscript && { subscript: true }),
				...(piece.superscript && { superscript: true }),
			},
		}));
		if (index < lines.length - 1) {
			pieces[pieces.length - 1].options.breakLine = true;
		}
		return pieces;
	});
}

/**
 * Draws a thin accent-colored horizontal rule across a slide, used as a
 * divider under slide/section titles.
 *
 * @param {Object} slide A PptxGenJS slide.
 * @param {number} y     Vertical position of the rule, in inches.
 * @return {void}
 */
function addDividerLine(slide, y) {
	slide.addShape('line', {
		x: 0.5,
		y,
		w: 9,
		h: 0,
		line: { color: EXPORT_COLOR_ACCENT, width: 1.5 },
	});
}

/**
 * Builds a PPTX deck of the selected figures and triggers its download as
 * export-figures.pptx.
 *
 * The first slide holds the intro text. Each figure then gets its own slide
 * with a title row (figure, Scene and Modal names), its short and long
 * captions, its image (for Internal, External and Interactive figures, or a
 * placeholder note for Code figures), and a slide number.
 *
 * @param {string}   introText          The title text for the first slide.
 * @param {string[]} selectedCheckBoxes Values of the checked figure checkboxes, each
 *                                      a JSON list: [ figureID, figureTitle, sceneTitle, modalTitle ].
 * @return {Promise<void>}
 */
async function downloadPPTX(introText, selectedCheckBoxes) {
	// Create a new presentation
	const pptx = new PptxGenJS();

	let figureImageURL;
	// Add first slide with text and image
	const slide1 = pptx.addSlide();
	slide1.addShape('rect', {
		x: 0,
		y: 0,
		w: '100%',
		h: 0.2,
		fill: { color: EXPORT_COLOR_ACCENT },
		line: { type: 'none' },
	});
	slide1.addText(introText, {
		x: 0.5,
		y: 3,
		w: 9,
		h: 1,
		fontSize: 28,
		bold: true,
		color: EXPORT_COLOR_ACCENT,
		align: 'center',
	});

	let slideNumber = 1;
	for (const targetCheckbox of selectedCheckBoxes) {
		slideNumber++;
		const newSlide = pptx.addSlide();
		const targetFields = JSON.parse(targetCheckbox);

		const protocol = window.location.protocol;
		const host = window.location.host;
		const restFigureURL = `${protocol}//${host}/wp-json/wp/v2/figure?_fields=id,title,figure_path,figure_image,figure_external_url,figure_iframe_code,figure_caption_short,figure_caption_long&include=${targetFields[0]}`;
		const figureResponse = await fetch(restFigureURL);
		const figureData = await figureResponse.json();

		const titleRow =
			targetFields[1] +
			' (Scene: ' +
			targetFields[2] +
			', Modal: ' +
			targetFields[3] +
			')';
		newSlide.addText(titleRow, {
			x: 0.5,
			y: 0.15,
			w: 9,
			h: 0.5,
			fontSize: 20,
			bold: true,
			color: EXPORT_COLOR_ACCENT,
		});
		addDividerLine(newSlide, 0.68);
		newSlide.addText(
			[
				{
					text: 'Short Caption: ',
					options: { bold: true, color: EXPORT_COLOR_LABEL },
				},
				...captionToPptx(figureData[0].figure_caption_short),
			],
			{ x: 0.5, y: 0.8, w: 9, h: 0.6, fontSize: 11, valign: 'top' }
		);
		newSlide.addText(
			[
				{
					text: 'Long Caption: ',
					options: { bold: true, color: EXPORT_COLOR_LABEL },
				},
				...captionToPptx(figureData[0].figure_caption_long),
			],
			{ x: 0.5, y: 1.5, w: 9, h: 0.7, fontSize: 11, valign: 'top' }
		);

		const figureLocation = figureData[0].figure_path;
		switch (figureLocation) {
			case 'Internal':
				figureImageURL = figureData[0].figure_image;
				await addImageToSlide(newSlide, figureImageURL, false);
				break;
			case 'External':
				figureImageURL = figureData[0].figure_external_url;
				await addImageToSlide(newSlide, figureImageURL, true);
				break;
			case 'Interactive':
				figureImageURL = await getInteractiveFigureImageURL(
					figureData[0].id,
					figureData[0].figure_iframe_code
				);
				await addImageToSlide(newSlide, figureImageURL, false);
				break;
			case 'Code':
				addNoteToSlide(
					newSlide,
					"No image shown for 'Code' based figures."
				);
				break;
		}

		newSlide.addText(String(slideNumber), {
			x: 9.2,
			y: 5.35,
			w: 0.5,
			h: 0.25,
			fontSize: 9,
			color: EXPORT_COLOR_LABEL,
			align: 'right',
		});
	}
	// Generate and download the pptx file
	pptx.writeFile({ fileName: 'export-figures.pptx' });
}

/**
 * Fetches a figure image and places it on a slide, 6 inches wide with its
 * height scaled to preserve the image's aspect ratio. Errors are logged and
 * the slide gets a note instead.
 *
 * @param {Object}      slide      A PptxGenJS slide.
 * @param {string|null} imageUrl   The image URL to fetch.
 * @param {boolean}     isExternal Whether imageUrl points to a third-party host (see fetchFigureImage()).
 * @return {Promise<void>}
 */
async function addImageToSlide(slide, imageUrl, isExternal) {
	try {
		if (!imageUrl) {
			throw new Error('The figure has no image.');
		}
		const { blob } = await fetchFigureImage(imageUrl, isExternal);
		const base64Image = await convertBlobToBase64(blob);
		const img = new Image();

		// Wait for image to load and get its dimensions
		img.src = URL.createObjectURL(blob);
		await img.decode();

		// Original image dimensions
		const originalWidth = img.width;
		const originalHeight = img.height;

		// Desired width for the slide image
		const slideWidth = 6; // in inches
		const aspectRatio = originalWidth / originalHeight;

		// Calculate height based on the aspect ratio
		const slideHeight = slideWidth / aspectRatio;

		slide.addImage({
			data: base64Image,
			x: 0.5,
			y: 2,
			w: slideWidth, // Specify width
			h: slideHeight, // Specify height
		});
	} catch (error) {
		console.error('Error loading image:', error);
		addNoteToSlide(slide, IMAGE_MISSING);
	}
}

/**
 * Puts a note on a slide in the place of an image.
 *
 * @param {Object} slide A PptxGenJS slide.
 * @param {string} text  The note.
 * @return {void}
 */
function addNoteToSlide(slide, text) {
	slide.addText(text, {
		x: 0.5,
		y: 2.3,
		w: 6,
		h: 1,
		fontSize: 14,
		italic: true,
		color: EXPORT_COLOR_LABEL,
	});
}

/**
 * Converts a blob to a base64 data URL, the format PptxGenJS expects for
 * embedded image data.
 *
 * @param {Blob} blob The data to convert.
 * @return {Promise<string>} The data URL (eg "data:image/png;base64,...").
 */
function convertBlobToBase64(blob) {
	return new Promise((resolve, reject) => {
		const reader = new FileReader();
		reader.onloadend = () => resolve(reader.result);
		reader.onerror = reject;
		reader.readAsDataURL(blob);
	});
}

/**
 * Click handler for the "Select all figures" checkbox. Checks every figure
 * checkbox and disables them while the master box is checked; unchecking the
 * master box unchecks and re-enables them.
 *
 * @return {void}
 */
function selectAll() {
	const checkBoxStatus = document.getElementById('masterCheckBox').checked;

	// Select all checkboxes associated with Figures
	const checkboxes = document.querySelectorAll('[name^="figure"]');
	// Loop through each checkbox and check it (or uncheck it)
	checkboxes.forEach((checkbox) => {
		checkbox.checked = checkBoxStatus;
		checkbox.disabled = checkBoxStatus;
	});
}

/**
 * Formats today's date for the export's intro sentence.
 *
 * @return {string} The date as "Month D, YYYY" (eg "October 6, 2026").
 */
function getFormattedDate() {
	const date = new Date();

	// Define an array with month names
	const months = [
		'January',
		'February',
		'March',
		'April',
		'May',
		'June',
		'July',
		'August',
		'September',
		'October',
		'November',
		'December',
	];

	// Extract the month, day, and year
	const month = months[date.getMonth()]; // Get month name from array
	const day = date.getDate();
	const year = date.getFullYear();

	// Return formatted date string
	return `${month} ${day}, ${year}`;
}

/**
 * Fetches a figure image and encodes it as an RTF \pict group (hex-encoded
 * bytes), displayed at up to 6 inches wide with its aspect ratio preserved,
 * followed by two paragraph breaks. RTF holds PNG and JPEG images; those of
 * another kind are converted to PNG.
 *
 * @param {string|null} imageUrl   The image URL to fetch.
 * @param {boolean}     isExternal Whether imageUrl points to a third-party host (see fetchFigureImage()).
 * @return {Promise<string>} The RTF picture markup, or a note if the image couldn't be added.
 */
async function imageToRtf(imageUrl, isExternal) {
	try {
		if (!imageUrl) {
			throw new Error('The figure has no image.');
		}
		const { blob, contentType } = await fetchFigureImage(
			imageUrl,
			isExternal
		);

		// \picw/\pich must match the image's real pixel dimensions - a
		// mismatch (eg a hardcoded placeholder) causes RTF readers to
		// silently corrupt/truncate everything in the document after
		// this picture. \picwgoal/\pichgoal (in twips, 1440 per inch)
		// control the on-page display size independently.
		const objectURL = URL.createObjectURL(blob);
		const img = new Image();
		img.src = objectURL;
		await img.decode();
		let picWidth = img.naturalWidth;
		let picHeight = img.naturalHeight;

		const maxGoalWidth = 6 * 1440; // 6 inches, matching the PPTX export's slide image width
		const goalWidth = Math.min(maxGoalWidth, picWidth * 15); // 15 twips/px at 96 DPI
		const goalHeight = Math.round((goalWidth / picWidth) * picHeight);

		let picture = blob;
		if (!['image/png', 'image/jpeg'].includes(contentType)) {
			picture = await imageToPng(img, contentType ?? '');
			({ width: picWidth, height: picHeight } =
				await createImageBitmap(picture));
		}
		URL.revokeObjectURL(objectURL);

		// Convert image to hex string as RTF requires hex format
		const byteArray = new Uint8Array(await picture.arrayBuffer());
		let hexImage = '';
		for (let i = 0; i < byteArray.length; i++) {
			hexImage += byteArray[i].toString(16).padStart(2, '0');
		}

		const blipType =
			contentType === 'image/jpeg' ? '\\jpegblip' : '\\pngblip';
		return `{\\pict${blipType}\\picw${picWidth}\\pich${picHeight}\\picwgoal${goalWidth}\\pichgoal${goalHeight}
				${hexImage}}\\par\\par`;
	} catch (error) {
		console.error('Error fetching image:', error);
		return noteToRtf(IMAGE_MISSING);
	}
}

/**
 * A note in the place of an image, for an RTF file.
 *
 * @param {string} text The note.
 * @return {string} The RTF paragraph.
 */
function noteToRtf(text) {
	return `\\pard\\fs28\\i\\cf3 ${textToRtf(text)}\\i0\\cf0\\par`;
}

/**
 * RTF color table matching EXPORT_COLOR_ACCENT/LABEL/BODY above (RTF wants RGB
 * triples, not hex): index 0 is left blank for "auto", so \cf1/\cf2/\cf3 below
 * map to accent/label/body respectively.
 *
 * @type {string}
 */
const RTF_COLOR_TABLE =
	'{\\colortbl;\\red34\\green113\\blue177;\\red80\\green87\\blue94;\\red60\\green67\\blue74;}';

/**
 * Empty paragraph with only a bottom border - renders as a horizontal rule.
 *
 * @type {string}
 */
const RTF_DIVIDER = '{\\pard\\brdrb\\brdrs\\brdrw10\\brsp60\\par}';

/**
 * Builds an RTF document of the selected figures and triggers its download as
 * figure-export.rtf.
 *
 * The document opens with the centered intro text, then for each figure adds
 * a title row (figure, Scene and Modal names), its image (for Internal,
 * External and Interactive figures, or a placeholder note for Code figures),
 * and its short and long captions.
 *
 * @param {string}   introText          The heading text for the top of the document.
 * @param {string[]} selectedCheckBoxes Values of the checked figure checkboxes, each
 *                                      a JSON list: [ figureID, figureTitle, sceneTitle, modalTitle ].
 * @return {Promise<void>}
 */
async function downloadRTF(introText, selectedCheckBoxes) {
	// Create RTF content
	let rtfContent =
		'{\\rtf1\\ansi\\ansicpg1252\\deff0' +
		'{\\fonttbl{\\f0 Arial;}}' +
		RTF_COLOR_TABLE +
		'\\f0' +
		'\\qc\\b\\fs36\\cf1 ' +
		textToRtf(introText) +
		'\\b0\\cf0\\ql\\par' +
		RTF_DIVIDER +
		'\\par';

	let targetFields;
	let titleRow;
	const protocol = window.location.protocol;
	const host = window.location.host;
	let figureCaptionShort;
	let figureCaptionLong;
	let figureLocation;
	let figureImageURL;

	for (const targetCheckbox of selectedCheckBoxes) {
		targetFields = JSON.parse(targetCheckbox);
		titleRow = textToRtf(
			targetFields[1] +
				' (Scene: ' +
				targetFields[2] +
				', Modal: ' +
				targetFields[3] +
				')'
		);
		rtfContent =
			rtfContent +
			'\\pard\\sb200\\sa60\\b\\fs32\\cf1 ' +
			titleRow +
			'\\b0\\cf0\\par' +
			RTF_DIVIDER;
		const restFigureURL = `${protocol}//${host}/wp-json/wp/v2/figure?_fields=id,title,figure_path,figure_image,figure_external_url,figure_iframe_code,figure_caption_short,figure_caption_long&include=${targetFields[0]}`;
		const figureResponse = await fetch(restFigureURL);
		const figureData = await figureResponse.json();
		figureCaptionShort = captionToRtf(figureData[0].figure_caption_short);
		figureCaptionLong = captionToRtf(figureData[0].figure_caption_long);
		figureLocation = figureData[0].figure_path;

		switch (figureLocation) {
			case 'Internal':
				figureImageURL = figureData[0].figure_image;
				rtfContent =
					rtfContent + (await imageToRtf(figureImageURL, false));
				break;
			case 'External':
				figureImageURL = figureData[0].figure_external_url;
				rtfContent =
					rtfContent + (await imageToRtf(figureImageURL, true));
				break;
			case 'Interactive':
				figureImageURL = await getInteractiveFigureImageURL(
					figureData[0].id,
					figureData[0].figure_iframe_code
				);
				rtfContent =
					rtfContent + (await imageToRtf(figureImageURL, false));
				break;
			case 'Code':
				rtfContent =
					rtfContent +
					noteToRtf("No image shown for 'Code' based figures.");
				break;
		}

		rtfContent =
			rtfContent +
			'\\pard\\sa80\\fs28\\b\\cf2 Short Caption: \\b0\\cf3 ' +
			figureCaptionShort +
			'\\par';
		rtfContent =
			rtfContent +
			'\\pard\\sa200\\fs28\\b\\cf2 Long Caption: \\b0\\cf3 ' +
			figureCaptionLong +
			'\\par';
	}

	rtfContent = rtfContent + '}';
	// Create a Blob with the RTF content
	const blob = new Blob([rtfContent], { type: 'application/rtf' });

	// Create a link element and trigger the download
	const link = document.createElement('a');
	link.href = URL.createObjectURL(blob);
	link.download = 'figure-export.rtf';
	link.click();
}

/**
 * Escapes RTF's structural control characters so literal backslashes or curly
 * braces in source text can't unbalance the document's group nesting -
 * unbalanced groups cause RTF readers to silently drop everything rendered
 * after the mismatch, which looks like only the first figure exported.
 *
 * Letters other than those of English become codes (as signed 16-bit numbers),
 * because an RTF file can't hold them.
 *
 * @param {string} text The raw text.
 * @return {string} The text for an RTF file.
 */
function textToRtf(text) {
	return text
		.replace(/[\\{}]/g, '\\$&')
		.replace(/[^\x00-\x7f]/g, (letter) => {
			const code = letter.charCodeAt(0);
			return `\\u${code > 32767 ? code - 65536 : code}?`;
		});
}

// How RTF turns a kind of formatting on and off.
const RTF_FORMATS = {
	bold: ['\\b', '\\b0'],
	italic: ['\\i', '\\i0'],
	underline: ['\\ul', '\\ulnone'],
	subscript: ['\\sub', '\\nosupersub'],
	superscript: ['\\super', '\\nosupersub'],
};

/**
 * A caption as RTF text, with its formatting, lines, paragraphs and links.
 *
 * @param {string|null|undefined} caption The caption, as the text editor stores it.
 * @return {string} The RTF-formatted caption, or 'None' if the caption is empty.
 */
function captionToRtf(caption) {
	const pieceToRtf = ({ text, href, ...piece }) => {
		const formats = Object.keys(RTF_FORMATS).filter((name) => piece[name]);
		const on = formats.map((name) => RTF_FORMATS[name][0]).join('');
		const off = formats
			.reverse()
			.map((name) => RTF_FORMATS[name][1])
			.join('');
		const rtf = on ? `${on} ${textToRtf(text)}${off} ` : textToRtf(text);
		return href
			? `{\\field{\\*\\fldinst HYPERLINK "${textToRtf(href)}"}{\\fldrslt ${rtf}}}`
			: rtf;
	};
	return readCaption(caption)
		.map(({ lines }) =>
			lines.map((line) => line.map(pieceToRtf).join('')).join('\\line ')
		)
		.join('\\par ');
}

/**
 * Asks the REST API for all posts that match, however many there are. It gives
 * at most 100 at a time.
 *
 * @param {string} type   The post type.
 * @param {string} filter The rest of the query, such as "&figure_modal=12".
 * @return {Promise<{id: number, title: string}[]>} The posts, by title.
 */
async function getAllPosts(type, filter) {
	const posts = [];
	let pages = 1;
	for (let page = 1; page <= pages; page++) {
		// By ID, as posts with the same title have no fixed order: one could
		// then be on two pages, and another on none.
		const response = await fetch(
			`${window.location.origin}/wp-json/wp/v2/${type}?_fields=id,title&orderby=id&order=asc&per_page=100&page=${page}${filter}`
		);
		if (!response.ok) {
			throw new Error(`Unable to list posts: ${response.status}`);
		}
		pages = Number(response.headers.get('X-WP-TotalPages'));
		posts.push(...(await response.json()));
	}
	return posts
		.map(({ id, title }) => ({ id, title: titleToText(title.rendered) }))
		.sort((a, b) => a.title.localeCompare(b.title));
}

/**
 * Click handler for the "Choose Instance" button.
 *
 * Queries the REST API for the selected Instance's Scenes, each Scene's
 * Modals, and each Modal's Figures, and renders them into #optionCanvas as a
 * nested checkbox tree (with a "Select all figures" master checkbox). Below
 * the tree it adds the Document/Slide export format radio buttons, the
 * "Export Figures" button and its spinner. Alerts the user if no Instance is
 * selected.
 *
 * @return {Promise<void>}
 */
async function generateFigureOptions() {
	// Get the integer value of "Location" select element
	// (the value of its blank option is a space)
	const instanceID = document.getElementById('location').value.trim();

	// Empty the target div tag of any existing content
	const divCanvas = document.getElementById('optionCanvas');
	divCanvas.innerHTML = '';

	// If Location select element is not blank, execute code
	if (instanceID === '') {
		alert('No Instance selected.');
	} else {
		// document.getElementsByName("submit")[0].style.display = "block";

		try {
			// Fetch the scene data
			const scenes = await getAllPosts(
				'scene',
				`&scene_location=${instanceID}`
			);

			const masterCheckBox = document.createElement('input');
			masterCheckBox.type = 'checkbox';
			masterCheckBox.id = 'masterCheckBox';
			masterCheckBox.classList.add('masterCheckBox');
			masterCheckBox.name = 'masterCheckBox';
			masterCheckBox.addEventListener('click', selectAll);
			const masterCheckBoxLabel = document.createElement('label');
			masterCheckBoxLabel.setAttribute('for', 'masterCheckBox');
			masterCheckBoxLabel.innerHTML = 'Select all figures';
			//sceneHeader.appendChild(document.createElement("p"));
			divCanvas.appendChild(masterCheckBox);
			divCanvas.appendChild(masterCheckBoxLabel);
			divCanvas.appendChild(document.createElement('hr'));
			for (const { id: sceneID, title: sceneTitle } of scenes) {
				const sceneHeader = document.createElement('div');
				sceneHeader.textContent = `Scene: ${sceneTitle}`;
				sceneHeader.classList.add('sceneHeader');

				const modals = await getAllPosts(
					'modal',
					`&modal_scene=${sceneID}&icon_function=modal`
				);
				for (const { id: modalID, title: modalTitle } of modals) {
					const modalHeader = document.createElement('div');
					modalHeader.textContent = `Modal: ${modalTitle}`;
					modalHeader.classList.add('modalHeader');

					const figures = await getAllPosts(
						'figure',
						`&figure_modal=${modalID}`
					);
					for (const {
						id: figureID,
						title: figureTitle,
					} of figures) {
						const figureCheckBox = document.createElement('input');
						figureCheckBox.type = 'checkbox';
						figureCheckBox.id = String(figureID);
						figureCheckBox.name = 'figure' + figureID;
						figureCheckBox.value = JSON.stringify([
							figureID,
							figureTitle,
							sceneTitle,
							modalTitle,
						]);
						const checkBoxLabel = document.createElement('label');
						checkBoxLabel.setAttribute('for', figureID.toString());
						checkBoxLabel.textContent = figureTitle;
						checkBoxLabel.classList.add('checkBoxLabel');

						const figureCheckBoxContainer =
							document.createElement('div');
						figureCheckBoxContainer.classList.add('figureCheckBox');
						figureCheckBoxContainer.appendChild(figureCheckBox);
						figureCheckBoxContainer.appendChild(checkBoxLabel);
						modalHeader.appendChild(figureCheckBoxContainer);
					}
					// Append the Modal title to the target div tag
					sceneHeader.appendChild(modalHeader);
				}

				// Append the Scene title to the target div tag
				divCanvas.appendChild(sceneHeader);
			}

			divCanvas.appendChild(document.createElement('hr'));
			const radioGroupDescription = document.createElement('div');
			radioGroupDescription.classList.add('RadioGroup');
			radioGroupDescription.innerHTML = 'Select export format:';
			divCanvas.appendChild(radioGroupDescription);
			const radioDocument = document.createElement('input');
			radioDocument.type = 'radio';
			radioDocument.id = 'document';
			radioDocument.name = 'exportFormat';
			radioDocument.value = 'document';
			radioDocument.checked = true;
			divCanvas.appendChild(radioDocument);
			const radioDocumentLabel = document.createElement('label');
			radioDocumentLabel.classList.add('radioFormat');
			radioDocumentLabel.innerHTML = 'Document';
			radioDocumentLabel.setAttribute('for', 'document');
			divCanvas.appendChild(radioDocumentLabel);
			const radioSlide = document.createElement('input');
			radioSlide.type = 'radio';
			radioSlide.id = 'slide';
			radioSlide.name = 'exportFormat';
			radioSlide.value = 'slide';
			divCanvas.appendChild(radioSlide);
			const radioSlideLabel = document.createElement('label');
			radioSlideLabel.classList.add('radioFormat');
			radioSlideLabel.innerHTML = 'Slide';
			radioSlideLabel.setAttribute('for', 'slide');
			divCanvas.appendChild(radioSlideLabel);
			const submitButton = document.createElement('input');
			submitButton.name = 'submit';
			submitButton.id = 'submit';
			submitButton.type = 'submit';
			submitButton.classList.add('button', 'button-primary');
			submitButton.value = 'Export Figures';
			submitButton.addEventListener('click', downloadFile); // downloadRTF);
			divCanvas.appendChild(document.createElement('p'));
			divCanvas.appendChild(submitButton);
			// Core WP admin spinner (wp-admin/css/common.css) - already loaded on
			// every admin page, just needs .is-active toggled to show/hide it.
			const exportSpinner = document.createElement('span');
			exportSpinner.id = 'exportSpinner';
			exportSpinner.classList.add('spinner');
			exportSpinner.style.float = 'none';
			exportSpinner.style.verticalAlign = 'middle';
			exportSpinner.style.marginLeft = '8px';
			divCanvas.appendChild(exportSpinner);
			//  <input type="submit" name="submit" id="submit" class="button button-primary" value="Export Figures" style="display: block;"></input>
		} catch (error) {
			console.error('Error fetching data:', error);
		}
	}
}

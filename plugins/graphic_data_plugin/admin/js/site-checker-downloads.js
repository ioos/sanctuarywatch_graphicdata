/**
 * The reports of the Site Checker as a CSV or PDF file.
 *
 * Both are made in the browser. The PDF is written by hand rather than with a
 * library, as it only has text, lines and links.
 *
 * @module @graphic-data/site-checker-downloads
 * @package
 */

/**
 * One problem that the Site Checker found.
 *
 * @typedef {Object} ReportRow
 * @property {string} post    Title of the post.
 * @property {string} type    Post type: instance, scene, modal or figure.
 * @property {string} field   Name of the field, or an empty string.
 * @property {string} problem What is wrong.
 * @property {string} address The broken link, or the image without alt text.
 * @property {string} target  Where the address leads to in the PDF.
 * @property {string} edit    Address of the edit screen of the post.
 * @property {string} fix     Address of the screen where the problem can be fixed.
 */

/**
 * The result of one check.
 *
 * @typedef {Object} ReportSection
 * @property {string}                                                   title   Name of the check.
 * @property {{ label: string, key: keyof ReportRow, width: number }[]} columns Columns in the PDF.
 * @property {ReportRow[]}                                              rows    The problems.
 */

/**
 * Everything that a file has.
 *
 * @typedef {Object} Report
 * @property {string}          siteName Name of the site.
 * @property {string}          siteUrl  Address of the site.
 * @property {string}          scope    Name of the instance, or "All Instances".
 * @property {Date}            date     When the checks were run.
 * @property {ReportSection[]} sections The checks.
 */

const CSV_COLUMNS = /** @type {const} */ ([
	['Post', 'post'],
	['Type', 'type'],
	['Field', 'field'],
	['Problem', 'problem'],
	['Address', 'address'],
	['Where to fix it', 'fix'],
]);

/**
 * Write a value as a cell of a CSV file.
 *
 * Spreadsheets run a cell that begins with one of these characters as a
 * formula, and titles can be anything: an apostrophe makes it text.
 *
 * @param {string} value Value.
 * @return {string} The cell, in quotes.
 */
function csvCell(value) {
	const text = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
	return `"${text.replace(/"/g, '""')}"`;
}

/**
 * Write a report as CSV, with one row for each problem.
 *
 * @param {Report} report Report.
 * @return {string} Content of the file. It begins with a byte order mark, without which
 *                  Excel doesn't show accents.
 */
export function makeCsv(report) {
	const lines = [
		['Check', ...CSV_COLUMNS.map(([label]) => label)],
		...report.sections.flatMap(({ title, rows }) =>
			rows.map((row) => [
				title,
				...CSV_COLUMNS.map(([, key]) => row[key]),
			])
		),
	];
	return (
		'\uFEFF' +
		lines.map((line) => line.map(csvCell).join(',') + '\r\n').join('')
	);
}

// A page of US Letter on its side, in points.
const PAGE = { width: 792, height: 612, margin: 40 };
const FONT = { size: 9, leading: 12, padding: 4 };
const MAX_LINES = 30; // Of a cell, so that a row always fits on a page.
const TEXT_COLOR = '0.11 0.14 0.15';
const LINK_COLOR = '0.13 0.44 0.69';

// The characters that Windows-1252 has at 0x80 to 0x9F, in order. The others up to 0xFF are as in Unicode.
const WINDOWS_1252 =
	'€\u0081‚ƒ„…†‡ˆ‰Š‹Œ\u008DŽ\u008F\u0090‘’“”•–—˜™š›œ\u009DžŸ';

/**
 * Write text in the encoding of the fonts that every PDF reader has.
 *
 * @param {string} text Text.
 * @return {string|null} One character for each byte, or null if the fonts don't have all characters.
 */
function encodeText(text) {
	let encoded = '';
	for (const character of text) {
		const code = character.codePointAt(0) ?? 0;
		const index = WINDOWS_1252.indexOf(character);
		if (index >= 0) {
			encoded += String.fromCharCode(0x80 + index);
		} else if (
			(code >= 0x20 && code < 0x7f) ||
			(code > 0x9f && code < 0x100)
		) {
			encoded += character;
		} else {
			return null;
		}
	}
	return encoded;
}

/**
 * Write a string of a PDF file.
 *
 * @param {string} bytes One character for each byte.
 * @return {string} The string, in parentheses.
 */
const pdfString = (bytes) => `(${bytes.replace(/[\\()]/g, '\\$&')})`;

/**
 * Write a string of a PDF file that can have any character.
 *
 * @param {string} text Text.
 * @return {string} The string, as UTF-16.
 */
function pdfUnicode(text) {
	let hex = 'FEFF';
	for (let i = 0; i < text.length; i++) {
		hex += text.charCodeAt(i).toString(16).padStart(4, '0');
	}
	return `<${hex}>`;
}

/**
 * Write a report as PDF.
 *
 * @param {Report} report Report.
 * @return {Uint8Array<ArrayBuffer>} Content of the file.
 */
export function makePdf(report) {
	const canvas = document.createElement('canvas');
	const context = canvas.getContext('2d');
	if (!context) {
		throw new Error('This browser cannot make a PDF.');
	}

	/** @type {{ content: string, links: string[] }[]} */
	const pages = [];
	/** @type {{ width: number, height: number, data: string }[]} */
	const images = [];
	let y = 0;

	const fontOf = (/** @type {number} */ size, /** @type {boolean} */ bold) =>
		`${bold ? 'bold ' : ''}${size}px Helvetica, Arial, "Liberation Sans", sans-serif`;

	const widthOf = (
		/** @type {string} */ text,
		/** @type {number} */ size,
		/** @type {boolean} */ bold
	) => {
		context.font = fontOf(100, bold);
		return (context.measureText(text).width * size) / 100;
	};

	const addPage = () => {
		pages.push({ content: '', links: [] });
		y = PAGE.height - PAGE.margin;
	};
	const add = (/** @type {string} */ content) => {
		pages[pages.length - 1].content += content + '\n';
	};
	const number = (/** @type {number} */ value) =>
		String(Math.round(value * 100) / 100);

	/**
	 * Divide text into lines, also within words that are longer than a line, such as addresses.
	 *
	 * @param {string}  text  Text.
	 * @param {number}  width Width of the lines.
	 * @param {number}  size  Size of the font.
	 * @param {boolean} bold  Whether the text is bold.
	 * @return {string[]} The lines.
	 */
	const wrap = (text, width, size, bold) => {
		const lines = [''];
		for (const word of text.trim().split(/\s+/)) {
			const last = lines[lines.length - 1];
			const longer = last ? `${last} ${word}` : word;
			if (widthOf(longer, size, bold) <= width) {
				lines[lines.length - 1] = longer;
				continue;
			}
			if (last) {
				lines.push('');
			}
			for (const character of word) {
				const part = lines[lines.length - 1];
				if (part && widthOf(part + character, size, bold) > width) {
					lines.push(character);
				} else {
					lines[lines.length - 1] = part + character;
				}
			}
		}
		if (lines.length > MAX_LINES) {
			lines.length = MAX_LINES;
			lines[MAX_LINES - 1] = lines[MAX_LINES - 1].slice(0, -1) + '…';
		}
		return lines;
	};

	/**
	 * Write a line of text.
	 *
	 * @param {string}  text     Text.
	 * @param {number}  x        Left edge.
	 * @param {number}  baseline Baseline, from the bottom of the page.
	 * @param {number}  size     Size of the font.
	 * @param {boolean} bold     Whether the text is bold.
	 * @param {string}  color    Color, as in a PDF.
	 * @return {void}
	 */
	const write = (text, x, baseline, size, bold, color) => {
		const encoded = encodeText(text);
		if (encoded !== null) {
			add(
				`BT /${bold ? 'F2' : 'F1'} ${size} Tf ${color} rg ${number(x)} ${number(baseline)} Td ${pdfString(encoded)} Tj ET`
			);
			return;
		}
		// The fonts lack some letters, as of Hawaiian or Chinese names: draw a picture of the line.
		const scale = 4;
		const width = widthOf(text, size, bold) + 2;
		const height = size * 1.4;
		canvas.width = Math.ceil(width * scale);
		canvas.height = Math.ceil(height * scale);
		context.fillStyle = '#fff';
		context.fillRect(0, 0, canvas.width, canvas.height);
		context.fillStyle = `rgb(${color
			.split(' ')
			.map((part) => Math.round(Number(part) * 255))
			.join(',')})`;
		context.font = fontOf(size * scale, bold);
		context.fillText(text, 0, size * scale);
		images.push({
			width: canvas.width,
			height: canvas.height,
			data: window.atob(
				canvas.toDataURL('image/jpeg', 0.92).split(',')[1]
			),
		});
		add(
			`q ${number(width)} 0 0 ${number(height)} ${number(x)} ${number(baseline - height + size)} cm /I${images.length} Do Q`
		);
	};

	/**
	 * Make a part of the page a link.
	 *
	 * @param {string} url    Address.
	 * @param {number} x      Left edge.
	 * @param {number} top    Top edge, from the bottom of the page.
	 * @param {number} width  Width.
	 * @param {number} height Height.
	 * @return {void}
	 */
	const link = (url, x, top, width, height) => {
		const rect = [x, top - height, x + width, top].map(number).join(' ');
		pages[pages.length - 1].links.push(
			`<</Type/Annot/Subtype/Link/Rect[${rect}]/Border[0 0 0]/A<</S/URI/URI${pdfString(new URL(url).href)}>>>>`
		);
	};

	/**
	 * Write a paragraph over the width of the page.
	 *
	 * @param {string}  text  Text.
	 * @param {number}  size  Size of the font.
	 * @param {boolean} bold  Whether the text is bold.
	 * @param {number}  after Space below it.
	 * @return {void}
	 */
	const paragraph = (text, size, bold, after) => {
		const width = PAGE.width - 2 * PAGE.margin;
		for (const line of wrap(text, width, size, bold)) {
			y -= size * 1.3;
			write(line, PAGE.margin, y, size, bold, TEXT_COLOR);
		}
		y -= after;
	};

	const tableHead = (/** @type {ReportSection['columns']} */ columns) => {
		const height = FONT.leading + 2 * FONT.padding;
		const width = PAGE.width - 2 * PAGE.margin;
		add(
			`0.94 0.94 0.95 rg ${PAGE.margin} ${number(y - height)} ${width} ${height} re f`
		);
		let x = PAGE.margin;
		for (const column of columns) {
			write(
				column.label,
				x + FONT.padding,
				y - FONT.padding - FONT.size,
				FONT.size,
				true,
				TEXT_COLOR
			);
			x += column.width;
		}
		y -= height;
	};

	addPage();
	paragraph('Site Checker report', 18, true, 4);
	paragraph(`${report.siteName}, ${report.siteUrl}`, 10, false, 0);
	paragraph(`Instance: ${report.scope}`, 10, false, 0);
	paragraph(
		`Checked on ${report.date.toLocaleString('en-US', { dateStyle: 'long', timeStyle: 'short' })}`,
		10,
		false,
		10
	);

	for (const { title, columns, rows } of report.sections) {
		const table = rows.map((row) => {
			const cells = columns.map(({ key, width }) => {
				const url = { post: row.edit, address: row.target }[
					/** @type {string} */ (key)
				];
				return {
					width,
					url: url && /^https?:/i.test(url) ? url : '',
					lines: wrap(
						row[key] || '',
						width - 2 * FONT.padding,
						FONT.size,
						false
					),
				};
			});
			const lines = Math.max(...cells.map((cell) => cell.lines.length));
			return { cells, height: lines * FONT.leading + 2 * FONT.padding };
		});

		// A heading stays with the first row below it.
		if (y - 60 - (table[0]?.height ?? 0) < PAGE.margin) {
			addPage();
		}
		paragraph(`${title} (${rows.length})`, 13, true, 6);
		if (rows.length === 0) {
			paragraph('No problems found.', 10, false, 12);
			continue;
		}
		tableHead(columns);
		for (const { cells, height } of table) {
			if (y - height < PAGE.margin) {
				addPage();
				tableHead(columns);
			}
			let x = PAGE.margin;
			for (const { width, url, lines } of cells) {
				lines.forEach((line, index) => {
					const top = y - FONT.padding - index * FONT.leading;
					write(
						line,
						x + FONT.padding,
						top - FONT.size,
						FONT.size,
						false,
						url ? LINK_COLOR : TEXT_COLOR
					);
					if (url && line) {
						const length = widthOf(line, FONT.size, false);
						link(url, x + FONT.padding, top, length, FONT.leading);
					}
				});
				x += width;
			}
			y -= height;
			add(
				`0.86 0.86 0.87 RG 0.5 w ${PAGE.margin} ${number(y)} m ${PAGE.width - PAGE.margin} ${number(y)} l S`
			);
		}
		y -= 14;
	}

	// Objects 1 to 5 are the catalog, the pages, the two fonts and the title; then the pictures, and two for each page.
	const firstPage = 6 + images.length;
	const pictures = images
		.map((image, index) => `/I${index + 1} ${6 + index} 0 R`)
		.join('');
	const font = (/** @type {string} */ name) =>
		`<</Type/Font/Subtype/Type1/BaseFont/${name}/Encoding/WinAnsiEncoding>>`;
	const stream = (
		/** @type {string} */ data,
		/** @type {string} */ entries = ''
	) => `<<${entries}/Length ${data.length}>>stream\n${data}\nendstream`;
	const objects = [
		'<</Type/Catalog/Pages 2 0 R/Lang(en-US)/ViewerPreferences<</DisplayDocTitle true>>>>',
		`<</Type/Pages/Count ${pages.length}/Kids[${pages.map((page, index) => `${firstPage + index * 2} 0 R`).join(' ')}]>>`,
		font('Helvetica'),
		font('Helvetica-Bold'),
		`<</Title${pdfUnicode(`Site Checker report: ${report.siteName}`)}>>`,
		...images.map(({ width, height, data }) =>
			stream(
				data,
				`/Type/XObject/Subtype/Image/Width ${width}/Height ${height}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode`
			)
		),
		...pages.flatMap(({ content, links }, index) => [
			`<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${PAGE.width} ${PAGE.height}]/Resources<</Font<</F1 3 0 R/F2 4 0 R>>/XObject<<${pictures}>>>>/Annots[${links.join('')}]/Contents ${firstPage + index * 2 + 1} 0 R>>`,
			stream(
				`${content}BT /F1 8 Tf ${TEXT_COLOR} rg ${PAGE.width - PAGE.margin - 50} 22 Td (Page ${index + 1} of ${pages.length}) Tj ET`
			),
		]),
	];

	let file = '%PDF-1.4\n%\u00E2\u00E3\u00CF\u00D3\n';
	const offsets = objects.map((object, index) => {
		const offset = file.length;
		file += `${index + 1} 0 obj\n${object}\nendobj\n`;
		return `${String(offset).padStart(10, '0')} 00000 n \n`;
	});
	const start = file.length;
	file += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.join('')}trailer\n<</Size ${objects.length + 1}/Root 1 0 R/Info 5 0 R>>\nstartxref\n${start}\n%%EOF\n`;
	return Uint8Array.from(file, (character) => character.charCodeAt(0));
}

/**
 * Make a report into a file, and have the browser save it.
 *
 * @param {Report}        report Report.
 * @param {'csv' | 'pdf'} format Format of the file.
 * @return {void}
 */
export function downloadReport(report, format) {
	const blob =
		format === 'pdf'
			? new Blob([makePdf(report)], {
					type: 'application/pdf',
				})
			: new Blob([makeCsv(report)], { type: 'text/csv;charset=utf-8' });
	const scope = report.scope
		.normalize('NFKD')
		.replace(/[\u0300-\u036f]/g, '')
		.replace(/[^a-z0-9]+/gi, '-')
		.replace(/^-|-$/g, '')
		.toLowerCase();
	const { date } = report;
	const day = [date.getFullYear(), date.getMonth() + 1, date.getDate()]
		.map((part) => String(part).padStart(2, '0'))
		.join('-');
	const link = document.createElement('a');
	link.href = URL.createObjectURL(blob);
	link.download =
		['site-checker', scope, day].filter(Boolean).join('-') + `.${format}`;
	document.body.append(link);
	link.click();
	link.remove();
	// Not at once: some browsers only start to read the file after this.
	setTimeout(() => URL.revokeObjectURL(link.href), 60000);
}

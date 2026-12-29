// Text on these lines is a paragraph of its own; other text gets the breaks only.
const BLOCK =
	'address|article|aside|blockquote|caption|center|dd|details|div|dl|dt|fieldset|figcaption|figure|footer|form|h[1-6]|header|hr|li|main|nav|ol|p|pre|script|section|style|summary|table|tbody|td|tfoot|th|thead|tr|ul';
const BLOCK_TAG = new RegExp(`(</?(?:${BLOCK})(?=[\\s/>])[^>]*>)`, 'i');
const KEEP_AS_IS = ['pre', 'script', 'style'];
const HOLDS_BLOCKS = ['blockquote', 'div', 'section', 'article'];

/**
 * The HTML of a text from WordPress's text editor (TinyMCE).
 *
 * WordPress stores what the editor shows without its <p> and <br>: an empty line
 * stands for a new paragraph (Enter), and a line end for a line break
 * (Shift+Enter). In PHP, wpautop() puts them back; this does it for the texts
 * that scripts show. Line ends can be \r\n (from a form) or \n.
 *
 * Doesn't clean the text: that is done when it is saved.
 *
 * @param {string|null|undefined} text The text as it is stored.
 * @return {string} HTML with paragraphs, or '' if there is no text.
 */
export function editorTextToHtml(text) {
	const open = [];
	return (
		String(text ?? '')
			.replace(/\r\n?/g, '\n')
			// Odd parts are the tags of blocks, and even parts what is between them.
			.split(BLOCK_TAG)
			.map((part, index) => {
				if (index % 2) {
					const name = part.match(/[a-z][a-z0-9]*/i)[0].toLowerCase();
					if (!part.startsWith('</')) {
						if (name !== 'hr') {
							open.push(name);
						}
					} else if (open.includes(name)) {
						open.length = open.lastIndexOf(name);
					}
					return part;
				}
				if (open.some((name) => KEEP_AS_IS.includes(name))) {
					return part;
				}
				if (!part.trim()) {
					return '';
				}
				const lines = part
					.replace(/<[^>]*>/g, (tag) => tag.replace(/\n/g, ' '))
					.replace(/<br\s*\/?>[ \t]*\n?/gi, '\n')
					.replace(/^\s*\n|\n\s*$/g, '');
				const parent = open[open.length - 1];
				const paragraphs = lines.split(/\n[ \t]*\n\s*/);
				if (
					!parent ||
					(HOLDS_BLOCKS.includes(parent) && paragraphs.length > 1)
				) {
					return paragraphs
						.filter((paragraph) => paragraph.trim())
						.map(
							(paragraph) =>
								`<p>${paragraph.replace(/\n/g, '<br>')}</p>`
						)
						.join('');
				}
				return lines.replace(/\n/g, '<br>');
			})
			.join('')
	);
}

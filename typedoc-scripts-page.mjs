/**
 * Builds the "Scripts" page of the JavaScript reference (used by
 * typedoc.config.mjs).
 *
 * TypeDoc only documents what a module exports. This page covers the
 * JavaScript files that export nothing: plain scripts loaded with
 * wp_enqueue_script(), the blocks' index.js and view.js, and theme scripts.
 * For each file it shows the description at the top of the file, the PHP (or
 * block.json) that loads it, and its top-level functions with the first
 * paragraph of their doc comments. Everything is read from the code, so the
 * page stays up to date.
 */

import { readFileSync } from 'node:fs';
import path from 'node:path';
import { globSync } from 'glob';

const PLUGIN = 'plugins/graphic_data_plugin';
const THEME = 'themes/graphic_data_theme';
const SOURCE_URL =
	'https://github.com/ioos/sanctuarywatch_graphicdata/blob/main/';

/**
 * Escapes text for the Markdown page: "<" would otherwise start an HTML tag,
 * and TypeDoc would try to resolve JSDoc link tags (often PHP names here),
 * so those are shown as code.
 *
 * @param {string} text Plain text.
 * @return {string} The escaped text.
 */
function escape(text) {
	return text
		.replace(
			/\{@link(?:code|plain)?\s+([^}|\s]+)(?:[|\s]+([^}]*))?\}/g,
			(match, target, label) =>
				label ? `${label} (\`${target}\`)` : `\`${target}\``
		)
		.replace(/</g, '&lt;');
}

/**
 * Turns the inside of a doc comment into plain lines.
 *
 * @param {string} body The comment without its opening and closing markers.
 * @return {string[]} The lines, without leading asterisks.
 */
function commentLines(body) {
	return body.split('\n').map((line) => line.replace(/^\s*\* ?/, ''));
}

/**
 * Returns the first paragraph of a doc comment, before any blank line or tag.
 *
 * @param {string} body The comment without its opening and closing markers.
 * @return {string} The paragraph on one line.
 */
function firstParagraph(body) {
	const out = [];
	for (const line of commentLines(body)) {
		if (!line.trim() || /^@\w/.test(line.trim())) {
			if (out.length) {
				break;
			}
			continue;
		}
		out.push(line.trim());
	}
	return out.join(' ');
}

/**
 * Returns the description at the top of a file: a doc comment (before or
 * after the imports, without its tags) or a run of // comment lines. Lint and
 * type-check directives are skipped.
 *
 * @param {string} text The file's source.
 * @return {string} The description, or ''.
 */
function fileDescription(text) {
	const rest = text.replace(
		/^(?:\s*(?:\/\*\s*(?:global|eslint)[^*]*\*\/|\/\/\s*(?:eslint|@ts)[^\n]*|['"]use strict['"];?|import\s(?:[^;'"]|'[^']*'|"[^"]*")*?['"][^'"]+['"]\s*;?))*/,
		''
	);
	const doc = /^\s*\/\*\*([\s\S]*?)\*\//.exec(rest);
	if (doc) {
		const lines = commentLines(doc[1]);
		const firstTag = lines.findIndex((line) => /^@\w/.test(line.trim()));
		const description = (firstTag === -1 ? lines : lines.slice(0, firstTag))
			.join('\n')
			.trim();
		// A comment that documents the first function isn't a file description.
		const after = rest.slice(doc.index + doc[0].length);
		const isHeader =
			/@(module|file|package)\b/.test(doc[1]) ||
			!/^\s*(export\s+)?(async\s+)?(function|const|let|var|class)\b/.test(
				after
			);
		return isHeader ? description : '';
	}
	const slashes = /^\s*((?:\/\/[^\n]*\n\s*)+)/.exec(rest);
	if (slashes) {
		return slashes[1]
			.split('\n')
			.map((line) => line.replace(/^\s*\/\/ ?/, ''))
			.join('\n')
			.trim();
	}
	return '';
}

/**
 * Lists a file's top-level functions: function declarations and functions
 * assigned to a const, let or var, starting at the beginning of a line.
 *
 * @param {string} text The file's source.
 * @return {Array<{name: string, line: number, summary: string}>} The functions.
 */
function topLevelFunctions(text) {
	const pattern =
		/^(?:export\s+)?(?:(?:async\s+)?function\s*\*?\s*(\w+)\s*\(|(?:const|let|var)\s+(\w+)\s*=\s*(?:async\s+)?(?:function\b|\([^)]*\)\s*=>|\w+\s*=>))/gm;
	const found = [];
	for (const match of text.matchAll(pattern)) {
		const before = text.slice(0, match.index).trimEnd();
		let summary = '';
		if (before.endsWith('*/')) {
			const start = before.lastIndexOf('/**');
			if (
				start !== -1 &&
				!before.slice(start).slice(3, -2).includes('*/')
			) {
				summary = firstParagraph(before.slice(start + 3, -2));
			}
		}
		found.push({
			name: match[1] || match[2],
			line: text.slice(0, match.index).split('\n').length,
			summary,
		});
	}
	return found;
}

/**
 * Finds the PHP lines that load each JavaScript file, by resolving the URL
 * expressions passed to wp_enqueue_script(), wp_register_script_module() and
 * similar calls.
 *
 * @return {Map<string, string[]>} Repository-relative JS path => "file.php:line" list.
 */
function phpLoaders() {
	const loaders = new Map();
	const files = globSync([`${PLUGIN}/**/*.php`, `${THEME}/**/*.php`], {
		ignore: ['**/node_modules/**', '**/vendor/**', '**/build/**'],
	});
	for (const file of files) {
		const dir = path.dirname(file);
		readFileSync(file, 'utf8')
			.split('\n')
			.forEach((line, index) => {
				if (/^\s*(\*|\/\/|#)/.test(line)) {
					return;
				}
				for (const literal of line.matchAll(/['"]([^'"]*\.js)['"]/g)) {
					const url = literal[1].replace(/^\//, '');
					let base = null;
					if (/plugins_url\(\s*['"]/.test(line)) {
						base = dir;
					} else if (
						/get_(template|stylesheet)_directory_uri\(\)/.test(line)
					) {
						base = THEME;
					} else if (/content_url\(\)/.test(line)) {
						base = '.';
					} else if (
						/dirname\(\s*plugin_dir_url\(\s*__FILE__\s*\)\s*\)/.test(
							line
						)
					) {
						base = path.dirname(dir);
					} else if (/plugin_dir_url\(\s*__DIR__\s*\)/.test(line)) {
						base = path.dirname(dir);
					} else if (/plugin_dir_url\(\s*__FILE__\s*\)/.test(line)) {
						base = dir;
					}
					if (base === null) {
						continue;
					}
					const target = path.normalize(path.join(base, url));
					if (!loaders.has(target)) {
						loaders.set(target, []);
					}
					loaders.get(target).push(`${file}:${index + 1}`);
				}
			});
	}
	return loaders;
}

/**
 * Says how a block's index.js or view.js is loaded, from its block.json.
 *
 * @param {string} file Repository-relative path of the script.
 * @return {string} A description, or '' if the file isn't a block script.
 */
function blockLoader(file) {
	const json = path.join(path.dirname(file), 'block.json');
	let block;
	try {
		block = JSON.parse(readFileSync(json, 'utf8'));
	} catch {
		return '';
	}
	const name = `file:./${path.basename(file)}`;
	const fields = Object.entries(block)
		.filter(([, value]) => [].concat(value).includes(name))
		.map(([key]) => `\`${key}\``);
	return fields.length
		? `the ${fields.join(' and ')} of [\`${json}\`](${SOURCE_URL}${json}) (built into \`build/\`)`
		: '';
}

/**
 * Builds the Markdown for the Scripts page.
 *
 * @param {string[]} files Repository-relative paths of the scripts to list.
 * @return {string} The page, with TypeDoc front matter.
 */
export function buildScriptsPage(files) {
	const loaders = phpLoaders();
	const groups = new Map();
	for (const file of [...files].sort()) {
		const folder = path
			.dirname(file)
			.replace(`${PLUGIN}/`, '')
			.replace(THEME, 'theme');
		if (!groups.has(folder)) {
			groups.set(folder, []);
		}
		groups.get(folder).push(file);
	}

	const out = [
		'---',
		'title: Scripts',
		'---',
		'',
		'# Scripts',
		'',
		"The JavaScript files on this page export nothing, so they have no module page: they are plain scripts loaded with `wp_enqueue_script()`, the blocks' `index.js` and `view.js`, and the theme's scripts. For each one, this page shows the description at the top of the file, what loads it, and its top-level functions. It is generated from the code each time the reference is built.",
		'',
		"Functions defined inside an event handler or another function aren't listed. Read the file for those.",
		'',
	];

	for (const [folder, groupFiles] of groups) {
		out.push(`## ${folder}`, '');
		for (const file of groupFiles) {
			const text = readFileSync(file, 'utf8');
			out.push(`### ${path.basename(file)}`, '');
			out.push(`[\`${file}\`](${SOURCE_URL}${file})`, '');

			const description = fileDescription(text);
			if (description) {
				out.push(escape(description), '');
			}

			const php = loaders.get(path.normalize(file)) || [];
			const block = blockLoader(file);
			if (php.length) {
				const links = php.map((ref) => {
					const [phpFile, line] = ref.split(':');
					return `[\`${phpFile.replace(`${PLUGIN}/`, '').replace(`${THEME}/`, 'theme/')}:${line}\`](${SOURCE_URL}${phpFile}#L${line})`;
				});
				out.push(`**Loaded by:** ${links.join(', ')}`, '');
			} else if (block) {
				out.push(`**Loaded as:** ${block}`, '');
			} else {
				out.push(
					'**Loaded by:** nothing found. No PHP file or block.json in the plugin or theme loads this file, so it may be unused.',
					''
				);
			}

			const functions = topLevelFunctions(text);
			if (functions.length) {
				out.push('**Functions:**', '');
				for (const fn of functions) {
					const link = `[\`${fn.name}()\`](${SOURCE_URL}${file}#L${fn.line})`;
					out.push(
						fn.summary
							? `- ${link}: ${escape(fn.summary)}`
							: `- ${link}`
					);
				}
				out.push('');
			} else if (/\bfunction\b|=>/.test(text)) {
				out.push(
					'_No top-level functions: its code runs inside an event handler or a wrapper function._',
					''
				);
			} else {
				out.push('_No functions._', '');
			}
		}
	}
	return out.join('\n');
}

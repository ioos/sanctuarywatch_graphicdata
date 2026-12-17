/**
 * Local TypeDoc plugin for the Graphic Data JavaScript reference
 * (loaded by typedoc.config.mjs).
 *
 * - Names every module by its path inside plugins/graphic_data_plugin/
 *   (for example "includes/figures/js/figure-render"), or for the theme
 *   "theme/" plus its path in themes/graphic_data_theme/, even when its header
 *   has an `@module @graphic-data/...` tag. Names are consistent in the menu,
 *   and no page name starts with "_", which Jekyll would skip.
 * - Uses the comment at the top of a file as the module's description. TypeDoc
 *   only does that for comments tagged @module or @packageDocumentation, and
 *   most of the plugin's file headers have neither.
 */

import path from 'node:path';
import { Comment, Converter, ReflectionKind } from 'typedoc';

const BASES = [
	[path.resolve('plugins/graphic_data_plugin'), ''],
	[path.resolve('themes/graphic_data_theme'), 'theme/'],
];

/**
 * Returns the text of a file's header comment, without its tags.
 *
 * The header is the first doc comment, if only import statements come before
 * it. A comment directly above a declaration documents that declaration, so it
 * only counts as the header when another import or doc comment follows it, or
 * it has a file-level tag (@module, @file, @package, @packageDocumentation).
 *
 * @param {string} text The file's source.
 * @return {string} The description, or '' if the file has no header comment.
 */
function leadingComment(text) {
	const imports =
		/^(?:\s*import\s(?:[^;'"]|'[^']*'|"[^"]*")*?['"][^'"]+['"]\s*;?)*/;
	const rest = text.slice(imports.exec(text)[0].length);
	const match = /^\s*\/\*\*([\s\S]*?)\*\/\s*/.exec(rest);
	if (!match) {
		return '';
	}
	const after = rest.slice(match[0].length);
	const isHeader =
		/@(module|file|package|packageDocumentation)\b/.test(match[1]) ||
		/^(import\s|\/\*\*)/.test(after);
	if (!isHeader) {
		return '';
	}
	const lines = match[1]
		.split('\n')
		.map((line) => line.replace(/^\s*\* ?/, ''));
	const firstTag = lines.findIndex((line) => /^@\w/.test(line.trim()));
	// The description is rendered as Markdown: escape "<" so that text such as
	// figure-<ID>.html isn't read as an HTML tag.
	return (firstTag === -1 ? lines : lines.slice(0, firstTag))
		.join('\n')
		.trim()
		.replace(/</g, '&lt;');
}

/**
 * Registers the plugin's converter hook.
 *
 * @param {import('typedoc').Application} app The TypeDoc application.
 */
export function load(app) {
	app.converter.on(
		Converter.EVENT_CREATE_DECLARATION,
		(context, reflection) => {
			if (!reflection.kindOf(ReflectionKind.Module)) {
				return;
			}
			const symbol = context.getSymbolFromReflection(reflection);
			const sourceFile = symbol?.declarations?.[0]?.getSourceFile();
			if (!sourceFile) {
				return;
			}

			for (const [base, prefix] of BASES) {
				const relative = path
					.relative(base, sourceFile.fileName)
					.split(path.sep)
					.join('/');
				if (!relative.startsWith('..')) {
					reflection.name = prefix + relative.replace(/\.js$/, '');
					break;
				}
			}

			const description = leadingComment(sourceFile.text);
			if (description && !reflection.comment?.summary?.length) {
				reflection.comment = new Comment([
					{ kind: 'text', text: description },
				]);
			}
		}
	);
}

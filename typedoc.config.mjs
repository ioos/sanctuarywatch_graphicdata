/**
 * TypeDoc configuration for the JavaScript reference on the documentation site
 * (docs/js_documentation/). Run with: npm run docs:js
 *
 * TypeDoc documents what a module exports, so the entry points are the plugin
 * and theme JavaScript files that have at least one `export` statement. Files
 * that export nothing (plain scripts loaded with wp_enqueue_script(), the
 * blocks' index.js and view.js) would only produce empty pages: they are listed
 * on a generated "Scripts" page instead (typedoc-scripts-page.mjs). New files
 * land in one or the other automatically.
 *
 * The code is read through tsconfig.checkjs.json, the same configuration as
 * `npm run typecheck:js`, so the @graphic-data/... import names and the JSDoc
 * types resolve the same way. Type errors are ignored here: the type check
 * reports them.
 */

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { globSync } from 'glob';
import { buildScriptsPage } from './typedoc-scripts-page.mjs';

const files = globSync(
	[
		'plugins/graphic_data_plugin/includes/**/*.js',
		'plugins/graphic_data_plugin/admin/js/*.js',
		'plugins/graphic_data_plugin/blocks/*/src/**/*.js',
		'plugins/graphic_data_plugin/blocks/shared/**/*.js',
		'themes/graphic_data_theme/assets/js/*.js',
	],
	{
		ignore: [
			'**/node_modules/**',
			'**/build/**',
			'**/*.min.js',
			'**/*.bundle.js',
		],
	}
).sort();

const hasExports = (file) => /^export\s/m.test(readFileSync(file, 'utf8'));
const entryPoints = files.filter(hasExports);

// The Scripts page is generated into a temporary folder, not the repository.
const scriptsPage = path.join(tmpdir(), 'graphic-data-typedoc', 'scripts.md');
mkdirSync(path.dirname(scriptsPage), { recursive: true });
writeFileSync(
	scriptsPage,
	buildScriptsPage(files.filter((file) => !hasExports(file)))
);

/** @type {Partial<import('typedoc').TypeDocOptions>} */
const config = {
	name: 'Graphic Data JavaScript reference',
	tsconfig: 'tsconfig.checkjs.json',
	// Names modules by path and uses file header comments as their descriptions.
	plugin: ['./typedoc-plugin-graphic-data.mjs'],
	entryPoints,
	entryPointStrategy: 'resolve',
	out: 'docs/js_documentation',
	readme: 'docs/_js-reference-home.md',
	favicon: 'docs/favicon.ico',
	projectDocuments: [scriptsPage],
	skipErrorChecking: true,
	excludeExternals: true,
	disableSources: false,
	sourceLinkTemplate:
		'https://github.com/ioos/sanctuarywatch_graphicdata/blob/main/{path}#L{line}',
	navigation: {
		includeFolders: true,
		includeGroups: false,
		includeCategories: false,
	},
	navigationLinks: {
		'Documentation home':
			'https://ioos.github.io/sanctuarywatch_graphicdata/',
		'How the code works':
			'https://ioos.github.io/sanctuarywatch_graphicdata/developers/architecture/',
		'PHP reference':
			'https://ioos.github.io/sanctuarywatch_graphicdata/function_documentation/index.html',
		GitHub: 'https://github.com/ioos/sanctuarywatch_graphicdata',
	},
	// JSDoc tags used in the code that TypeDoc doesn't know. Listing them
	// keeps their text on the page instead of warning about them.
	blockTags: [
		'@param',
		'@returns',
		'@return',
		'@throws',
		'@example',
		'@see',
		'@deprecated',
		'@since',
		'@type',
		'@typedef',
		'@property',
		'@prop',
		'@template',
		'@callback',
		'@default',
		'@defaultValue',
		'@remarks',
		'@module',
		'@async',
		'@description',
		'@file',
		'@package',
		'@modifies',
		'@requires',
		'@variables',
		'@function',
		'@global',
		'@fires',
		'@listens',
		'@yields',
		'@todo',
		'@link',
		'@category',
		'@group',
		'@author',
		'@license',
		'@version',
	],
	sort: ['kind', 'alphabetical'],
	hideGenerator: true,
	cleanOutputDir: true,
};

export default config;

/**
 * TypeDoc configuration for the JavaScript reference on the documentation site
 * (docs/js_documentation/). Run with: npm run docs:js
 *
 * TypeDoc documents what a module exports. Scripts that export nothing (the
 * admin screen scripts, the theme's scripts, the blocks' index.js files) would
 * only produce empty pages, so the entry points are the plugin's JavaScript
 * files that have at least one `export` statement. New modules are picked up
 * automatically.
 *
 * The code is read through tsconfig.checkjs.json, the same configuration as
 * `npm run typecheck:js`, so the @graphic-data/... import names and the JSDoc
 * types resolve the same way. Type errors are ignored here: the type check
 * reports them.
 */

import { readFileSync } from 'node:fs';
import { globSync } from 'glob';

const entryPoints = globSync(
	[
		'plugins/graphic_data_plugin/includes/**/*.js',
		'plugins/graphic_data_plugin/admin/js/*.js',
		'plugins/graphic_data_plugin/blocks/*/src/**/*.js',
		'plugins/graphic_data_plugin/blocks/shared/**/*.js',
	],
	{ ignore: [ '**/node_modules/**', '**/build/**', '**/*.min.js' ] }
)
	.filter( ( file ) => /^export\s/m.test( readFileSync( file, 'utf8' ) ) )
	.sort();

/** @type {Partial<import('typedoc').TypeDocOptions>} */
const config = {
	name: 'Graphic Data JavaScript reference',
	tsconfig: 'tsconfig.checkjs.json',
	// Names modules by path and uses file header comments as their descriptions.
	plugin: [ './typedoc-plugin-graphic-data.mjs' ],
	entryPoints,
	entryPointStrategy: 'resolve',
	out: 'docs/js_documentation',
	readme: 'docs/_js-reference-home.md',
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
		'Documentation home': 'https://ioos.github.io/sanctuarywatch_graphicdata/',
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
	sort: [ 'kind', 'alphabetical' ],
	hideGenerator: true,
	cleanOutputDir: true,
};

export default config;

const path = require('path');
const defaultConfig = require('@wordpress/scripts/config/webpack.config');

module.exports = {
	...defaultConfig,

	module: {
		...defaultConfig.module,
		rules: [
			/*
			 * An SVG referenced as new URL('icon.svg', import.meta.url), such as the
			 * evaluation period icons, is a file address, not a React component.
			 * The default rules send every SVG imported from JavaScript through
			 * @svgr/webpack, which made those addresses "[object Module]". Inline
			 * them as data URIs instead; they are small.
			 */
			{ test: /\.svg$/, dependency: 'url', type: 'asset/inline' },
			// Webpack applies every matching rule, so keep the SVG-to-React rule off these.
			...defaultConfig.module.rules.map((rule) =>
				String(rule.test) === String(/\.svg$/) &&
				rule.type === 'javascript/auto'
					? { ...rule, dependency: { not: ['url'] } }
					: rule
			),
		],
	},

	resolve: {
		...defaultConfig.resolve,

		alias: {
			...(defaultConfig.resolve?.alias || {}),

			'@graphic-data/plotly-timeseries-line': path.resolve(
				__dirname,
				'includes/figures/js/interactive/plotly-timeseries-line.js'
			),

			'@graphic-data/figure-render': path.resolve(
				__dirname,
				'includes/figures/js/figure-render.js'
			),

			'@graphic-data/modal-render': path.resolve(
				__dirname,
				'includes/modals/js/modal-render.js'
			),

			'@graphic-data/plotly-bar': path.resolve(
				__dirname,
				'includes/figures/js/interactive/plotly-bar.js'
			),

			'@graphic-data/tabulator-table': path.resolve(
				__dirname,
				'includes/figures/js/interactive/tabulator-table.js'
			),

			'@graphic-data/plotly-map': path.resolve(
				__dirname,
				'includes/figures/js/interactive/plotly-map.js'
			),

			'@graphic-data/plotly-utility': path.resolve(
				__dirname,
				'includes/figures/js/interactive/plotly-utility.js'
			),

			'@graphic-data/scene-shared': path.resolve(
				__dirname,
				'includes/scenes/js/scene-shared.js'
			),
		},
	},
};

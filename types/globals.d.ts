/**
 * Globals that WordPress, PHP or third-party script tags put on the page.
 *
 * TypeScript cannot see these, because they come from <script> tags and
 * wp_localize_script() rather than from imports. They are typed as `any` for
 * now, which turns checking off for them. Replace an `any` with a real type
 * (or a type package such as @types/jquery or @types/plotly.js) when you want
 * calls to it checked.
 *
 * Keep this list in step with "globals" in .eslintrc.json.
 */

// WordPress core.
declare const wp: any;
declare const ajaxurl: string;
declare const tinymce: any;
declare const wpLink: any;
declare let wpActiveEditor: any;
declare const _: any;
declare const jQuery: any;
declare const $: any;

// Third-party libraries loaded with script tags.
declare const Plotly: any;
declare const bootstrap: any;
declare const PptxGenJS: any;

// Google Tag Manager.
declare let dataLayer: any[];

// Data passed from PHP with wp_localize_script() / wp_add_inline_script().
declare const sceneQuickEdit: any;
declare const graphicDataMediaFilter: any;
declare const gdSiteAnalytics: any;

interface Window {
	// Libraries.
	Plotly: any;
	L: any;
	Tabulator: any;
	bootstrap: any;
	jQuery: any;
	tinymce: any;
	wp: any;
	dataLayer: any[];

	// Set by the Insert Scene block in the iframe of its scene.
	sceneBlockModalHistory?: any;

	// WordPress admin.
	ajaxurl: string;
	typenow: string;
	inlineEditPost: any;
	wpApiSettings: any;

	// Set by Graphic Data PHP or scripts.
	mobileBool: boolean;
	graphicDataSceneData: any;
	graphicDataSiteChecker: any;
	graphicDataDeactivation: any;
	fileDeleteSaveInProgress: boolean;
	plotlyMapParameterFields: any;
	new_tab_by_default: any;
	openSceneRootModal: any;
}

// WordPress packages are provided by WordPress at runtime (wp-scripts maps
// them to the `wp` global), so they are not installed. Typed as `any`.
declare module '@wordpress/*';

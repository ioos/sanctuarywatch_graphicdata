/**
 * The addresses of this site, for anything that a script requests or links to.
 *
 * WordPress can be in a subfolder, such as example.org/graphicdata, so a script
 * can't work its address out. graphic_data_print_site_paths() in
 * includes/site-address.php puts the paths in the page. Frames that draw in a
 * document of their own need a copy of that element.
 *
 * IMPORTANT: no imports here. The figures' own pages load this by URL, along
 * with the modules of tables and maps.
 */

/** ID of the element with the paths. */
export const SITE_PATHS_ID = 'graphic-data-site-paths';

/** Without that element: WordPress at the top of the domain. */
const TOP_OF_DOMAIN = {
	home: '/',
	rest: '/wp-json/',
	content: '/wp-content/',
	admin: '/wp-admin/',
};

/**
 * The paths of the site. Each starts and ends with a slash.
 *
 * @return {typeof TOP_OF_DOMAIN} The paths.
 */
function sitePaths() {
	const text = document.getElementById(SITE_PATHS_ID)?.textContent;
	return text ? { ...TOP_OF_DOMAIN, ...JSON.parse(text) } : TOP_OF_DOMAIN;
}

/**
 * The domain of the site, as the page uses it: visitors may see another one than
 * WordPress has in its settings. Blocks draw in frames without an address of
 * their own, which do have the page's base URL.
 *
 * @return {string} Such as "https://example.org".
 */
export function siteOrigin() {
	const { origin } = window.location;
	return origin && origin !== 'null'
		? origin
		: new URL(document.baseURI).origin;
}

/**
 * @param {string} [path] Path in the site, without a slash at the start.
 * @return {string} Address of a page of the site.
 */
export function homeUrl(path = '') {
	return siteOrigin() + sitePaths().home + path;
}

/**
 * @param {string} route Such as "wp/v2/figure/12".
 * @return {string} Address of a request to the REST API.
 */
export function restUrl(route) {
	return siteOrigin() + sitePaths().rest + route;
}

/**
 * The opposite of restUrl().
 *
 * @param {string} url Address of any request.
 * @return {string|null} The route with a slash at the start, or null if it isn't a request to the REST API.
 */
export function restRoute(url) {
	const start = restUrl('');
	return url.startsWith(start) ? url.slice(start.length - 1) : null;
}

/**
 * @param {string} path Path in wp-content.
 * @return {string} Address of a file.
 */
export function contentUrl(path) {
	return siteOrigin() + sitePaths().content + path;
}

/**
 * @param {string} path Path in wp-admin.
 * @return {string} Address of an admin page.
 */
export function adminUrl(path) {
	return siteOrigin() + sitePaths().admin + path;
}

/**
 * Where an uploaded data file is for browsers. Tables and maps save this.
 *
 * @param {string} uploadedPath Path on the server, or a URL, that contains "wp-content".
 * @return {string} The path without the domain, e.g. "/wp-content/data/figure_1/a.geojson".
 */
export function uploadedPathToUrl(uploadedPath) {
	const path = String(uploadedPath || '');
	if (!path.includes('wp-content')) {
		return path;
	}
	return sitePaths().content.slice(0, -1) + path.split('wp-content')[1];
}

/**
 * The parts of the page's path after the address of the site.
 *
 * @return {string[]} For a scene, the instance and the scene.
 */
export function pagePathParts() {
	return window.location.pathname.slice(sitePaths().home.length).split('/');
}

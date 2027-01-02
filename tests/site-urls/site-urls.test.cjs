/** The addresses that scripts use, in site-urls.js: at the top of a domain, in a subfolder and in the frames of blocks. */
const fs = require('fs');
const path = require('path');
const test = require('node:test');
const assert = require('node:assert/strict');
const { JSDOM } = require('jsdom');

const file = path.resolve(__dirname, '../../plugins/graphic_data_plugin/includes/figures/js/site-urls.js');
const module_ = import('data:text/javascript;base64,' + fs.readFileSync(file).toString('base64'));
const SUBFOLDER = { home: '/data/', rest: '/data/wp-json/', content: '/data/wp-content/', admin: '/data/wp-admin/' };

/** Look at a page, with or without the paths that WordPress prints. */
async function at(url, paths) {
	const { window } = new JSDOM('<!doctype html><body></body>', { url });
	const urls = await module_;
	if (paths) {
		window.document.body.innerHTML = `<script type="application/json" id="${urls.SITE_PATHS_ID}">${JSON.stringify(paths)}</script>`;
	}
	Object.assign(globalThis, { window, document: window.document });
	return urls;
}

test('without the paths, WordPress is at the top of the domain', async () => {
	const urls = await at('https://example.org/one/two/#table/1');
	assert.equal(urls.homeUrl('f/12/'), 'https://example.org/f/12/');
	assert.equal(urls.restUrl('wp/v2/figure/12'), 'https://example.org/wp-json/wp/v2/figure/12');
	assert.equal(urls.contentUrl('plugins/a.css'), 'https://example.org/wp-content/plugins/a.css');
	assert.equal(urls.adminUrl('post-new.php'), 'https://example.org/wp-admin/post-new.php');
	assert.equal(urls.uploadedPathToUrl('/srv/www/wp-content/data/figure_1/a.json'), '/wp-content/data/figure_1/a.json');
	assert.deepEqual(urls.pagePathParts(), ['one', 'two', '']);
});

test('in a subfolder, every address has the folder', async () => {
	const urls = await at('https://example.org/data/one/two/?a=b#table/1', SUBFOLDER);
	assert.equal(urls.homeUrl('f/12/'), 'https://example.org/data/f/12/');
	assert.equal(urls.restUrl('wp/v2/figure/12'), 'https://example.org/data/wp-json/wp/v2/figure/12');
	assert.equal(urls.contentUrl('plugins/a.css'), 'https://example.org/data/wp-content/plugins/a.css');
	assert.equal(urls.adminUrl('post-new.php'), 'https://example.org/data/wp-admin/post-new.php');
	assert.equal(urls.uploadedPathToUrl('/srv/www/data/wp-content/data/figure_1/a.json'), '/data/wp-content/data/figure_1/a.json');
	assert.equal(urls.uploadedPathToUrl(''), '');
	assert.deepEqual(urls.pagePathParts(), ['one', 'two', '']);
});

test('only requests to the REST API have a route', async () => {
	const urls = await at('https://example.org/data/', SUBFOLDER);
	assert.equal(urls.restRoute('https://example.org/data/wp-json/wp/v2/figure?page=2'), '/wp/v2/figure?page=2');
	assert.equal(urls.restRoute('https://example.org/data/wp-content/a.json'), null);
	assert.equal(urls.restRoute('https://other.org/data/wp-json/wp/v2/figure'), null);
});

test('a frame without an address uses the base address of its page', async () => {
	const urls = await at('about:blank', SUBFOLDER);
	document.head.innerHTML = '<base href="https://example.org/data/">';
	assert.equal(urls.siteOrigin(), 'https://example.org');
	assert.equal(urls.restUrl('wp/v2/modal/1'), 'https://example.org/data/wp-json/wp/v2/modal/1');
});

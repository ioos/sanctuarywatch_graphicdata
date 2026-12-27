import type { Page, TestInfo } from '@playwright/test';
import { checkHtml, type HtmlDocument, type HtmlProblem } from '../../fixtures/html-checker';
import { standalonePages } from '../../fixtures/figure-form';
import { pageWith } from '../../fixtures/page-with';
import { MODAL_ICONS, settle, type ModalIcon } from '../../fixtures/scene-page';
import { test, expect } from '../../fixtures/playground';

/**
 * WordPress's coding standards for HTML (QA-04), for all HTML the plugin and
 * theme make: public pages, standalone figures, modals and admin screens. What
 * is checked, and how, is in fixtures/html-checker.ts.
 *
 * Every problem is attached to the test. Those not in the lists below fail it,
 * and so does one that is in a list but wasn't found: then it is solved, and has
 * to be taken out of the list. The lists are the state of 24 Dec 2026; the
 * numbers are those of TEST-PLAN.md, section 2.2.
 *
 * GD_FULL=1 checks every edit screen and standalone page, not one of each kind.
 */
type Known = { bug: string; message: RegExp; at: RegExp };

const HEADER: Known[] = [
    { bug: 'B60', message: /^A “charset” attribute on a “meta” element found after the first 1024 bytes/, at: /<meta charset/ },
    { bug: 'B60', message: /^Element “div” not allowed as child of element “span”/, at: /site-name-logo-header/ },
];
const FOOTER: Known = { bug: 'B62', message: /^The heading “h6” .* skipping \d heading levels?/, at: /footer-column-title/ };
const PUBLIC: Known[] = [
    ...HEADER,
    { bug: 'B61', message: /^Element “p” not allowed as child of element “h4”/, at: /#033c73;'><p>/ },
    { bug: 'B61', message: /^CSS: “margin”: Parse Error/, at: /id="code-block" style="padding:0 ; margin 0"/ },
    { bug: 'B61', message: /^Stray end tag “body”/, at: /<\/html><\/body>/ },
    FOOTER,
    { bug: 'B62', message: /^The heading “h4” .* skipping 1 heading level/, at: /<h4 style='color:#033c73;'>/ }, // The front page.
    { bug: 'B62', message: /^The heading “h4” .* skipping 1 heading level/, at: /modal-title1/ },
    { bug: 'B63', message: /^Element “style” not allowed as child of element “div”/, at: /<style>/ }, // The front page.
    { bug: 'B63', message: /^Element “style” not allowed as child of element “body”/, at: /<style>/ }, // About.
    { bug: 'B64', message: /^The “aria-labelledby” attribute must not be specified on any “div”/, at: /class="modal-content"/ },
];
const STANDALONE: Known[] = [{ bug: 'B63', message: /^Element “style” not allowed as child of element “section”/, at: /<style>/ }]; // Sliders and galleries.
const SCENE: Known[] = [
    ...STANDALONE,
    { bug: 'B64', message: /^The “aria-labelledby” attribute must not be specified on any “div”/, at: /class="modal-content"|accordion-collapse/ },
    { bug: 'B64', message: /^No “p” element in scope but a “p” end tag seen/, at: /<\/p><\/p><\/div>/ }, // The scene's introduction, a paragraph within a paragraph.
    { bug: 'B64', message: /^Element “img” is missing one or more of the following attributes: “src”/, at: /<img alt=/ }, // Pictures of a gallery that aren't shown yet.
];
const FORMS: Known[] = [
    { bug: 'B63', message: /^Element “style” not allowed as child of element “div”/, at: /<style>/ }, // The upload field.
    { bug: 'B65', message: /^Element “p” not allowed as child of element “h4”/, at: /exopite-sof-description/ },
    { bug: 'B65', message: /^The heading “h4” .* skipping 1 heading level/, at: /exopite-sof-title/ },
    { bug: 'B65', message: /^Self-closing syntax \(“\/>”\) used on a non-void HTML element/, at: /<a [^>]*exopite-sof-btn/ },
    { bug: 'B65', message: /^Bad value “” for attribute “src” on element “img”/, at: /alt="preview"/ },
    { bug: 'B65', message: /^Element “option” without attribute “label” must not be empty/, at: /<\/option>/ },
    { bug: 'B65', message: /^There is no space before the slash of "(input|a)"/, at: /./ },
    { bug: 'B65', message: /^Bad character “=” after “<”/, at: /<= 5MB/ },
    { bug: 'B65', message: /^Bad value “#000” for attribute “value” on element “input”/, at: /scene_hover_text_color/ },
    { bug: 'B65', message: /^Duplicate ID “graphic_data_page_instance”/, at: /<select/ },
    { bug: 'B65', message: /^The first child “option” element of a “select” element with a “required” attribute/, at: /value="none"/ },
];
const SCREENS: Known[] = [
    { bug: 'B63', message: /^Element “style” not allowed as child of element “(div|td)”/, at: /<style>/ }, // Settings.
    { bug: 'B66', message: /^An “img” element must have an “alt” attribute/, at: /max-width:100px/ },
    { bug: 'B66', message: /^Duplicate ID “(modal_scene|figure_instance|figure_scene)”/, at: /<th / },
    { bug: 'B66', message: /^Duplicate ID “(instance_type_nonce|submit|_wpnonce)”/, at: /<input/ },
    { bug: 'B66', message: /^Bad value “” for attribute “action” on element “form”/, at: /<form/ },
    { bug: 'B66', message: /^Bad value “” for attribute “target” on element “a”/, at: /downloadLink/ },
    { bug: 'B66', message: /^No “p” element in scope but a “p” end tag seen/, at: /<\/ol><\/p>/ },
    { bug: 'B66', message: /^Element “option” without attribute “label” must not be empty/, at: /<\/option>/ },
    { bug: 'B66', message: /^The “aria-label” attribute must not be specified on any “div”/, at: /class="gd-chart"/ },
    { bug: 'B66', message: /^The heading “h3” .* skipping 1 heading level/, at: /<h3>Conten/ },
];
/**
 * Mistakes of WordPress itself: quick edits in its lists and, in version 7.2, what the login page
 * loads ahead, the Add Media button and the styles of blocks. New versions can bring more.
 */
const OF_WORDPRESS = /class="colspanchange"|<link rel='prefetch' href='[^']*\/wp-(includes|admin)\/|aria-controls="wp-media-modal"|<style id="global-styles-inline-css"/;

async function check(documents: HtmlDocument[], known: Known[], testInfo: TestInfo): Promise<void> {
    const found = await checkHtml(documents, testInfo);
    const matches = (problem: HtmlProblem) => ({ message, at }: Known) => message.test(problem.message) && at.test(problem.extract);
    const all = [...found].flatMap(([name, problems]) => problems.filter(({ extract }) => !OF_WORDPRESS.test(extract)).map((problem) => ({ on: name, ...problem })));
    const fresh = all.filter((problem) => !known.some(matches(problem)));
    // The same mistake on ten pages is one line.
    const lines = new Map<string, string[]>();
    for (const { on, line, message, extract } of fresh) {
        const key = `${message}\n    ${extract}`;
        lines.set(key, [...(lines.get(key) ?? []), `${on}, line ${line}`]);
    }
    expect.soft([...lines].map(([problem, where]) => `${problem}\n    ${where.slice(0, 3).join('; ')}${where.length > 3 ? ` and ${where.length - 3} more` : ''}`), 'new HTML problems').toEqual([]);
    expect.soft(known.filter((entry) => !all.some((problem) => matches(problem)(entry))).map(({ bug, message, at }) => `${bug}: ${message} at ${at}`), 'known HTML problems that are solved: take them out of the list').toEqual([]);
}

/** The HTML as the server sends it, before a browser repairs it. */
async function sent(page: Page, url: string, name = url): Promise<HtmlDocument> {
    const response = await page.request.get(url);
    return { name, html: await response.text() };
}

test('public pages', async ({ visitorPage: page, php, tutorial }, testInfo) => {
    const id = async (...post: Parameters<typeof tutorial>) => (await tutorial(...post)).id;
    const blocks = Object.entries({
        figure: { figureId: await id('figure', 65), instanceId: 'a' },
        scene: { sceneId: await id('scene', 7), instanceId: 'b' },
        modal: { modalId: await id('modal', 16), instanceId: 'c' },
        instance: { instancePostId: await id('instance', 3), instanceId: 'd' },
    }).map(([name, attributes]) => `<!-- wp:create-block/graphic-data-insert-${name} ${JSON.stringify(attributes)} /-->`);
    const urls: string[] = await php(`return array_map('get_permalink', get_posts(array('post_type' => array('page', 'scene', 'about'), 'numberposts' => -1, 'meta_key' => 'tutorial_id')));`);
    expect(urls).toHaveLength(10);
    const documents = await Promise.all(['/', '/?s=alien', '/?s=nothingmatchesthis', '/no-such-page/', '/wp-login.php', ...urls].map((url) => sent(page, url)));
    documents.push(await sent(page, await pageWith(php, blocks.join('')), 'a page with the four blocks'));
    for (const name of ['figure', 'scene', 'modal', 'instance']) expect(documents.at(-1)!.html).toContain(`wp-block-create-block-graphic-data-insert-${name}`);
    await check(documents, PUBLIC, testInfo);
});

test('standalone pages of figures', async ({ visitorPage: page, php }, testInfo) => {
    // One scene has a figure of every kind.
    const ids: number[] = await php(`
        $ids = array();
        foreach (get_posts(array('post_type' => 'figure', 'numberposts' => -1, 'meta_key' => 'tutorial_id')) as $post) {
            if (${!!process.env.GD_FULL} || '7' === get_post_meta((int) get_post_meta($post->ID, 'figure_scene', true), 'tutorial_id', true)) $ids[] = $post->ID;
        }
        return $ids;`);
    expect(ids.length).toBeGreaterThanOrEqual(19);
    const documents: HtmlDocument[] = [];
    for (const url of ids.flatMap((id) => Object.values(standalonePages(id)))) documents.push(await sent(page, url));
    await check(documents, STANDALONE, testInfo);
});

/**
 * Scripts make the scene, its modals and their figures, so this is what the browser made of it:
 * wrong nesting and attributes and double IDs show, unclosed tags don't.
 */
test('a scene and its open modals', async ({ scene, tutorial }, testInfo) => {
    test.slow();
    await scene.open((await tutorial('scene', 7)).url);
    const documents: HtmlDocument[] = [];
    for (const icon of Object.keys(MODAL_ICONS) as ModalIcon[]) {
        await scene.openModal(icon);
        await settle(scene.page);
        const html = await scene.page.evaluate(() => {
            const copy = document.documentElement.cloneNode(true) as HTMLElement;
            // What Plotly, Tabulator and Leaflet draw is not ours, nor is the scene's drawing.
            for (const drawing of copy.querySelectorAll('.js-plotly-plot, .tabulator, .leaflet-container, #svg1 svg')) drawing.replaceWith(document.createElement('div'));
            return `<!doctype html>${copy.outerHTML}`;
        });
        documents.push({ name: `the modal ${icon}`, html, only: { from: /<div[^>]*id="myModal"/, to: /<footer/ } });
        await scene.close();
    }
    await check(documents, SCENE, testInfo);
});

const UPLOAD_FORM = /<form (id="custom-file-upload"[^>]*)>([\s\S]*?)<\/form>/;

test('edit screens', async ({ adminPage: page, php }, testInfo) => {
    test.slow();
    const types = ['instance', 'scene', 'modal', 'figure', 'about', 'page'];
    const urls: string[] = await php(`
        $urls = array();
        foreach (array('${types.join("','")}') as $type) {
            foreach (get_posts(array('post_type' => $type, 'numberposts' => ${process.env.GD_FULL ? -1 : 1}, 'meta_key' => 'tutorial_id')) as $post) $urls[] = get_edit_post_link($post, 'raw');
        }
        return $urls;`);
    expect(urls.length).toBeGreaterThanOrEqual(types.length);
    if (process.env.GD_FULL) test.setTimeout(60_000 + urls.length * 5_000);
    const documents: HtmlDocument[] = [];
    // The About page exists already, so "add new" shows the list.
    for (const url of [...types.filter((type) => type !== 'about').map((type) => `/wp-admin/post-new.php?post_type=${type}`), ...urls]) {
        const { name, html } = await sent(page, url);
        documents.push({
            name,
            // The validator stops at the form within the form, which has its own test below.
            html: html.replace(UPLOAD_FORM, '<div $1>$2</div>').replace('<div id="custom-file-upload" enctype="multipart/form-data">', '<div id="custom-file-upload">'),
            // The rest of the screen is WordPress's.
            only: { from: /<div id="graphic_data_(plugin|page_instance)" class="postbox/, to: /<div id="(wpfooter|poststuff)"/ },
        });
    }
    await check(documents, FORMS, testInfo);
});

test('the upload field of a figure is not a form within a form', async ({ adminPage: page, tutorial }, testInfo) => {
    const { html } = await sent(page, (await tutorial('figure', 65)).editUrl);
    const problems = [...(await checkHtml([{ name: 'figure', html }], testInfo)).values()].flat();
    expect(problems.length).toBeGreaterThan(0);
    test.fail(true, 'B65: the browser ignores the inner form, and the validator stops there');
    expect(problems.filter(({ message }) => /Nested forms are not allowed|Cannot recover/.test(message))).toEqual([]);
});

test('lists and other admin screens', async ({ adminPage: page }, testInfo) => {
    const links = await page.locator('#adminmenu a[href]').evaluateAll((all) => all.map((a) => a.getAttribute('href')!));
    const ours = [...new Set(links)].filter((href) => /^edit\.php\?post_type=(instance|scene|modal|figure|about)$/.test(href) || /page=(graphic-data|manage-instance-types|create-svg)/.test(href));
    expect(ours.length).toBeGreaterThanOrEqual(5 + 9);
    const documents = await Promise.all(ours.map((href) => sent(page, `/wp-admin/${href}`)));
    await check(documents.map((document) => ({ ...document, only: { from: /<div class="wrap\b/, to: /<div id="wpfooter"/ } })), SCREENS, testInfo);
});

/** A checker that finds nothing looks the same as pages without mistakes. */
test('the checker finds mistakes, and only those', async ({}, testInfo) => {
    const page = (body: string) => `<!doctype html>\n<html lang="en">\n<head><title>Test</title></head>\n<body>\n${body}\n</body>\n</html>`;
    const cases: Record<string, [body: string, expected: string[]]> = {
        right: ['<h1>One</h1><p class="a" hidden>1 > 2 <br /><img src="a.png" alt=\'b > C\' /></p><!-- <DIV ID=a> --><script>if (a<B) c = "<DIV ID=a>";</script><svg viewBox="0 0 1 1"><linearGradient id="g"></linearGradient></svg>', []],
        nesting: ['<h1><p>One</p></h1>', ['valid 5']],
        unclosed: ['<h1>One</h1>\n<div>', ['valid 6', 'valid 7']],
        'double ID': ['<h1 id="a">One</h1>\n<p id="a">Two</p>', ['valid 6']],
        'inline style': ['<h1>One</h1>\n<p style="margin 0">Two</p>', ['valid 6']],
        'capitals in a tag': ['<h1>One</h1>\n<P>Two</P>', ['lowercase 6', 'lowercase 6']],
        'capitals in an attribute': ['<h1>One</h1>\n<p CLASS="a">Two</p>', ['lowercase 6']],
        'no quotes': ['<h1>One</h1>\n<p class=a>Two</p>', ['quotes 6']],
        'no space before the slash': ['<h1>One</h1>\n<p>Two<br/></p>', ['slash 6']],
        'not ours': ['<h1><p>One</p></h1><div class="ours"><p class=a>Two</p></div><footer><p class=b>Three</p></footer>', ['quotes 5']],
    };
    const found = await checkHtml(Object.entries(cases).map(([name, [body]]) => ({ name, html: page(body), ...(name === 'not ours' && { only: { from: /<div class="ours"/, to: /<footer/ } }) })), testInfo);
    for (const [name, [, expected]] of Object.entries(cases)) expect.soft(found.get(name)!.map(({ rule, line }) => `${rule} ${line}`), name).toEqual(expected);
});

test('the checker quotes the HTML around a mistake in full, wherever it is in the page', async ({}, testInfo) => {
    // The validator reads a page in blocks, and cuts its quote off where one ends: after 1024 characters, then every 2048.
    const start = '<!doctype html>\n<html lang="en">\n<head><title>Test</title></head>\n<body>\n<h1>One</h1>\n<p>';
    const text = 'Size: <= 5MB';
    const documents = [1024, 1025, 1026, 1027, 3072, 3500].map((length) => ({
        name: `up to character ${length}`,
        html: `${start}${'x'.repeat(length - start.length - text.length + 1)}${text}</p>\n</body>\n</html>`,
    }));
    const found = await checkHtml(documents, testInfo);
    for (const { name } of documents) expect.soft(found.get(name)!.map(({ extract }) => extract), name).toEqual([expect.stringMatching(/Size: <= 5MB<\/$/)]);
});

import { test, expect } from '../../fixtures/playground';
import { expectNoSidewaysScroll, settle } from '../../fixtures/scene-page';

/**
 * Opens everything a visitor can (CRL-01), on every kind of device. The pages
 * come from the site itself, so new tutorial content is covered as it is added.
 *
 * As in every test, a JavaScript error, failed request or PHP error on any of
 * the pages fails it.
 */

type PublicPage = { url: string; title: string; type: string };

test('every public page loads and fits the window', async ({ visitorPage: page, php }) => {
    test.setTimeout(180_000);
    const pages: PublicPage[] = await php(`
        $pages = array(array('url' => '/', 'title' => '', 'type' => 'front'), array('url' => '/?s=alien', 'title' => 'alien', 'type' => 'search'), array('url' => '/?s=nothingmatchesthis', 'title' => 'nothingmatchesthis', 'type' => 'search'));
        foreach (get_posts(array('post_type' => array('page', 'scene', 'about'), 'numberposts' => -1, 'meta_key' => 'tutorial_id')) as $post) {
            $pages[] = array('url' => get_permalink($post), 'title' => $post->post_title, 'type' => $post->post_type);
        }
        return $pages;`);
    expect(pages.filter((entry) => entry.type === 'scene')).toHaveLength(6);
    expect(pages.filter((entry) => entry.type === 'page')).toHaveLength(3);
    expect(pages.filter((entry) => entry.type === 'about')).toHaveLength(1);

    for (const { url, title, type } of pages) {
        await test.step(`${type}: ${url}`, async () => {
            const response = await page.goto(url);
            expect(response?.status(), url).toBe(200);
            if (type === 'scene') {
                // The scene, or on phones its grid of icons, is drawn after loading.
                await expect(page.locator('#svg1 svg g#icons, div.container-fluid [id$="-container"] svg').first()).toBeAttached();
            }
            if (title) await expect(page.getByRole('heading', { name: title }).first()).toBeVisible();
            await expect(page.locator('footer.site-footer')).toBeVisible();
            await settle(page);
            await expectNoSidewaysScroll(page);
        });
    }
});

test('every short link leads to its scene, modal and tab', async ({ visitorPage: page, php }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop' || testInfo.project.use.defaultBrowserType !== 'chromium', 'The same redirects for every device and browser.');
    test.slow(); // More than 100 links, one after the other.
    const links: { from: string; path: string; hash: string }[] = await php(`
        $links = array();
        $meta = function ($id, $key) { return get_post_meta($id, $key, true); };
        foreach (get_posts(array('post_type' => array('modal', 'figure'), 'numberposts' => -1, 'meta_key' => 'tutorial_id')) as $post) {
            $figure = 'figure' === $post->post_type;
            $modal  = $figure ? (int) $meta($post->ID, 'figure_modal') : $post->ID;
            // Icons that lead elsewhere have no modal to open.
            if (!$figure && 'Modal' !== $meta($modal, 'icon_function')) continue;
            $scene = (int) $meta($modal, 'modal_scene');
            $links[] = array(
                'from' => ($figure ? '/f/' : '/m/') . $post->ID . '/',
                'path' => (string) wp_parse_url(get_permalink($scene), PHP_URL_PATH),
                'hash' => sanitize_title(get_the_title($modal)) . ($figure ? '/' . $meta($post->ID, 'figure_tab') . '?figure=' . $post->ID : ''),
            );
        }
        return $links;`);
    expect(links.length).toBeGreaterThan(100);

    const wrong: string[] = [];
    await page.request.get('/'); // Playground redirects the first request.
    for (const { from, path, hash } of links) {
        const response = await page.request.get(from, { maxRedirects: 0 });
        const to = new URL(response.headers().location ?? '', page.url().startsWith('http') ? page.url() : 'http://none');
        if (response.status() !== 302 || to.pathname !== path || to.hash !== `#${hash}`) wrong.push(`${from}: ${response.status()} ${to.pathname}${to.hash}, not ${path}#${hash}`);
    }
    expect(wrong).toEqual([]);
});

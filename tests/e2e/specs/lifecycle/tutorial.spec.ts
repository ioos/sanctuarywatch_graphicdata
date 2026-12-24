import { loginAsAdmin, runPhp, startPlayground, test, expect, type PlaygroundSite } from '../../fixtures/playground';

/**
 * The Tutorial tab of the settings (SET-01 to SET-04): install the tutorial on a
 * site that has content of its own, leave while the figures are built, come back,
 * and remove it again.
 *
 * Building all 95 figures takes minutes, and every run does it anyway to make the
 * test site (fixtures/golden-site.ts). So only GD_FULL=1 waits for all of them here.
 */

test.describe.configure({ mode: 'serial' });

let site: PlaygroundSite;
test.beforeAll(async () => {
    test.setTimeout(200_000);
    site = await startPlayground({ tutorialContent: false });
});
test.afterAll(() => site?.close());

const counts = (on: PlaygroundSite) =>
    runPhp(on, `
        $of = fn($type) => count(get_posts(array('post_type' => $type, 'post_status' => 'any', 'numberposts' => -1, 'fields' => 'ids', 'meta_key' => 'tutorial_id')));
        $figures = get_posts(array('post_type' => 'figure', 'numberposts' => -1, 'fields' => 'ids', 'meta_key' => 'tutorial_id'));
        $charts = array_filter($figures, fn($id) => 'Interactive' === get_post_meta($id, 'figure_path', true));
        return array(
            'types' => count(get_terms(array('taxonomy' => 'instance_type', 'hide_empty' => false, 'meta_key' => 'tutorial_instance_type_id'))),
            'instance' => $of('instance'), 'scene' => $of('scene'), 'modal' => $of('modal'), 'figure' => $of('figure'), 'page' => $of('page'), 'about' => $of('about'),
            'interactive' => count($charts),
            'drawn' => count(array_filter($charts, fn($id) => is_array(json_decode((string) get_post_meta($id, 'figure_interactive_args_rendered', true), true)))),
            'pages of figures' => count(array_filter($figures, fn($id) => file_exists(WP_CONTENT_DIR . "/data/figure_$id/figure-$id.html") && file_exists(WP_CONTENT_DIR . "/data/figure_$id/figure-{$id}_figure_only.html"))),
        );`);
/** Each piece of tutorial content by its tutorial ID, with its title and the fields it has. */
const contents = (on: PlaygroundSite) =>
    runPhp(on, `
        $all = array();
        foreach (get_posts(array('post_type' => array('instance', 'scene', 'modal', 'figure', 'about', 'page'), 'post_status' => 'any', 'numberposts' => -1, 'meta_key' => 'tutorial_id')) as $post) {
            $keys = array_values(array_filter(array_keys(get_post_meta($post->ID)), fn($key) => '_' !== $key[0]));
            sort($keys);
            $all[$post->post_type . ' ' . get_post_meta($post->ID, 'tutorial_id', true)] = array($post->post_title, $post->post_status, $post->post_name, $keys);
        }
        ksort($all);
        return $all;`);
/** What the site had before: a post, an instance type, and a figure with a file and an image of its own. */
const OWN = `
    $ids = get_option('gd_e2e_own');
    return array(array_map('get_post_status', $ids['posts']), (bool) term_exists($ids['type'], 'instance_type'), file_exists(WP_CONTENT_DIR . '/data/figure_' . $ids['posts'][1] . '/mine.json'), file_exists(get_attached_file($ids['posts'][2])));`;
const INTACT = [['publish', 'publish', 'publish'], true, true, true];

test('installs everything, also when the page is left while figures are built', async ({ browser, site: seeded }) => {
    test.setTimeout(900_000);
    await runPhp(site, `
        $post = wp_insert_post(array('post_type' => 'instance', 'post_status' => 'publish', 'post_title' => 'My own instance'));
        $figure = wp_insert_post(array('post_type' => 'figure', 'post_status' => 'publish', 'post_title' => 'My own figure'));
        wp_mkdir_p(WP_CONTENT_DIR . "/data/figure_$figure");
        file_put_contents(WP_CONTENT_DIR . "/data/figure_$figure/mine.json", '{}');
        $file = wp_upload_bits('mine.txt', null, 'mine');
        $image = wp_insert_attachment(array('post_title' => 'mine', 'post_mime_type' => 'text/plain', 'post_status' => 'inherit'), $file['file']);
        $type = wp_insert_term('My own type', 'instance_type');
        update_option('gd_e2e_own', array('posts' => array($post, $figure, $image), 'type' => $type['term_id']));
        return null;`);
    const context = await browser.newContext({ baseURL: site.serverUrl });
    const page = await context.newPage();
    page.on('dialog', (dialog) => dialog.accept());
    await loginAsAdmin(page, site.serverUrl);
    await page.goto('/wp-admin/admin.php?page=graphic-data-settings&tab=tutorial');
    await expect(page.locator('#wpbody-content')).toContainText('The tutorial content is not installed.');
    await page.getByRole('button', { name: 'Install Tutorial Content' }).click({ noWaitAfter: true });
    // B58 hides the message; specs/tools/screens.spec.ts is about that.
    await expect(page.getByText('The tutorial content was installed.')).toBeAttached({ timeout: 180_000 });

    const notice = page.locator('#graphic-data-tutorial-figures');
    const built = async () => Number((await notice.innerText()).match(/\((\d+) of \d+\)/)?.[1] ?? 0);
    await expect.poll(built, { timeout: 120_000 }).toBeGreaterThan(5);
    await page.goto('/wp-admin/edit.php?post_type=figure');
    const half = await counts(site);
    expect(half).toMatchObject({ figure: 95 });
    expect(half['pages of figures']).toBeLessThan(95);

    await page.goto('/wp-admin/admin.php?page=graphic-data-settings');
    await expect(notice).toContainText(/\(0 of \d\d\)|\(\d+ of \d\d\)/);
    expect(await notice.innerText()).not.toContain('of 95)');
    if (!process.env.GD_FULL) {
        await expect.poll(built, { timeout: 120_000 }).toBeGreaterThan(3);
        await page.goto('/wp-admin/admin.php?page=graphic-data-settings&tab=tutorial');
        await expect(page.getByRole('button', { name: 'Install Tutorial Content' })).toHaveCount(0);
        const now = await counts(site);
        expect(now['pages of figures']).toBeGreaterThan(half['pages of figures'] + 2);
        expect(now).toMatchObject({ types: 2, instance: 3, scene: 6, modal: 58, figure: 95, page: 3, about: 1, interactive: 70 });
        expect(await runPhp(site, OWN)).toEqual(INTACT);
        return context.close();
    }
    // It counts the figures as it goes; how long all take depends on the computer.
    const done = () => notice.evaluate((el) => el.matches('.notice-success, .notice-error'));
    while (!(await done())) {
        const now = await built();
        await expect.poll(async () => (await done()) || (await built()) !== now, { timeout: 90_000 }).toBe(true);
    }
    await expect(notice).toContainText('The tutorial figures are ready');
    expect(await counts(site)).toEqual({ types: 2, instance: 3, scene: 6, modal: 58, figure: 95, page: 3, about: 1, interactive: 70, drawn: 70, 'pages of figures': 95 });
    expect(await runPhp(site, OWN)).toEqual(INTACT);
    await page.goto('/wp-admin/admin.php?page=graphic-data-settings&tab=tutorial');
    await expect(page.getByRole('button', { name: 'Install Tutorial Content' })).toHaveCount(0);

    // The test site, which a blueprint filled, has the same.
    expect(await contents(site)).toEqual(await contents(seeded));
    expect(await counts(seeded)).toEqual(await counts(site));
    await context.close();
});

test('removes it all after a confirmation, and nothing else', async ({ browser }) => {
    test.setTimeout(300_000);
    const context = await browser.newContext({ baseURL: site.serverUrl });
    const page = await context.newPage();
    await loginAsAdmin(page, site.serverUrl);
    const remove = async (confirm: boolean) => {
        await page.goto('/wp-admin/admin.php?page=graphic-data-settings&tab=tutorial');
        if (confirm) await page.locator('input[name="confirm_remove"]').check();
        else await page.locator('input[name="confirm_remove"]').evaluate((box: HTMLInputElement) => (box.required = false));
        await page.getByRole('button', { name: 'Remove Tutorial Content' }).click({ noWaitAfter: true });
    };
    await remove(false);
    await expect(page.getByText('Nothing was removed.')).toBeVisible();
    expect(await counts(site)).toMatchObject({ figure: 95 });

    await remove(true);
    await expect(page.getByText('The tutorial content was removed.')).toBeAttached({ timeout: 240_000 });
    expect(Object.values(await counts(site)).every((count) => count === 0)).toBe(true);
    expect(await runPhp(site, OWN)).toEqual(INTACT);
    const left = await runPhp(site, `
        $own = get_option('gd_e2e_own')['posts'][1]; $s = get_option('graphic_data_settings');
        return array(
            'folders' => array_values(array_diff(array_map('basename', glob(WP_CONTENT_DIR . '/data/figure_*')), array("figure_$own"))),
            'images' => count(get_posts(array('post_type' => 'attachment', 'post_status' => 'any', 'numberposts' => -1, 'fields' => 'ids', 'meta_key' => 'image_tutorial_id'))),
            'texts' => $s['intro_text'] . $s['sitewide_footer_title'] . $s['site_footer'] . $s['front_page_code_block'],
        );`);
    expect(left).toEqual({ folders: [], images: 0, texts: '' });
    await page.goto('/wp-admin/admin.php?page=graphic-data-settings&tab=tutorial');
    await expect(page.getByRole('button', { name: 'Install Tutorial Content' })).toBeVisible();
    const visitor = await browser.newContext({ baseURL: site.serverUrl });
    expect((await (await visitor.newPage()).goto('/'))?.status()).toBe(200);
    await visitor.close();
    await context.close();
});

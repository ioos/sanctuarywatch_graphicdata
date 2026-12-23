import { test, expect } from '../../fixtures/playground';
import { isRefused, signIn } from '../../fixtures/actions';

/**
 * What each role can see and change (ROL-02 to ROL-05, ACC-04). The test site's Author
 * is assigned to Example Instance 2 (blueprints/blueprint.test.json).
 */

const LOCATIONS = { scene: 'scene_location', modal: 'modal_location', figure: 'location' } as const;

test('an Author sees only the content of their instance in the lists', async ({ authorPage: page, php, tutorial }) => {
    const mine = await tutorial('instance', 4);
    for (const [type, key] of Object.entries(LOCATIONS)) {
        const count: number = await php(`return count(get_posts(array('post_type' => '${type}', 'post_status' => 'any', 'numberposts' => -1, 'meta_key' => '${key}', 'meta_value' => ${mine.id})));`);
        await page.goto(`/wp-admin/edit.php?post_type=${type}`);
        await expect(page.locator('#the-list tr[id^="post-"]').first()).toBeVisible();
        const total = page.locator('.tablenav.top .displaying-num');
        if (await total.isVisible()) await expect(total, type).toHaveText(new RegExp(`^${count} item`));
        else await expect(page.locator('#the-list tr[id^="post-"]'), type).toHaveCount(count);
    }
});

test('an Author cannot open the edit screen of content in another instance', async ({ authorPage: page, tutorial }) => {
    for (const [type, theirs, mine] of [['scene', 7, 10], ['modal', 16, 212], ['figure', 311, null]] as const) {
        await page.goto((await tutorial(type, theirs)).editUrl);
        await expect(page, type).toHaveURL(new RegExp(`edit\\.php\\?post_type=${type}`));
        if (mine) {
            await page.goto((await tutorial(type, mine)).editUrl);
            await expect(page.locator('#title'), type).toHaveValue((await tutorial(type, mine)).title);
        }
    }
});

test('an Author has no menus for Instances, About and Pages', async ({ authorPage: page }) => {
    const menu = page.locator('#adminmenu');
    await expect(menu.locator('a[href="edit.php?post_type=scene"]').first()).toBeAttached();
    for (const type of ['instance', 'about', 'page']) {
        await expect(menu.locator(`a[href="edit.php?post_type=${type}"]`), type).toHaveCount(0);
    }
    await expect(page.locator('#wp-admin-bar-new-content a[href*="post_type=instance"]')).toHaveCount(0);
});

test('an Editor reaches everything but the pages for administrators', async ({ editorPage: page, allowConsoleErrors }) => {
    allowConsoleErrors([/status of 403/]);
    for (const url of ['edit.php?post_type=instance', 'edit.php?post_type=scene', 'edit.php?post_type=modal', 'edit.php?post_type=figure', 'edit.php?post_type=about']) {
        const response = await page.goto(`/wp-admin/${url}`);
        expect(response?.status(), url).toBe(200);
    }
    const response = await page.goto('/wp-admin/admin.php?page=graphic-data-site-analytics');
    expect(response?.status()).toBe(403);
});

test('visitors and Subscribers reach no admin page', async ({ site, adminPage }) => {
    const hrefs = await adminPage.locator('#adminmenu a[href]').evaluateAll((all) => all.map((a) => a.getAttribute('href')!));
    const ours = [...new Set(hrefs)].filter((href) => /post_type=(instance|scene|modal|figure|about)|page=(graphic-data|manage-instance-types|create-svg)/.test(href));
    expect(ours.length).toBeGreaterThan(15);
    for (const who of ['visitor', 'subscriber'] as const) {
        const { request } = await signIn(site, who);
        const reached: string[] = [];
        for (const href of ours) {
            const response = await request.get(`/wp-admin/${href}`, { maxRedirects: 0 });
            const refused = who === 'visitor' ? response.status() === 302 && /wp-login/.test(response.headers().location ?? '') : response.status() === 403;
            if (!refused) reached.push(`${href}: ${response.status()} ${response.headers().location ?? ''}`);
        }
        expect(reached, who).toEqual([]);
        await request.dispose();
    }
});

/** ACC-04: what the screens don't offer an Author must also be refused when asked for directly. */
test.describe('an Author changing content of another instance', () => {
    test('gets no edit links', async ({ site, tutorial }) => {
        const author = await signIn(site, 'author');
        const nonce = await author.nonce('graphic_data_figure_edit_link');
        const link = async (type: 'modal' | 'figure', id: number) =>
            isRefused(await author.request.get('/wp-admin/admin-ajax.php', { params: { action: `graphic_data_${type}_edit_link`, nonce, post_id: String((await tutorial(type, id)).id) } }));
        expect(await link('modal', 212)).toBe(false);
        expect(await link('modal', 16)).toBe(true);
        expect(await link('figure', 311)).toBe(true);
        await author.request.dispose();
    });

    test('cannot replace the data file of a figure', async ({ site, php, tutorial }) => {
        test.fail(true, 'B9: uploads check the nonce, but not whether the person may edit the Figure.');
        const figure = await tutorial('figure', 311);
        const before = await php(`return get_post_meta(${figure.id}, 'uploaded_path_csv', true);`);
        const author = await signIn(site, 'author');
        const response = await author.request.post('/wp-admin/admin-ajax.php', {
            multipart: {
                action: 'custom_file_upload',
                figure_nonce: await author.nonce('save_figure_fields'),
                post_id: String(figure.id),
                uploaded_file: { name: 'theirs.csv', mimeType: 'text/csv', buffer: Buffer.from('x,y\n1,2\n') },
            },
        });
        expect(await isRefused(response)).toBe(true);
        expect(await php(`return get_post_meta(${figure.id}, 'uploaded_path_csv', true);`)).toBe(before);
        await author.request.dispose();
    });

    test('cannot delete the standalone page of a figure', async ({ site, php, tutorial }) => {
        test.fail(true, 'B9: deletions check the nonce, but not whether the person may edit the Figure.');
        const figure = await tutorial('figure', 311);
        const author = await signIn(site, 'author');
        const response = await author.request.post('/wp-admin/admin-ajax.php', {
            form: { action: 'custom_file_delete', figure_nonce: await author.nonce('save_figure_fields'), post_id: String(figure.id), file_name: `figure-${figure.id}.html` },
        });
        expect(await isRefused(response)).toBe(true);
        expect(await php(`return file_exists(WP_CONTENT_DIR . '/data/figure_${figure.id}/figure-${figure.id}.html');`)).toBe(true);
        await author.request.dispose();
    });

    for (const [type, id] of [['scene', 7], ['modal', 16], ['figure', 311]] as const) {
        test(`cannot change a ${type}, by the form or by REST`, async ({ site, php, tutorial, allowPhpErrors }) => {
            test.fail(true, 'B9: the limit is only applied when the edit screen opens, not when content is saved.');
            // The form below leaves out most fields.
            allowPhpErrors([/Undefined array key/]);
            const post = await tutorial(type, id);
            const author = await signIn(site, 'author');
            await author.request.post('/wp-admin/post.php', {
                form: { action: 'editpost', post_ID: String(post.id), post_type: type, post_title: 'Changed by the Author', _wpnonce: await author.nonce(`update-post_${post.id}`), [`${type}_nonce`]: await author.nonce(`save_${type}_fields`) },
                maxRedirects: 0,
            });
            const title = () => php(`clean_post_cache(${post.id}); return get_post(${post.id})->post_title;`);
            const afterForm = await title();
            await author.request.post(`/wp-json/wp/v2/${type}/${post.id}`, { headers: { 'X-WP-Nonce': await author.nonce('wp_rest') }, data: { title: 'Changed by REST' } });
            const afterRest = await title();
            await author.request.dispose();
            expect([afterForm, afterRest]).toEqual([post.title, post.title]);
        });
    }
});

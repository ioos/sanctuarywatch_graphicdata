import type { Page } from '@playwright/test';
import { clickSave, EditForm } from '../../fixtures/edit-form';
import { test, expect } from '../../fixtures/playground';
import { isRefused, signIn } from '../../fixtures/actions';
import { isListed } from '../../fixtures/files';
import { settle } from '../../fixtures/scene-page';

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
        const figure = await tutorial('figure', 311);
        const author = await signIn(site, 'author');
        const response = await author.request.post('/wp-admin/admin-ajax.php', {
            form: { action: 'custom_file_delete', figure_nonce: await author.nonce('save_figure_fields'), post_id: String(figure.id), file_name: `figure-${figure.id}.html` },
        });
        expect(await isRefused(response)).toBe(true);
        expect(await php(`return ${isListed(`WP_CONTENT_DIR . '/data/figure_${figure.id}/figure-${figure.id}.html'`)};`)).toBe(true);
        await author.request.dispose();
    });

    for (const [type, id] of [['scene', 7], ['modal', 16], ['figure', 311]] as const) {
        test(`cannot change or delete a ${type}, whichever way they ask`, async ({ site, php, tutorial, allowPhpErrors }) => {
            // The form below leaves out most fields. PHP 7.4 says "index".
            allowPhpErrors([/Undefined (array key|index)/]);
            const post = await tutorial(type, id);
            const author = await signIn(site, 'author');
            const state = () => php(`clean_post_cache(${post.id}); $p = get_post(${post.id}); return $p ? $p->post_status . ': ' . $p->post_title : 'gone';`);
            const before = await state();
            const headers = { 'X-WP-Nonce': await author.nonce('wp_rest') };
            const address = `/wp-json/wp/v2/${type}/${post.id}`;

            await author.request.post('/wp-admin/post.php', {
                form: { action: 'editpost', post_ID: String(post.id), post_type: type, post_title: 'Changed by the Author', _wpnonce: await author.nonce(`update-post_${post.id}`), [`${type}_nonce`]: await author.nonce(`save_${type}_fields`) },
                maxRedirects: 0,
            });
            expect(await state(), 'the edit form').toBe(before);

            await author.request.post('/wp-admin/admin-ajax.php', {
                form: { action: 'inline-save', post_ID: String(post.id), post_type: type, post_title: 'Changed by Quick Edit', _inline_edit: await author.nonce('inlineeditnonce'), _status: 'draft' },
            });
            expect(await state(), 'Quick Edit').toBe(before);

            expect((await author.request.post(address, { headers, data: { title: 'Changed by REST' } })).status(), 'REST update').toBe(403);
            expect((await author.request.delete(address, { headers })).status(), 'REST delete').toBe(403);
            await author.request.get('/wp-admin/post.php', { params: { action: 'trash', post: String(post.id), _wpnonce: await author.nonce(`trash-post_${post.id}`) }, maxRedirects: 0 });
            expect(await state(), 'REST and Trash').toBe(before);
            // The refused form is kept for the Author's next edit screen, which would find most fields missing.
            await php(`delete_transient('${type}_error_all_fields_user_' . get_user_by('login', 'author')->ID);`);
            await author.request.dispose();
        });
    }

    test('cannot move their own content there, even around the form', async ({ php, tutorial }) => {
        const [theirs, mine] = [await tutorial('instance', 3), await tutorial('instance', 4)];
        const [scene, modal] = [await tutorial('scene', 7), await tutorial('modal', 16)];
        const kept = (who: string, type: string, values: object) =>
            php(`
                wp_set_current_user(get_user_by('login', '${who}')->ID);
                $id = wp_insert_post(array('post_type' => '${type}', 'post_title' => 'Moving', 'post_status' => 'draft'));
                $kept = apply_filters('exopite_sof_save_meta_options', json_decode('${JSON.stringify(values)}', true), 'test', $id);
                wp_delete_post($id, true);
                return array_keys($kept);`);
        expect(await kept('author', 'scene', { scene_location: theirs.id, scene_tagline: 'x' })).toEqual(['scene_tagline']);
        expect(await kept('author', 'modal', { modal_location: mine.id, modal_scene: scene.id })).toEqual(['modal_location']);
        expect(await kept('author', 'figure', { location: mine.id, figure_scene: scene.id, figure_modal: modal.id })).toEqual(['location']);
        expect(await kept('editor', 'figure', { location: theirs.id, figure_scene: scene.id, figure_modal: modal.id })).toHaveLength(3);
    });
});

/** The limit must not get in the way of the work Authors are there for. */
test.describe('an Author working in their own instance', () => {
    /** Send the edit form and wait for the edit screen to come back. */
    async function save(page: Page) {
        await settle(page);
        await clickSave(page);
        await page.waitForURL(/post\.php\?post=\d+.*action=edit/, { timeout: 60_000 });
    }

    test('can change a scene, but not move it to another instance', async ({ authorPage: page, php, tutorial }) => {
        const scene = await tutorial('scene', 10);
        const [theirs, mine] = [await tutorial('instance', 3), await tutorial('instance', 4)];
        const location = () => php(`wp_cache_flush(); return (int) get_post_meta(${scene.id}, 'scene_location', true);`);

        await page.goto(scene.editUrl);
        await page.locator('#title').fill('Renamed by the Author');
        await save(page);
        expect(await php(`clean_post_cache(${scene.id}); return get_post(${scene.id})->post_title;`)).toBe('Renamed by the Author');
        expect(await location()).toBe(mine.id);

        const select = page.locator('select[name="scene_location"]');
        await expect(select.locator(`option[value="${theirs.id}"]`)).toHaveCount(0);
        await select.evaluate((element: HTMLSelectElement, id) => element.add(new Option('Theirs', String(id), true, true)), theirs.id);
        await save(page);
        await expect(page.locator('body')).toContainText('must be an Instance that you are assigned to');
        expect(await location()).toBe(mine.id);
    });

    test('can move a modal to another scene, also one that is a draft', async ({ authorPage: page, php, tutorial }) => {
        const [mine, scene, modal] = [await tutorial('instance', 4), await tutorial('scene', 10), await tutorial('modal', 37)];
        const draft = String(await php(`$id = wp_insert_post(array('post_type' => 'scene', 'post_status' => 'draft', 'post_title' => 'Draft scene')); foreach (get_post_meta(${scene.id}) as $key => $value) if ($key !== 'tutorial_id') update_post_meta($id, $key, maybe_unserialize($value[0])); return $id;`));
        const form = await new EditForm(page, 'modal').open(modal.editUrl);
        await form.set('modal_location', String(mine.id));
        expect(await form.options('modal_scene')).toEqual(expect.arrayContaining([String(scene.id), draft]));
        await form.setAll({ modal_scene: draft, modal_icons: 'Image', icon_toc_section: '1' });
        expect(await form.save()).toMatchObject({ errors: [], saved: true });
        expect(await form.values(['modal_scene', 'icon_toc_section'])).toEqual({ modal_scene: draft, icon_toc_section: '1' });
    });

    test('can start a scene, correct it, and delete it', async ({ authorPage: page, php, tutorial }) => {
        const mine = await tutorial('instance', 4);
        const infographic: string = await php(`return get_post_meta(${(await tutorial('scene', 10)).id}, 'scene_infographic', true);`);
        await page.goto('/wp-admin/post-new.php?post_type=scene');
        await page.locator('#title').fill('Started by the Author');
        // Without an infographic nothing but the title is saved, so the scene has no instance yet.
        await page.locator('select[name="scene_location"]').selectOption(String(mine.id));
        await save(page);
        await expect(page.locator('body')).toContainText('The Infographic field cannot be left blank');
        const id = Number(new URL(page.url()).searchParams.get('post'));
        expect(await php(`return get_post_meta(${id}, 'scene_location', true);`)).toBe('');

        await page.locator('select[name="scene_location"]').selectOption(String(mine.id));
        await page.locator('input[name="scene_infographic"]').fill(infographic);
        await save(page);
        expect(await php(`wp_cache_flush(); return (int) get_post_meta(${id}, 'scene_location', true);`)).toBe(mine.id);

        await page.goto('/wp-admin/edit.php?post_type=scene');
        const row = page.locator(`#post-${id}`);
        await row.hover();
        await row.getByRole('link', { name: /Trash/ }).click();
        await expect(row).toHaveCount(0);
        expect(await php(`clean_post_cache(${id}); return get_post_status(${id});`)).toBe('trash');
    });

    test('can replace the data file of a figure', async ({ site, php }) => {
        const id: number = await php(`
            $id = wp_insert_post(array('post_type' => 'figure', 'post_title' => 'Of the Author', 'post_status' => 'publish'));
            $mine = get_user_meta(get_user_by('login', 'author')->ID, 'assigned_instances', true);
            update_post_meta($id, 'location', $mine[0]);
            return $id;`);
        const author = await signIn(site, 'author');
        const response = await author.request.post('/wp-admin/admin-ajax.php', {
            multipart: { action: 'custom_file_upload', figure_nonce: await author.nonce('save_figure_fields'), post_id: String(id), uploaded_file: { name: 'mine.csv', mimeType: 'text/csv', buffer: Buffer.from('x,y\n1,2\n') } },
        });
        expect(await isRefused(response)).toBe(false);
        expect(await php(`wp_cache_flush(); return basename(get_post_meta(${id}, 'uploaded_path_csv', true));`)).toBe('mine.csv');
        await author.request.dispose();
    });
});

import type { Page } from '@playwright/test';
import { EditForm, keepPost, restorePost } from '../../fixtures/edit-form';
import { addMedia, png } from '../../fixtures/files';
import { test, expect } from '../../fixtures/playground';
import { settle } from '../../fixtures/scene-page';
import { addSimilarIds } from '../../fixtures/similar-ids';

/** What the forms and list screens have in common (FRM-04 to FRM-06). */

/** Does something that asks the server more than once, and lets the page have the answers in the wrong order: the last one first. */
async function lastAnswerFirst(page: Page, act: () => Promise<void>): Promise<void> {
    await page.evaluate(() => {
        const [ask, held] = [window.fetch, [] as { ready: boolean; use: () => void }[]];
        window.fetch = async (...request) => {
            const answer = { ready: false, use: () => {} };
            held.push(answer);
            const used = new Promise<void>((resolve) => (answer.use = resolve));
            const content = await (await ask(...request)).json();
            answer.ready = true;
            await used;
            return Object.assign(new Response(), { json: async () => content });
        };
        Object.assign(window, { held, letGo: () => (window.fetch = ask) });
    });
    await act();
    await page.waitForFunction(() => (window as any).held.length > 1 && (window as any).held.every((answer: any) => answer.ready));
    await page.evaluate(async () => {
        (window as any).letGo();
        for (const answer of (window as any).held.reverse()) {
            answer.use();
            await new Promise((resolve) => setTimeout(resolve));
        }
    });
}

test.describe('two posts in two tabs', () => {
    test('each shows its own messages', async ({ adminPage: page, tutorial }) => {
        const [first, second] = [await tutorial('scene', 10), await tutorial('scene', 11)];
        const one = await new EditForm(page, 'scene').open(first.editUrl);
        const two = await new EditForm(await page.context().newPage(), 'scene').open(second.editUrl);
        await one.set('scene_infographic', '');
        await one.set('scene_order', '9');
        await one.sendOnly();
        expect(await two.save()).toEqual({ errors: [], warnings: [], saved: true });
        await one.open(first.editUrl);
        expect(await one.messages()).toEqual({ errors: ['The Infographic field cannot be left blank.'], warnings: [], saved: false });
    });

    test('each shows its own values (B24)', async ({ adminPage: page, php, tutorial }) => {
        const [first, second] = [await tutorial('scene', 10), await tutorial('scene', 11)];
        const one = await new EditForm(page, 'scene').open(first.editUrl);
        await one.set('scene_infographic', '');
        await one.set('scene_order', '9');
        await one.sendOnly();
        const two = await new EditForm(await page.context().newPage(), 'scene').open(second.editUrl);
        expect(await two.control('scene_order').inputValue()).toBe(await php(`return get_post_meta(${second.id}, 'scene_order', true);`));
        await one.open(first.editUrl);
        expect(await one.control('scene_order').inputValue()).toBe('9');
    });
});

test.describe('fields', () => {
    for (const type of ['instance', 'scene', 'modal', 'figure', 'about'] as const) {
        test(`${type}: the titles in the form are headings, without their descriptions (B65)`, async ({ adminPage: page, php }) => {
            await page.goto(await php(`return get_edit_post_link(get_posts(array('post_type' => '${type}', 'numberposts' => 1))[0], 'raw');`));
            const titles = page.locator('.exopite-sof-title');
            expect(await titles.count()).toBeGreaterThan(3);
            const wrong = await titles.evaluateAll((all) => all.filter((title) => title.matches('h1, h2, h3, h4, h5, h6') || title.querySelectorAll('h3').length !== 1 || title.querySelector('h3 p')).map((title) => title.outerHTML));
            expect(wrong).toEqual([]);
            // Titles of required fields are still red.
            if (type !== 'about') await expect(titles.locator('h3 > span').filter({ hasText: /\*$/ }).first()).toHaveCSS('color', 'rgb(255, 0, 0)');
        });
    }

    test('an infographic is shown in the form, and there is no broken picture without one (B65)', async ({ adminPage: page, php, tutorial }) => {
        const scene = await tutorial('scene', 10);
        await keepPost(php, scene.id);
        const preview = page.locator('.exopite-sof-field-image').filter({ has: page.locator('[name="scene_infographic"]') }).locator('img');
        const width = () => preview.evaluate((img: HTMLImageElement) => (img.complete ? img.naturalWidth : 0));
        try {
            await page.goto(scene.editUrl);
            await expect(preview).toHaveAttribute('src', /\.svg$/);
            await expect.poll(width).toBeGreaterThan(1);
            await php(`update_post_meta(${scene.id}, 'scene_infographic', ''); return null;`);
            await page.goto(scene.editUrl);
            await expect(preview).toBeHidden();
            expect(await width()).toBe(1);
        } finally {
            await restorePost(php, scene.id);
        }
    });

    test('a color written with three digits is shown as it is (B65)', async ({ adminPage: page, php, tutorial }) => {
        const scene = await tutorial('scene', 10);
        await keepPost(php, scene.id);
        try {
            await php(`update_post_meta(${scene.id}, 'scene_hover_text_color', '#0Af'); return null;`);
            await page.goto(scene.editUrl);
            // Newer browsers would read three digits too, so this looks at the HTML.
            await expect(page.locator('input[type="color"][name="scene_hover_text_color"]')).toHaveAttribute('value', '#00AAff');
        } finally {
            await restorePost(php, scene.id);
        }
    });
});

test('a new post that is refused keeps its title and what was entered', async ({ adminPage: page }) => {
    const form = await new EditForm(page, 'scene').openNew();
    await form.setAll({ post_title: 'A new scene', scene_order: '7' });
    expect((await form.save()).saved).toBe(false);
    expect(await form.values(['post_title', 'scene_order'])).toEqual({ post_title: 'A new scene', scene_order: '7' });
});

test.describe('list screens', () => {
    const TYPES = {
        instance: ['Title', 'Type', 'Tile', 'Overview', 'Status'],
        scene: ['Title', 'Instance', 'Infographic', 'Tagline', 'Order', 'Overview', 'Published', 'Status'],
        modal: ['Title', 'Instance', 'Scene', 'Icon'],
        figure: ['Instance', 'Scene'],
    } as const;
    const rows = (page: Page) => page.locator('#the-list tr:not(.no-items)');
    const ids = (page: Page) => rows(page).evaluateAll((all) => all.map((row) => Number(row.id.replace('post-', ''))));

    for (const [type, columns] of Object.entries(TYPES)) {
        test(`${type}s: columns, and search by title and number`, async ({ adminPage: page, php }) => {
            await page.goto(`/wp-admin/edit.php?post_type=${type}`);
            const heads = (await page.locator('.wp-list-table thead th').allInnerTexts()).map((text) => text.split('\n')[0].trim());
            for (const column of columns) expect(heads.join('|')).toContain(column);

            const [id, title] = await php(`$post = get_posts(array('post_type' => '${type}', 'numberposts' => 1, 'meta_key' => 'tutorial_id', 'orderby' => 'ID', 'order' => 'DESC'))[0]; return array($post->ID, $post->post_title);`);
            await page.goto(`/wp-admin/edit.php?post_type=${type}&s=${id}`);
            expect(await ids(page)).toContain(id);
            await page.goto(`/wp-admin/edit.php?post_type=${type}&s=${encodeURIComponent(title)}`);
            expect((await ids(page)).length).toBeGreaterThan(0);
            for (const text of await page.locator('#the-list .row-title').allInnerTexts()) expect(text).toContain(title.split(' ')[0]);
        });
    }

    test('pictures in the lists say what they are (B66)', async ({ adminPage: page }) => {
        for (const [type, text] of [['instance', 'Tile of '], ['scene', 'Infographic of ']]) {
            await page.goto(`/wp-admin/edit.php?post_type=${type}`);
            const pictures = page.locator('#the-list td img');
            expect(await pictures.count()).toBeGreaterThan(0);
            for (const picture of await pictures.all()) {
                const title = await picture.locator('xpath=ancestor::tr').locator('.row-title').innerText();
                await expect(picture).toHaveAttribute('alt', text + title);
            }
        }
    });

    test('scenes: the filter by instance is remembered, and Status sorts by date', async ({ adminPage: page, php, tutorial }) => {
        const instance = await tutorial('instance', 3);
        const mine = await php(`return get_posts(array('post_type' => 'scene', 'numberposts' => -1, 'fields' => 'ids', 'meta_key' => 'scene_location', 'meta_value' => ${instance.id}));`);
        await page.goto('/wp-admin/edit.php?post_type=scene');
        await page.locator('select[name="scene_instance"]').selectOption(String(instance.id));
        await page.locator('select[name="field_length"]').selectOption('large');
        await page.locator('#post-query-submit').click();
        await page.waitForURL(/scene_instance=\d/);
        expect((await ids(page)).sort()).toEqual(mine.sort());
        await expect(page.locator('td.column-scene_tagline').filter({ hasText: /\w{3}/ }).first()).toBeVisible();

        await page.goto('/wp-admin/edit.php?post_type=scene');
        expect((await ids(page)).sort()).toEqual(mine.sort());
        await expect(page.locator('select[name="scene_instance"]')).toHaveValue(String(instance.id));

        await php(`global $wpdb; foreach (array(${mine.join(', ')}) as $i => $id) $wpdb->update($wpdb->posts, array('post_modified' => "2026-01-0" . ($i + 1) . ' 00:00:00', 'post_modified_gmt' => "2026-01-0" . ($i + 1) . ' 00:00:00'), array('ID' => $id)); wp_cache_flush();`);
        for (const order of ['asc', 'desc']) {
            await page.goto(`/wp-admin/edit.php?post_type=scene&orderby=modified&order=${order}`);
            expect(await ids(page)).toEqual(order === 'asc' ? mine : [...mine].reverse());
        }
    });

    test('modals: filters by instance and scene', async ({ adminPage: page, php, tutorial }) => {
        const instance = await tutorial('instance', 4);
        const scene = await tutorial('scene', 10);
        const mine = await php(`return get_posts(array('post_type' => 'modal', 'numberposts' => -1, 'fields' => 'ids', 'meta_key' => 'modal_scene', 'meta_value' => ${scene.id}));`);
        await page.goto('/wp-admin/edit.php?post_type=modal');
        await page.locator('select[name="modal_instance"]').selectOption(String(instance.id));
        const list = page.locator('select[name="modal_scene"]');
        await expect.poll(() => list.locator('option').allInnerTexts()).toEqual(expect.arrayContaining(['Space Base']));
        expect(await list.locator('option').allInnerTexts()).not.toContain('Space Dome');
        await list.selectOption(String(scene.id));
        await page.locator('#post-query-submit').click();
        await page.waitForURL(/modal_scene=\d/);
        await expect(page.locator('.displaying-num').first()).toContainText(String(mine.length));
        for (const id of await ids(page)) expect(mine).toContain(id);
    });

    // WordPress gives "&" as "&#038;" and "<" as "&lt;" in the titles that a list is filled with.
    const TITLE = 'Kelp & crabs < 5 m > sand';

    /** Such titles for an instance, two of its scenes and an icon of the first. */
    async function specialTitles(php: (code: string) => Promise<any>, tutorial: (type: any, id: number) => Promise<{ id: number }>) {
        const [instance, scene] = [(await tutorial('instance', 4)).id, (await tutorial('scene', 10)).id];
        const [icon, other] = await php(`
            $icon = get_posts(array('post_type' => 'modal', 'numberposts' => 1, 'fields' => 'ids', 'meta_query' => array(array('key' => 'modal_scene', 'value' => ${scene}), array('key' => 'icon_function', 'value' => 'Modal'))))[0];
            $other = wp_insert_post(array('post_type' => 'scene', 'post_status' => 'publish', 'post_title' => 'Other', 'meta_input' => array('scene_location' => ${instance}, 'scene_published' => 'published')));
            foreach (array(${instance}, ${scene}, $icon, $other) as $id) wp_update_post(array('ID' => $id, 'post_title' => '${TITLE} ' . $id));
            return array($icon, $other);`);
        return { instance, scene, icon, other };
    }

    test('filters show titles as they were entered (B79)', async ({ adminPage: page, php, tutorial }) => {
        const { instance, scene, icon, other } = await specialTitles(php, tutorial);
        const option = (name: string, id: number) => page.locator(`select[name="${name}"] option[value="${id}"]`);
        await page.goto('/wp-admin/edit.php?post_type=scene');
        await expect(option('scene_instance', instance)).toHaveText(`${TITLE} ${instance}`);
        for (const type of ['modal', 'figure']) {
            await page.goto(`/wp-admin/edit.php?post_type=${type}`);
            // Filled as soon as an instance and a scene are chosen, and by the server once the list is filtered.
            await page.locator(`select[name="${type}_instance"]`).selectOption(String(instance));
            await expect(option(`${type}_scene`, scene)).toHaveText(`${TITLE} ${scene}`);
            await page.locator(`select[name="${type}_scene"]`).selectOption(String(scene));
            if (type === 'figure') await expect(option('figure_icon', icon)).toHaveText(`${TITLE} ${icon}`);
            await page.locator('#post-query-submit').click();
            await page.waitForURL(/_scene=\d/);
            await expect(option(`${type}_instance`, instance)).toHaveText(`${TITLE} ${instance}`);
            for (const id of [scene, other]) await expect(option(`${type}_scene`, id)).toHaveText(`${TITLE} ${id}`);
            if (type === 'figure') await expect(option('figure_icon', icon)).toHaveText(`${TITLE} ${icon}`);
        }
    });

    test('lists in the forms of modals and figures show titles as they were entered (B79)', async ({ adminPage: page, php, tutorial }) => {
        const { instance, scene, icon, other } = await specialTitles(php, tutorial);
        const [elsewhere, sceneElsewhere] = [(await tutorial('instance', 3)).id, (await tutorial('scene', 7)).id];
        const option = (name: string, id: number) => page.locator(`select[name="${name}"] option[value="${id}"]`);
        const figure = await php(`return get_posts(array('post_type' => 'figure', 'numberposts' => 1, 'fields' => 'ids', 'meta_key' => 'figure_modal', 'meta_value' => ${icon}))[0];`);
        for (const [id, location, scenes] of [[icon, 'modal_location', 'modal_scene'], [figure, 'location', 'figure_scene']] as const) {
            await page.goto(`/wp-admin/post.php?post=${id}&action=edit`);
            await expect(option(location, instance)).toHaveText(`${TITLE} ${instance}`);
            await settle(page);
            // Another instance and back: the browser fills the lists again.
            await page.locator(`select[name="${location}"]`).selectOption(String(elsewhere));
            await expect(option(scenes, sceneElsewhere)).toHaveCount(1);
            await page.locator(`select[name="${location}"]`).selectOption(String(instance));
            await expect(option(scenes, scene)).toHaveText(`${TITLE} ${scene}`);
            await page.locator(`select[name="${scenes}"]`).selectOption(String(scene));
            if (id === icon) {
                await page.locator('select[name="icon_function"]').selectOption('Scene');
                await expect(option('icon_scene_out', other)).toHaveText(`${TITLE} ${other}`);
            } else {
                await expect(option('figure_modal', icon)).toHaveText(`${TITLE} ${icon}`);
            }
            await settle(page);
        }
    });

    test('filters offer all scenes and icons, also more than ten (B80)', async ({ adminPage: page, php, tutorial }) => {
        const [instance, scene] = [(await tutorial('instance', 4)).id, (await tutorial('scene', 10)).id];
        await php(`for ($i = 0; $i < 11; $i++) {
            wp_insert_post(array('post_type' => 'scene', 'post_status' => 'publish', 'post_title' => "Extra scene $i", 'meta_input' => array('scene_location' => ${instance})));
            wp_insert_post(array('post_type' => 'modal', 'post_status' => 'publish', 'post_title' => "Extra icon $i", 'meta_input' => array('modal_scene' => ${scene}, 'icon_function' => 'Modal')));
        } return null;`);
        const extra = (name: string, title: string) => page.locator(`select[name="${name}"] option`, { hasText: title });
        for (const type of ['modal', 'figure']) {
            await page.goto(`/wp-admin/edit.php?post_type=${type}`);
            await page.locator(`select[name="${type}_instance"]`).selectOption(String(instance));
            await expect(extra(`${type}_scene`, 'Extra scene')).toHaveCount(11);
        }
        await page.locator('select[name="figure_scene"]').selectOption(String(scene));
        await expect(extra('figure_icon', 'Extra icon')).toHaveCount(11);
    });

    test('lists of scenes and icons leave out those of others with a similar ID (B82)', async ({ adminPage: page, php, tutorial }) => {
        const [instance, scene] = [(await tutorial('instance', 4)).id, (await tutorial('scene', 10)).id];
        const [elsewhere, sceneElsewhere] = [(await tutorial('instance', 3)).id, (await tutorial('scene', 7)).id];
        const others = await addSimilarIds(php, instance, scene);
        const option = (name: string, id: number) => page.locator(`select[name="${name}"] option[value="${id}"]`);
        const [icon, figure]: number[] = await php(`
            $icon = get_posts(array('post_type' => 'modal', 'numberposts' => 1, 'orderby' => 'ID', 'order' => 'ASC', 'fields' => 'ids', 'meta_query' => array(array('key' => 'modal_scene', 'value' => ${scene}), array('key' => 'icon_function', 'value' => 'Modal'))))[0];
            return array($icon, get_posts(array('post_type' => 'figure', 'numberposts' => 1, 'orderby' => 'ID', 'order' => 'ASC', 'fields' => 'ids', 'meta_key' => 'figure_modal', 'meta_value' => $icon))[0]);`);
        try {
            for (const type of ['modal', 'figure']) {
                await page.goto(`/wp-admin/edit.php?post_type=${type}`);
                await page.locator(`select[name="${type}_instance"]`).selectOption(String(instance));
                await expect(option(`${type}_scene`, scene)).toHaveCount(1);
                await expect.soft(option(`${type}_scene`, others.scene), `filter of ${type}s`).toHaveCount(0);
            }
            await page.locator('select[name="figure_scene"]').selectOption(String(scene));
            await expect(option('figure_icon', icon)).toHaveCount(1);
            await expect.soft(option('figure_icon', others.modal), 'filter by icon').toHaveCount(0);

            for (const [id, location, scenes] of [[icon, 'modal_location', 'modal_scene'], [figure, 'location', 'figure_scene']] as const) {
                await page.goto(`/wp-admin/post.php?post=${id}&action=edit`);
                await settle(page);
                // Another instance and back: the browser fills the list again.
                await page.locator(`select[name="${location}"]`).selectOption(String(elsewhere));
                await expect(option(scenes, sceneElsewhere)).toHaveCount(1);
                await page.locator(`select[name="${location}"]`).selectOption(String(instance));
                await expect(option(scenes, scene)).toHaveCount(1);
                await expect.soft(option(scenes, others.scene), `form, ${scenes}`).toHaveCount(0);
                await settle(page);
            }
        } finally {
            await others.remove();
        }
    });

    test('lists in the forms of modals and figures are for what was chosen last (B83)', async ({ adminPage: page, php, tutorial }) => {
        const [first, second] = [(await tutorial('instance', 3)).id, (await tutorial('instance', 4)).id];
        const [scene, other] = [(await tutorial('scene', 7)).id, (await tutorial('scene', 8)).id];
        const [icon, otherIcon] = [(await tutorial('modal', 16)).id, (await tutorial('modal', 18)).id];
        const figure = await php(`return get_posts(array('post_type' => 'figure', 'numberposts' => 1, 'fields' => 'ids', 'meta_key' => 'figure_modal', 'meta_value' => ${icon}))[0];`);
        for (const id of [scene, other]) await keepPost(php, id);
        try {
            // One scene with two sections, and one with a single section.
            await php(`foreach (array(${scene} => 2, ${other} => 1) as $id => $sections) {
                update_post_meta($id, 'scene_toc_style', 'accordion');
                update_post_meta($id, 'scene_section_number', $sections);
                for ($i = 1; $i <= $sections; $i++) update_post_meta($id, "scene_section$i", array("scene_section_title$i" => "Section $i"));
            } return null;`);
            // What is chosen, first one and right after it another, and the lists that depend on it.
            const cases: [post: number, field: string, choices: [number, number], lists: string[]][] = [
                [icon, 'modal_location', [first, second], ['modal_scene']],
                [icon, 'modal_scene', [scene, other], ['icon_scene_out', 'icon_toc_section']],
                [figure, 'location', [first, second], ['figure_scene']],
                [figure, 'figure_scene', [scene, other], ['figure_modal']],
                [figure, 'figure_modal', [icon, otherIcon], ['figure_tab']],
            ];
            for (const [post, field, choices, lists] of cases) {
                await page.goto(`/wp-admin/post.php?post=${post}&action=edit`);
                await settle(page);
                const choose = (value: number) => page.locator(`select[name="${field}"]`).selectOption(String(value));
                const listed = () => page.evaluate((names) => names.map((name) => [name, ...[...document.querySelector<HTMLSelectElement>(`select[name="${name}"]`)!.options].map((option) => `${option.value} ${option.text}`.trim())]), lists);
                // With time in between. The other way round, as the form opens with the first.
                await choose(choices[1]);
                await settle(page);
                const right = await listed();
                await choose(choices[0]);
                await settle(page);
                const wrong = await listed();
                for (const i of lists.keys()) expect(right[i], field).not.toEqual(wrong[i]);

                await lastAnswerFirst(page, async () => {
                    await choose(choices[0]);
                    await choose(choices[1]);
                });
                expect.soft(await listed(), field).toEqual(right);
            }
        } finally {
            for (const id of [scene, other]) await restorePost(php, id);
        }
    });

    test('filters are for what was chosen last (B84)', async ({ adminPage: page, tutorial }) => {
        const instances = [(await tutorial('instance', 3)).id, (await tutorial('instance', 4)).id];
        const scenes = [(await tutorial('scene', 7)).id, (await tutorial('scene', 8)).id];
        for (const [type, field, choices, list] of [['modal', 'modal_instance', instances, 'modal_scene'], ['figure', 'figure_instance', instances, 'figure_scene'], ['figure', 'figure_scene', scenes, 'figure_icon']] as const) {
            await page.goto(`/wp-admin/edit.php?post_type=${type}`);
            if (field === 'figure_scene') await page.locator('select[name="figure_instance"]').selectOption(String(instances[0]));
            const choose = (value: number) => page.locator(`select[name="${field}"]`).selectOption(String(value));
            const listed = () => page.locator(`select[name="${list}"] option`).evaluateAll((options) => options.map((option) => (option as HTMLOptionElement).value));
            await choose(choices[1]);
            await settle(page);
            const right = await listed();
            expect(right.length).toBeGreaterThan(1);
            await lastAnswerFirst(page, async () => {
                await choose(choices[0]);
                await choose(choices[1]);
            });
            expect.soft(await listed(), field).toEqual(right);
        }
    });

    // As an editor: the lists remember the filters that other tests chose as the administrator.
    test('Status says who saved a post last, also without a first and last name (B92)', async ({ editorPage: page, php, tutorial }) => {
        const posts = [await tutorial('instance', 4), await tutorial('scene', 9), await tutorial('modal', 18), await tutorial('figure', 65)];
        const ids = posts.map((post) => post.id).join(',');
        const user: number = await php(`return wp_insert_user(array('user_login' => 'gd-saver', 'user_pass' => 'password', 'role' => 'editor', 'display_name' => 'The Saver'));`);
        const author: string = await php(`foreach (array(${ids}) as $id) update_post_meta($id, '_edit_last', ${user}); return get_userdata(get_post_field('post_author', ${posts[0].id}))->display_name;`);
        const expectName = async (name: string) => {
            for (const [i, type] of ['instance', 'scene', 'modal', 'figure'].entries()) {
                await page.goto(`/wp-admin/edit.php?post_type=${type}&s=${posts[i].id}`);
                await expect.soft(page.locator(`#post-${posts[i].id} td.column-status`), type).toHaveText(new RegExp(` by ${name}$`));
            }
        };
        await expectName('The Saver');
        await php(`wp_update_user(array('ID' => ${user}, 'first_name' => 'Ada', 'last_name' => 'Lovelace')); return null;`);
        await expectName('Ada Lovelace');
        // Someone who is gone: the author instead.
        await php(`require_once ABSPATH . 'wp-admin/includes/user.php'; wp_delete_user(${user}); return null;`);
        await expectName(author);
        await php(`foreach (array(${ids}) as $id) delete_post_meta($id, '_edit_last'); return null;`);
    });

    test('Status shows when a post was saved in the time zone of the site (B94)', async ({ editorPage: page, php, tutorial }) => {
        const posts = { instance: await tutorial('instance', 3), scene: await tutorial('scene', 7), modal: await tutorial('modal', 16), figure: await tutorial('figure', 65) };
        const ids = Object.values(posts).map(({ id }) => id);
        const before = await php(`
            global $wpdb;
            $before = array('zone' => get_option('timezone_string'), 'dates' => $wpdb->get_results("SELECT ID, post_modified, post_modified_gmt FROM $wpdb->posts WHERE ID IN (${ids})", ARRAY_A));
            // Ten hours behind UTC, all year.
            update_option('timezone_string', 'Pacific/Honolulu');
            foreach (array(${ids}) as $id) {
                $wpdb->update($wpdb->posts, array('post_modified' => '2026-01-15 09:30:00', 'post_modified_gmt' => '2026-01-15 19:30:00'), array('ID' => $id));
                clean_post_cache($id);
            }
            return $before;`);
        try {
            for (const [type, { id }] of Object.entries(posts)) {
                await page.goto(`/wp-admin/edit.php?post_type=${type}&s=${id}`);
                await expect(page.locator(`#post-${id} td.column-status`), type).toContainText(/^\s*Last updated at 9:30 am on January 15, 2026 by /i);
            }
        } finally {
            await php(`
                global $wpdb;
                $before = json_decode(base64_decode('${Buffer.from(JSON.stringify(before)).toString('base64')}'), true);
                update_option('timezone_string', $before['zone']);
                foreach ($before['dates'] as $post) {
                    $wpdb->update($wpdb->posts, array('post_modified' => $post['post_modified'], 'post_modified_gmt' => $post['post_modified_gmt']), array('ID' => $post['ID']));
                    clean_post_cache($post['ID']);
                }
                return null;`);
        }
    });

    test('there is no way to change or delete content of several posts at once', async ({ adminPage: page }) => {
        for (const type of Object.keys(TYPES)) {
            await page.goto(`/wp-admin/edit.php?post_type=${type}`);
            await expect(page.locator('#bulk-action-selector-top')).toHaveCount(0);
        }
    });
});

test('content restored from the trash is as it was before', async ({ php, tutorial }) => {
    const ids = [(await tutorial('scene', 10)).id, (await tutorial('modal', 212)).id];
    const states = await php(`
        $ids = array(${ids.join(', ')});
        $ids[] = (int) get_post_meta($ids[0], 'scene_location', true);
        $ids[] = get_posts(array('post_type' => 'about', 'fields' => 'ids'))[0];
        $drafts = array(
            wp_insert_post(array('post_type' => 'modal', 'post_status' => 'draft', 'post_title' => 'A draft', 'post_name' => 'a-draft')),
            // Other content is left to WordPress, which makes it a draft.
            wp_insert_post(array('post_type' => 'page', 'post_status' => 'publish', 'post_title' => 'A page')),
        );
        $out = array();
        foreach (array_merge($ids, $drafts) as $id) {
            $address = get_post($id)->post_name;
            wp_trash_post($id);
            $trashed = get_post_status($id);
            wp_untrash_post($id);
            $out[] = array(get_post_type($id), $trashed, get_post_status($id), get_post($id)->post_name === $address);
        }
        return $out;`);
    expect(states).toEqual([
        ['scene', 'trash', 'publish', true],
        ['modal', 'trash', 'publish', true],
        ['instance', 'trash', 'publish', true],
        ['about', 'trash', 'publish', true],
        ['modal', 'trash', 'draft', true],
        ['page', 'trash', 'draft', true],
    ]);
});

test('Quick Edit warns of an address that another scene has', async ({ adminPage: page, tutorial }) => {
    const scene = await tutorial('scene', 7);
    const other = await tutorial('scene', 8);
    await page.goto('/wp-admin/edit.php?post_type=scene');
    const row = page.locator(`#post-${scene.id}`);
    await row.hover();
    const quick = row.getByRole('button', { name: /Quick edit/ });
    test.skip((await quick.count()) === 0, 'Scenes have no Quick Edit');
    await quick.click();
    const slug = page.locator(`#edit-${scene.id} input[name="post_name"]`);
    await slug.fill(other.slug);
    await slug.blur();
    await expect(page.locator(`#edit-${scene.id}`)).toContainText(`A scene with slug "${other.slug}" already exists`);
    await slug.fill('a-new-address');
    await slug.blur();
    await expect(page.locator(`#edit-${scene.id}`)).not.toContainText('already exists');
});

test('the Media Library can be filtered by instance', async ({ adminPage: page, php, tutorial }) => {
    const { id, editUrl } = await tutorial('instance', 3);
    const image = await addMedia(php, 'linked-tile.png', png(500, 400));
    const form = await new EditForm(page, 'instance').open(editUrl);
    await form.set('instance_tile', image);
    expect((await form.save()).saved).toBe(true);
    expect(await php(`return (int) get_post_meta(attachment_url_to_postid('${image}'), 'graphic_data_instance_id', true);`)).toBe(id);
    await page.goto('/wp-admin/upload.php?mode=list');
    await page.locator('select[name="graphic_data_instance_id"]').selectOption(String(id));
    await page.locator('#post-query-submit').click();
    await expect(page.locator('#the-list')).toContainText('linked-tile');
});

test('the pictures of the Media Library, too, can be filtered by instance', async ({ adminPage: page, php, tutorial }) => {
    const { id } = await tutorial('instance', 3);
    const other = (await tutorial('instance', 4)).id;
    for (const [name, instance] of [['grid-first.png', id], ['grid-second.png', other], ['grid-without.png', 0]] as const) {
        const url = await addMedia(php, name, png(30, 30));
        if (instance) await php(`update_post_meta(attachment_url_to_postid('${url}'), 'graphic_data_instance_id', ${instance}); return null;`);
    }
    await page.goto('/wp-admin/upload.php?mode=grid');
    const filter = page.locator('#graphic-data-instance-filter');
    const shown = () => page.locator('.attachments .attachment[aria-label^="grid-"]').evaluateAll((all) => all.map((el) => el.getAttribute('aria-label')!.replace('.png', '')).sort());
    for (const [choice, expected] of [
        [`instance_${id}`, ['grid-first']],
        [`instance_${other}`, ['grid-second']],
        ['noInstance', ['grid-without']],
        ['available', ['grid-first', 'grid-second']],
        ['all', ['grid-first', 'grid-second', 'grid-without']],
    ] as const) {
        await filter.selectOption(choice);
        // Not before the new results are there: until then, what shouldn't be shown may be missing by chance.
        await settle(page);
        await expect.poll(shown, choice).toEqual(expected);
    }
});

test('the Media Library shows everything if no instance is chosen', async ({ adminPage: page, php }) => {
    await addMedia(php, 'any.png', png(20, 20));
    await page.goto('/wp-admin/upload.php?mode=list');
    await page.locator('#post-query-submit').click();
    await expect(page.locator('#the-list')).toContainText('any', { timeout: 5_000 });
});

test('a quote in a text field cannot add a script to the edit screen', async ({ adminPage: page, php, tutorial }) => {
    const { id, editUrl } = await tutorial('scene', 8);
    // Just what the form stores for this text.
    await php(`update_post_meta(${id}, 'scene_info1', array('scene_info_text1' => sanitize_text_field('x" autofocus onfocus="window.hacked=1'), 'scene_info_url1' => 'https://example.com/')); update_post_meta(${id}, 'scene_info_entries', 1);`);
    await new EditForm(page, 'scene').open(editUrl);
    await page.locator('[name="scene_info1[scene_info_text1]"]').focus();
    expect(await page.evaluate(() => (window as any).hacked)).toBeUndefined();
});

test('a modal is refused if its form was changed to leave out what it always has', async ({ adminPage: page, tutorial }) => {
    const { editUrl } = await tutorial('modal', 16);
    const cases: [string, (el: HTMLInputElement) => void, string][] = [
        ['icon_function', (el) => (el.disabled = true), 'The Icon Function field can not be left blank.'],
        ['modal_tab_number', (el) => (el.disabled = true), 'The Modal tab number field can not be left blank.'],
        ['modal_tab_number', (el) => ((el.min = '0'), (el.value = '0')), 'There must be at least one modal tab if the Icon Action is set to Modal'],
    ];
    for (const [name, change, message] of cases) {
        const form = await new EditForm(page, 'modal').open(editUrl);
        await page.evaluate(`document.getElementsByName('${name}').forEach(${change.toString()})`);
        expect((await form.save()).errors).toEqual([message]);
    }
});

test('View leads from the form to the public page', async ({ adminPage: page, tutorial }) => {
    for (const [type, number] of [['scene', 9], ['about', 1000]] as const) {
        const { url, editUrl } = await tutorial(type, number);
        await new EditForm(page, type).open(editUrl);
        await page.locator('#wp-admin-bar-view a').click();
        await expect(page).toHaveURL(new RegExp(`${url}$`));
    }
});

test('scripts typed into the forms never run on the public site', async ({ adminPage: page, visitorPage, php, tutorial, allowConsoleErrors }) => {
    // The harmless part of the image stays, and there is no picture "x".
    allowConsoleErrors([/404 \(Not Found\).*\/x\)/]);
    const attack = '<img src=x onerror="window.hacked=1"><script>window.hacked=1</script>Text';
    const scene = await tutorial('scene', 7);
    const modal = await tutorial('modal', 16);
    const form = await new EditForm(page, 'scene').open(scene.editUrl);
    await form.setAll({ scene_tagline: attack, 'scene_info1[scene_info_text1]': attack, 'scene_info1[scene_info_url1]': 'https://example.com/"onmouseover="window.hacked=1' });
    expect((await form.save()).saved).toBe(true);
    const second = await new EditForm(page, 'modal').open(modal.editUrl);
    await second.setAll({ modal_tagline: attack, modal_tab_title1: attack, 'modal_info1[modal_info_text1]': attack });
    expect((await second.save()).saved).toBe(true);
    // WordPress lets administrators and editors use HTML in a title, but not authors.
    const title = await php(`wp_set_current_user(get_user_by('login', 'author')->ID); kses_init(); return wp_unslash(sanitize_post_field('post_title', '${attack}', 0, 'db'));`);
    expect(title).not.toMatch(/onerror|<script/);
    for (const url of ['/', scene.url, `${scene.url}#image/1`]) {
        // From an empty page, as the scene's own address differs only in its hash.
        await visitorPage.goto('about:blank');
        await visitorPage.goto(url);
        await expect(visitorPage.locator('#navbar-inner')).toBeAttached();
        await settle(visitorPage);
        expect(await visitorPage.evaluate(() => (window as any).hacked), url).toBeUndefined();
    }
    await expect(visitorPage.locator('#myModal')).toBeVisible();
});

import type { Page } from '@playwright/test';
import { EditForm, keepPost, restorePost, type Values } from '../../fixtures/edit-form';
import { addMedia, png, svg } from '../../fixtures/files';
import { test, expect } from '../../fixtures/playground';
import { ScenePage, settle } from '../../fixtures/scene-page';

/** From the form to the public site, and back (INS-02 to INS-07, SCN-05 to SCN-12, MOD-04 to MOD-10, ABT-01 to ABT-04). */

test.describe.configure({ timeout: 150_000 });
test('a new instance, scene and modal go from the forms to the public site', async ({ adminPage: page, visitorPage, php }) => {
    const tile = await addMedia(php, 'new-tile.png', png(500, 400));
    const infographic = await addMedia(php, 'new-scene.svg', svg(['harbor', 'lighthouse']));

    const instance = await new EditForm(page, 'instance').openNew();
    await instance.set('instance_footer_columns', '1');
    await instance.setAll({ post_title: 'New Harbor', instance_short_title: 'Harbor', instance_slug: 'new-harbor', instance_status: 'Published', instance_tile: tile, 'instance_footer_column1[instance_footer_column_title1]': 'About us', 'instance_footer_column1[instance_footer_column_content1]': '<p>We are the harbor.</p>', instance_mobile_tile_background_color: '#112233', instance_mobile_tile_text_color: '#ffeedd' });
    await instance.set('instance_type', (await instance.options('instance_type')).at(-1)!);
    expect(await instance.save()).toMatchObject({ errors: [], saved: true });
    const instanceId = await instance.id();

    const scene = await new EditForm(page, 'scene').openNew();
    await scene.setAll({ post_title: 'Harbor Scene', scene_published: 'published', scene_location: String(instanceId), scene_infographic: infographic, scene_tagline: '<p>A <strong>harbor</strong>.</p>', scene_toc_style: 'list', scene_orphan_icon_action: 'visible', scene_text_toggle: 'none' });
    expect(await scene.save()).toEqual({ errors: [], warnings: [], saved: true });
    const sceneId = await scene.id();
    // A scene can be the overview once it is there.
    await instance.open(`/wp-admin/post.php?post=${instanceId}&action=edit`);
    expect(await instance.options('instance_overview_scene')).toEqual([String(sceneId)]);
    await instance.set('instance_overview_scene', String(sceneId));
    expect(await instance.save()).toEqual({ errors: [], warnings: [], saved: true });

    const modal = await new EditForm(page, 'modal').openNew();
    await modal.setAll({ post_title: 'The Lighthouse', modal_published: 'published', modal_location: String(instanceId), modal_scene: String(sceneId) });
    expect(await modal.options('modal_icons')).toEqual(['harbor', 'lighthouse']);
    await modal.setAll({ modal_icons: 'lighthouse', icon_function: 'Modal', modal_tagline: '<p>It is <em>bright</em>.</p>', modal_tab_number: '1', modal_tab_title1: 'Lamp' });
    expect(await modal.save()).toEqual({ errors: [], warnings: [], saved: true });

    await visitorPage.goto('/');
    await expect(visitorPage.locator('#entire_thing a[href*="new-harbor"]').filter({ visible: true }).first()).toBeVisible();
    await expect(visitorPage.locator(`img[src="${tile}"]`).first()).toBeAttached();
    await visitorPage.goto('/new-harbor/harbor-scene/');
    await expect(visitorPage.locator('#title-container h1')).toHaveText('Harbor Scene');
    await expect(visitorPage.locator('#title-container strong', { hasText: 'harbor' }).first()).toBeAttached();
    await expect(visitorPage.locator('footer .footer-column-title').first()).toHaveText('About us');
    const view = new ScenePage(visitorPage, 'desktop');
    await view.ready();
    await view.activate('lighthouse');
    await expect(view.modalTitle).toHaveText('The Lighthouse');
    await expect(view.modal.locator('em', { hasText: 'bright' }).first()).toBeAttached();

    // A draft instance is not on the front page or in the menu.
    await instance.open(`/wp-admin/post.php?post=${instanceId}&action=edit`);
    await instance.set('instance_status', 'Draft');
    expect((await instance.save()).saved).toBe(true);
    await visitorPage.goto('/');
    await expect(visitorPage.locator('a[href*="new-harbor"]').filter({ visible: true })).toHaveCount(0);
});

test('an instance offers only its own scenes as overview, and shows fields as they are needed', async ({ adminPage: page, tutorial }) => {
    const form = await new EditForm(page, 'instance').open((await tutorial('instance', 3)).editUrl);
    expect((await form.control('instance_overview_scene').locator('option').allInnerTexts()).map((text) => text.trim()).sort()).toEqual(['Example Page 1', 'Example Scene 1 (Default)', 'Example Scene 2 (Table)', 'Example Scene 3 (Space)', 'Overview'].sort());
    for (const [choice, visible] of [['yes', true], ['no', false]] as const) {
        await form.set('instance_legacy_content', choice);
        await expect(form.row('instance_legacy_content_url')).toBeVisible({ visible });
    }
});

test('a scene shows fields as they are needed', async ({ adminPage: page, tutorial }) => {
    const form = await new EditForm(page, 'scene').open((await tutorial('scene', 10)).editUrl);
    const photo = (name: string) => form.row(`scene_photo1[scene_photo_${name}1]`);
    for (const where of ['Internal', 'External']) {
        await form.set('scene_photo1[scene_photo_location1]', where);
        await expect(photo('internal')).toBeVisible({ visible: where === 'Internal' });
        await expect(photo('url')).toBeVisible({ visible: where === 'External' });
    }
    await form.set('scene_toc_style', 'accordion');
    for (const count of [6, 1, 3]) {
        await form.set('scene_section_number', String(count));
        for (let i = 1; i <= 6; i++) await expect(form.row(`scene_section${i}[scene_section_title${i}]`)).toBeVisible({ visible: i <= count });
    }
    for (const same of ['yes', 'no']) {
        await form.set('scene_same_hover_color_sections', same);
        await expect(form.row('scene_section1[scene_section_hover_color1]')).toBeVisible({ visible: same === 'no' });
        await expect(form.row('scene_hover_color')).toBeVisible({ visible: same === 'yes' });
    }
});

test('a modal shows the fields of what its icon does', async ({ adminPage: page, tutorial }) => {
    const form = await new EditForm(page, 'modal').open((await tutorial('modal', 16)).editUrl);
    const shown: Record<string, string[]> = { Modal: ['modal_info_entries', 'modal_photo_entries', 'modal_tab_number'], 'External URL': ['icon_external_url'], Page: ['icon_page_out'], Scene: ['icon_scene_out'] };
    for (const [choice, visible] of Object.entries(shown)) {
        await form.set('icon_function', choice);
        for (const name of Object.values(shown).flat()) await expect(form.row(name), `${name} for ${choice}`).toBeVisible({ visible: visible.includes(name) });
    }
    // Only scenes with sections have a section to choose.
    await expect(form.row('icon_toc_section')).toBeHidden();
    await form.open((await tutorial('modal', 37)).editUrl);
    await expect(form.row('icon_toc_section')).toBeVisible();
});

test('the order of tabs that is set with Move Up and Move Down is the order visitors see', async ({ adminPage: page, visitorPage, tutorial }) => {
    const modal = await tutorial('modal', 200);
    const form = await new EditForm(page, 'modal').open(modal.editUrl);
    const titles = await Promise.all([1, 2, 3].map((i) => form.control(`modal_tab_title${i}`).inputValue()));
    await page.getByRole('button', { name: 'Move Up: Tab 3' }).click();
    await page.getByRole('button', { name: 'Move Up: Tab 3' }).click();
    await expect(page.getByRole('button', { name: 'Move Up: Tab 3' })).toBeDisabled();
    expect((await form.save()).saved).toBe(true);
    await expect(page.getByRole('button', { name: 'Move Up: Tab 3' })).toBeDisabled();

    const scene = new ScenePage(visitorPage, 'desktop');
    await scene.open((await tutorial('scene', 7)).url);
    await scene.openModal('Table');
    await expect(scene.modal.locator('#myTab button[role="tab"]')).toHaveText([titles[2], titles[0], titles[1]]);
});

for (const [action, look] of Object.entries({ visible: 'as it is', hide: 'hidden', translucent: 'faint', color: 'in its colour' })) {
    test(`an icon without a modal, set to "${action}", is ${look}`, async ({ visitorPage: page, php, tutorial }) => {
        const { id, url } = await tutorial('scene', 7);
        const name = await php(`
            update_post_meta(${id}, 'scene_orphan_icon_action', '${action}'); update_post_meta(${id}, 'scene_orphan_icon_color', '#12ab34');
            update_post_meta(${(await tutorial('modal', 16)).id}, 'modal_published', 'draft'); return 'Image';`);
        const scene = new ScenePage(page, 'desktop');
        await scene.open(url);
        const icon = scene.icon(name);
        await scene.activate(name);
        await expect(scene.modal).toBeHidden();
        const state = await icon.evaluate((el) => {
            const parts = [el, ...el.querySelectorAll('*')].map((part) => getComputedStyle(part));
            return { hidden: parts[0].opacity === '0', faint: parts[0].opacity === '0.25', fills: parts.map((style) => style.fill) };
        });
        expect(state.hidden).toBe(action === 'hide');
        expect(state.faint).toBe(action === 'translucent');
        if (action === 'color') expect(state.fills).toContain('rgb(18, 171, 52)');
    });
}

test('previews of a scene show what is in the form, saved or not', async ({ adminPage: page, tutorial }) => {
    const form = await new EditForm(page, 'scene').open((await tutorial('scene', 7)).editUrl);
    await form.setAll({ post_title: 'Not saved yet', scene_tagline: '<p>New <strong>tagline</strong></p>' });
    for (const which of ['scene_preview', 'scene_preview_mobile']) {
        await page.locator(`[data-depend-id="${which}"]`).click();
        const preview = page.locator('#sceneModal');
        await expect(preview).toBeVisible();
        await expect(preview).toContainText('Not saved yet');
        await expect(preview.locator('svg').first()).toBeAttached();
        await preview.locator('#close1').click();
        await expect(preview).toBeHidden();
    }
});

test('previews of a modal show what is in the form, saved or not', async ({ adminPage: page, tutorial }) => {
    const form = await new EditForm(page, 'modal').open((await tutorial('modal', 16)).editUrl);
    const values: Values = { post_title: 'Not saved yet', modal_tab_title1: 'New tab' };
    await form.setAll(values);
    for (const which of ['modal_preview', 'modal_preview_mobile']) {
        await page.locator(`[data-depend-id="${which}"]`).click();
        const preview = page.locator('.modal').filter({ visible: true });
        await expect(preview).toContainText('Not saved yet');
        await expect(preview).toContainText('New tab');
        await preview.locator('.btn-close, #close, #close1').first().click();
        await expect(preview).toHaveCount(0);
    }
});

test('the form still opens without PHP warnings once its image is gone from the Media Library', async ({ adminPage: page, php, tutorial }) => {
    const { id, editUrl } = await tutorial('instance', 5);
    const image = await addMedia(php, 'deleted.png', png(500, 400));
    await php(`update_post_meta(${id}, 'instance_tile', '${image}'); wp_delete_attachment(attachment_url_to_postid('${image}'), true);`);
    await new EditForm(page, 'instance').open(editUrl);
});

test('there is one About page, and a new box shows on it', async ({ adminPage: page, visitorPage, php, tutorial }) => {
    const form = await new EditForm(page, 'about').open((await tutorial('about', 1000)).editUrl);
    await form.setAll({ numberAboutBoxes: '3', 'aboutBox3[aboutBoxTitle3]': 'A new box', 'aboutBox3[aboutBoxMain3]': '<p>With <strong>text</strong></p>', 'aboutBox3[aboutBoxDetail3]': '<p>And details</p>' });
    expect(await form.save()).toEqual({ errors: [], warnings: [], saved: true });
    await visitorPage.goto('/about/');
    await expect(visitorPage.getByText('A new box')).toBeVisible();
    await expect(visitorPage.locator('strong', { hasText: 'text' })).toBeAttached();

    await page.goto('/wp-admin/edit.php?post_type=about');
    await expect(page.locator('.page-title-action')).toBeHidden();
    await page.goto('/wp-admin/post-new.php?post_type=about');
    await expect(page).toHaveURL(/edit\.php\?post_type=about&about_limit_reached=1/);
    await expect(page.locator('.notice').filter({ hasText: /About/ })).toBeVisible();
    expect(await php(`return count(get_posts(array('post_type' => 'about', 'post_status' => 'any', 'numberposts' => -1)));`)).toBe(1);
});

/** Two lines and a new paragraph, typed as an editor does. */
async function typeLines(page: Page, field: string): Promise<void> {
    const editor = page.locator(`#wp-${field}-wrap`).frameLocator('iframe').locator('body');
    await editor.click();
    await page.keyboard.press('ControlOrMeta+a');
    for (const [text, key] of [['Alpha', 'Shift+Enter'], ['Beta', 'Enter'], ['Gamma', '']]) {
        await page.keyboard.type(text);
        if (key) await page.keyboard.press(key);
    }
    await expect(editor).toHaveText('AlphaBetaGamma');
}

for (const [type, id, field, box, place] of [
    ['scene', 7, 'scene_tagline', '#sceneModal', '#title-container'],
    ['modal', 16, 'modal_tagline', '#myModal', '#tagline-container'],
    ['figure', 65, 'figure_caption_short', '#myModal', '.caption'],
] as const) {
    test(`the preview of a ${type} shows lines typed in its editor, saved or not`, async ({ adminPage: page, tutorial }) => {
        const form = new EditForm(page, type);
        const { editUrl } = await tutorial(type, id);
        for (const when of ['not saved', 'saved']) {
            await form.open(editUrl);
            await typeLines(page, field);
            if (when === 'saved') await form.save();
            await page.locator(`[data-depend-id="${type}_preview"]`).click();
            const text = page.locator(box).locator(place).first();
            await expect(text.getByText('Gamma'), when).toBeVisible();
            // Lines of text, as they are on the screen.
            expect(await text.innerText(), when).toMatch(/Alpha\nBeta\n+Gamma/);
            await settle(page);
        }
    });
}

test("an instance's new URL component works at once, also with the address rules of an earlier version (B85)", async ({ visitorPage: page, php, tutorial }) => {
    const [instance, scene] = [await tutorial('instance', 4), await tutorial('scene', 10)];
    const status = async (path: string) => (await page.request.get(path, { maxRedirects: 0 })).status();
    const name = new URL(scene.url).pathname.split('/')[2];
    await keepPost(php, instance.id);
    const child: number[] = await php(`
        $rules = array();
        foreach (get_option('rewrite_rules') as $regex => $query) $rules[str_contains($query, 'post_type=scene&name=') && str_contains($query, 'instance_slug=') ? '([^/]+)/([^/]+)/?$' : $regex] = $query;
        update_option('rewrite_rules', $rules);
        $parent = wp_insert_post(array('post_type' => 'page', 'post_status' => 'publish', 'post_title' => 'Outer', 'meta_input' => array('scene_location' => 'global')));
        $child = wp_insert_post(array('post_type' => 'page', 'post_status' => 'publish', 'post_title' => 'Inner', 'post_parent' => $parent, 'meta_input' => array('scene_location' => 'global')));
        update_post_meta(${instance.id}, 'instance_slug', 'renamed-instance');
        return array($child, $parent);`);
    try {
        await page.request.get('/'); // The test server answers a visitor's first request with a redirect.
        expect(await status(`/renamed-instance/${name}/`)).toBe(200);
        expect(await status(new URL(scene.url).pathname)).not.toBe(200);
        expect(await status('/outer/inner/')).toBe(200);
    } finally {
        await php(`foreach (array(${child.join(', ')}) as $id) wp_delete_post($id, true); return null;`);
        await restorePost(php, instance.id);
        await php(`flush_rewrite_rules(); return null;`);
    }
});

test('a scene with over a hundred figures has its own tagline, also if that was first saved after them (B115)', async ({ visitorPage: page, php, tutorial }) => {
    const scene = await tutorial('scene', 7);
    await php(`
        delete_post_meta(${scene.id}, 'scene_tagline');
        for ($i = 0; $i < 110; $i++) {
            wp_insert_post(array('post_type' => 'figure', 'post_status' => 'publish', 'post_title' => "Figure $i", 'meta_input' => array('figure_scene' => ${scene.id}, 'figure_published' => 'draft')));
        }
        update_post_meta(${scene.id}, 'scene_tagline', 'The tagline of this scene');
        return null;`);
    await page.goto(scene.url);
    await expect(page.locator('#title-container')).toContainText('The tagline of this scene', { timeout: 5_000 });
});

test('an icon whose name ends with a number opens its modal, and a scene only gets its own modals (B116, B117)', async ({ visitorPage: page, php, tutorial }) => {
    const scene = await tutorial('scene', 9);
    const other = await tutorial('scene', 8);
    const infographic = await addMedia(php, 'buoys.svg', svg(['buoy1', 'pier']));
    await keepPost(php, scene.id);
    // The other scene has icons with the same names.
    const added = await php(`
        update_post_meta(${scene.id}, 'scene_infographic', '${infographic}');
        $ids = array();
        foreach (array(${scene.id} => '', ${other.id} => ' elsewhere') as $scene => $where) {
            foreach (array('buoy1' => 'The first buoy', 'pier' => 'The pier') as $icon => $title) {
                $ids[] = wp_insert_post(array('post_type' => 'modal', 'post_status' => 'publish', 'post_title' => $title . $where, 'meta_input' => array('modal_published' => 'published', 'modal_scene' => $scene, 'modal_location' => get_post_meta($scene, 'scene_location', true), 'modal_icons' => $icon, 'icon_function' => 'Modal', 'modal_tab_number' => 1, 'modal_tab_title1' => 'Tab')));
            }
        }
        return $ids;`);

    await page.goto(scene.url);
    const view = new ScenePage(page, 'desktop');
    await view.ready();
    for (const [icon, title] of [['buoy1', 'The first buoy'], ['pier', 'The pier']]) {
        await view.activate(icon);
        await expect(view.modalTitle).toHaveText(title);
        await view.close();
    }
    await expect(page.locator('#toc-container')).toContainText('The first buoy');
    const titles = await page.evaluate(() => Object.values<{ title: string }>(JSON.parse(document.querySelector('#graphic-data-scene-data')!.textContent!).childIds).map(({ title }) => title));
    expect(titles.sort()).toEqual(['The first buoy', 'The pier']);

    await settle(page);
    await php(`foreach (array(${added.join(', ')}) as $id) wp_delete_post($id, true); return null;`);
    await restorePost(php, scene.id);
});

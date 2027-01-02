import type { Page } from '@playwright/test';
import { EditForm } from '../../fixtures/edit-form';
import { FigureForm, standalonePages } from '../../fixtures/figure-form';
import { addMedia, png } from '../../fixtures/files';
import { openEditor, pageWith } from '../../fixtures/page-with';
import { runPhp, startPlayground, test, expect, type PlaygroundSite } from '../../fixtures/playground';
import { MODAL_ICONS, settle, type ModalIcon } from '../../fixtures/scene-page';

/**
 * Graphic Data on a site in a subfolder, such as example.org/graphicdata (B108).
 * Any request outside the folder fails the test (fixtures/subfolder.ts). At
 * night, the tests of scenes, modals and figures run on such a site too.
 */

const FOLDER = 'graphicdata';
test.use({ folder: FOLDER });

const block = (name: string, attributes: Record<string, unknown>) => `<!-- wp:create-block/graphic-data-insert-${name} ${JSON.stringify(attributes)} /-->`;
/** What each kind of figure draws. */
const DRAWN = '.js-plotly-plot .main-svg, .tabulator-row, path.leaflet-interactive, img, iframe, video, canvas';
const stylesheet = (page: Page, name: string) => page.evaluate((file) => [...document.styleSheets].some(({ href }) => href?.includes(file)), name);

test('the front page and the menu lead to pages in the folder', async ({ visitorPage: page, serverUrl }) => {
    expect(new URL(serverUrl).pathname).toBe(`/${FOLDER}`);
    await page.goto('/');
    // The front page has a menu of its own, and so do other pages.
    const about = page.locator('#navbarColor01 a.nav-link', { hasText: 'About' });
    for (const open of [async () => {}, () => page.goto('/example-instance-1/example-scene-1/')]) {
        await open();
        for (const address of await page.locator('a[href^="/"], a[href^="http://127.0.0.1"]').evaluateAll((links) => links.map((link) => (link as HTMLAnchorElement).href))) {
            expect(`${address}/`).toContain(`${serverUrl}/`);
        }
    }
    await settle(page);
    await page.goto('/');
    await about.first().click();
    await expect(page).toHaveURL(`${serverUrl}/about/`);
    await expect(page.getByRole('heading', { name: 'About Graphic Data' })).toBeVisible();
    await settle(page);
});

test('every kind of modal opens in a scene, with its figures', async ({ scene, tutorial }) => {
    test.slow();
    await scene.open((await tutorial('scene', 7)).url);
    for (const icon of Object.keys(MODAL_ICONS) as ModalIcon[]) {
        await scene.openModal(icon);
        for (const figure of await scene.pane.locator('.figure').all()) {
            await expect(figure.locator(DRAWN).filter({ visible: true }).first(), icon).toBeVisible();
        }
        await expect(scene.modal.locator('.figure-error'), icon).toHaveCount(0);
        await settle(scene.page);
        await scene.close();
    }
});

test('links to a modal and a figure open them, also with the wrong scene or tab', async ({ scene, tutorial, serverUrl }) => {
    const { page } = scene;
    await page.goto(`/m/${(await tutorial('modal', 212)).id}/`);
    await scene.expectModal('Table');
    await expect(page).toHaveURL(new RegExp(`^${serverUrl}/example-instance-2/space-base/#table`));
    await settle(page);

    const { id } = await tutorial('figure', 311); // In the third tab of Table, in Example Scene 2.
    const right = `${serverUrl}/example-instance-1/example-scene-2-table/`;
    for (const link of [`/f/${id}/`, `${right}#table/3?figure=${id}`, `${right}#table/1?figure=${id}`, `/example-instance-1/example-scene-1/#table/3?figure=${id}`]) {
        await page.goto('about:blank');
        await page.goto(link);
        await scene.expectModal('Table');
        await expect(scene.modal.locator(`#figure-${id}`), link).toBeInViewport();
        await expect(page).toHaveURL(`${right}#table/3`);
        await settle(page);
    }
});

test('a copied figure link has the folder', async ({ scene, tutorial, serverUrl }) => {
    const { page } = scene;
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
    page.on('dialog', (dialog) => dialog.accept());
    await scene.open((await tutorial('scene', 7)).url);
    await scene.openModal('Image');
    const figure = scene.pane.locator('.figure').first();
    const id = (await figure.getAttribute('id'))!.replace('figure-', '');
    await figure.locator('.figure-share-dropdown summary').click();
    await figure.getByText('Copy Figure Link').click();
    await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(`${serverUrl}/f/${id}/`);
});

test('the blocks draw scenes, modals, figures and instances', async ({ visitorPage: page, php, tutorial, serverUrl }) => {
    test.slow();
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const figures: number[] = [];
    for (const number of [65, 80, 300, 315]) figures.push((await tutorial('figure', number)).id);
    await page.goto(await pageWith(php, figures.map((figureId) => block('figure', { figureId, instanceId: `f${figureId}` })).join('')));
    for (const id of figures) await expect(page.locator(`.graphic-data-frontend-figure[data-figure-id="${id}"]`).locator(DRAWN).filter({ visible: true }).first()).toBeVisible();
    await settle(page);

    // Table and Map read their files in the frame of the block.
    for (const [title, drawn] of [['Bar Chart', '.main-svg'], ['Table', '.tabulator-row'], ['Map', 'path.leaflet-interactive']]) {
        const modalId: number = await php(`return get_posts(array('post_type' => 'modal', 'title' => '${title}', 'numberposts' => 1))[0]->ID;`);
        await page.goto(await pageWith(php, block('modal', { modalId })));
        await expect(page.frameLocator('.graphic-data-frontend-modal iframe').first().locator(drawn).first(), title).toBeVisible();
        await settle(page);
    }

    await page.goto(await pageWith(php, block('scene', { sceneId: (await tutorial('scene', 7)).id })));
    await page.frameLocator('.graphic-data-frontend-scene iframe').first().locator('#svg1 g#icons > g[id="Table"]').dispatchEvent('click');
    const dialog = page.locator('dialog.graphic-data-scene-root-modal');
    await expect(dialog.locator('.tabulator-row').first()).toBeVisible();
    await settle(page);

    await page.goto(await pageWith(php, block('instance', { instancePostId: (await tutorial('instance', 3)).id })));
    await page.locator('.graphic-data-instance-tile__button').click();
    await expect(page).toHaveURL(new RegExp(`^${serverUrl}/example-instance-1/`));
    await settle(page);
});

test('the block editor shows previews, and its links lead to new content', async ({ adminPage: page, php, tutorial, serverUrl, allowConsoleErrors }) => {
    test.slow();
    allowConsoleErrors([/wp-json\/wp\/v2\/(templates|global-styles)/]);
    const ids = { figure: (await tutorial('figure', 315)).id, modal: (await tutorial('modal', 18)).id, scene: (await tutorial('scene', 7)).id };
    await pageWith(php, [
        block('figure', { figureId: ids.figure }), block('modal', { modalId: ids.modal }), block('scene', { sceneId: ids.scene }),
        ...['figure', 'modal', 'scene', 'instance'].map((name) => block(name, {})),
    ].join(''));
    const pageId: string = await php(`return (string) get_posts(array('post_type' => 'page', 'name' => 'example-page-1'))[0]->ID;`);
    await openEditor(page, php, `/wp-admin/post.php?post=${pageId}&action=edit`);
    await page.waitForFunction(() => (window as any).wp?.data?.select('core/block-editor')?.getBlocks().length === 7);
    const canvas = (await page.locator('iframe[name="editor-canvas"]').count()) ? page.frameLocator('iframe[name="editor-canvas"]') : page;
    await expect(canvas.locator('.graphic-data-figure-preview path.leaflet-interactive').first()).toBeVisible({ timeout: 40_000 });
    await expect(canvas.frameLocator('.graphic-data-modal-preview iframe').locator('.figure .main-svg').first()).toBeVisible({ timeout: 40_000 });
    await expect(canvas.frameLocator('.graphic-data-scene-preview iframe').locator('#svg1 g#icons')).toBeAttached({ timeout: 40_000 });
    for (const type of ['figure', 'modal', 'scene', 'instance']) {
        const link = canvas.getByRole('link', { name: new RegExp(`Create a New ${type}`, 'i') });
        expect(await link.evaluate((el) => (el as HTMLAnchorElement).href)).toBe(`${serverUrl}/wp-admin/post-new.php?post_type=${type}`);
    }
    await settle(page);
});

test('the forms of instances and scenes save, and a scene has its previews', async ({ adminPage: page, php, tutorial }) => {
    test.slow();
    const instance = await new EditForm(page, 'instance').open((await tutorial('instance', 3)).editUrl);
    await instance.set('instance_tile', await addMedia(php, 'tile.png', png(500, 400)));
    expect(await instance.save()).toEqual({ errors: [], warnings: [], saved: true });
    await settle(page);

    const { editUrl } = await tutorial('scene', 7);
    for (const [button, css] of [['scene_preview', 'scene_desktop_entire_thing.css'], ['scene_preview_mobile', 'scene_mobile_title_container.css']]) {
        const scene = await new EditForm(page, 'scene').open(editUrl);
        await page.locator(`[data-depend-id="${button}"]`).click();
        await expect(page.locator('#sceneModal svg').first()).toBeAttached();
        await expect.poll(() => stylesheet(page, css)).toBe(true);
        await page.locator('#sceneModal #close1').click();
        await expect(page.locator('#sceneModal')).toBeHidden();
        expect(await scene.save()).toMatchObject({ errors: [], saved: true });
        await settle(page);
    }
});

test('the form of a modal has its lists, the drawing of its scene and its previews', async ({ adminPage: page, tutorial }) => {
    test.slow();
    const [instance, scene] = [await tutorial('instance', 4), await tutorial('scene', 10)];
    const modal = await tutorial('modal', 16);
    const form = await new EditForm(page, 'modal').open(modal.editUrl);
    await expect(page.locator('#preview_window svg')).toBeVisible();
    await page.locator('[data-depend-id="modal_preview_mobile"]').click();
    await expect.poll(() => stylesheet(page, 'modal_mobile_modal-dialog.css')).toBe(true);
    const preview = page.locator('.modal').filter({ visible: true });
    await expect(preview).toContainText('Image');
    await preview.locator('.btn-close, #close, #close1').first().click();
    await expect(preview).toHaveCount(0);
    expect(await form.save()).toMatchObject({ errors: [], saved: true });

    // Another instance gives other scenes, and another scene other icons.
    await form.set('modal_location', String(instance.id));
    await expect.poll(() => form.options('modal_scene')).toContain(String(scene.id));
    await form.set('modal_scene', String(scene.id));
    await expect.poll(async () => (await form.options('modal_icons')).length).toBeGreaterThan(3);
    await settle(page);
});

test('the form of a figure draws its data, and its own page shows it', async ({ adminPage: page, visitorPage, php, tutorial }) => {
    test.slow();
    for (const [number, drawn] of [[65, '.main-svg'], [80, '.main-svg'], [300, '.tabulator-row'], [315, 'path.leaflet-interactive']] as const) {
        const { id, editUrl } = await tutorial('figure', number);
        const form = new FigureForm(page);
        await form.open(editUrl);
        const saved = await form.preview();
        // Tables and maps keep the address of their data.
        if (saved.dataUrl) expect(saved.dataUrl).toMatch(new RegExp(`^/${FOLDER}/wp-content/data/figure_${id}/[^/]+$`));
        await expect(page.locator('#myModal').locator(drawn).first()).toBeVisible();
        await form.closePreview();
        expect(await form.save()).toMatchObject({ errors: [], saved: true });
        expect(form.alerts).toEqual([]);
        await settle(page);
        expect(JSON.parse(await php(`return get_post_meta(${id}, 'figure_interactive_args_rendered', true);`)).dataUrl).toBe(saved.dataUrl);

        for (const url of Object.values(standalonePages(id))) {
            expect((await visitorPage.goto(url))?.status()).toBe(200);
            await expect(visitorPage.locator(drawn).first()).toBeVisible();
            await settle(visitorPage);
        }
    }
    // Scenes and modals to choose from.
    const form = await new FigureForm(page).openNew();
    await form.set('location', String((await tutorial('instance', 4)).id));
    await form.set('figure_scene', String((await tutorial('scene', 10)).id));
    await expect.poll(async () => (await form.options('figure_modal')).length).toBeGreaterThan(3);
    await form.set('figure_modal', (await form.options('figure_modal'))[0]);
    await expect.poll(async () => (await form.options('figure_tab')).length).toBeGreaterThan(0);
    await settle(page);
});

test('the filters of lists and Figure Reports find content', async ({ adminPage: page, php, tutorial }) => {
    test.slow();
    const instance = String((await tutorial('instance', 4)).id);
    const scene = String((await tutorial('scene', 10)).id);
    for (const [type, filter] of [['modal', '#modal_instance'], ['figure', '#figure_instance_filter']]) {
        await page.goto(`/wp-admin/edit.php?post_type=${type}`);
        await page.locator(filter).selectOption(instance);
        await expect(page.locator(`#${type}_scene_filter option[value="${scene}"]`)).toBeAttached();
    }
    await page.locator('#figure_scene_filter').selectOption(scene);
    await expect.poll(() => page.locator('#figure_icon option').count()).toBeGreaterThan(3);
    await settle(page);

    await page.goto('/wp-admin/admin.php?page=graphic-data-export-figures');
    await page.locator('#location').selectOption(instance);
    await page.locator('#chooseInstance').click();
    await expect(page.locator('#submit')).toBeVisible({ timeout: 60_000 });
    // A picture, and a chart that the page has to draw first.
    for (const kind of ['Internal', 'Interactive']) {
        const id: number = await php(`return get_posts(array('post_type' => 'figure', 'numberposts' => 1, 'orderby' => 'ID', 'order' => 'ASC', 'fields' => 'ids', 'meta_query' => array(array('key' => 'figure_path', 'value' => '${kind}'), array('key' => 'location', 'value' => ${instance}))))[0];`);
        await page.locator(`#optionCanvas input[name="figure${id}"]`).check();
    }
    for (const format of ['document', 'slide']) {
        await page.locator(`#${format}`).check();
        const [file] = await Promise.all([page.waitForEvent('download', { timeout: 90_000 }), page.locator('#submit').click()]);
        expect(file.suggestedFilename()).toMatch(/\.(rtf|pptx)$/);
        await expect(page.locator('#submit')).toBeEnabled();
    }
    await settle(page);
});

test('the container file for Google Tag Manager can be downloaded from Settings', async ({ adminPage: page }) => {
    await page.goto('/wp-admin/admin.php?page=graphic-data-settings&tab=advanced');
    const [file] = await Promise.all([page.waitForEvent('download'), page.locator('#downloadLink').click()]);
    expect(file.suggestedFilename()).toBe('GTM-EXAMPLE-CONTAINER.json');
    await settle(page);
});

test('Content Transfer moves a map between a site with a folder and one without', async ({ site, tutorial }) => {
    test.setTimeout(240_000);
    const { id } = await tutorial('figure', 315);
    const other = await startPlayground();
    const file = '/tmp/one.zip';
    const send = async (from: PlaygroundSite, to: PlaygroundSite): Promise<{ id: number; dataUrl: string; exists: boolean }> => {
        await runPhp(from, `
            $exporter = new Graphic_Data_Transfer_Exporter(array('scope' => 'selected', 'post_ids' => array(${id})));
            $result = $exporter->write_zip('${file}');
            if (is_wp_error($result)) throw new Exception($result->get_error_message());`);
        await to.playground.writeFile(file, await from.playground.readFileAsBuffer(file));
        return runPhp(to, `
            $token = Graphic_Data_Transfer_Importer::create_job(filesize('${file}'));
            $importer = Graphic_Data_Transfer_Importer::load($token);
            $importer->append_chunk('${file}', 0);
            $plan = $importer->check();
            if (is_wp_error($plan)) throw new Exception($plan->get_error_message());
            $choices = array('update' => array(), 'terms' => array());
            do {
                $step = Graphic_Data_Transfer_Importer::load($token)->run_step($choices);
                if (is_wp_error($step)) throw new Exception($step->get_error_message());
                $choices = null;
            } while (!$step['done']);
            $copy = get_posts(array('post_type' => 'figure', 'post_status' => 'any', 'numberposts' => 1, 'orderby' => 'ID', 'order' => 'DESC'))[0]->ID;
            $url = json_decode(get_post_meta($copy, 'figure_interactive_args_rendered', true), true)['dataUrl'];
            return array('id' => $copy, 'dataUrl' => $url, 'exists' => file_exists(WP_CONTENT_DIR . '/data/' . explode('/wp-content/data/', $url)[1]));`);
    };
    try {
        for (const [from, to, folder] of [[other, site, `/${FOLDER}`], [site, other, '']] as const) {
            const copy = await send(from, to);
            expect(copy.id).not.toBe(id);
            expect(copy.dataUrl).toMatch(new RegExp(`^${folder}/wp-content/data/figure_${copy.id}/[^/]+$`));
            expect(copy.exists).toBe(true);
        }
    } finally {
        await other.close();
    }
});

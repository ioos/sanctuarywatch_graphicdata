import type { FrameLocator, Page } from '@playwright/test';
import { pageWith } from '../../fixtures/page-with';
import { settle } from '../../fixtures/scene-page';
import { test, expect } from '../../fixtures/playground';

/**
 * The four blocks in the block editor (BLK-02 to BLK-05): the preview, the
 * controls in the sidebar, and what is kept after saving. The list to pick
 * from: post-picker.spec.ts. What visitors see: specs/frontend/blocks.spec.ts.
 */

const BLOCKS = [
    { type: 'figure', id: 'figureId', from: ['figure', 65], preview: '.graphic-data-figure-preview .main-svg', kept: { figureWidth: 60, figureAlignment: 'right', figureBorderEnabled: true } },
    { type: 'scene', id: 'sceneId', from: ['scene', 7], preview: '.graphic-data-scene-preview iframe', kept: { sceneWidth: 60, sceneAlignment: 'right', sceneBorderEnabled: true } },
    { type: 'modal', id: 'modalId', from: ['modal', 18], preview: '.graphic-data-modal-preview iframe', kept: { modalWidth: 60, modalAlignment: 'right', modalBorderEnabled: true } },
    { type: 'instance', id: 'instancePostId', from: ['instance', 3], preview: '.graphic-data-instance-tile', kept: { instanceWidth: 60, instanceAlignment: 'right' } },
] as const;

/** Open the page of the test in the editor, with its block selected. */
async function edit(page: Page, id: string): Promise<FrameLocator | Page> {
    await page.goto(`/wp-admin/post.php?post=${id}&action=edit`);
    await page.waitForFunction(() => (window as any).wp?.data?.select('core/block-editor')?.getBlocks().length === 1);
    await page.evaluate(() => {
        const { data } = (window as any).wp;
        data.dispatch('core/preferences').set('core/edit-post', 'welcomeGuide', false);
        data.dispatch('core/block-editor').selectBlock(data.select('core/block-editor').getBlocks()[0].clientId);
        data.dispatch('core/edit-post').openGeneralSidebar('edit-post/block');
    });
    await expect(page.getByRole('region', { name: 'Editor settings' })).toBeVisible();
    return (await page.locator('iframe[name="editor-canvas"]').count()) ? page.frameLocator('iframe[name="editor-canvas"]') : page;
}

const block = (page: Page): Promise<{ valid: boolean; attributes: Record<string, unknown> }> => page.evaluate(() => {
    const [{ isValid, attributes }] = (window as any).wp.data.select('core/block-editor').getBlocks();
    return { valid: isValid, attributes: JSON.parse(JSON.stringify(attributes)) };
});

for (const { type, id, from, preview, kept } of BLOCKS) {
    test(`the ${type} block shows its preview and keeps its settings`, async ({ adminPage: page, php, tutorial, allowConsoleErrors }) => {
        // A 404 of the editor itself, such as a missing template part, is not about these blocks.
        // Changing settings quickly redraws a chart before the last drawing was done, which then gives up; the chart is checked at the end.
        allowConsoleErrors([/wp-json\/wp\/v2\/(templates|global-styles)/, /Element with id javascript_figure_target_\S+ not found/]);
        const post = (await tutorial(from[0], from[1])).id;
        await pageWith(php, `<!-- wp:create-block/graphic-data-insert-${type} ${JSON.stringify({ [id]: post })} /-->`);
        const pageId: string = await php(`return (string) get_posts(array('post_type' => 'page', 'name' => 'example-page-1'))[0]->ID;`);
        // On a first visit, WordPress explains its editor.
        const guide = page.getByRole('dialog', { name: 'Welcome to the editor' });
        await page.addLocatorHandler(guide, () => guide.getByRole('button', { name: 'Close' }).click());
        const canvas = await edit(page, pageId);
        await expect(canvas.locator(preview).first()).toBeVisible({ timeout: 40_000 });

        const sidebar = page.getByRole('region', { name: 'Editor settings' });
        for (const panel of await sidebar.getByRole('button', { expanded: false }).filter({ hasText: /dimensions|appearance/ }).all()) await panel.click();
        await sidebar.getByRole('spinbutton', { name: /^(Desktop w|W)idth$/ }).fill('60');
        await sidebar.getByRole('combobox', { name: 'Horizontal alignment' }).selectOption('right');
        if (type !== 'instance') await sidebar.getByRole('checkbox', { name: 'Show border' }).check();
        expect((await block(page)).attributes).toMatchObject(kept);
        await settle(page);
        await expect(canvas.locator(preview).first()).toBeVisible();

        await page.evaluate(() => (window as any).wp.data.dispatch('core/editor').savePost());
        await expect.poll(() => php(`return get_post(${pageId})->post_content;`)).toContain('"right"');
        await edit(page, pageId);
        expect(await block(page)).toMatchObject({ valid: true, attributes: { [id]: post, ...kept } });
        await settle(page);
    });
}

test('the figure block shows a picture as high as chosen', async ({ adminPage: page, php, tutorial, allowConsoleErrors }) => {
    allowConsoleErrors([/wp-json\/wp\/v2\/(templates|global-styles)/]);
    const { id } = await tutorial('figure', 51);
    await pageWith(php, `<!-- wp:create-block/graphic-data-insert-figure {"figureId":${id},"figureHeight":150} /-->`);
    const pageId: string = await php(`return (string) get_posts(array('post_type' => 'page', 'name' => 'example-page-1'))[0]->ID;`);
    const guide = page.getByRole('dialog', { name: 'Welcome to the editor' });
    await page.addLocatorHandler(guide, () => guide.getByRole('button', { name: 'Close' }).click());
    const canvas = await edit(page, pageId);
    const picture = canvas.locator(`.graphic-data-figure-preview #img_${id}`);
    await expect(picture).toHaveCSS('height', '150px', { timeout: 40_000 });
    // 0 gives the picture its own height again.
    const sidebar = page.getByRole('region', { name: 'Editor settings' });
    for (const panel of await sidebar.getByRole('button', { expanded: false }).filter({ hasText: /dimensions/ }).all()) await panel.click();
    await sidebar.getByRole('spinbutton', { name: 'Height (px)' }).fill('0');
    await expect.poll(async () => (await picture.boundingBox())?.height ?? 0).toBeGreaterThan(200);
    await settle(page);
});

test('sliders, galleries and trends have their styles in the editor (B63)', async ({ adminPage: page, php, allowConsoleErrors }) => {
    allowConsoleErrors([/wp-json\/wp\/v2\/(templates|global-styles)/]);
    const ids: number[] = await php(`return array_map(fn ($text) => get_posts(array('post_type' => 'figure', 'numberposts' => 1, 'fields' => 'ids', 'orderby' => 'ID', 'order' => 'ASC', 'meta_query' => array(array('key' => 'tutorial_id'), array('key' => 'figure_interactive_arguments', 'value' => $text, 'compare' => 'LIKE'))))[0], array('Image Comparison Slider', 'Image Carousel', '["EvaluationPeriodSlope","down"]'));`);
    const blocks = ids.map((id) => `<!-- wp:create-block/graphic-data-insert-figure {"figureId":${id}} /-->`).join('');
    await pageWith(php, `<!-- wp:group --><div class="wp-block-group">${blocks}</div><!-- /wp:group -->`);
    const pageId: string = await php(`return (string) get_posts(array('post_type' => 'page', 'name' => 'example-page-1'))[0]->ID;`);
    const guide = page.getByRole('dialog', { name: 'Welcome to the editor' });
    await page.addLocatorHandler(guide, () => guide.getByRole('button', { name: 'Close' }).click());
    const canvas = await edit(page, pageId);
    // The editor shows its content in a frame, which has styles of its own.
    const parts = { '.gd-comparison-stage': ['position', 'relative'], '.gd-stage': ['position', 'relative'], '.gd-evaluation-trends': ['container-type', 'inline-size'] };
    for (const [part, [property, value]] of Object.entries(parts)) {
        await expect(canvas.locator(`.graphic-data-figure-preview ${part}`)).toHaveCSS(property, value, { timeout: 40_000 });
    }
    await expect(canvas.locator('.graphic-data-figure-preview style:not(svg style)')).toHaveCount(0);
    await settle(page);
});

// Of other line charts, Plotly places the legend, also for visitors.
for (const [kind, setting] of [['line chart with trends', '"EvaluationPeriodSlope","down"'], ['bar chart', '"Plotly bar graph"']]) {
    test(`the legend of a ${kind} is in its place in the editor (B87)`, async ({ adminPage: page, php, allowConsoleErrors }) => {
        allowConsoleErrors([/wp-json\/wp\/v2\/(templates|global-styles)/]);
        const id: number = await php(`return get_posts(array('post_type' => 'figure', 'numberposts' => 1, 'fields' => 'ids', 'orderby' => 'ID', 'order' => 'ASC', 'meta_query' => array(array('key' => 'tutorial_id'), array('key' => 'figure_interactive_arguments', 'value' => '${setting}', 'compare' => 'LIKE'))))[0];`);
        await pageWith(php, `<!-- wp:create-block/graphic-data-insert-figure {"figureId":${id}} /-->`);
        const pageId: string = await php(`return (string) get_posts(array('post_type' => 'page', 'name' => 'example-page-1'))[0]->ID;`);
        const guide = page.getByRole('dialog', { name: 'Welcome to the editor' });
        await page.addLocatorHandler(guide, () => guide.getByRole('button', { name: 'Close' }).click());
        const chart = (await edit(page, pageId)).locator('.graphic-data-figure-preview .js-plotly-plot');
        await expect(chart.locator('.main-svg').first()).toBeVisible({ timeout: 40_000 });
        await settle(page);
        // Placed by its distance from the edge of the chart, so that the buttons have room.
        await expect.poll(() => chart.evaluate((plot: any) => plot.layout.legend?.yref)).toBe('container');
    });
}

test('the modal block can preview a phone, without changing the page', async ({ adminPage: page, php, tutorial, allowConsoleErrors }) => {
    allowConsoleErrors([/wp-json\/wp\/v2\/(templates|global-styles)/]);
    await pageWith(php, `<!-- wp:create-block/graphic-data-insert-modal {"modalId":${(await tutorial('modal', 18)).id}} /-->`);
    const pageId: string = await php(`return (string) get_posts(array('post_type' => 'page', 'name' => 'example-page-1'))[0]->ID;`);
    const guide = page.getByRole('dialog', { name: 'Welcome to the editor' });
    await page.addLocatorHandler(guide, () => guide.getByRole('button', { name: 'Close' }).click());
    const canvas = await edit(page, pageId);
    const preview = canvas.frameLocator('.graphic-data-modal-preview iframe');
    const tabs = preview.locator('#myTab button[role="tab"]').first();
    const picker = preview.locator('.gd-modal-topic-picker select');
    const mobile = page.getByRole('region', { name: 'Editor settings' }).getByRole('checkbox', { name: 'Mobile preview' });

    const { attributes } = await block(page);
    for (const on of [false, true, false]) {
        await mobile.setChecked(on);
        // Phones pick a topic from a list, other devices have tabs.
        await expect(on ? picker : tabs).toBeVisible({ timeout: 40_000 });
        await expect(on ? tabs : picker).toBeHidden();
        await expect(preview.locator('.figure .main-svg').first()).toBeVisible();
        await settle(page);
    }
    expect((await block(page)).attributes).toEqual(attributes);
});

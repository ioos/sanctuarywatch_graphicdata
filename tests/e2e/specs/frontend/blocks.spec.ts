import type { Page } from '@playwright/test';
import { pageWith } from '../../fixtures/page-with';
import { keepPost, restorePost } from '../../fixtures/edit-form';
import { standalonePages } from '../../fixtures/figure-form';
import { expectNoSidewaysScroll, settle } from '../../fixtures/scene-page';
import { test, expect } from '../../fixtures/playground';

/** The four blocks in a page, as visitors see them (BLK-02 to BLK-06). Back and Forward: scene-block.spec.ts. */

const block = (name: 'figure' | 'scene' | 'modal' | 'instance', attributes: Record<string, unknown>) =>
    `<!-- wp:create-block/graphic-data-insert-${name} ${JSON.stringify(attributes)} /-->`;
const figureBlock = (page: Page) => page.locator('.graphic-data-frontend-figure');

const DRAWN = {
    image: [45, '.figure img'],
    'image of another site': [55, '.figure img'],
    code: [95, '#code_display_window canvas'],
    'bar chart': [65, '.main-svg'],
    'line chart': [80, '.main-svg'],
    table: [300, '.tabulator-row'],
    map: [315, 'path.leaflet-interactive'],
    slider: [330, '.gd-comparison-stage'],
    carousel: [335, '.gd-carousel .gd-stage'],
} as const;

test('the Insert Figure block draws every type of figure', async ({ visitorPage: page, php, tutorial }) => {
    test.slow();
    const all: [string, string, string][] = [];
    for (const [, [number, drawn]] of Object.entries(DRAWN)) {
        const { id } = await tutorial('figure', number);
        const title: string = await php(`return get_post_meta(${id}, 'figure_title', true);`);
        all.push([String(id), title, drawn]);
    }
    await page.goto(await pageWith(php, all.map(([id]) => block('figure', { figureId: Number(id), instanceId: `f${id}` })).join('')));
    for (const [id, title, drawn] of all) {
        const figure = page.locator(`.graphic-data-frontend-figure[data-figure-id="${id}"]`);
        await figure.scrollIntoViewIfNeeded();
        await expect(figure.locator('.figureTitle')).toHaveText(title);
        await expect(figure.locator(drawn).first(), title).toBeVisible();
        await expect(figure.locator('.figure-info-close').filter({ visible: true })).toHaveCount(0);
    }
    await expect(page.locator('.graphic-data-loading-circle')).toHaveCount(0);
    await settle(page);
    await expectNoSidewaysScroll(page);
});

test('the Insert Figure block has the size and looks chosen for it', async ({ visitorPage: page, php, tutorial }, testInfo) => {
    const { id } = await tutorial('figure', 65);
    const looks = { figureId: id, instanceId: 'looks', figureWidth: 50, figureMobileWidthEnabled: true, figureMobileWidth: 80, figureHeight: 420, figureAlignment: 'right', figureBackgroundColor: '#ffeecc', figureBorderEnabled: true, figureBorderColor: '#aa0011', figureBorderWidth: 3, figureBorderRadius: 8, figurePadding: 10 };
    await page.goto(await pageWith(php, block('figure', looks)));
    const figure = figureBlock(page);
    await expect(figure.locator('.main-svg').first()).toBeVisible();
    await expect(figure).toHaveCSS('background-color', 'rgb(255, 238, 204)');
    await expect(figure).toHaveCSS('border-top', '3px solid rgb(170, 0, 17)');
    await expect(figure).toHaveCSS('border-top-left-radius', '8px');
    await expect(figure).toHaveCSS('padding-top', '10px');
    const narrow = page.viewportSize()!.width <= 768;
    const share = async () => figure.evaluate((el) => {
        const [own, parent] = [el.getBoundingClientRect(), el.parentElement!.getBoundingClientRect()];
        const style = getComputedStyle(el.parentElement!);
        const right = parent.right - parseFloat(style.paddingRight);
        return { width: own.width / (parent.width - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)), right: Math.round(right - own.right) };
    });
    expect((await share()).width).toBeCloseTo(narrow ? 0.8 : 0.5, 1);
    expect(Math.abs((await share()).right)).toBe(0);

    // The chart follows the window.
    const chart = figure.locator('.js-plotly-plot');
    const width = async () => (await chart.locator('.main-svg').first().boundingBox())!.width;
    await expect.poll(async () => Math.abs((await width()) - (await figure.boundingBox())!.width)).toBeLessThan(80);
    if (testInfo.project.name !== 'desktop') return;
    const before = await width();
    await page.setViewportSize({ width: 1000, height: 800 });
    await expect.poll(width).toBeLessThan(before - 40);
});

test('the Insert Modal block shows the tabs and figures of a modal', async ({ visitorPage: page, php, tutorial }) => {
    await page.goto(await pageWith(php, block('modal', { modalId: (await tutorial('modal', 18)).id })));
    const frame = page.frameLocator('.graphic-data-frontend-modal iframe').first();
    await expect(frame.locator('.main-svg').first()).toBeVisible();
    const tabs = frame.locator('#myTab button[role="tab"]');
    await expect(tabs).toHaveCount(3);
    await tabs.nth(1).evaluate((tab: HTMLElement) => tab.click());
    await expect(frame.locator('.tab-pane.active .figureTitle')).toHaveText('Cargo Manifests of the Outer Rim Freighters');
    await expect(frame.locator('.tab-pane.active .main-svg').first()).toBeVisible();
    await expectNoSidewaysScroll(page);
});

test('the Insert Scene block shows a scene whose icons open modals', async ({ visitorPage: page, php, tutorial }, testInfo) => {
    // Playwright clicks beside its target while the page around an iframe still scrolls.
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(await pageWith(php, block('scene', { sceneId: (await tutorial('scene', 7)).id })));
    const frame = page.frameLocator('.graphic-data-frontend-scene iframe').first();
    const opener = testInfo.project.name === 'phone' ? frame.locator('#interactive-bar-chart-container') : frame.locator('#svg1 g#icons > g[id="Interactive-Bar-Chart"]');
    if (testInfo.project.name === 'phone') await opener.first().click();
    else await opener.dispatchEvent('click');
    const modal = page.locator('dialog.graphic-data-scene-root-modal');
    await expect(modal.locator('.modal-title')).toHaveText('Bar Chart');
    await expect(modal.locator('.main-svg').first()).toBeVisible();
    await settle(page);
});

test('the Insert Instance block is a tile that leads to the instance', async ({ visitorPage: page, php, tutorial }) => {
    const { id } = await tutorial('instance', 3);
    const url = await pageWith(php, block('instance', { instancePostId: id, instanceWidth: 50, instanceMaxWidth: 300, instanceAlignment: 'left' }));
    await page.goto(url);
    const tile = page.locator('.graphic-data-instance-tile');
    await expect(tile.getByRole('link', { name: 'Example Instance 1' }).last()).toHaveText('Example Instance 1');
    await expect.poll(() => tile.locator('img').evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
    expect(Math.round((await tile.boundingBox())!.width)).toBeLessThanOrEqual(300);
    await tile.locator('.graphic-data-instance-tile__button').click();
    await expect(page).toHaveURL(/\/example-instance-1\//);
    await settle(page);

    const status = (value: string) => php(`update_post_meta(${id}, 'instance_status', '${value}'); return null;`);
    try {
        await status('Soon');
        await page.goto(url);
        await expect(tile).toContainText('Coming Soon');
        await expect(tile.getByRole('link')).toHaveCount(0);
        await status('Draft');
        await page.goto(url);
        await expect(tile).toHaveCount(0);
    } finally {
        await status('Published');
    }
});

test('a figure that is a draft, or gone, leaves the rest of the page as it is', async ({ visitorPage: page, php, tutorial, allowConsoleErrors }) => {
    // Asking for a figure that is not there is answered with 404, which browsers log.
    allowConsoleErrors([/40[134]/, /Frontend figure render failed/]);
    const [draft, gone, fine] = [await tutorial('figure', 46), await tutorial('figure', 47), await tutorial('figure', 48)];
    const url = await pageWith(php, `<!-- wp:paragraph --><p>Before</p><!-- /wp:paragraph -->${[draft, gone, fine].map(({ id }) => block('figure', { figureId: id, instanceId: `f${id}` })).join('')}`);
    await php(`update_post_meta(${draft.id}, 'figure_published', 'draft'); wp_delete_post(${gone.id}, true); return null;`);
    await page.goto(url);
    await expect(page.locator(`[data-figure-id="${fine.id}"] .figure img`)).toBeVisible();
    await expect(page.getByText('Before', { exact: true })).toBeVisible();
    await expect(page.locator(`.graphic-data-frontend-figure[data-figure-id="${draft.id}"] .figure`)).toHaveCount(0);
    await expect(page.locator(`.graphic-data-frontend-figure[data-figure-id="${gone.id}"] .figure`)).toHaveCount(0);
    await expect(page.locator('.graphic-data-loading-circle')).toHaveCount(0);
});

test('the code to embed a figure works from a block too', async ({ visitorPage: page, php, tutorial, browserName }) => {
    test.skip(browserName !== 'chromium', 'Reads the clipboard.');
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
    page.on('dialog', (dialog) => dialog.accept());
    const { id } = await tutorial('figure', 50);
    await page.goto(await pageWith(php, block('figure', { figureId: id, instanceId: 'embed' })));
    const share = figureBlock(page).locator('.figure-share-dropdown');
    for (const [label, url] of [['</> Embed Figure & Context', standalonePages(id).full], ['</> Embed Figure Only', standalonePages(id).only]] as const) {
        await share.locator('summary').click();
        await share.getByText(label).click();
        await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toContain(`${url}"`);
    }
});

test('code in a block runs in the order it was written in', async ({ visitorPage: page, php, tutorial }) => {
    const { id } = await tutorial('figure', 95);
    // As the code of a widget: a place, a library from elsewhere, and a script that uses both.
    const code = `<div><p id="mine">Not yet</p><script src="/widget-library.js"></script></div>
        <script nomodule src="/for-old-browsers.js"></script><script type="application/json" id="data">{"text":"Drawn"}</script>
        <script>document.getElementById("mine").textContent = window.widget(JSON.parse(document.getElementById("data").textContent).text) + " with " + document.querySelectorAll("#after").length;</script>
        <p id="after">After</p>`;
    await keepPost(php, id);
    try {
        await php(`update_post_meta(${id}, 'figure_code', wp_slash(${JSON.stringify(code).replace(/\$/g, '\\$')})); return null;`);
        await page.route('**/widget-library.js', (route) => route.fulfill({ contentType: 'text/javascript', body: 'window.widget = (text) => text + "!";' }));
        await page.goto(await pageWith(php, block('figure', { figureId: id, instanceId: 'code' })));
        await expect(figureBlock(page).locator('#mine')).toHaveText('Drawn! with 0');
        await expect(figureBlock(page).locator('#after')).toHaveText('After');
    } finally {
        await restorePost(php, id);
    }
});

test('a Share menu closes with a click elsewhere, or when another opens', async ({ visitorPage: page, php, tutorial }) => {
    const [first, second] = [await tutorial('figure', 50), await tutorial('figure', 51)];
    await page.goto(await pageWith(php, block('figure', { figureId: first.id, instanceId: 'one' }) + block('figure', { figureId: second.id, instanceId: 'two' })));
    const menus = figureBlock(page).locator('.figure-share-dropdown');
    await expect(menus).toHaveCount(2);
    await settle(page);
    const open = (number: number) => expect(menus.nth(number)).toHaveAttribute('open', '');
    const closed = (number: number) => expect(menus.nth(number)).not.toHaveAttribute('open');
    await menus.nth(0).locator('summary').click();
    await open(0);
    await menus.nth(1).locator('summary').click();
    await open(1);
    await closed(0);
    // Not its own title, which the open menu covers on a phone.
    await figureBlock(page).nth(0).locator('.figureTitle').click();
    await closed(1);
});

test('the height chosen for a block goes for pictures too', async ({ visitorPage: page, php, tutorial }) => {
    const { id } = await tutorial('figure', 51);
    await page.goto(await pageWith(php, block('figure', { figureId: id, instanceId: 'height', figureHeight: 150 })));
    const picture = figureBlock(page).locator('.figure img').first();
    await expect(picture).toBeVisible();
    await expect(picture).toHaveCSS('height', '150px');
    // In its own proportions, in the middle, and with the sign to enlarge it on it.
    const { shape, own, left, right, holder } = await picture.evaluate((el: HTMLImageElement) => {
        const [box, around] = [el.getBoundingClientRect(), el.closest('.figure')!.getBoundingClientRect()];
        return { shape: box.width / box.height, own: el.naturalWidth / el.naturalHeight, left: box.left - around.left, right: around.right - box.right, holder: el.parentElement!.clientWidth - el.clientWidth };
    });
    expect(shape).toBeCloseTo(own, 1);
    expect(Math.abs(left - right)).toBeLessThan(3);
    expect(holder).toBe(0);
});

test('an image that links to a page does so in a block too', async ({ visitorPage: page, php, tutorial }) => {
    const { id } = await tutorial('figure', 51);
    await php(`update_post_meta(${id}, 'figure_internal_url_checkbox', 'yes'); update_post_meta(${id}, 'figure_internal_url', 'https://example.com/more'); return null;`);
    await page.goto(await pageWith(php, block('figure', { figureId: id, instanceId: 'link' })));
    await expect(figureBlock(page).locator('.figure img').first()).toBeVisible();
    await expect(figureBlock(page).locator('a:has(img)')).toHaveAttribute('href', 'https://example.com/more');
});

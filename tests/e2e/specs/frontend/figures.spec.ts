import type { Locator } from '@playwright/test';
import { test, expect } from '../../fixtures/playground';
import { standalonePages } from '../../fixtures/figure-form';
import { expectNoSidewaysScroll, settle, type ScenePage } from '../../fixtures/scene-page';

/** The figures of the tutorial as visitors use them (FF-01 to FF-09), on a computer, a phone and a tablet. */

/** The figure is on the page and fits in its modal. */
async function expectFits(scene: ScenePage, content: Locator): Promise<void> {
    const [box, pane] = [await content.boundingBox(), await scene.pane.boundingBox()];
    expect(box!.width).toBeGreaterThan(150);
    expect(box!.height).toBeGreaterThan(50);
    expect(box!.x + box!.width).toBeLessThanOrEqual(pane!.x + pane!.width + 2);
}

test('images load, with their alt text, and open full screen', async ({ scene, tutorial, php }) => {
    // The alt text of an image of the site comes from the Media Library. The tutorial's images have none.
    await php(`foreach (get_posts(array('post_type' => 'attachment', 'post_status' => 'any', 'numberposts' => -1)) as $image) update_post_meta($image->ID, '_wp_attachment_image_alt', 'About ' . $image->post_title); return null;`);
    await scene.open((await tutorial('scene', 7)).url);
    await scene.openModal('Image');
    for (const [tab, count] of [[1, 2], [2, 1]] as const) {
        await scene.selectTab(tab);
        const images = scene.pane.locator('.figure img');
        await expect(images).toHaveCount(count);
        for (const image of await images.all()) {
            await image.scrollIntoViewIfNeeded();
            await expect.poll(() => image.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
            await expect(image).toHaveAttribute('alt', /\w/);
            await expectFits(scene, image);
            await image.click();
            const viewer = scene.page.locator('dialog[open]');
            await expect(viewer.locator('img')).toBeVisible();
            await viewer.getByRole('button', { name: 'Close image viewer' }).click();
            await expect(viewer).toHaveCount(0);
            await expect(scene.modal).toBeVisible();
        }
    }
});

test('a video and a code block fit in their modal', async ({ scene, tutorial }) => {
    await scene.open((await tutorial('scene', 7)).url);
    for (const modal of ['Video', 'Code-Block'] as const) {
        await scene.openModal(modal);
        const embedded = scene.pane.locator('.figure iframe, .figure video, .figure canvas').first();
        await expect(embedded).toBeVisible();
        await embedded.scrollIntoViewIfNeeded();
        await expectFits(scene, embedded);
        await settle(scene.page);
        await scene.close();
    }
});

/** The planet of the tutorial's Code Block figure, which a script in its code draws. */
async function expectPlanet(figure: Locator): Promise<void> {
    const canvas = figure.getByRole('img', { name: 'A turning planet with a moon' });
    const picture = () => canvas.evaluate((el: HTMLCanvasElement) => el.toDataURL());
    /** The sea or land in the middle, not the dark sky around it. */
    const middle = () => canvas.evaluate((el: HTMLCanvasElement) => Math.max(...el.getContext('2d')!.getImageData(el.width / 2, el.height * 0.4, 1, 1).data.slice(0, 3)));
    await canvas.scrollIntoViewIfNeeded();
    await expect.poll(middle).toBeGreaterThan(60);
    const first = await picture();
    await expect.poll(picture, 'it turns').not.toBe(first);

    await figure.getByRole('button', { name: 'Pause' }).click();
    await expect(figure.getByRole('button', { name: 'Play' })).toBeVisible();
    // What was drawn after the click stays, however many times the script draws it again.
    const [before, after] = await canvas.evaluate(async (el: HTMLCanvasElement) => {
        const frames = async (count: number) => {
            for (let i = 0; i < count; i++) await new Promise(requestAnimationFrame);
            return el.toDataURL();
        };
        return [await frames(3), await frames(20)];
    });
    expect(after === before, 'it stands still').toBe(true);
    await figure.getByRole('button', { name: 'Play' }).click();
    await expect.poll(picture, 'it turns again').not.toBe(after);
}

test('the code block draws its planet, which turns until it is paused', async ({ scene, tutorial }) => {
    const { page } = scene;
    const { id } = await tutorial('figure', 95);
    await scene.open((await tutorial('scene', 7)).url);
    await scene.openModal('Code-Block');
    await expectPlanet(scene.pane.locator('.figure'));
    for (const url of Object.values(standalonePages(id))) {
        await page.goto(url);
        await expectPlanet(page.locator('.figure-content-wrapper'));
    }
    // It waits for people who asked their device for less motion.
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.reload();
    await expect(page.getByRole('button', { name: 'Play' })).toBeVisible();
});

test('charts show all their series, at the right size, on every tab', async ({ scene, tutorial, php }, testInfo) => {
    test.slow();
    await scene.open((await tutorial('scene', 7)).url);
    for (const [modal, first] of [['Interactive-Bar-Chart', 65], ['Interactive-Line-Chart', 80]] as const) {
        await scene.openModal(modal);
        for (const tab of [1, 2, 3]) {
            await scene.selectTab(tab);
            const { id } = await tutorial('figure', first + (tab - 1) * 5);
            const saved = JSON.parse(await php(`return get_post_meta(${id}, 'figure_interactive_args_rendered', true);`));
            const plot = scene.pane.locator(`#figure-${id} .js-plotly-plot`);
            await expect(plot.locator('.main-svg').first()).toBeVisible();
            expect(await plot.evaluate((el: any) => el.data.map((trace: any) => trace.name))).toEqual(saved.data.map((trace: any) => trace.name));
            // A chart drawn in a hidden tab gets its size when the tab opens.
            await expect.poll(async () => {
                const [chart, svg] = [await plot.boundingBox(), await plot.locator('.main-svg').first().boundingBox()];
                return Math.abs(chart!.width - svg!.width);
            }).toBeLessThan(40);
            await expectFits(scene, plot);
            if (testInfo.project.name !== 'desktop' || tab !== 1) continue;
            await expect(plot.locator('.modebar')).toBeAttached();
            // Point at the middle value of the first series.
            await plot.scrollIntoViewIfNeeded();
            const at = await plot.evaluate((el: any) => {
                const { xaxis, yaxis } = el._fullLayout;
                const points = el.calcdata[0];
                const point = points[Math.floor(points.length / 2)];
                const [x, y] = 'p0' in point ? [(point.p0 + point.p1) / 2, (point.s0 + point.s1) / 2] : [point.x, point.y];
                return { x: xaxis._offset + xaxis.c2p(x), y: yaxis._offset + yaxis.c2p(y) };
            });
            const box = (await plot.boundingBox())!;
            await scene.page.mouse.move(box.x + at.x - 5, box.y + at.y);
            await scene.page.mouse.move(box.x + at.x, box.y + at.y);
            await expect(plot.locator('.hoverlayer .hovertext').first()).toBeVisible();
        }
        await scene.close();
    }
    await expectNoSidewaysScroll(scene.page);
});

test('tables show all rows, sort, filter and download', async ({ scene, tutorial, php, browserName }) => {
    await scene.open((await tutorial('scene', 7)).url);
    await scene.openModal('Table');
    const rows = scene.pane.locator('.tabulator-row');
    const count = (id: number): Promise<number> => php(`
        $data = json_decode(file_get_contents(ABSPATH . ltrim(substr(get_post_meta(${id}, 'uploaded_path_json', true), strpos(get_post_meta(${id}, 'uploaded_path_json', true), '/wp-content/')), '/')), true);
        return count(reset($data['data']));`);
    const simple = await count((await tutorial('figure', 300)).id);
    await expect(rows).toHaveCount(simple);
    const first = async () => (await rows.first().innerText()).trim();
    const before = await first();
    const header = scene.pane.locator('.tabulator-col[tabulator-field]').filter({ hasText: 'Crew' });
    await header.click();
    const up = (await rows.locator('.tabulator-cell:nth-child(4)').allInnerTexts()).map(Number);
    expect(up).toEqual([...up].sort((a, b) => a - b));
    await header.click();
    const down = (await rows.locator('.tabulator-cell:nth-child(4)').allInnerTexts()).map(Number);
    expect(down).toEqual([...up].reverse());
    expect(before).not.toBe('');

    await scene.selectTab(2);
    await expect(rows.first()).toBeVisible();
    const filter = scene.pane.locator('.tabulator-header-filter input').first();
    await filter.pressSequentially('zzzz');
    await expect(rows).toHaveCount(0);
    // Playwright's WebKit doesn't empty a search field with Escape. Whether Safari does wasn't checked.
    if (browserName === 'webkit') await filter.selectText();
    await filter.press(browserName === 'webkit' ? 'Backspace' : 'Escape');
    await expect(rows.first()).toBeVisible();

    await scene.selectTab(3);
    await expect(rows.first()).toBeVisible();
    const download = scene.page.waitForEvent('download');
    await scene.pane.getByRole('button', { name: 'Download CSV' }).click();
    expect((await download).suggestedFilename()).toMatch(/^figure-\d+\.csv$/);
    await expectNoSidewaysScroll(scene.page);
});

test('maps show their features, legend and base map, and say what a feature is', async ({ scene, tutorial, php }, testInfo) => {
    test.slow();
    await scene.open((await tutorial('scene', 7)).url);
    await scene.openModal('Map');
    for (const [tab, number] of [[1, 315], [2, 320], [3, 325]] as const) {
        await scene.selectTab(tab);
        const { id } = await tutorial('figure', number);
        const spec = JSON.parse(await php(`return get_post_meta(${id}, 'figure_interactive_args_rendered', true);`));
        const features: number = await php(`
            $count = function ($node) use (&$count) {
                if (!is_array($node)) return 0;
                if (isset($node['type']) && 'Feature' === $node['type']) return 1;
                return array_sum(array_map($count, $node));
            };
            foreach (glob(WP_CONTENT_DIR . '/data/figure_${id}/*.geojson') as $file) return $count(json_decode(file_get_contents($file), true));`);
        const map = scene.pane.locator('.graphic-data-leaflet-map');
        await expect(map.locator('path.leaflet-interactive')).toHaveCount(features);
        await expect(map.locator('.gd-map-legend li')).toHaveCount(spec.layers.length);
        const host = spec.basemap.startsWith('usgs') ? 'nationalmap.gov' : 'arcgisonline.com';
        await expect(map.locator(`.leaflet-tile[src*="${host}"]`).first()).toBeAttached();
        await expectFits(scene, map);
        // Everything is in view, also where the data crosses the date line.
        const frame = (await map.boundingBox())!;
        for (const path of await map.locator('path.leaflet-interactive').all()) {
            const box = await path.boundingBox();
            if (box) expect(box.x + box.width / 2 > frame.x && box.x + box.width / 2 < frame.x + frame.width, `figure ${number}`).toBe(true);
        }
        const feature = map.locator('path.leaflet-interactive').last();
        await feature.dispatchEvent(testInfo.project.name === 'desktop' ? 'mouseover' : 'click', { bubbles: true });
        await expect(map.locator('.gd-map-tooltip')).toContainText(/\w/);
        const legend = map.locator('.gd-map-legend input').first();
        if (await legend.count()) {
            await legend.uncheck();
            await expect.poll(() => map.locator('path.leaflet-interactive').count()).toBeLessThan(features);
            await legend.check();
            await expect(map.locator('path.leaflet-interactive')).toHaveCount(features);
        }
    }
});

test('a comparison slider moves by dragging, tapping and with the keyboard', async ({ scene, tutorial }, testInfo) => {
    await scene.open((await tutorial('scene', 7)).url);
    await scene.openModal('Slider');
    const stage = scene.pane.locator('.gd-comparison-stage');
    const range = scene.pane.getByRole('slider');
    await expect(range).toHaveValue('50');
    await expect(scene.pane.locator('figcaption')).toHaveText(['Habitat Torus, completed', 'Blueprint, 1975']);
    await stage.scrollIntoViewIfNeeded();
    await expectFits(scene, stage);
    const box = (await stage.boundingBox())!;
    const at = (part: number) => [box.x + box.width * part, box.y + box.height / 2] as const;
    if (testInfo.project.name === 'desktop') {
        await scene.page.mouse.move(...at(0.5));
        await scene.page.mouse.down();
        await scene.page.mouse.move(...at(0.25), { steps: 4 });
        await scene.page.mouse.up();
    } else {
        await scene.page.touchscreen.tap(...at(0.25));
    }
    await expect.poll(async () => Math.abs(Number(await range.inputValue()) - 25)).toBeLessThanOrEqual(1);
    // The mouse button is up, so moving on does nothing.
    const value = Number(await range.inputValue());
    await range.press('ArrowRight');
    await expect(range).toHaveValue(String(value + 1));
    await expect(range).toHaveAttribute('aria-valuetext', `${value + 1}% left image, ${99 - value}% right image`);
});

test('a carousel goes forward, back and to any image, and stops playing when used', async ({ scene, tutorial, php }) => {
    const { page } = scene;
    const { id } = await tutorial('figure', 336); // In Example Scene 2.
    await php(`
        $spec = json_decode(get_post_meta(${id}, 'figure_interactive_args_rendered', true), true);
        $spec['playback'] = array('autoplay' => true, 'visibleDurationMs' => 1000, 'fadeDurationMs' => 0);
        $spec['slides'][1]['caption'] = '<p>With <strong>context</strong></p>';
        $spec['slides'][1]['captionFormat'] = 'html';
        update_post_meta(${id}, 'figure_interactive_args_rendered', wp_slash(wp_json_encode($spec)));
        return null;`);
    const shown = scene.pane.locator('.gd-slide[aria-hidden="false"]');
    const button = (name: string) => scene.pane.locator('.gd-carousel').getByRole('button', { name, exact: true });
    const { url } = await tutorial('scene', 8);

    // It plays by itself, but not for people who asked for less movement.
    await scene.open(url);
    await scene.openModal('Gallery');
    await expect(button('Pause automatic playback')).toBeVisible();
    await expect(shown).toHaveAttribute('aria-label', '2 of 3');
    await button('Go to image 1').click();
    await expect(button('Play automatically')).toBeVisible();
    await expect(shown).toHaveAttribute('aria-label', '1 of 3');
    await page.waitForTimeout(1_500);
    await expect(shown).toHaveAttribute('aria-label', '1 of 3');

    await button('Next image').click();
    await expect(shown).toHaveAttribute('aria-label', '2 of 3');
    await expect(scene.pane.locator('.gd-caption strong')).toHaveText('context');
    await button('Next image').click();
    await expect(scene.pane.locator('.gd-caption')).toBeHidden();
    await button('Next image').click();
    await expect(shown).toHaveAttribute('aria-label', '1 of 3');
    await button('Previous image').click();
    await expect(shown).toHaveAttribute('aria-label', '3 of 3');
    await button('Previous image').press('ArrowLeft');
    await expect(shown).toHaveAttribute('aria-label', '2 of 3');
    await expect.poll(() => shown.locator('img').evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);

    await page.emulateMedia({ reducedMotion: 'reduce' });
    await scene.open(url);
    await scene.openModal('Gallery');
    await expect(button('Play automatically')).toBeVisible();
    await page.waitForTimeout(1_500);
    await expect(shown).toHaveAttribute('aria-label', '1 of 3');
});

test('the styles of sliders, galleries and trends are in the head of the page, once (B63)', async ({ scene, tutorial }) => {
    const { page } = scene;
    await scene.open((await tutorial('scene', 7)).url);
    const figures = {
        Slider: ['gd-comparison-styles', '.gd-comparison-stage', 'position', 'relative'],
        Gallery: ['gd-carousel-styles', '.gd-stage', 'position', 'relative'],
        'Interactive-Line-Chart': ['gd-evaluation-trends-styles', '.gd-evaluation-trends', 'container-type', 'inline-size'],
    } as const;
    for (const again of [false, true]) {
        for (const [icon, [id, part, property, value]] of Object.entries(figures)) {
            await scene.openModal(icon as keyof typeof figures);
            if (icon === 'Interactive-Line-Chart') await scene.selectTab(3);
            await expect(scene.pane.locator(part).first(), again ? `${icon}, opened again` : icon).toHaveCSS(property, value);
            await expect(page.locator(`head style#${id}`)).toHaveCount(1);
            await expect(page.locator('body style:not(svg style)')).toHaveCount(0);
            await scene.close();
        }
    }
});

test('the bar above a figure and its captions', async ({ scene, tutorial }) => {
    await scene.open((await tutorial('scene', 7)).url);
    await scene.openModal('Image');
    const figures = scene.pane.locator('.figure');
    await expect(figures.locator('.figure-info-index')).toHaveText(['Figure 1 of 2', 'Figure 2 of 2']);
    const first = figures.first();
    for (const link of await first.locator('.figure-info-data, .figure-info-source').all()) {
        await expect(link).toHaveAttribute('href', /^https:/);
        await expect(link).toHaveAttribute('target', '_blank');
        await expect(link).toHaveText(/\w/);
    }
    await expect(first.locator('.figure-info-data')).toHaveCount(1);
    await expect(first.locator('.caption')).toContainText('Within Graphic Data, Modals contain Figures');
    const more = first.locator('details', { hasText: 'More Details' });
    const long = more.getByText('In addition to a shorter caption');
    await expect(long).toBeHidden();
    await more.locator('summary').click();
    await expect(long).toBeVisible();
    await expectNoSidewaysScroll(scene.page);
    await more.locator('summary').click();
    await expect(long).toBeHidden();
});

test('resource links can be small buttons that explain themselves', async ({ scene, tutorial, php }, testInfo) => {
    await php(`$settings = get_option('graphic_data_settings'); $settings['condense_figure_resource_links'] = '1'; update_option('graphic_data_settings', $settings); return null;`);
    try {
        await scene.open((await tutorial('scene', 7)).url);
        await scene.openModal('Image');
        const link = scene.pane.locator('.figure').first().locator('.figure-info-data');
        await expect(link).toHaveText('View Data');
        const tip = scene.pane.locator('.figure').first().locator('.figure-info-link-with-tooltip:has(.figure-info-data) .figure-info-tooltip');
        await expect(tip).toHaveText('NASA Ames Research Center');
        await expect(tip).toBeHidden();
        if (testInfo.project.name === 'desktop') {
            await link.hover();
            await expect(tip).toBeVisible();
        }
    } finally {
        await php(`$settings = get_option('graphic_data_settings'); unset($settings['condense_figure_resource_links']); update_option('graphic_data_settings', $settings); return null;`);
    }
});

test('the code to embed a figure leads to its standalone page', async ({ scene, tutorial, browserName }) => {
    test.skip(browserName !== 'chromium', 'Reads the clipboard.');
    const { page } = scene;
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
    page.on('dialog', (dialog) => dialog.accept());
    const { id } = await tutorial('figure', 45);
    await scene.open((await tutorial('scene', 7)).url);
    await scene.openModal('Image');
    const share = scene.pane.locator(`#figure-${id} .figure-share-dropdown`);
    for (const [label, url] of [['</> Embed Figure & Context', standalonePages(id).full], ['</> Embed Figure Only', standalonePages(id).only]] as const) {
        await share.locator('summary').click();
        await share.getByText(label).click();
        await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toContain(`${url}"`);
        expect((await page.request.get(url)).status()).toBe(200);
    }
});

test('the code to embed a figure keeps a title with double quotes whole', async ({ scene, tutorial, php, browserName }) => {
    test.skip(browserName !== 'chromium', 'Reads the clipboard.');
    const { page } = scene;
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
    page.on('dialog', (dialog) => dialog.accept());
    const { id } = await tutorial('figure', 49); // In Space Dome.
    await php(`update_post_meta(${id}, 'figure_title', 'The "blue" & "red" one'); return null;`);
    await scene.open((await tutorial('scene', 11)).url);
    await scene.openModal('Image');
    const share = scene.pane.locator(`#figure-${id} .figure-share-dropdown`);
    for (const [label, url] of [['</> Embed Figure & Context', standalonePages(id).full], ['</> Embed Figure Only', standalonePages(id).only]] as const) {
        await share.locator('summary').click();
        await share.getByText(label).click();
        await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toContain(`${url}"`);
        // As the site reads it where the code is pasted.
        const pasted = await page.evaluate(async () => {
            const { body } = new DOMParser().parseFromString(await navigator.clipboard.readText(), 'text/html');
            const { title, style, attributes } = body.querySelector('iframe')!;
            return { title, minHeight: style.minHeight, names: [...attributes].map(({ name }) => name), elements: body.children.length, text: body.textContent!.trim() };
        });
        expect(pasted).toEqual({ title: 'The "blue" & "red" one', minHeight: '1000px', names: ['src', 'title', 'width', 'height', 'loading', 'scrolling', 'style'], elements: 1, text: '' });
    }
});

test('the title of a figure is as large, bold and aligned as chosen', async ({ scene, tutorial, php }) => {
    const { id } = await tutorial('figure', 49); // In Space Dome.
    const { url } = await tutorial('scene', 11);
    for (const [align, bold, large] of [['left', 'yes', 'yes'], ['right', 'no', 'no']]) {
        await php(`update_post_meta(${id}, 'figure_title_alignment', '${align}'); update_post_meta(${id}, 'figure_title_bold', '${bold}'); update_post_meta(${id}, 'figure_title_large', '${large}'); return null;`);
        await scene.open(url);
        await scene.openModal('Image');
        const title = scene.pane.locator(`#figure-${id} .figureTitle`);
        await expect(title).toHaveCSS('text-align', align);
        await expect(title).toHaveCSS('font-size', large === 'yes' ? '20px' : '16px');
        expect(Number(await title.evaluate((el) => getComputedStyle(el).fontWeight)) >= 700).toBe(bold === 'yes');
    }
});

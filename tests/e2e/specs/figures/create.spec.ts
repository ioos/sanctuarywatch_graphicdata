import type { Locator, Page } from '@playwright/test';
import { test, expect } from '../../fixtures/playground';
import { FigureForm, standalonePages, type DataFile } from '../../fixtures/figure-form';
import type { Values } from '../../fixtures/edit-form';
import { addMedia, png } from '../../fixtures/files';
import { settle } from '../../fixtures/scene-page';

/**
 * Each type of figure, made from scratch: filled in, given its data and
 * settings, and published. Then seen by a visitor in its modal and on both
 * standalone pages (FIG-10 to FIG-18, FIG-20).
 */

const CSV: DataFile = { name: 'animals.csv', content: 'Source: Made up\nYear,Wolves,Red_foxes,Owls\n2001,3,4,9\n2002,NA,6,8\n2003,5.5,7,7\n' };
const JSON_FILE: DataFile = {
    name: 'signals.json',
    content: JSON.stringify({ metadata: { Source: 'Made up' }, data: { Night: ['2020-01-01', '2020-01-02', '2020-01-03', '2020-01-04'], Strength: [1, 5, null, 2], Noise: [2, 2, 3, 3] } }),
};
const TABLE: DataFile = { name: 'ships.csv', content: `Ship,Home_Port,Crew,Speed\n${Array.from({ length: 12 }, (_, i) => `Ship ${i + 1},${i % 2 ? 'Mars' : 'Luna'},${12 - i},${i}.256`).join('\n')}\n` };
const point = (name: string, x: number, y: number) => ({ type: 'Feature', properties: { name, seen: 3 }, geometry: { type: 'Point', coordinates: [x, y] } });
const MAP: DataFile = {
    name: 'places.geojson',
    content: JSON.stringify({
        type: 'FeatureCollection',
        metadata: {},
        features: [
            { type: 'FeatureCollection', name: 'landing_sites', features: [point('Alpha', -120, 35), point('Beta', -118, 36)] },
            { type: 'FeatureCollection', name: 'park', features: [{ type: 'Feature', properties: { name: 'Park' }, geometry: { type: 'Polygon', coordinates: [[[-121, 34], [-117, 34], [-117, 37], [-121, 37], [-121, 34]]] } }] },
        ],
    }),
};

type Site = { place: Values; scene: string; left: string; right: string };
let site: Site | undefined;

test.describe('figures from scratch', () => {
    test.setTimeout(180_000);

    test.beforeEach(async ({ php, tutorial }) => {
        site ??= {
            // The Code Block modal of the first scene: its one tab has one figure.
            place: {
                location: String((await tutorial('instance', 3)).id),
                figure_scene: String((await tutorial('scene', 7)).id),
                figure_modal: String((await tutorial('modal', 20)).id),
                figure_tab: '1',
                figure_order: '3',
            },
            scene: (await tutorial('scene', 7)).url,
            left: await addMedia(php, 'before.png', png(800, 500)),
            right: await addMedia(php, 'after.png', png(800, 500)),
        };
    });

    /** Look at a figure as a visitor: in its modal, and on its standalone pages. */
    async function seen(page: Page, open: () => Promise<Locator>, id: number, title: string, look: (figure: Locator, where: 'modal' | 'full' | 'only') => Promise<void>) {
        const figure = await open();
        await expect(figure.locator('.figureTitle')).toHaveText(title);
        await expect(figure).toContainText('Short caption');
        await look(figure, 'modal');
        // Leaving while something loads logs an error.
        await settle(page);
        for (const [where, url] of Object.entries(standalonePages(id)) as ['full' | 'only', string][]) {
            expect((await page.goto(url))?.status(), url).toBe(200);
            await expect(page.locator('body')).toContainText(title);
            if (where === 'full') await expect(page.locator('body')).toContainText('Short caption');
            else await expect(page.locator('body')).not.toContainText('Short caption');
            await expect(page.locator('.figure-error').filter({ visible: true })).toHaveCount(0);
            await look(page.locator('.figure-content-wrapper'), where);
            await settle(page);
        }
    }

    const captions = { figure_caption_short: '<p>Short caption</p>', figure_caption_long: '<p>Long caption</p>' };
    const about = (title: string, more: Values): Values => ({ post_title: title, figure_title: title, ...more, ...captions });

    /** A chart, table or map: saved, given its file, then set up and published. */
    async function interactive(page: Page, title: string, graph: string, file: DataFile, settings: Values): Promise<{ form: FigureForm; id: number }> {
        const form = await new FigureForm(page).start(site!.place, about(title, { figure_path: 'Interactive' }));
        expect(await form.save()).toEqual({ errors: [], warnings: [], saved: true });
        await form.chooseGraph(graph);
        await form.upload(file);
        await expect(page.locator('#graphType')).toHaveValue(graph);
        await form.settings(settings);
        expect(await form.save()).toEqual({ errors: [], warnings: [], saved: true });
        for (const [name, value] of Object.entries(settings)) await expect(page.locator(`#graphGUI [id="${name}"]`), name).toHaveValue(value);
        // The arrangement of bars is stored as StackedBarColumns and settings for each bar.
        const { BarArrangement, ...stored } = settings;
        expect(await form.storedSettings()).toMatchObject(stored);
        return { form, id: await form.id() };
    }

    const inModal = (scene: any, id: number) => async () => {
        await scene.open(site!.scene);
        await scene.openModal('Code-Block');
        return scene.modal.locator(`#figure-${id}`) as Locator;
    };

    test('an image of the site, published with one click', async ({ adminPage, scene, php }) => {
        await php(`foreach (get_posts(array('post_type' => 'attachment', 'numberposts' => -1, 'title' => 'before.png')) as $image) update_post_meta($image->ID, '_wp_attachment_image_alt', 'A gray picture');`);
        const form = await new FigureForm(adminPage).start(site!.place, about('My image', { figure_path: 'Internal', figure_image: site!.left }));
        expect(await form.save()).toEqual({ errors: [], warnings: [], saved: true });
        const id = await form.id();
        expect(await form.control('figure_iframe_code').inputValue()).toContain(standalonePages(id).full);
        expect(await php(`return count(get_posts(array('post_type' => 'figure', 'post_status' => array('draft', 'pending', 'private'), 'numberposts' => -1)));`)).toBe(0);
        expect(form.alerts).toEqual([]);

        const { page } = scene;
        await seen(page, inModal(scene, id), id, 'My image', async (figure) => {
            const image = figure.locator('img').first();
            await expect(image).toHaveJSProperty('naturalWidth', 800);
            await expect(image).toHaveAttribute('alt', 'A gray picture');
            await image.click();
            const viewer = page.locator('dialog[open]');
            await expect(viewer.locator('img')).toBeVisible();
            await viewer.getByRole('button', { name: 'Close image viewer' }).click();
            await expect(viewer).toHaveCount(0);
        });
    });

    test('an image that links to a page', async ({ adminPage, scene }) => {
        const values = about('My link', { figure_path: 'Internal', figure_image: site!.left, figure_internal_url_checkbox: 'yes', figure_internal_url: 'https://example.com/more' });
        const form = await new FigureForm(adminPage).start(site!.place, values);
        expect((await form.save()).saved).toBe(true);
        const id = await form.id();
        await seen(scene.page, inModal(scene, id), id, 'My link', async (figure) => {
            const link = figure.locator('a:has(> img)');
            await expect(link).toHaveAttribute('href', 'https://example.com/more');
            await expect(link).toHaveAttribute('target', '_blank');
        });
    });

    test('an image of another site', async ({ adminPage, scene }) => {
        const form = await new FigureForm(adminPage).start(site!.place, about('Far away', { figure_path: 'External', figure_external_url: site!.right, figure_external_alt: 'Seen from afar' }));
        expect((await form.save()).saved).toBe(true);
        const id = await form.id();
        await seen(scene.page, inModal(scene, id), id, 'Far away', async (figure) => {
            await expect(figure.locator('img').first()).toHaveJSProperty('naturalWidth', 800);
            await expect(figure.locator('img').first()).toHaveAttribute('alt', 'Seen from afar');
        });
    });

    test('double quotes are kept when a new figure is published', async ({ adminPage, php }) => {
        const form = await new FigureForm(adminPage).start(site!.place, about('Quoted', { figure_path: 'External', figure_external_url: site!.right, figure_external_alt: 'Seen from "afar"' }));
        expect((await form.save()).saved).toBe(true);
        expect(await php(`return get_post_meta(${await form.id()}, 'figure_external_alt', true);`)).toBe('Seen from "afar"');
    });

    test('code, with a script', async ({ adminPage, scene }) => {
        const code = '<p class="mine">Hello &amp; é 日本</p><script>document.documentElement.dataset.mine = 1 < 2 && "ran";</script>';
        const form = await new FigureForm(adminPage).start(site!.place, about('My code', { figure_path: 'Code', figure_code: code }));
        expect((await form.save()).saved).toBe(true);
        const id = await form.id();
        await seen(scene.page, inModal(scene, id), id, 'My code', async (figure) => {
            await expect(figure.locator('.mine')).toHaveText('Hello & é 日本');
            await expect(scene.page.locator('html')).toHaveAttribute('data-mine', 'ran');
        });
    });

    test('a bar chart from a CSV file', async ({ adminPage, scene }) => {
        const { form, id } = await interactive(adminPage, 'My bars', 'Plotly bar graph', CSV, {
            NumberOfBars: '2',
            XAxisTitle: 'Year seen',
            YAxisTitle: 'Animals',
            XAxis: 'Year',
            XAxisDataType: 'date',
            XAxisFormat: 'YYYY',
            Bar1: 'Wolves',
            Bar1Title: 'Gray wolves',
            Bar1Color: '#aa0011',
            Bar2: 'Red_foxes',
            Bar2Title: 'Foxes',
            Bar2Color: '#00aa22',
            BarArrangement: 'stack-series',
        });
        expect(await form.storedSettings()).toMatchObject({ StackedBarColumns: 'on' });
        await seen(scene.page, inModal(scene, id), id, 'My bars', async (figure) => {
            const chart = await plotly(figure);
            expect(chart.traces.map(({ name, color }) => ({ name, color }))).toEqual([
                { name: 'Gray wolves', color: '#aa0011' },
                { name: 'Foxes', color: '#00aa22' },
            ]);
            expect(chart.traces[1].y).toEqual([4, 6, 7]);
            expect(chart.barmode).toBe('stack');
            await expect(figure).toContainText('Year seen');
        });
    });

    test('a line chart from a JSON file, with a period', async ({ adminPage, scene }) => {
        const { id } = await interactive(adminPage, 'My lines', 'Plotly line graph (time series)', JSON_FILE, {
            NumberOfLines: '2',
            YAxisTitle: 'Sigma',
            XAxisFormat: 'YYYY-MM-DD',
            XAxis: 'Night',
            Line1: 'Strength',
            Line1Title: 'Signal',
            Line1Color: '#aa0011',
            Line1LineType: 'dash',
            Line1MarkerType: 'star',
            Line2: 'Noise',
            Line2Title: 'Noise level',
            EvaluationPeriod: 'on',
            EvaluationPeriodStartDate: '2020-01-02',
            EvaluationPeriodEndDate: '2020-01-03',
            EvaluationPeriodFillColor: '#0000ff',
            EvaluationPeriodFillTransparency: '40',
        });
        await seen(scene.page, inModal(scene, id), id, 'My lines', async (figure) => {
            const chart = await plotly(figure);
            const signal = chart.traces.find(({ name }) => name === 'Signal')!;
            expect(signal).toMatchObject({ color: '#aa0011', dash: 'dash', symbol: 'star' });
            expect(signal.x.map((date) => String(date).slice(0, 10))).toEqual(['2020-01-01', '2020-01-02', '2020-01-03', '2020-01-04']);
            expect(chart.traces.map(({ name }) => name)).toContain('Noise level');
            expect(chart.xType).toBe('date');
            // 40% transparent: 60% of 255 is 99 in hexadecimal.
            expect(chart.all).toMatch(/#0000ff99|rgba\(0, ?0, ?255, ?0\.6\)/i);
        });
    });

    test('a table from a CSV file', async ({ adminPage, scene }) => {
        const { form, id } = await interactive(adminPage, 'My table', 'Tabulator table', TABLE, {
            TableCol0Title: 'Name of ship',
            TableCol1Show: 'Hide',
            TableCol3Decimals: '1',
            TablePageSize: '10',
            TableHeaderFilters: 'Yes',
            TableDownload: 'Yes',
        });
        // Crew before the ship.
        await adminPage.getByRole('button', { name: 'Move Crew up' }).click();
        await adminPage.getByRole('button', { name: 'Move Crew up' }).click();
        expect((await form.storedSettings()).TableColumnOrder).toBe('2,0,1,3');
        expect((await form.save()).saved).toBe(true);
        await seen(scene.page, inModal(scene, id), id, 'My table', async (figure) => {
            await expect(figure.locator('.tabulator-col-title')).toHaveText(['Crew', 'Name of ship', 'Speed']);
            const rows = figure.locator('.tabulator-row');
            await expect(rows).toHaveCount(10);
            await expect(rows.first().locator('.tabulator-cell')).toHaveText(['12', 'Ship 1', '0.3']);
            await figure.locator('.tabulator-col-title', { hasText: 'Crew' }).click();
            await expect(rows.first().locator('.tabulator-cell').first()).toHaveText('1');
            await figure.locator('.tabulator-col', { hasText: 'Name of ship' }).locator('input').pressSequentially('Ship 12');
            await expect(rows).toHaveCount(1);
            const download = scene.page.waitForEvent('download');
            await figure.getByRole('button', { name: 'Download CSV' }).click();
            expect((await download).suggestedFilename()).toBe(`figure-${id}.csv`);
        });
    });

    test('a map from a GeoJSON file', async ({ adminPage, scene }) => {
        const { id } = await interactive(adminPage, 'My map', 'Leaflet map', MAP, {
            MapBasemap: 'esri-ocean',
            MapHeight: '420',
            MapLegend: 'toggle',
            MapLayer0Name: 'Landings',
            MapLayer0FillColor: '#aa0011',
            MapLayer0PointRadius: '9',
            MapLayer1FillColor: '#00aa22',
            MapLayer1LineStyle: 'dashed',
        });
        await seen(scene.page, inModal(scene, id), id, 'My map', async (figure) => {
            const map = figure.locator('.graphic-data-leaflet-map');
            await expect(map).toHaveCSS('height', '420px');
            await expect(map.locator('path[fill="#aa0011"]')).toHaveCount(2);
            await expect(map.locator('path[fill="#00aa22"][stroke-dasharray]')).toHaveCount(1);
            await expect(map.locator('.leaflet-tile[src*="World_Ocean_Base"]').first()).toBeAttached();
            await expect(map.locator('.gd-map-legend li')).toHaveText(['Landings', 'park']);
            await map.locator('path[fill="#aa0011"]').first().hover();
            await expect(map.locator('.gd-map-tooltip')).toContainText('Alpha');
            await map.getByRole('checkbox', { name: 'Landings' }).uncheck();
            await expect(map.locator('path[fill="#aa0011"]')).toHaveCount(0);
        });
    });

    test('an image comparison slider, published with one click', async ({ adminPage, scene }) => {
        const form = await new FigureForm(adminPage).start(site!.place, about('My slider', { figure_path: 'Interactive' }));
        await form.chooseGraph('Image Comparison Slider');
        await form.pickImage('Choose left image for comparison 1', 'before.png');
        await form.pickImage('Choose right image for comparison 1', 'after.png');
        await form.settings({ Comparison1LeftText: 'Before', Comparison1LeftTextPosition: 'top', Comparison1LeftAlt: 'Gray, before', Comparison1RightText: 'After', Comparison1RightAlt: 'Gray, after' });
        expect((await form.save()).saved).toBe(true);
        const id = await form.id();
        await seen(scene.page, inModal(scene, id), id, 'My slider', async (figure) => {
            const range = figure.getByRole('slider');
            await expect(range).toHaveValue('50');
            await expect(figure.locator('.gd-comparison-left figcaption')).toHaveText('Before');
            await expect(figure.locator('.gd-comparison-left figcaption')).toHaveAttribute('data-position', 'top');
            await expect(figure.locator('.gd-comparison-right img')).toHaveAttribute('alt', 'Gray, after');
            await range.fill('20');
            await expect(figure.locator('.gd-comparison-stage')).toHaveCSS('--gd-divider', '20%');
        });
    });

    test('an image carousel, published with one click', async ({ adminPage, scene }) => {
        const form = await new FigureForm(adminPage).start(site!.place, about('My carousel', { figure_path: 'Interactive' }));
        await form.chooseGraph('Image Carousel');
        await form.settings({ CarouselImageCount: '2', CarouselFadeSeconds: '0' });
        await form.pickImage('Choose carousel image 1', 'before.png');
        await form.pickImage('Choose carousel image 2', 'after.png');
        await form.settings({ CarouselImage1Text: 'First', CarouselImage1Alt: 'Gray one', CarouselImage2Text: 'Second', CarouselImage2Alt: 'Gray two' });
        await adminPage.waitForFunction(() => (window as any).tinymce.get('CarouselImage2Caption')?.initialized);
        await adminPage.evaluate(() => {
            const editor = (window as any).tinymce.get('CarouselImage2Caption');
            editor.setContent('<p>The <strong>second</strong> one</p>');
            editor.fire('change');
        });
        expect((await form.save()).saved).toBe(true);
        const id = await form.id();
        await seen(scene.page, inModal(scene, id), id, 'My carousel', async (figure) => {
            const shown = figure.locator('.gd-slide[aria-hidden="false"]');
            await expect(shown.locator('.gd-text')).toHaveText('First');
            await expect(figure.locator('.gd-caption')).toBeHidden();
            await figure.getByRole('button', { name: 'Next image' }).click();
            await expect(shown.locator('.gd-text')).toHaveText('Second');
            await expect(shown.locator('img')).toHaveAttribute('alt', 'Gray two');
            await expect(figure.locator('.gd-caption strong')).toHaveText('second');
            await expect(figure.getByRole('button', { name: 'Start automatic playback' })).toBeVisible();
        });
    });

    test('a script in code can use the elements of that code', async ({ adminPage, scene }) => {
        test.fail(true, 'B41: in a modal, the script runs before the elements are on the page');
        const code = '<p id="mine">Not yet</p><script>document.getElementById("mine").textContent = "Drawn";</script>';
        const form = await new FigureForm(adminPage).start(site!.place, about('Own elements', { figure_path: 'Code', figure_code: code }));
        expect((await form.save()).saved).toBe(true);
        const id = await form.id();
        await seen(scene.page, inModal(scene, id), id, 'Own elements', async (figure) => {
            await expect(figure.locator('#mine')).toHaveText('Drawn');
        });
    });
});

/** What a Plotly chart shows. */
async function plotly(figure: Locator) {
    const plot = figure.locator('.js-plotly-plot');
    await expect(plot.locator('.main-svg').first()).toBeVisible();
    return plot.evaluate((el: any) => ({
        traces: (el.data as any[]).map((trace) => ({
            name: trace.name as string,
            color: (trace.marker?.color ?? trace.line?.color) as string,
            dash: trace.line?.dash as string,
            symbol: trace.marker?.symbol as string,
            x: Array.from(trace.x ?? []) as unknown[],
            y: Array.from(trace.y ?? []) as unknown[],
        })),
        barmode: el.layout.barmode as string,
        xType: el._fullLayout.xaxis.type as string,
        all: JSON.stringify([el.data, el.layout]),
    }));
}

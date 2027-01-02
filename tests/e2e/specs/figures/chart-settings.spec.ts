import type { Page } from '@playwright/test';
import type { Values } from '../../fixtures/edit-form';
import { FigureForm, standalonePages } from '../../fixtures/figure-form';
import { test, expect } from '../../fixtures/playground';
import { settle } from '../../fixtures/scene-page';

/**
 * What the settings of a chart add to its data: reference lines, gaps, an
 * evaluation period and event markers (FIG-31). Results are worked out by hand.
 */

// Seen: mean 5, standard deviation 2, 10th percentile 3.4 and 90th 7.6. Usual: mean 6. Spread: mean 1.5.
// The last three have the same means and deviation without the missing values. The percentiles of Seen_gaps are 3 and 7.
const CSV = `Year,Found,Month,Place,Seen,Usual,Spread,Seen_gaps,Usual_gaps,Spread_gaps
2001,2870,2020-01,Place A,5,4,1,3,4,1
2002,2913,2020-02,Place B,2,8,2,NA,8,2
2003,2931,2020-03,Place C,4,4,1,7,NA,NA
2004,2956,2020-04,Place D,9,8,2,3,4,1
2005,2980,2020-05,Place E,4,4,1,7,8,2
2006,3000,2020-06,Place F,7,8,2,,,
2007,3024,2020-07,Place G,4,4,1,3,4,1
2008,3030,2020-08,Place H,5,8,2,7,8,2
`;
type Kind = 'line' | 'bar';
type X = 'Year' | 'Found' | 'Month' | 'Place';
const GRAPHS: Record<Kind, string> = { line: 'Plotly line graph (time series)', bar: 'Plotly bar graph' };
const ENDS: Record<X, [RegExp, RegExp]> = { Year: [/^2001/, /^2008/], Found: [/^2870/, /^3030/], Month: [/^2020-01/, /^2020-08/], Place: [/^Place A$/, /^Place H$/] };

/** Reference lines: the settings that draw them, the end of their names, and their heights. */
type Line = { settings: Values; name: RegExp; heights: number[] };
const mean = (height: number, column = 'auto'): Line => ({ settings: { Mean: 'on', MeanField: column }, name: / Mean$/, heights: [height] });
const deviation = (heights: number[], column = 'auto'): Line => ({ settings: { StdDev: 'on', StdDevInputValues: column }, name: / ±1 SD$/, heights });
const percentiles = (heights: number[]): Line => ({ settings: { Percentiles: 'on' }, name: / 10th /, heights });

/** What each test draws: for every line or bar, its column and the reference lines to add. */
const REFERENCE: { what: string; kind: Kind; x: X; series: [string, Line[]][] }[] = [
    { what: 'line chart: mean, standard deviation and percentiles', kind: 'line', x: 'Year', series: [['Seen', [mean(5), deviation([7, 3]), percentiles([3.4, 7.6])]], ['Seen', [mean(6, 'Usual'), deviation([6.5, 3.5], 'Spread')]]] },
    { what: 'line chart with months: mean and standard deviation', kind: 'line', x: 'Month', series: [['Seen', [mean(5), deviation([7, 3])]], ['Seen', [mean(6, 'Usual'), deviation([6.5, 3.5], 'Spread')]]] },
    { what: 'line chart with months: percentiles (B99)', kind: 'line', x: 'Month', series: [['Seen', [percentiles([3.4, 7.6])]]] },
    { what: 'line chart with missing values: mean and standard deviation', kind: 'line', x: 'Year', series: [['Seen_gaps', [mean(5), deviation([7, 3])]]] },
    { what: 'line chart with missing values: mean from a column (B96)', kind: 'line', x: 'Year', series: [['Seen', [mean(6, 'Usual_gaps')]]] },
    { what: 'line chart with missing values: standard deviation from a column (B95)', kind: 'line', x: 'Year', series: [['Seen', [deviation([6.5, 3.5], 'Spread_gaps')]]] },
    { what: 'line chart with missing values: percentiles (B97)', kind: 'line', x: 'Year', series: [['Seen_gaps', [percentiles([3, 7])]]] },
    { what: 'bar chart: mean and percentiles', kind: 'bar', x: 'Year', series: [['Seen', [mean(5), percentiles([3.4, 7.6])]], ['Seen', [mean(6, 'Usual')]]] },
    { what: 'bar chart with months: mean', kind: 'bar', x: 'Month', series: [['Seen', [mean(5)]], ['Seen', [mean(6, 'Usual')]]] },
    { what: 'bar chart with months: percentiles (B99)', kind: 'bar', x: 'Month', series: [['Seen', [percentiles([3.4, 7.6])]]] },
    { what: 'bar chart with missing values: mean (B98)', kind: 'bar', x: 'Year', series: [['Seen_gaps', [mean(5)]]] },
    { what: 'bar chart with missing values: percentiles (B98)', kind: 'bar', x: 'Year', series: [['Seen_gaps', [percentiles([3, 7])]]] },
    { what: 'bar chart with missing values: mean from a column (B96)', kind: 'bar', x: 'Year', series: [['Seen', [mean(6, 'Usual_gaps')]]] },
    { what: 'bar chart with names: mean (B100)', kind: 'bar', x: 'Place', series: [['Seen', [mean(5)]]] },
    { what: 'bar chart with names: percentiles (B100)', kind: 'bar', x: 'Place', series: [['Seen', [percentiles([3.4, 7.6])]]] },
];

/** The edit screens of the figures, one for each kind of chart. Tests change their settings without saving. */
const figures: Record<string, Promise<string>> = {};

test.describe('chart settings', () => {
    async function openChart(page: Page, tutorial: any, kind: Kind, x: X | 'None', columns: string[], more: Values, own = ''): Promise<FigureForm> {
        const form = new FigureForm(page);
        const address = await (figures[kind + own] ??= (async () => {
            // The Code Block modal of the first scene. Drafts, so that visitors of it don't see them.
            const place = { location: String((await tutorial('instance', 3)).id), figure_scene: String((await tutorial('scene', 7)).id), figure_modal: String((await tutorial('modal', 20)).id), figure_tab: '1', figure_order: '4' };
            const title = `A ${kind} chart ${own}`.trim();
            await form.start(place, { figure_published: 'draft', post_title: title, figure_title: title, figure_path: 'Interactive', figure_caption_short: '<p>Short</p>', figure_caption_long: '<p>Long</p>' });
            expect((await form.save()).errors).toEqual([]);
            await form.chooseGraph(GRAPHS[kind]);
            await form.upload({ name: 'seen.csv', content: CSV });
            return `/wp-admin/post.php?post=${await form.id()}&action=edit`;
        })());
        await form.open(address);
        const type = { Year: 'number', Found: 'number', Month: 'date', Place: 'category', None: 'auto' }[x];
        await form.settings({ [kind === 'line' ? 'NumberOfLines' : 'NumberOfBars']: String(columns.length) });
        await form.settings({ XAxis: x, ...(kind === 'bar' && x !== 'None' ? { XAxisDataType: type } : {}) });
        // Bars only ask for the format of dates.
        if (kind === 'line' || type === 'date') await form.settings({ XAxisFormat: x === 'Month' ? 'YYYY-MM' : 'YYYY' });
        for (const [i, column] of columns.entries()) {
            const one = `${kind === 'line' ? 'Line' : 'Bar'}${i + 1}`;
            await form.settings({ [one]: column, [`${one}Title`]: `Animal ${i + 1}`, [`${one}Color`]: i ? '#0000ff' : '#aa0011' });
        }
        await form.settings(more);
        return form;
    }

    /** Where the preview shows its data, the event marker and the evaluation period, in pixels from the left. */
    const places = (page: Page) =>
        page.locator('#myModal .js-plotly-plot').evaluate((plot: any) => {
            const axis = plot._fullLayout.xaxis;
            const of = (name: string) => plot.calcdata[plot._fullData.findIndex((trace: any) => trace.name === name)]?.map((point: any) => Math.round(axis.c2p(point.p ?? point.x)));
            const marker = plot.querySelector('.shapelayer path')?.getAttribute('d').match(/^M([^,]+),/)[1];
            return { data: of('Animal 1') as number[], marker: marker === undefined ? undefined : Math.round(marker - axis._offset), period: of('Checked') as number[] | undefined };
        });

    for (const { what, kind, x, series } of REFERENCE) {
        test(what, async ({ adminPage: page, tutorial }) => {
            const name = (i: number) => `${kind === 'line' ? 'Line' : 'Bar'}${i + 1}`;
            const more = Object.fromEntries(series.flatMap(([, lines], i) => lines.flatMap(({ settings }) => Object.entries(settings).map(([key, value]) => [name(i) + key, value]))));
            const form = await openChart(page, tutorial, kind, x, series.map(([column]) => column), more);
            const drawn = await form.preview();
            for (const [i, [, lines]] of series.entries()) {
                for (const line of lines) {
                    const found = drawn.data.filter((trace: any) => trace.name.startsWith(`Animal ${i + 1} `) && line.name.test(trace.name));
                    // Level, and from the first value of the x axis to the last.
                    expect(found.map(({ y }: any) => [...new Set(y)].map((height) => (typeof height === 'number' ? Number(height.toFixed(6)) : height)))).toEqual(line.heights.map((height) => [height]));
                    for (const trace of found) {
                        expect(String(trace.x[0]), trace.name).toMatch(ENDS[x][0]);
                        expect(String(trace.x.at(-1)), trace.name).toMatch(ENDS[x][1]);
                    }
                }
            }
            // The axis takes the order of names from what is drawn first, which are the lines.
            if (x === 'Place') await expect(page.locator('#myModal .xtick text')).toHaveText([...'ABCDEFGH'].map((letter) => `Place ${letter}`));
            await settle(page);
        });
    }

    test('bar chart with categories that are stacked: mean, error bars and an event marker leave the bars as they are (B103)', async ({ adminPage: page, tutorial }) => {
        const form = await openChart(page, tutorial, 'bar', 'Place', ['Seen', 'Usual'], {
            BarArrangement: 'stack-categories',
            Bar1Mean: 'on',
            Bar1Percentiles: 'on',
            Bar2ErrorBars: 'on',
            EventMarkers: 'on',
            EventMarkersField: '1',
            EventMarkersEventAxis0: 'y',
            EventMarkersEventYValue0: '20',
            EventMarkersEventText0: 'Limit',
        });
        const { data } = await form.preview();
        // Eight places in each of the two bars, and the marker.
        expect(data.filter(({ type }: any) => type === 'bar')).toHaveLength(16);
        expect(data.filter(({ type }: any) => type !== 'bar').map(({ name }: any) => name)).toEqual(['Limit']);
        await expect(page.locator('#myModal .xtick text')).toHaveText(['Animal 1', 'Animal 2']);
        await settle(page);
    });

    test('bar chart with months: a mean adds no names to the x axis (B100)', async ({ adminPage: page, tutorial }) => {
        const form = await openChart(page, tutorial, 'bar', 'Month', ['Seen'], { Bar1Mean: 'on' });
        await form.settings({ XAxisDataType: 'auto' });
        await form.preview();
        await expect(page.locator('#myModal .xtick text')).toHaveText(['01', '02', '03', '04', '05', '06', '07', '08'].map((month) => `2020-${month}`));
        await settle(page);
    });

    test('line chart: missing values leave gaps, or are connected', async ({ adminPage: page, tutorial }) => {
        const form = await openChart(page, tutorial, 'line', 'Year', ['Seen_gaps'], {});
        const pieces = async () => (await page.locator('#myModal .js-line').evaluateAll((lines) => lines.map((line) => line.getAttribute('d')).join(''))).match(/M/g)?.length;
        await form.preview();
        expect(await pieces()).toBe(3);
        await form.closePreview();
        await form.settings({ Line1ConnectGaps: 'on' });
        await form.preview();
        expect(await pieces()).toBe(1);
        await settle(page);
    });

    const MARKERS: Values = {
        EventMarkers: 'on',
        EventMarkersField: '2',
        EventMarkersEventDate0: '2020-03-15',
        EventMarkersEventText0: 'Storm',
        EventMarkersEventColor0: '#00aa22',
        EventMarkersLineType0: 'dot',
        EventMarkersEventAxis1: 'y',
        EventMarkersEventYValue1: '6.5',
        EventMarkersEventText1: 'Limit',
    };
    for (const kind of ['line', 'bar'] as const) {
        test(`${kind} chart: event markers on a date and at a height`, async ({ adminPage: page, tutorial }) => {
            const form = await openChart(page, tutorial, kind, 'Month', ['Seen'], MARKERS);
            const { data, layout } = await form.preview();
            expect(data.find(({ name }: any) => name === 'Storm')).toMatchObject({ showlegend: true, line: { color: '#00aa22', dash: 'dot' } });
            expect(data.find(({ name }: any) => name === 'Limit')).toMatchObject({ showlegend: true, y: Array(8).fill(6.5) });
            expect(layout.shapes).toMatchObject([{ x0: '2020-03-15', x1: '2020-03-15', line: { color: '#00aa22', dash: 'dot' } }, { y0: 6.5, y1: 6.5 }]);
            // March is the third month.
            const at = await places(page);
            expect(at.marker).toBeGreaterThan(at.data[2]);
            expect(at.marker).toBeLessThan(at.data[3]);
            await settle(page);
        });
    }

    test('bar chart without an x axis column: an event marker at a height (B101)', async ({ adminPage: page, tutorial }) => {
        const form = await openChart(page, tutorial, 'bar', 'None', ['Seen'], { EventMarkers: 'on', EventMarkersField: '1', EventMarkersEventAxis0: 'y', EventMarkersEventYValue0: '20', EventMarkersEventText0: 'Limit' });
        const { layout } = await form.preview();
        expect(layout.shapes).toMatchObject([{ y0: 20, y1: 20 }]);
        await expect(page.locator('#myModal .xtick text')).toHaveText(['Animal 1']);
        await settle(page);
    });

    const PERIOD: Values = { EvaluationPeriod: 'on', EvaluationPeriodFillColor: '#0000ff', EvaluationPeriodFillTransparency: '40', EvaluationPeriodText: 'Checked' };
    test('bar chart: an evaluation period', async ({ adminPage: page, tutorial }) => {
        const form = await openChart(page, tutorial, 'bar', 'Month', ['Seen'], { ...PERIOD, EvaluationPeriodStartDate: '2020-02-01', EvaluationPeriodEndDate: '2020-04-01' });
        const { data } = await form.preview();
        // 40% transparent: 60% of 255 is 99 in hexadecimal.
        expect(data[0]).toMatchObject({ name: 'Checked', fill: 'toself', fillcolor: '#0000ff99', showlegend: true });
        const at = await places(page);
        expect(at.period).toEqual([at.data[1], at.data[3], at.data[3], at.data[1]]);
        await settle(page);
    });

    test('bar chart with years as numbers: each evenly spaced bar has its label, others get round years (B113)', async ({ adminPage: page, tutorial }) => {
        for (const [x, years] of [
            ['Year', ['2001', '2002', '2003', '2004', '2005', '2006', '2007', '2008']],
            ['Found', ['2880', '2900', '2920', '2940', '2960', '2980', '3000', '3020']],
        ] as const) {
            const form = await openChart(page, tutorial, 'bar', x, ['Seen'], {});
            await form.preview();
            await expect(page.locator('#myModal .xtick text')).toHaveText([...years]);
            await settle(page);
        }
    });

    test('bar chart with years as numbers: an evaluation period and an event marker (B102)', async ({ adminPage: page, tutorial }) => {
        const form = await openChart(page, tutorial, 'bar', 'Year', ['Seen'], {
            ...PERIOD,
            EvaluationPeriodStartDate: '2002-01-01',
            EvaluationPeriodEndDate: '2004-01-01',
            EventMarkers: 'on',
            EventMarkersField: '1',
            EventMarkersEventDate0: '2003-07-01',
            EventMarkersEventText0: 'Storm',
        });
        await form.preview();
        const at = await places(page);
        expect(at.marker).toBeGreaterThan(at.data[2]);
        expect(at.marker).toBeLessThan(at.data[3]);
        expect(at.period).toEqual([at.data[1], at.data[3], at.data[3], at.data[1]]);
        await settle(page);
    });

    test('visitors see reference lines and event markers', async ({ adminPage, tutorial, scene }) => {
        const form = await openChart(adminPage, tutorial, 'line', 'Month', ['Seen'], { ...MARKERS, Line1Mean: 'on', Line1Legend: 'on' }, 'for visitors');
        await form.set('figure_published', 'published');
        expect(await form.save()).toEqual({ errors: [], warnings: [], saved: true });
        const id = await form.id();
        const { page } = scene;
        await scene.open((await tutorial('scene', 7)).url);
        await scene.openModal('Code-Block');
        for (const [where, url] of [['modal'], ...Object.entries(standalonePages(id))]) {
            if (url) await page.goto(url);
            const chart = (url ? page : scene.modal.locator(`#figure-${id}`)).locator('.js-plotly-plot');
            await expect(chart.locator('.shapelayer path'), where).toHaveCount(2);
            // The data, its mean and two markers.
            await expect(chart.locator('.scatterlayer .js-line[d^="M"]'), where).toHaveCount(4);
            await expect(chart.locator('.legendtext'), where).toHaveText(['Storm', 'Limit', 'Animal 1', 'Animal 1 Mean']);
            await settle(page);
        }
    });
});

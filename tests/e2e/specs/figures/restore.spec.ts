import { test, expect } from '../../fixtures/playground';
import { FigureForm } from '../../fixtures/figure-form';

/**
 * An interactive figure, opened again: its settings come back (FIG-04), and
 * Preview draws the chart that was saved (FIG-05), also as a phone (FIG-06).
 * Uses each interactive figure of one tutorial scene.
 */

const FIGURES = {
    'bar chart': 65,
    'stacked bar chart': 70,
    'bar chart with error bars': 75,
    'line chart': 80,
    'line chart with events': 85,
    'line chart with a period': 90,
    table: 300,
    'table with filters': 305,
    'table with a download': 310,
    'map with points': 315,
    'map with areas': 320,
    'map across the date line': 325,
    slider: 330,
    carousel: 335,
};

type Pairs = [string, string][];
const DRAWN = '.js-plotly-plot .main-svg, .tabulator-row, .graphic-data-leaflet-map path, .graphic-data-leaflet-map canvas, .gd-comparison-stage img, .gd-carousel .gd-slide img';

/** The range of dates that Plotly chooses leaves room for the markers, so it depends on the width of the chart. */
function expectSameRange(drawn: any, saved: any): void {
    const [now, then] = [drawn, saved].map((figure) => figure.layout?.xaxis?.range);
    if (!now || typeof now[0] !== 'string') return;
    const [from, to] = then.map((date: string) => Date.parse(date.replace(' ', 'T')));
    for (const i of [0, 1]) expect(Math.abs(Date.parse(now[i].replace(' ', 'T')) - [from, to][i]), `${now} instead of ${then}`).toBeLessThan((to - from) * 0.15);
    drawn.layout.xaxis.range = then;
}

for (const [what, tutorialId] of Object.entries(FIGURES)) {
    test(`${what}: settings and preview are as saved`, async ({ adminPage, tutorial, php, allowConsoleErrors }) => {
        // The start of a period is first drawn before the axis is one of dates. The finished chart is checked below.
        if (what === 'line chart with a period') allowConsoleErrors([/<path> attribute d: Expected number, "MNaN/]);
        const { id, editUrl } = await tutorial('figure', tutorialId);
        const saved: { settings: string; drawn: string } = await php(`
            return array('settings' => get_post_meta(${id}, 'figure_interactive_arguments', true), 'drawn' => get_post_meta(${id}, 'figure_interactive_args_rendered', true));`);
        const settings: Pairs = JSON.parse(saved.settings);

        const form = await new FigureForm(adminPage).open(editUrl);
        const args = form.control('figure_interactive_arguments');
        await expect(adminPage.locator('#graphType')).toHaveValue(settings.find(([name]) => name === 'graphType')![1]);

        // Every setting has a control, which holds what was saved.
        const now = Object.fromEntries(JSON.parse(await args.inputValue()) as Pairs);
        const unused: string[][] = [];
        for (const [name, value] of settings) {
            // The tutorial also stores a fill and point size for lines and areas, which have no use for them.
            const without = /^MapLayer(\d)(Fill|PointRadius)/.exec(name);
            if (without && !(name in now)) {
                unused.push([without[1], name.slice('MapLayerN'.length)]);
                continue;
            }
            expect(now[name], name).toBe(value);
            await expect(adminPage.locator(`[id="${name}"]`), name).toHaveValue(value);
        }

        for (const button of ['figure_preview', 'figure_preview_mobile'] as const) {
            const drawn = await form.preview(button);
            const preview = adminPage.locator('#myModal');
            await expect(preview.locator(DRAWN).first()).toBeVisible();
            await expect(preview.locator('.figure-error')).toHaveCount(0);
            await expect(preview.locator('path[d*="NaN"]')).toHaveCount(0);
            if (button === 'figure_preview_mobile') expect((await preview.locator('.modal-dialog').boundingBox())!.width).toBeLessThanOrEqual(350);
            const expected = JSON.parse(saved.drawn);
            expectSameRange(drawn, expected);
            for (const [layer, setting] of unused) for (const map of [drawn, expected]) delete map.layers[layer].style[setting[0].toLowerCase() + setting.slice(1)];
            expect(drawn, button).toEqual(expected);
            await form.closePreview();
        }
        // Looking changes nothing.
        expect(await php(`return get_post_meta(${id}, 'figure_interactive_args_rendered', true);`)).toBe(saved.drawn);
    });
}

test('a chart is stored as it was drawn', async ({ adminPage, tutorial, php }) => {
    // Regression for B35: <extra></extra> was taken out of the hover text, so visitors saw the name of the series in a box besides.
    const { id, editUrl } = await tutorial('figure', 65);
    const form = await new FigureForm(adminPage).open(editUrl);
    const drawn = await form.preview();
    await form.closePreview();
    expect((await form.save()).saved).toBe(true);
    const stored = JSON.parse(await php(`return get_post_meta(${id}, 'figure_interactive_args_rendered', true);`));
    expect(stored.data.map((trace: any) => trace.hovertemplate)).toEqual(drawn.data.map((trace: any) => trace.hovertemplate));
});

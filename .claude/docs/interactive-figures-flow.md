# Interactive figure rendering flow

Configure → generate Plotly data in admin → save → replay on the frontend.
Preview prepares the rendered JSON; Publish/Update persists it. The frontend and standalone HTML replay
the saved Plotly JSON — they never rebuild the figure from the source data.
Exception: the Evaluation Period "Status and Trends" panel (line charts) is HTML built at display time from
`figure_interactive_arguments`. It is not part of the Plotly JSON (see Evaluation Period below).

Paths below are relative to `plugins/graphic_data_plugin/`.

## 1. Admin setup and source data
1. `admin/js/admin-figure.js` `run_admin_figures()` → `displayCorrectImageField()`: for interactive figures, shows the upload field and settings.
2. Upload field (`admin/exopite-simple-options/fields/upload.php`): accepts JSON or CSV; CSV is converted to JSON in the browser.
3. AJAX action `custom_file_upload` → `includes/admin-figure.php` `custom_file_upload_handler()`: writes the source file to `wp-content/data/figure_ID/` and sets `uploaded_path_json` meta.
4. `includes/figures/js/interactive/file-upload.js` `checkIfFileExistsAndLoadJson()` (also runs on admin page load): GET `/wp-json/wp/v2/figure/ID` → reads `uploaded_path_json` → fetches the source JSON.
5. `loadJson()` → `secondaryGraphFields()`: builds graph-type and parameter controls (bar / line / time series / scatter). Saved settings are restored by `fillFormFieldValues()`.
6. On settings change: `includes/figures/js/interactive/plotly-utility.js` `logFormFieldValues()` writes hidden field `figure_interactive_arguments` (JSON array of setting-name/value pairs).

## 2. Generate the figure in admin
1. `admin/js/admin-preview-buttons.js`: Preview or Publish/Update click collects the fields into `info_obj`.
2. `includes/figures/js/figure-render.js` `render_tab_info()` builds title, captions and plot target → `render_interactive_plots()` (admin branch) dispatches by `graphType`:
   - Bar → `includes/figures/js/interactive/plotly-bar.js` `producePlotlyBarFigure()`
   - Line / time series / scatter → `includes/figures/js/interactive/plotly-timeseries-line.js` `producePlotlyLineFigure()`
3. The producers load Plotly, call `fetchFigureUploadMetadata()`, fetch the source JSON, build traces/layout/config, render the admin plot and apply chart settings and overlays.
4. Output: hidden field `figure_interactive_args_rendered` = serialized `savedFigure` `{ data, layout, config }`.

## 3. Save, then the server writes the figure's pages
1. Publish/Update → `saveFigureFromPreview()` (`admin-preview-buttons.js`): waits for Plotly to finish, checks that the rendered JSON can be parsed, then submits the WordPress form once. New posts are saved once too.
   - The producers log an error and return nothing if they can't draw the chart. `checkDrawn()` in `figure-render.js` turns that into an error, and the preview shows "The chart could not be loaded." Save looks for that message (`.graphic-data-load-error` in `#myTabContent`) and gives an alert (`CHART_NOT_DRAWN`). It then still saves the settings, and the saved chart stays the one from before. New figures and drafts don't wait for the chart, so they are saved without the alert.
2. Validation and saving as for any post. Post meta now holds the settings, rendered Plotly JSON, title, captions and publication state.
3. `wp_after_insert_post` → `Graphic_Data_Figure_Html_Rebuild::sync()` (`admin/class-figure-html-rebuild.php`): writes both HTML files from the **saved** fields if visitors can see the figure (WP status `publish`, Graphic Data status Published), else removes them. A figure in the Trash keeps them. A refused save changes nothing on them.
4. `Graphic_Data_Figure_Page::get_html()` (`admin/class-figure-page.php`) makes the HTML: `figure-<ID>.html` (full context) and `figure-<ID>_figure_only.html`, in `wp-content/data/figure_ID/`. `build()` also sets `uploaded_path_html`, `uploaded_html_file` and `figure_iframe_code`.
5. **The browser never sends HTML**, and no upload accepts it: whoever could send a page could put any script on the site's own address. Regression test: `tests/e2e/specs/access/figure-pages.spec.ts`.

## 4. Frontend block / modal
- Block path: Insert Figure block `blocks/insert-figure/src/render.php` outputs a wrapper with a unique target ID → `blocks/insert-figure/src/view.js` `renderFigureBlock()` → GET `/wp-json/graphic-data/v1/figure/ID` → `formatFigureMeta()` → `infoObj`.
- Scene / modal path: `includes/modals/js/modal-render.js` or `blocks/insert-scene/src/root-modal.js` → GET `/wp-json/wp/v2/figure`, filtered by modal/tab, builds the info object.
- Publication gate: renders only if `figure_published === "published"`; otherwise the figure is skipped.
- `render_tab_info()` → `render_interactive_plots()` parses `figure_interactive_args_rendered` → `renderSavedFigure(…, interactive_arguments)` creates a unique Plotly div → `loadPlotlyScript()` + `waitForPlotly()` → mounts the Evaluation Period trends panel if one applies → pins the modebar for bar charts → `Plotly.newPlot(savedFigure.data, layout, savedFigure.config)`. Inside an alternating-background block, the layout's paper, plot and modebar backgrounds are made transparent.
- Mobile sizing and tab-resize handling use block dimensions plus a `ResizeObserver`.
- **If something doesn't load:** `includes/figures/js/load-error.js` makes the message (`role="alert"`), with "Try again" if `createLoadError()` gets a retry function. Charts, tables and maps have no button: opening the modal again loads them (`loadPlotlyScript()` forgets a failed attempt). `watchImage()` does this for images, also in carousels. Scenes, modals and the Insert Figure block have the button. The blocks for scenes and modals have their own notice with the same wording in `view.js`; the modal of a scene block (`root-modal.js`) uses the shared one.
  It has no imports, as standalone pages load it by URL along with the modules of tables, maps and carousels. Rebuild the `insert-figure` and `insert-scene` blocks after changing it. Tests: `tests/e2e/specs/figures/load-errors.spec.ts` and `tests/e2e/specs/frontend/load-errors.spec.ts`.

## 5. Standalone / iframe
The page holds escaped text, captions cleaned again with `wp_kses_post()`, and two JSON blocks: `#graphic-data-figure-page` (settings, links, module URLs) and `#graphic-data-figure` (the saved figure, byte for byte; decoding it in PHP would turn `{}` into `[]`).
Its styles (`includes/figures/page/page.css`) and script (`includes/figures/page/src/index.js`, built by `npm run build:figure-page`) are copied into the page, so it also works in an iframe that another site sandboxes. Charts load Plotly from its CDN. Its own messages for what doesn't load are in `showError()`, and for images in `class-figure-page.php`. Tables, maps, carousels and comparisons import their module from the plugin by site-relative URL.
The script imports the shared modules (`figure-info-bar.js`, `image-viewer.js`, `evaluation-period-trends.js`, `plotly-utility.js`): after changing one, run `npm run build:figure-page`. CI checks that the build is current.
Existing pages get a change to any of this, or to the trend settings, only when they are written again (Publish/Update, or Rebuild on the Content Transfer page).

## Evaluation Period (line and bar charts)
A checkbox in the line and bar chart settings ("Evaluation Period", next to "Event Markers") shades a date range on the x axis.
Shared helpers are in `includes/figures/js/interactive/evaluation-period-trends.js`.

**Settings** (keys in `figure_interactive_arguments`):
| Key | Control | Used by |
|---|---|---|
| `EvaluationPeriod` | checkbox, `'on'` or `''` | line, bar |
| `EvaluationPeriodStartDate`, `EvaluationPeriodEndDate` | date inputs | line, bar |
| `EvaluationPeriodFillColor` | color; anything that isn't a hex value falls back to `#999` | line, bar |
| `EvaluationPeriodFillTransparency` | number 0–100 (%), default **91.8**, clamped (`createEvaluationPeriodTransparencyField()`) | line, bar |
| `EvaluationPeriodText` | text: the legend name of the shaded band and the trends panel title | line, bar |
| `EvaluationPeriodPercentileStatus` | select: `above` / `within` / `below` / blank ("Not set") | line only (trends panel) |
| `EvaluationPeriodSlope` | select: `up` / `flat` / `down` / blank | line only (trends panel) |
| `EvaluationPeriodTrendPosition` | select: `below` (default) / `above` | line only (trends panel) |

The admin controls are built in each producer's settings-field code: `plotly-timeseries-line.js` around the `features = ['EvaluationPeriod', 'EventMarkers']` loop, and the same loop in `plotly-bar.js`. Only the line chart adds the "Trend indicators" group (`gd-admin-trend-fields`), built from `EVALUATION_PERIOD_INDICATORS` and `EVALUATION_PERIOD_TREND_POSITION`. The indicator values are **chosen by the editor**; nothing calculates them from the data.

**Effects on the chart** (baked into the saved Plotly JSON when the figure is generated):
- **Shaded band:** `injectOverlays()` in both producers pushes a `scatter` trace with `fill: 'toself'` covering `[start, end] × [yMin, yMax]` of the y-axis range. Its colour is `evaluationPeriodColors(settings).tint`, the 8-digit hex `#RRGGBBAA` with alpha = 100 − transparency. Its `name` is `EvaluationPeriodText` and it appears in the legend (`showlegend: true`). Overlays are drawn before the data traces, so the band sits behind the series.
- **Line chart only, when the trends panel appears:** `producePlotlyLineFigure()` sets `layout.shapes` to a thin vertical line at the start date, using the solid `accent` colour, `layer: 'below'` and paper-height. X-axis Event Markers are added to `layout.shapes` afterwards.
- **Bar charts:** the band uses the bar x axis (`getBarAxisOptions()`). It only lines up correctly when the x axis is a date or year axis; on a category axis the dates aren't valid positions.

**Status and Trends panel** (line charts only):
- `createEvaluationPeriodTrends(doc, settings, chartId)` accepts a settings object or the raw `figure_interactive_arguments` JSON string. It returns `null` unless *all* of the following are true: `graphType === 'Plotly line graph (time series)'`, `EvaluationPeriod === 'on'`, both dates are set, and at least one of Percentile Status / Slope is set.
- Otherwise it returns `<section class="gd-evaluation-trends" data-position="below|above">`. The section has a tinted background (`--gd-period-tint`), a title (`"<EvaluationPeriodText> Status and Trends"`), the formatted date range, and an "i" popover explaining percentiles and slope. Each chosen indicator gets a readout with an SVG icon (`includes/figures/graphics/percentile-*.svg` / `trend-*.svg`), display text and a hover or focus tooltip. The CSS is inline and uses container queries, so the layout collapses on narrow widths.
- `mountEvaluationPeriodTrends(plot, trends)` wraps the chart and the panel in a one-column grid (`.gd-evaluation-period-stack`), with the panel above or below the chart. It also adds `PINNED_PLOTLY_MODEBAR_CLASS` (from `plotly-utility.js`), which pins the modebar to the top so it doesn't overlap the panel.
- The panel is mounted in three places: the admin preview (`producePlotlyLineFigure`), the frontend (`figure-render.js` `renderSavedFigure()`) and the standalone HTML (`drawChart()` in `includes/figures/page/src/index.js`). Bar charts get the pinned modebar too, without a panel.

**Divergences to be aware of:**
- Bulk import (`Graphic_Data_Transfer_Tsv`) carries these keys inside `figure_interactive_arguments`. The saved figure is built in the browser with the same producers, so the band and panel come out the same.
- After changing `evaluation-period-trends.js`, `figure-render.js` or the producers, rebuild the `insert-figure` and `insert-scene` blocks and the figure page script. Existing figures keep their old band and start line until they are re-saved, because those are in the saved JSON. The frontend panel updates immediately, but the standalone HTML panel only updates when the HTML is regenerated.

## Non-Plotly types (Tabulator table, Leaflet map)
These save a small spec instead of Plotly JSON and read rows/features from the uploaded data file at display time.
- Map: `includes/figures/js/interactive/leaflet-map.js` (runtime: `findFeatureCollections()` → `buildLeafletMapSpec()` → `mountLeafletMap()`, plus `renderLeafletMapFigure()` called early in `render_interactive_plots()`) and `leaflet-map-settings.js` (admin layer list). One layer per FeatureCollection in a single `.geojson` file; layers are referenced by their position in the file.
- Imported by relative path (no bare specifiers) so the standalone HTML can import the module by URL (`MODULES` in `class-figure-page.php` and in `includes/figures/page/src/index.js`).
- Rebuild `insert-figure` and `insert-scene` blocks after changing either module (they bundle `figure-render.js`).

## Data dependencies
- Source JSON → admin settings and Plotly generation.
- Settings + rendered Plotly JSON → WordPress post meta.
- Saved post meta → block / modal REST responses.
- Generated HTML files → direct URL / iframe.

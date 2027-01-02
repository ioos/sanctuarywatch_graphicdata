---
title: Interactive figures
parent: Developers
nav_order: 1.1
permalink: /developers/interactive-figures/
---

# Interactive figures, step by step
{: .no_toc }

How a chart, table, map, carousel or image comparison gets from the editor's settings to the visitor's screen, with the functions that do each step. For the overview and its diagram, see [How the code works]({{ '/developers/architecture/' | relative_url }}#interactive-figures-end-to-end).
{: .fs-5 .fw-300 }

<details open markdown="block">
  <summary>On this page</summary>
  {: .text-delta }
1. TOC
{:toc}
</details>

File paths are relative to `plugins/graphic_data_plugin/`.

## In short

An editor chooses settings, the editor's browser draws the figure, and the result is saved with the post. Visitors' browsers show that saved result.

- **Preview** prepares the saved figure; **Publish** or **Update** stores it.
- **Line and bar charts** are saved whole, as Plotly JSON. They are never drawn again from the source data when a visitor opens them.
- **Tables and maps** save a small specification, and read their rows or features from the data file each time they are shown.
- **Carousels and image comparisons** save a specification that holds everything. They have no data file.
- **One exception for line charts:** the "Status and Trends" panel of an [Evaluation Period](#evaluation-period) isn't part of the Plotly JSON. It is made from the settings each time the chart is shown.

What is stored in the Figure's post meta:

| Key | Holds |
|:--|:--|
| `figure_interactive_arguments` | The settings, as a JSON list of name and value pairs. |
| `figure_interactive_args_rendered` | The saved figure: Plotly's `{ data, layout, config }`, or a specification with a `type`. |
| `uploaded_path_csv`, `uploaded_path_json`, `uploaded_path_geojson` | Where the data files are on the server. `uploaded_path_json` is the file that the code reads; for a map, it is the GeoJSON file. |
| `uploaded_path_html`, `uploaded_html_file`, `figure_iframe_code` | The figure's own page, and its address. |

## 1. Settings and data
{: #settings-and-data }

1. `runAdminFigures()` in `admin/js/admin-figure.js` sets up the edit screen. Its `displayCorrectImageField()` shows the fields that belong to the chosen figure type.
2. The upload field (`admin/exopite-simple-options/fields/upload.php`) takes a CSV or JSON file, or a GeoJSON file for a map. A CSV file is uploaded as it is, and also converted to JSON in the browser and uploaded as that.
3. The AJAX action `custom_file_upload` goes to `custom_file_upload_handler()` in `includes/admin-figure.php`. It writes the file to `wp-content/data/figure_<ID>/` and stores its path. An upload never replaces an earlier data file, as a revision may still use it: the new file gets a number at the end of its name.
4. `checkIfFileExistsAndLoadJson()` in `includes/figures/js/interactive/file-upload.js` builds the "Interactive Type" list, also when the edit screen opens. For a type that needs data, it asks the REST API for `uploaded_path_json` and loads that file.
5. The controls for the chosen type are made by:
   - `plotlyBarParameterFields()` and `plotlyLineParameterFields()` in `plotly-bar.js` and `plotly-timeseries-line.js`, called from `secondaryGraphFields()`
   - `tabulatorTableParameterFields()` and `leafletMapParameterFields()` in `tabulator-table-settings.js` and `leaflet-map-settings.js`, called from there too
   - `carouselParameterFields()` and `comparisonParameterFields()` for the two types without a data file

   For charts, `fillFormFieldValues()` puts saved settings back in the controls.
6. When a setting changes, `logFormFieldValues()` in `plotly-utility.js` writes all of them to the hidden field `figure_interactive_arguments`.

The default settings for new charts, on the Graphic Data settings page, have files of their own: `settings-plotly-bar.js` and `settings-plotly-timeseries-line.js`.

## 2. Drawing in the editor
{: #drawing }

1. A click on Preview, Publish or Update is handled in `admin/js/admin-preview-buttons.js`, which collects the fields into `infoObj`.
2. In `includes/figures/js/figure-render.js`, `renderTabInfo()` makes the title, captions and the place for the figure. Then `renderInteractivePlots()` chooses by type:

   | Type | Drawn by |
   |:--|:--|
   | Image comparison | `renderComparisonFigure()` in `image-comparison.js` |
   | Image carousel | `renderCarouselFigure()` in `image-carousel.js` |
   | Table | `renderTabulatorFigure()` in `tabulator-table.js` |
   | Map | `renderLeafletMapFigure()` in `leaflet-map.js` |
   | Bar chart | `producePlotlyBarFigure()` in `plotly-bar.js` |
   | Line, time series or scatter chart | `producePlotlyLineFigure()` in `plotly-timeseries-line.js` |

3. The two chart functions, called *producers* here, load Plotly and the data file, which they find with `fetchFigureUploadMetadata()`. They build the series, the layout and the configuration, draw the chart, and add the Evaluation Period and Event Markers with `injectOverlays()`. In bar charts, `getBarAxisOptions()` sets the x axis. If its numbers, such as years, are unevenly spaced, `roundNumberSteps()` gives the labels round steps, as Plotly 3 would count on from the first bar.
4. The result goes into the hidden field `figure_interactive_args_rendered`. The producers also return it, for the [Content Transfer]({{ '/developers/content-transfer/' | relative_url }}#after-an-import) page.

## 3. Saving
{: #saving }

1. For a Publish or Update, `saveFigureFromPreview()` in `admin-preview-buttons.js` runs once the preview is drawn. It waits for Plotly to finish, checks that the saved figure is valid JSON, and then submits the WordPress form once.
   - **Drafts** skip this step, and so do new charts, tables and maps, and those that had no data file yet. Their form is submitted without waiting for the figure.
   - **If a chart can't be drawn,** the producers log the error and return nothing. `checkDrawn()` in `figure-render.js` turns that into an error, and the preview shows "The chart could not be loaded." When saving, the editor gets an alert (`CHART_NOT_DRAWN`). The settings are saved, and visitors keep the chart as it was before.
   - **If a carousel or image comparison can't be prepared,** the editor gets an alert and nothing is saved.
2. The server validates and saves the fields as for any other post.
3. `wp_after_insert_post` calls `Graphic_Data_Figure_Html_Rebuild::sync()` (`admin/class-figure-html-rebuild.php`), which writes the figure's own pages **from the saved fields**. It does so only if visitors can see the figure: the WordPress status is `publish` and the Graphic Data status is Published. Otherwise it removes them. A figure in the Trash keeps its pages, and a refused save changes nothing in them.

## 4. Showing it to visitors
{: #showing }

**The Insert Figure block.** `blocks/insert-figure/src/render.php` writes a placeholder with a unique ID. `renderFigureBlock()` in `view.js` then asks for `/wp-json/graphic-data/v1/figure/<ID>`. That address only answers for published figures, or for people who may edit the figure.

**In a modal.** `fetchModalFigures()` in `includes/modals/js/modal-render.js` asks for all figures of the modal at once, in `/wp-json/wp/v2/figure?figure_modal=<ID>`, in pages of 100. They are then divided among the tabs. Only figures whose `figure_published` is `published` are shown, and a tab without any isn't made. When a modal opens from a Scene block, `blocks/insert-scene/src/root-modal.js` does the same.

Both then call `renderTabInfo()` and `renderInteractivePlots()`, as in the editor. For a chart, `renderSavedFigure()`:

1. makes a container with a unique ID, and loads Plotly (`loadPlotlyScript()`, `waitForPlotly()`)
2. adds the "Status and Trends" panel if there is one, and pins Plotly's toolbar to the top for bar charts
3. draws the saved figure with `Plotly.newPlot()`, with transparent backgrounds inside a block with alternating backgrounds
4. moves the legend out of the way of the data with `placePlotlyLegend()`, for bar charts and charts with the panel

`adjustPlotlyLayoutForMobile()` makes charts fit narrow screens, and `refreshPlotWhenTabOpens()` gives a chart its size when its tab opens. The Figure block also follows changes in its own width, with a `ResizeObserver`.

### If something doesn't load
{: #if-something-doesnt-load }

`createLoadError()` in `includes/figures/js/load-error.js` makes the message, which screen readers announce. It gets a **Try again** button if the function is given something to try again.

- Scenes, modals and the Insert Figure block have the button.
- Charts, tables and maps don't: opening the modal again loads them, as `loadPlotlyScript()` forgets a failed attempt.
- `watchImage()` does the same for images, also in carousels.
- The blocks for scenes and modals have a notice of their own, with the same wording, in `view.js`. The modal that opens from a scene block uses the shared one.

Tests: `tests/e2e/specs/figures/load-errors.spec.ts` and `tests/e2e/specs/frontend/load-errors.spec.ts`.

## 5. The figure's own page
{: #own-page }

Every published figure has two pages in `wp-content/data/figure_<ID>/`, for share links and for iframes on other sites:

| File | Shows |
|:--|:--|
| `figure-<ID>.html` | The figure with its title, captions and links to the source and the data. |
| `figure-<ID>_figure_only.html` | The same without the captions and those links. |

`Graphic_Data_Figure_Page::get_html()` (`admin/class-figure-page.php`) makes them. `build()` in `class-figure-html-rebuild.php` writes them and stores their address.

- **What's inside:** escaped text, captions cleaned with `wp_kses_post()`, and two blocks of JSON. `#graphic-data-figure-page` holds the settings, links and module addresses. `#graphic-data-figure` holds the saved figure exactly as it was saved, because decoding it in PHP would turn `{}` into `[]`.
- **Styles and script:** `includes/figures/page/page.css` and the build of `includes/figures/page/src/index.js` are copied into each page, so that it also works in an iframe that another site has sandboxed.
- **What it loads:** charts load Plotly from its CDN, in the same version as the site (`PLOTLY_URL` in `plotly-utility.js`), as versions choose the labels of an axis differently. Tables, maps, carousels and image comparisons import their module from the plugin, by address. The list is in `MODULES`, in both `class-figure-page.php` and `index.js`.

{: .warning }
A browser never sends HTML for these pages, and no upload accepts it. Whoever could send a page could put any script on the site's own address. `tests/e2e/specs/access/figure-pages.spec.ts` guards this.

Existing pages only change when they are written again: by an Update, or with **Rebuild** on the Content Transfer page.

## Evaluation Period
{: #evaluation-period }

"Evaluation Period" in the settings of line and bar charts, next to "Event Markers", shades a range of dates. For line charts, it can also add a panel about the status and trend in that period. The shared code is in `includes/figures/js/interactive/evaluation-period-trends.js`.

### Settings
{: #evaluation-period-settings }

| Key in `figure_interactive_arguments` | Control | Charts |
|:--|:--|:--|
| `EvaluationPeriod` | Checkbox: `on` or empty | line, bar |
| `EvaluationPeriodStartDate`, `EvaluationPeriodEndDate` | Dates | line, bar |
| `EvaluationPeriodFillColor` | Colour. Anything that isn't a hex value becomes `#999`. | line, bar |
| `EvaluationPeriodFillTransparency` | Number from 0 to 100 (%), 91.8 by default | line, bar |
| `EvaluationPeriodText` | Name of the shaded band in the legend, and start of the panel's title | line, bar |
| `EvaluationPeriodPercentileStatus` | `above`, `within`, `below`, or empty for "Not set" | line (panel) |
| `EvaluationPeriodSlope` | `up`, `flat`, `down`, or empty | line (panel) |
| `EvaluationPeriodTrendPosition` | `below` (default) or `above` | line (panel) |

Each producer's file makes its own controls. Only the line chart has the "Trend indicators" group, made from `EVALUATION_PERIOD_INDICATORS` and `EVALUATION_PERIOD_TREND_POSITION`. **The editor chooses the indicators**; nothing calculates them from the data.

### In the chart
{: #evaluation-period-chart }

These parts are in the saved Plotly JSON, so existing figures keep them until their chart is drawn again.

- **The shaded band** is a series that `injectOverlays()` puts first in the list, so that it is drawn behind the others. It covers the dates from the bottom to the top of the y axis, and is in the legend. Its colour is the `tint` from `evaluationPeriodColors()`: the chosen colour with the transparency added to it.
- **A thin line at the start date** is added to line charts that have the panel.
- **Bar charts** can have names, numbers or dates on the x axis. If the x axis has years as plain numbers, `dateAmongYears()` finds the right place between them. The band has no meaningful place on an axis with names, or with numbers that aren't years.

### The Status and Trends panel
{: #status-and-trends }

`createEvaluationPeriodTrends()` makes the panel from the settings, or returns `null` unless all of these are true:

- the chart is a line chart (`graphType` is `Plotly line graph (time series)`)
- the Evaluation Period is on, and has both dates
- at least one of Percentile Status and Slope is set

The panel has the title, the dates, an "i" button with an explanation, and an icon, a text and a tooltip for each indicator. Its styles are added to the head of the page (`addFigureStyles()`), and adapt to the width of the panel rather than that of the screen.

It is added in three places:

| Where | By |
|:--|:--|
| Preview in the editor | `producePlotlyLineFigure()` |
| The site | `renderSavedFigure()` in `figure-render.js` |
| The figure's own page | `drawChart()` in `includes/figures/page/src/index.js` |

The first two use `mountEvaluationPeriodTrends()`, which puts the chart and the panel in one column and pins Plotly's toolbar, so that it doesn't cover the panel. The figure's own page puts the panel before or after the chart itself.

## Tables, maps, carousels and comparisons
{: #other-types }

Each has one module that is used in the editor, on the site and by the figure's own page. Its functions follow the same pattern: one makes the specification from the settings, and one shows it in an element. For maps, those are `buildLeafletMapSpec()` and `mountLeafletMap()`.

- **Maps:** each `FeatureCollection` in the GeoJSON file is a layer. `findFeatureCollections()` always finds them in the same order, and the settings refer to a layer by its position.
- **Imports:** these modules, and everything they import, must use relative paths and no names such as `@graphic-data/...`. The figure's own page loads them by address, where such names mean nothing. `load-error.js` and `site-urls.js` are two of them, and import nothing at all.
- **Addresses:** never write `/wp-json/` or `/wp-content/` in a script, as WordPress can be in a [subfolder](#addresses).

## Addresses of requests and files
{: #addresses }

WordPress can be in a subfolder, such as `example.org/graphicdata`. So scripts take every address of the site from `includes/figures/js/site-urls.js`:

| Function | For |
|:--|:--|
| `restUrl()` | Requests to the REST API |
| `homeUrl()` | Pages and short links |
| `contentUrl()`, `adminUrl()` | Files in `wp-content`, and admin pages |
| `uploadedPathToUrl()` | The address of a data file, from its path on the server. Tables and maps save this as `dataUrl`. It has the folder, but not the domain. |

`graphic_data_print_site_paths()` in `includes/site-address.php` puts the paths in the head of every page, in the element `#graphic-data-site-paths`. Without that element, they are those of a site at the top of its domain. The domain is always that of the page. Blocks that draw in a frame of their own copy the element into it.

Tests: `tests/e2e/specs/setup/subfolder.spec.ts`, where a request outside the folder is a failure, and `tests/site-urls/site-urls.test.cjs`.

## After changing this code
{: #after-changing }

| If you change | Then |
|:--|:--|
| Anything that `figure-render.js` uses, including the producers, `load-error.js` and `site-urls.js` | Build the blocks that bundle it: `npm run build:insert-figure` and `npm run build:insert-scene`. |
| `includes/figures/page/`, or what its script imports: `figure-info-bar.js`, `figure-code.js`, `image-viewer.js`, `evaluation-period-trends.js`, `plotly-utility.js` | Run `npm run build:figure-page`. GitHub checks that the build is current. Existing pages change when they are written again. |
| How the producers draw a chart | Existing charts keep the JSON they were saved with. Update them one by one, or use **Also redraw line and bar charts from their settings** on the [Content Transfer]({{ '/developers/content-transfer/' | relative_url }}#redrawing-charts) page. |
| A setting | Nothing, as settings travel together in one field. For a new field of the Figure itself, see the [checklist]({{ '/developers/content-transfer/' | relative_url }}#checklist). |

Scene and Modal blocks load their code from the plugin in an iframe, so they need no build for this. The exception is the modal that opens from a Scene block, which is part of that block's build.

Reference for the JavaScript modules in the Graphic Data plugin, generated from their JSDoc comments with [TypeDoc](https://typedoc.org/). For an overview of how the modules fit together, read [How the code works](https://ioos.github.io/sanctuarywatch_graphicdata/developers/architecture/) first.

This page is generated automatically: edit `docs/_js-reference-home.md` and the JSDoc comments in the code, not the HTML.

## What's here

Each page is one ES module, named by its path in `plugins/graphic_data_plugin/` (or, for the theme, `theme/` and its path in `themes/graphic_data_theme/`). The menu groups them by folder:

| Folder | Modules |
|:--|:--|
| `includes/scenes/js/` | Drawing a Scene: the SVG, its icons, the table of contents and mobile layout (`scene-render`), and the state and helpers shared with Modals (`scene-shared`). |
| `includes/modals/js/` | Drawing a Modal and its tabs (`modal-render`). |
| `includes/figures/js/` | Drawing Figures (`figure-render`), the info bar under each Figure and the image viewer. |
| `includes/figures/js/interactive/` | One module per interactive figure type (Plotly bar and line charts, Tabulator tables, Leaflet maps, image carousels and comparison sliders), each with a `*-settings` module for its edit-screen controls, plus the shared Plotly helpers and the Evaluation Period panel. |
| `admin/js/` | The edit-screen scripts for each content type (`admin-scene`, `admin-modal`, `admin-figure` and so on) and their helpers (`utility`), the Preview and Publish buttons, the Content Transfer page, and the standalone figure HTML generator (`figure-html`, `figure-html-build`). |
| `blocks/` | The editor blocks' React components and front-end helpers. |
| `theme/` | The theme's Scene page script (`theme/assets/js/script`). |

Most modules are loaded in the browser under an `@graphic-data/...` import name, registered in PHP with `wp_register_script_module()`. The names are mapped to files in `plugins/graphic_data_plugin/jsconfig.json`.

## Scripts

TypeDoc documents what a module **exports**. JavaScript files that export nothing are listed on the {@link Scripts | Scripts} page instead: the plain scripts loaded with `wp_enqueue_script()` (for example the Figure Reports, Create SVG and Site Checker pages), each block's `index.js` and `view.js`, and the theme's scripts. For each file it shows the description at the top of the file, the PHP or `block.json` that loads it, and its top-level functions.

## Keeping it up to date

The reference is rebuilt by the *Generate API Documentation* GitHub Action whenever the plugin changes on `main`. To build it locally, run `npm run docs:js` from the repository root, then open `docs/js_documentation/index.html`.

When you write or change an exported function, give it a JSDoc comment with a description, `@param` for each parameter and `@return`. The types in those comments are also checked by `npm run typecheck:js`.

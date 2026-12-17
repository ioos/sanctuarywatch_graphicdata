Reference for the JavaScript modules in the Graphic Data plugin, generated from their JSDoc comments with [TypeDoc](https://typedoc.org/). For an overview of how the modules fit together, read [How the code works](https://ioos.github.io/sanctuarywatch_graphicdata/developers/architecture/) first.

This page is generated automatically: edit `docs/_js-reference-home.md` and the JSDoc comments in the code, not the HTML.

## What's here

Each page is one ES module, named by its path in `plugins/graphic_data_plugin/`. The menu groups them by folder:

| Folder | Modules |
|:--|:--|
| `includes/scenes/js/` | Drawing a Scene: the SVG, its icons, the table of contents and mobile layout (`scene-render`), and the state and helpers shared with Modals (`scene-shared`). |
| `includes/modals/js/` | Drawing a Modal and its tabs (`modal-render`). |
| `includes/figures/js/` | Drawing Figures (`figure-render`), the info bar under each Figure and the image viewer. |
| `includes/figures/js/interactive/` | One module per interactive figure type (Plotly bar and line charts, Tabulator tables, Leaflet maps, image carousels and comparison sliders), each with a `*-settings` module for its edit-screen controls, plus the shared Plotly helpers and the Evaluation Period panel. |
| `admin/js/` | Edit-screen helpers (`utility`), the Preview and Publish buttons, and the standalone figure HTML generator shared with Content Transfer (`figure-html`, `figure-html-build`). |
| `blocks/` | The editor blocks' React components and front-end helpers. |

Most modules are loaded in the browser under an `@graphic-data/...` import name, registered in PHP with `wp_register_script_module()`. The names are mapped to files in `plugins/graphic_data_plugin/jsconfig.json`.

## What's not here

TypeDoc documents what a module **exports**. Scripts that export nothing don't get a page, because their functions are only used inside the file. These include:

- the edit-screen scripts for each content type (`admin/js/admin-scene.js`, `admin-modal.js`, `admin-figure.js` and so on), the Content Transfer and Site Checker pages, and other admin scripts;
- the theme's scripts in `themes/graphic_data_theme/assets/js/` (the Scene page's entry script, search dialog and analytics tags);
- each block's `index.js`, which only registers the block.

Read those files directly; most start with a comment that explains what they do.

## Keeping it up to date

The reference is rebuilt by the *Generate API Documentation* GitHub Action whenever the plugin changes on `main`. To build it locally, run `npm run docs:js` from the repository root, then open `docs/js_documentation/index.html`.

When you write or change an exported function, give it a JSDoc comment with a description, `@param` for each parameter and `@return`. The types in those comments are also checked by `npm run typecheck:js`.

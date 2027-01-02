---
title: How the code works
parent: Developers
nav_order: 1
permalink: /developers/architecture/
---

# How the code works
{: .no_toc }

A map of the Graphic Data plugin and theme for people joining the development team: what each part is responsible for, how a request moves through the code, and where to look when you need to change something.
{: .fs-5 .fw-300 }

<details open markdown="block">
  <summary>On this page</summary>
  {: .text-delta }
1. TOC
{:toc}
</details>

## The big picture

Graphic Data is a WordPress **plugin** and a WordPress **theme** that are developed together in one repository (the site's `wp-content` folder).

- The **plugin** (`plugins/graphic_data_plugin/`) owns the data. It registers the content types, builds their edit screens, validates and saves what editors enter, exposes everything through the REST API, and contains all the JavaScript that draws Scenes, Modals and Figures. It also provides the editor blocks and the admin tools (Content Transfer, Site Checker, Figure Reports, Site Analytics and so on).
- The **theme** (`themes/graphic_data_theme/`) owns the public pages. Its PHP templates lay out the front page, Scene pages, ordinary pages and the About page, and it loads the plugin's rendering modules on those pages. Its Customizer options control the header, footer and colours.

The theme depends on the plugin: without it, the theme shows an admin warning and skips loading the rendering code. The plugin can run under another theme, but Scenes only display properly with the Graphic Data theme (`GRAPHIC_DATA_IS_ACTIVE_THEME`).

```mermaid
flowchart TB
    V["Visitor"] --> T["Theme templates<br/>index · single-scene · page · header/footer"]
    E["Editor in wp-admin"] --> P["Plugin: content types,<br/>edit screens, validation, admin tools"]
    T -- "enqueues" --> J["Plugin rendering modules<br/>scene · modal · figure (JS)"]
    P --> DB[("Database<br/>posts + post meta")]
    P --> F[("wp-content/data/figure_ID/<br/>data files + figure HTML")]
    T -- "reads meta in PHP" --> DB
    J -- "REST API" --> DB
    J -- "fetch" --> F
```

### The content model

Everything an editor creates is a custom post type with its fields stored as **post meta**. The parent of each item is a post ID stored in a meta key, so the hierarchy is held together by meta, not by WordPress's own parent field.

```mermaid
flowchart TD
    IT["Instance Type<br/><i>taxonomy</i> instance_type"]
    I["Instance<br/><i>post type</i> instance"]
    S["Scene<br/><i>post type</i> scene"]
    M["Modal<br/><i>post type</i> modal"]
    FG["Figure<br/><i>post type</i> figure"]
    AB["About<br/><i>post type</i> about (one per site)"]
    PG["Page<br/><i>core</i> page"]

    IT -- groups --> I
    I -- "scene_location" --> S
    S -- "modal_scene" --> M
    M -- "figure_modal + figure_tab" --> FG
    I -. "instance_overview_scene" .-> S
    I -- "page meta" --> PG
```

Read the arrow labels as "the child stores this meta key". For example, a Figure stores its Modal's ID in `figure_modal` and the Modal tab it belongs to in `figure_tab`. Each type also has its own publication field (`instance_status`, `scene_published`, `modal_published`, `figure_published`, `about_published`) that is separate from the WordPress post status, and the front end only shows items marked Published there.

Figure data files (CSV, JSON, GeoJSON) and the generated standalone figure HTML don't live in the database. They are written to `wp-content/data/figure_<ID>/`, and the figure's meta records their paths.

## Repository layout

| Path | What's there |
|:--|:--|
| `plugins/graphic_data_plugin/graphic_data_plugin.php` | Plugin entry point: constants, activation and deactivation, block registration, the `graphic-data/v1/figure` REST route, REST draft protection, and `graphic_data_plugin_run()`. |
| `plugins/graphic_data_plugin/includes/` | The core classes: the plugin class (`admin.php`), the hook loader, one class per content type (`admin-scene.php` and so on), settings, tutorial content, shortlinks. |
| `plugins/graphic_data_plugin/includes/{scenes,modals,figures}/js/` | The rendering modules shared by the theme, the admin previews and the blocks. |
| `plugins/graphic_data_plugin/admin/` | Admin-only classes (validation, permissions, Content Transfer, Site Checker, Figure Reports, Site Analytics, revisions, updater), the admin JavaScript in `admin/js/`, and the bundled Exopite options framework that builds the edit-screen fields. |
| `plugins/graphic_data_plugin/blocks/` | The four editor blocks (`insert-figure`, `insert-modal`, `insert-scene`, `insert-instance`). `src/` is the source, `build/` is what WordPress loads. |
| `themes/graphic_data_theme/` | Templates, `functions.php`, `customizer.php`, `template-parts/navbar.php` and `assets/js/` (the Scene page's entry script, search dialog, analytics tags). |
| `tests/` | Node unit tests, a PHP schema-upgrade test and the Playwright end-to-end suite in `tests/e2e/`, which runs against WordPress Playground. |
| `blueprint.json` | The WordPress Playground blueprint that installs the plugin and theme and creates the tutorial content. |
| `docs/` | This site. |

## How the plugin starts

The plugin follows the familiar *WordPress Plugin Boilerplate* pattern. `graphic_data_plugin.php` requires `includes/admin.php` and calls `graphic_data_plugin_run()`, which creates one `Graphic_Data_Plugin` object.

Its constructor does two jobs:

1. **`load_dependencies()`** requires every class file and creates `Graphic_Data_Loader`. A few self-contained tools are created here directly and register their own hooks in their constructors: `Graphic_Data_GitHub_Updater`, `Graphic_Data_Site_Checker`, `Graphic_Data_Site_Analytics` and `Graphic_Data_Content_Transfer`.
2. **`define_admin_hooks()`** creates an object for each feature class and registers its methods with the loader (`$this->loader->add_action( 'init', $plugin_admin_scene, 'custom_content_type_scene' )` and so on).

`run()` then hands every queued action and filter to WordPress in one go.

```mermaid
classDiagram
    direction TB
    class graphic_data_plugin_php["graphic_data_plugin.php"] {
        graphic_data_activate()
        graphic_data_register_blocks()
        graphic_data_register_figure_block_routes()
        graphic_data_plugin_run()
    }
    class Graphic_Data_Plugin {
        -loader
        load_dependencies()
        define_admin_hooks()
        run()
    }
    class Graphic_Data_Loader {
        -actions
        -filters
        add_action()
        add_filter()
        run()
    }
    class ContentTypes["Content type classes"] {
        Graphic_Data_Instance_Type
        Graphic_Data_Instance
        Graphic_Data_Scene
        Graphic_Data_Modal
        Graphic_Data_Figure
        Graphic_Data_About
    }
    class SiteWide["Site-wide classes"] {
        Graphic_Data_Admin
        Graphic_Data_Settings_Page
        Graphic_Data_Custom_Capabilities
        Graphic_Data_Utility
        Graphic_Data_Search
        Graphic_Data_Page_Options
        Graphic_Data_Media_Manager
        Graphic_Data_Revisions
        Graphic_Data_Plugin_Only_Content
        Graphic_Data_Deactivation_Cleanup
    }
    class SelfRegistering["Self-registering tools"] {
        Graphic_Data_Content_Transfer
        Graphic_Data_Site_Checker
        Graphic_Data_Site_Analytics
        Graphic_Data_GitHub_Updater
    }
    graphic_data_plugin_php --> Graphic_Data_Plugin : creates and runs
    Graphic_Data_Plugin *-- Graphic_Data_Loader
    Graphic_Data_Plugin ..> ContentTypes : creates, hooks via loader
    Graphic_Data_Plugin ..> SiteWide : creates, hooks via loader
    Graphic_Data_Plugin ..> SelfRegistering : creates
    Graphic_Data_Loader ..> WordPress : add_action / add_filter
```

{: .tip }
To find out what runs on a given WordPress hook, search `includes/admin.php` for the hook name. To find where a method is called from, search it for the method name: almost every class method that WordPress calls is wired up there.

A handful of standalone files are required straight from `graphic_data_plugin.php` and register their own hooks: `figure-shortlinks.php` and `modal-shortlinks.php` (the `/f/<ID>/` and `/m/<ID>/` short links), `admin-frontend-edit-link.php` (the edit links and preview menu on the public site) and `page-title-appearance.php`.

### Inside a content type class

Each content type class (`Graphic_Data_Scene`, `Graphic_Data_Modal`, `Graphic_Data_Figure` and so on) follows the same shape:

| Method pattern | Hook | Job |
|:--|:--|:--|
| `custom_content_type_*()` | `init` | `register_post_type()` with its capabilities and labels. |
| `create_*_fields()` | `admin_menu` | Describes the edit-screen fields as an array and hands it to `Exopite_Simple_Options_Framework`, which draws the meta box and saves the fields as post meta. With `$return_fields_only = true` it just returns the array, which the validator and Content Transfer reuse. |
| `change_*_columns()`, `custom_*_column()` | `manage_*_posts_columns` | The admin list table. |
| `*_filter_dropdowns()`, `*_filter_results()` | `restrict_manage_posts`, `pre_get_posts` | The list filters (remembered per user for 20 minutes). |
| `register_*_rest_fields()`, `filter_*_by_*()` | `rest_api_init`, `rest_*_query` | Adds the meta to the REST response and lets the front end query, for example, Figures by Modal and tab. |

`Graphic_Data_Figure` also handles the AJAX actions behind the data-file upload box (`custom_file_upload`, `custom_file_delete`, `proxy_external_image`) and figure duplication.

## Saving content

The edit screens are classic (non-block) WordPress screens. The fields come from the bundled **Exopite Simple Options** framework (`admin/exopite-simple-options/`), extended with Graphic Data's own field types such as the data-file upload box.

Validation happens *before* WordPress saves the fields. When the framework sets up its meta box hooks on a POST, it calls `Graphic_Data_Validation::master_validate()` for the submitted post type, and only attaches its `save` method to `save_post` if the checks pass. When a check fails, the messages are stored in a transient and shown as an admin notice by `Graphic_Data_Utility`.

No work is lost: `Graphic_Data_Refused_Save` keeps what was entered, for that person and that post, and the edit screen that opens next is drawn with it, once. What is stored stays as it was, the title included. A new post has no stored title yet, so it gets the one that was entered.

```mermaid
sequenceDiagram
    autonumber
    actor Editor
    participant JS as admin/js/admin-*.js
    participant WP as wp-admin/post.php
    participant Exo as Exopite_Simple_Options_Framework
    participant Val as Graphic_Data_Validation
    participant DB as Post meta
    Editor->>JS: Fill in fields
    JS->>JS: Show/hide fields, live checks, previews
    Editor->>WP: Publish / Update
    WP->>Exo: define_metabox_hooks()
    Exo->>Val: master_validate(post_type)
    Val->>Val: validate_scene() / validate_modal() / ...
    alt valid
        Exo->>WP: add_action('save_post', save)
        WP->>Exo: save_post
        Exo->>DB: update_post_meta() for each field
    else invalid
        Val->>WP: Keep what was entered and the stored title
        WP-->>Editor: Form with what was entered + admin notice
    end
```

Content Transfer reuses the same rules on imported posts through `Graphic_Data_Transfer_Validator`, which wraps `Graphic_Data_Validation`. If you change a validation rule, check both.

**Interactive figures** add a step in the browser. When an editor publishes one, the edit screen first generates the chart (Plotly JSON, or a small spec for tables and maps), and only then submits the form with it.

**Every published figure** has two standalone HTML files in `wp-content/data/figure_<ID>/`. Once a figure is saved, the server writes them from its saved fields, or removes them if the figure isn't published any more (`Graphic_Data_Figure_Html_Rebuild::sync()`, on `wp_after_insert_post`). The details are in [the interactive figure flow](#interactive-figures-end-to-end) below.

## The public site

### Templates

| Template | Shows |
|:--|:--|
| `index.php` | The front page: Instance tiles grouped by Instance Type. With only one Instance, `functions.php` redirects straight to its overview Scene. |
| `single-scene.php` | A Scene. It reads the Scene's meta and its published Modals in PHP, then writes everything the browser needs into a `<script type="application/json" id="graphic-data-scene-data">` block. |
| `page.php` | Ordinary pages (including Instance pages and blocks). |
| `single-about.php` | The About page (the plugin forces this template with `Graphic_Data_About::handle_about_template()`). |
| `header.php`, `footer.php`, `template-parts/navbar.php` | The header, navigation (Instance Scenes and pages) and footer, styled by the Customizer settings in `customizer.php`. |
| `search.php` | Search results. `functions.php` extends WordPress search to post meta. |

### JavaScript modules

The front end is plain JavaScript loaded as **ES modules** with `wp_register_script_module()`. The theme's `graphic_data_enqueue_scripts()` registers the plugin's rendering modules under `@graphic-data/...` names and enqueues them on every page except the front page. The modules import each other by those names, and WordPress writes the import map.

```mermaid
flowchart TD
    SCRIPT["theme: assets/js/script.js<br/><i>Scene page entry</i>"]
    SR["@graphic-data/scene-render<br/>includes/scenes/js/scene-render.js"]
    SS["@graphic-data/scene-shared<br/>includes/scenes/js/scene-shared.js"]
    MR["@graphic-data/modal-render<br/>includes/modals/js/modal-render.js"]
    FR["@graphic-data/figure-render<br/>includes/figures/js/figure-render.js"]
    PL["@graphic-data/plotly-timeseries-line"]
    PB["@graphic-data/plotly-bar"]
    TT["@graphic-data/tabulator-table"]
    PU["@graphic-data/plotly-utility"]
    REL["relative imports:<br/>leaflet-map.js, image-carousel.js,<br/>image-comparison.js, evaluation-period-trends.js,<br/>figure-info-bar.js, image-viewer.js,<br/>editor-text.js, figure-code.js"]
    LE["relative import:<br/>includes/figures/js/load-error.js"]

    SCRIPT --> SR
    SCRIPT --> SS
    SR --> SS
    SR --> MR
    SR --> LE
    MR --> LE
    FR --> LE
    MR --> FR
    MR --> SS
    SR --> REL
    MR --> REL
    FR --> PL
    FR --> PB
    FR --> TT
    FR --> PU
    FR --> SS
    FR --> REL
    PL --> PU
    PB --> PU
    PL --> REL
    PB --> REL
    REL --> PU
    REL --> LE
    TT --> LE
```

An arrow from or to the box of relative imports goes for at least one of its files. `scene-render` and `modal-render` use `editor-text.js`, the chart modules use `evaluation-period-trends.js`, which uses `plotly-utility`, and maps and carousels use `load-error.js`. Small helpers are left out, such as `modal-history.js`, `tab-order.js`, `modal-topic-picker.js` and `figure-cleanup.js`, which scenes and modals import by relative path.

The same modules are used in three places, which is why changes to them need care:

- **The theme** loads them as script modules on public pages.
- **The admin** (`Graphic_Data_Admin::enqueue_scripts()`) registers the same names so the Scene, Modal and Figure previews on the edit screens draw exactly what visitors will see.
- **The editor blocks** use them in two ways. The Figure block, and the modal that opens from a Scene block, bundle the figure modules with webpack (`webpack.config.js` aliases the `@graphic-data/...` names to the files), so a change only reaches them after you rebuild the blocks. The Scene and Modal blocks load the modules from the plugin in an iframe.

**If something doesn't load,** `createLoadError()` in `load-error.js` makes the message that takes its place, such as "The chart could not be loaded.", with a **Try again** button if it is given a function that loads it again. Screen readers announce it. Use it for anything new that visitors wait for, and log the error itself to the console. The modules of tables, maps and carousels use it too. Standalone pages load those by URL, so `load-error.js` must not import anything.

**Addresses of this site** come from `site-urls.js`, which most of these scripts import by relative path; the diagram leaves it out. WordPress can be in a subfolder, so a script must never write `/wp-json/` or `/wp-content/` itself. See [Addresses of requests and files]({{ '/developers/interactive-figures/' | relative_url }}#addresses).

### Showing a Scene

```mermaid
sequenceDiagram
    autonumber
    actor Visitor
    participant TPL as single-scene.php
    participant SC as script.js
    participant SR as scene-render.js
    participant MR as modal-render.js
    participant FR as figure-render.js
    participant API as REST API
    participant DATA as wp-content/data
    Visitor->>TPL: GET /instance-slug/scene-slug/
    TPL-->>Visitor: HTML + scene-data JSON
    SC->>SR: init()
    SR->>SR: loadSVG(), match icons to Modals,<br/>build table of contents / mobile tiles
    Visitor->>SR: Click an icon
    SR->>MR: renderModal()
    MR->>API: GET /wp/v2/modal/ID
    MR->>API: GET /wp/v2/figure?figure_modal=ID<br/>(all tabs at once)
    MR->>FR: renderTabInfo(), renderInteractivePlots()
    FR->>FR: replay saved Plotly JSON,<br/>or build table / map / carousel
    FR->>DATA: fetch data file (tables, maps)
    FR-->>Visitor: Figure in the Modal tab
```

Scene URLs (`/<instance-slug>/<scene-slug>/`) come from rewrite rules added by `Graphic_Data_Scene::add_scene_rewrite_rules()` and `remove_scene_slug()`. Pages assigned to an Instance get the same prefix from `Graphic_Data_Page_Options`. The hash in the URL (`#modal-title/tab`) opens a Modal and tab directly, handled by `handleHashNavigation()` in `scene-shared.js`.

Draft content is kept out of the public REST API by two functions in `graphic_data_plugin.php`. `graphic_data_rest_exclude_drafts()` drops Scenes, Modals, Figures and the About post whose Graphic Data status is Draft from list requests. `graphic_data_rest_protect_draft()` returns a 404 for a single draft item unless the user can edit it.

## Interactive figures end to end

Interactive figures are the most involved part of the code. The key idea: **the chart is built once, in the editor's browser, and saved**. Visitors' browsers replay the saved result; they never rebuild it from the data.

```mermaid
flowchart TD
    subgraph Edit["Figure edit screen (admin)"]
        U["Upload box<br/>admin/exopite.../fields/upload.php"] -- "AJAX custom_file_upload" --> D[("wp-content/data/figure_ID/<br/>source CSV/JSON/GeoJSON")]
        FU["file-upload.js<br/>loads data, builds settings controls"] --> ARGS["figure_interactive_arguments<br/>(settings JSON)"]
        PREV["admin-preview-buttons.js<br/>Preview / Publish"] --> PROD["Producers:<br/>plotly-bar.js · plotly-timeseries-line.js<br/>tabulator-table.js · leaflet-map.js<br/>image-carousel.js · image-comparison.js"]
        ARGS --> PROD
        D --> PROD
        PROD --> REND["figure_interactive_args_rendered<br/>(Plotly JSON or spec)"]
    end
    REND -- "saved with the figure" --> HTML["Graphic_Data_Figure_Page (server)"]
    HTML --> HF[("figure-ID.html<br/>figure-ID_figure_only.html")]
    subgraph Show["Display"]
        FR["figure-render.js<br/>renderInteractivePlots()"]
        IFR["Standalone page / iframe embed"]
    end
    REND -- "post meta via REST" --> FR
    D -- "tables and maps read rows at display time" --> FR
    HF --> IFR
```

- **Settings** (`figure_interactive_arguments`) are the editor's choices: graph type, columns, colours, axes, Evaluation Period and so on.
- **Rendered output** (`figure_interactive_args_rendered`) is the Plotly `{ data, layout, config }` object, or for tables and maps a small spec. Tables and maps read their rows and features from the data file when they are displayed.
- **Standalone HTML** is written by the server after each save, for share links and iframe embeds (`admin/class-figure-page.php`). It has no WordPress dependency: its styles (`includes/figures/page/page.css`) and script (`includes/figures/page/src/index.js`) are copied into each page. Changing how figures look means running `npm run build:figure-page` and then writing the pages again (re-publish, or use **Rebuild** on the Content Transfer page).

For the step-by-step version with function names, and what to build after a change, see [Interactive figures]({{ '/developers/interactive-figures/' | relative_url }}).

{: .warning }
Standalone pages are on the site's own address, so a script in one could do whatever the person viewing it may do. Never let a browser send one. What people enter goes into the page as escaped text, as captions cleaned with `wp_kses_post()`, or as JSON that the page's script reads. Only a Code figure runs code, which only administrators can enter.

## Editor blocks

The four blocks in `blocks/` are built with `@wordpress/scripts` (`npm run build:insert-figure` and so on, from the plugin folder). Each has the usual `block.json`, `edit.js` (the editor UI, with the shared `PostPicker` from `blocks/shared/`), `render.php` (server output: a placeholder with the chosen post ID) and `view.js` (front-end script).

```mermaid
flowchart LR
    subgraph Blocks
        BF["insert-figure"]
        BM["insert-modal"]
        BS["insert-scene"]
        BI["insert-instance"]
    end
    BF -- "GET /graphic-data/v1/figure/ID" --> R1["graphic_data_get_figure_block_meta()"]
    BF --> FR["figure-render.js (bundled)"]
    BM --> MR["modal-render.js (in an iframe)"]
    BS --> SR["scene-render.js (in an iframe)"]
    BS --> RM["root-modal.js, for its modals<br/>+ figure-render.js (bundled)"]
    BI --> IR["render.php: Instance tiles"]
```

## Users and permissions

`Graphic_Data_Custom_Capabilities` (`admin/class-new-capabilities.php`) gives each role capabilities on the custom post types (`edit_scenes`, `publish_figures` and so on). It also stores the **Instance Assignments** on each user's profile, and uses them in `restrict_listing()` and `restrict_editing()` so that Authors and Editors only see and edit content in their own Instances. Admin tools check `manage_options` (administrators) or `edit_others_posts` (editors) before doing anything.

## Admin tools

Each tool is a self-contained class with its own admin page, AJAX handlers and JavaScript file.

| Tool | Class | JavaScript |
|:--|:--|:--|
| Settings | `Graphic_Data_Settings_Page` (option `graphic_data_settings`) | `tutorial-figures.js` |
| Content Transfer | `Graphic_Data_Content_Transfer` and the `Graphic_Data_Transfer_*` classes | `content-transfer.js`, `figure-html-build.js` |
| Figure Reports | `Graphic_Data_Export_Figures` | `admin-export-figures.js` |
| Site Checker | `Graphic_Data_Site_Checker` | `site-checker.js`, and `site-checker-downloads.js` for the CSV and PDF files |
| Site Analytics | `Graphic_Data_Site_Analytics`, `Graphic_Data_Analytics_Client` | `site-analytics.js` |
| Create SVG | `Graphic_Data_Create_SVG`, `Graphic_Data_SVG_Validator` | `admin-create-svg.js` |
| Tutorial content | `Graphic_Data_Tutorial_Content` (called from Settings and the Playground blueprint) | `tutorial-figures.js` |
| Updates | `Graphic_Data_GitHub_Updater` (plugin and theme update from GitHub releases) | |

### Content Transfer

Content Transfer is the largest of the tools. The schema class is the single source of truth for which post types, meta keys and references travel in a package.

```mermaid
classDiagram
    direction TB
    class Graphic_Data_Content_Transfer {
        page, permissions
        AJAX + admin-post handlers
    }
    class Graphic_Data_Transfer_Schema {
        get_meta_keys()
        get_post_references()
        get_required_references()
        get_upgrades()
    }
    class Graphic_Data_Transfer_Exporter {
        build()
        write_zip()
    }
    class Graphic_Data_Transfer_Tsv_Exporter {
        spreadsheet export
    }
    class Graphic_Data_Transfer_Tsv {
        is_bulk_zip()
        TSV zip to package
        write_template()
    }
    class Graphic_Data_Transfer_Importer {
        chunked upload, check()
        make_plan(), run_step()
        undo()
    }
    class Graphic_Data_Transfer_Validator {
        validate package posts
        check_urls()
    }
    class Graphic_Data_Validation
    class Graphic_Data_Figure_Html_Rebuild {
        enqueue()
        queue of figures needing HTML
    }
    Graphic_Data_Content_Transfer --> Graphic_Data_Transfer_Exporter
    Graphic_Data_Content_Transfer --> Graphic_Data_Transfer_Tsv_Exporter
    Graphic_Data_Content_Transfer --> Graphic_Data_Transfer_Importer
    Graphic_Data_Content_Transfer --> Graphic_Data_Figure_Html_Rebuild
    Graphic_Data_Transfer_Tsv_Exporter --> Graphic_Data_Transfer_Exporter : wraps
    Graphic_Data_Transfer_Importer --> Graphic_Data_Transfer_Tsv : converts bulk zips
    Graphic_Data_Transfer_Importer --> Graphic_Data_Transfer_Validator
    Graphic_Data_Transfer_Validator --> Graphic_Data_Validation : reuses rules
    Graphic_Data_Transfer_Importer --> Graphic_Data_Figure_Html_Rebuild : queues figures
    Graphic_Data_Transfer_Exporter ..> Graphic_Data_Transfer_Schema
    Graphic_Data_Transfer_Importer ..> Graphic_Data_Transfer_Schema
    Graphic_Data_Transfer_Tsv ..> Graphic_Data_Transfer_Schema
```

After an import, the Content Transfer page does in the browser what the Figure edit screen would have done: it renders bulk-imported interactive figures from their settings. It then asks the server to write each figure's standalone HTML. The spreadsheet format is described in the `README.tsv` that comes with every spreadsheet export and template.

For each step with its functions, the rules of an import, and a checklist for changing fields, see [Content Transfer]({{ '/developers/content-transfer/' | relative_url }}).

{: .important }
When you add, rename or remove a field on any content type, add the meta key to `Graphic_Data_Transfer_Schema::get_meta_keys()`. Fields that aren't listed there are silently left out of exports.

## Where to make common changes

| I want to… | Start in |
|:--|:--|
| Add a field to a content type | `create_*_fields()` in `includes/admin-<type>.php`; validation in `admin/class-validation.php`; the transfer allowlist in `admin/class-transfer-schema.php`; the REST field in `register_*_rest_fields()` if the front end needs it. |
| Change how a Scene behaves | `includes/scenes/js/scene-render.js` and `scene-shared.js`; the data it starts from is built in `themes/graphic_data_theme/single-scene.php`. |
| Change how Modals look or load | `includes/modals/js/modal-render.js`. |
| Change a chart type | The producer in `includes/figures/js/interactive/`, which also makes its settings controls; then rebuild the `insert-figure` and `insert-scene` blocks. Existing charts change when they are [redrawn]({{ '/developers/content-transfer/' | relative_url }}#redrawing-charts). |
| Add a figure type | `figure-render.js` dispatch, the producer and settings modules, the figure's own page (`class-figure-page.php` and `includes/figures/page/src/index.js`), and for bulk import `Graphic_Data_Transfer_Tsv::GRAPH_TYPES` and `renderSavedFigure()` in `admin/js/figure-html-build.js`. |
| Change the header, footer or colours | `themes/graphic_data_theme/customizer.php`, `header.php`, `footer.php`. |
| Add a site-wide setting | `includes/admin-settings-page.php`. |
| Change who can do what | `admin/class-new-capabilities.php`. |

## Checking your work

- **Lint and type checks:** `npm run lint:all` from the repository root. The *Code Quality* GitHub Action runs the same checks (plus PHP CodeSniffer and PHPStan) on pull requests that change the plugin or theme. [GitHub Actions]({{ '/developers/github-actions/' | relative_url }}) describes everything that runs there.
- **Unit tests:** the Node tests under `tests/` (for example `node tests/bar-order/bar-order.test.cjs`) and `php tests/content-transfer/schema-upgrade.test.php`.
- **End-to-end tests:** `tests/e2e/` runs Playwright against WordPress Playground with the tutorial content. Any uncaught JavaScript error fails a test. See its `README.md` for setup.
- **By hand:** the tutorial content covers every figure type. Create it from **Graphic Data → Settings → Tutorial**, or start a Playground with `blueprint.json`.

Next: [set up a development environment]({{ '/development/development.html' | relative_url }}), or browse the [PHP reference]({{ '/function_documentation.html' | relative_url }}) and the [JavaScript reference]({{ '/js_reference.html' | relative_url }}).

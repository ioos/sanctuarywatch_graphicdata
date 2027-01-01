# Content Transfer (bulk export / import) flow

Admin page **Graphic Data → Content Transfer** (submenu of `graphic-data-search`, slug `graphic-data-content-transfer`).
It moves Graphic Data content between sites (or back into the same site) in one of two formats:
- **Package**: a zip containing `manifest.json`, `content.json`, `media/` and `data/`. This is the full-fidelity format.
- **Bulk import / Spreadsheets**: a zip of TSV files that people can edit in a spreadsheet. On upload it is **converted into a package** and then imported by the same importer.

Do not confuse this with **Figure Reports** (`admin/class-export-figures.php`, `admin/js/admin-export-figures.js`), which turns figures into documents and slides.

Paths below are relative to `plugins/graphic_data_plugin/`.

## Files
| File | Role |
|---|---|
| `admin/class-content-transfer.php` | `Graphic_Data_Content_Transfer`: page render, permissions, every AJAX / admin-post handler. Instantiated from `includes/admin.php`. |
| `admin/class-transfer-schema.php` | `Graphic_Data_Transfer_Schema`: **the single source of truth** for post types, the meta-key allowlist, references, publication keys, data-file keys and schema upgrades. |
| `admin/class-transfer-exporter.php` | `Graphic_Data_Transfer_Exporter`: collects the selection and its dependencies, then writes the package zip. |
| `admin/class-transfer-tsv-exporter.php` | `Graphic_Data_Transfer_Tsv_Exporter`: writes what the exporter collected as a bulk-import TSV zip. |
| `admin/class-transfer-tsv.php` | `Graphic_Data_Transfer_Tsv`: bulk-import TSV zip → package conversion, the template / README generator and `csv_to_json()`. |
| `admin/class-transfer-importer.php` | `Graphic_Data_Transfer_Importer`: chunked upload, validation, dry-run plan, link choices, stepped import, batches, undo. |
| `admin/class-transfer-validator.php` | `Graphic_Data_Transfer_Validator`: the edit-screen save checks, applied to package posts, plus `check_urls()`. |
| `admin/class-figure-html-rebuild.php` | `Graphic_Data_Figure_Html_Rebuild`: writes and removes figures' standalone HTML, and keeps the queue of figures that need it (and a saved render) after an import. |
| `admin/class-figure-page.php` | `Graphic_Data_Figure_Page`: makes the HTML of a figure's standalone pages from its saved fields. |
| `admin/js/content-transfer.js` | Page UI: the export form and preview, chunked upload, link / existing-item choosers, import progress, undo, HTML rebuild and `renderSavedFigure()`. |
| `admin/js/figure-html-build.js` | ES module `@graphic-data/figure-html-build`: `renderSavedFigure()` and `buildFigureHtml()`, also used for the tutorial's figures on the settings page. |

## Permissions
- `CAPABILITY = edit_others_posts` (Editors) can open the page. Editors can only export and import a **single Figure** (`scope=single`, job `figure_only`) and undo their own figure imports (`can_undo()`).
- `FULL_CAPABILITY = manage_options` (Admins) unlocks whole-Instance export, selected-items export, spreadsheets (TSV) export, bulk import and rebuilding all HTML.
- Every request uses the nonce action `graphic_data_content_transfer`.

## Schema (`class-transfer-schema.php`)
- Post types, in creation order: `instance, scene, modal, figure, about` (plus `page` when pages are included).
- Exportable statuses: `publish, draft, pending, private, future` (never trash or auto-draft).
- `get_meta_keys($type)` is an **explicit allowlist**, so stray postmeta such as `_wpnonce` never travels. Numbered Exopite fieldsets are listed one key at a time (`scene_info1..6` and so on). **When you add, rename or remove a field elsewhere in the plugin, update it here.**
- `get_post_references()` lists meta keys that hold post IDs: `scene_location→instance`, `modal_scene→scene`, `figure_modal→modal`, `icon_scene_out`, `icon_page_out`, `instance_overview_scene`, and the page meta that names its instance.
- `get_required_references()` lists the parents a post needs: a Scene needs its Instance; a Modal needs its Instance and Scene; a Figure needs its Instance, Scene and Modal. A post that is missing one is **held**.
- `get_block_references()` lists block attributes that hold IDs (`figureId`, `modalId`, `sceneId`, `instancePostId` on the insert-* blocks). They are remapped inside `post_content`.
- `get_data_path_keys()` returns `uploaded_path_csv/json/geojson`, which are absolute server paths rebuilt on import.
- `get_rebuilt_keys()` returns `figure_iframe_code`, `uploaded_path_html` and `uploaded_html_file`. These are **never exported**; the target site regenerates them.
- Publication meta: `instance_status`, `scene_published`, `modal_published`, `figure_published`, `about_published`. A "held" post keeps WP status `publish` but has its Graphic Data status set to Draft.
- `SCHEMA_VERSION` (currently 1) versions the package format. Bump it only when you change the structure or meaning of fields (adding a field needs no bump), and add an upgrade step in `get_upgrades()`. **Never edit or remove a released step.**
- Hidden meta: `_graphic_data_transfer_source` holds the source site and ID, used to find earlier imports. `_graphic_data_transfer_batch` holds the import batch ID, used for undo.

## 1. Export
1. JS `runPreview()` → AJAX `graphic_data_transfer_preview` → `ajax_preview()`. It shows the summary, including references that will need relinking and, for TSV, what spreadsheets can't carry.
2. Download: an ordinary form POST → `admin-post.php?action=graphic_data_transfer_export` → `handle_export()` streams the zip.
3. `get_selection_from_request()` reads the `scope`:
   - `instances` (admin): `instance_ids[]`, `include_pages`, `include_about`.
   - `selected` (admin): any `post_ids[]` of scene, modal or figure. In the tree UI, ticking a parent ticks its children.
   - `single`: one figure, `item_id_figure`.
4. `Graphic_Data_Transfer_Exporter::build()` collects the selected posts, their referenced terms, references in both meta and blocks, media (attachments, plus plain files under uploads found by URL) and figure data files.
5. `write_zip()` writes the package:
   - `manifest.json`: format `graphic-data-content-transfer`, schema and plugin versions, source site, counts and checksums.
   - `content.json`: terms, posts (core fields plus allowlisted meta, **source IDs kept as-is**), references, and the media and data indexes.
   - `media/<id>/<file>` for attachments, `media/files/<path>` for other files under uploads, and `data/figure_<id>/…` for source CSV / JSON / GeoJSON.
   - **Generated figure HTML is not packaged.**
6. Spreadsheets option: `Graphic_Data_Transfer_Tsv_Exporter` wraps the same exporter and writes one TSV per type, plus `README.tsv`, `media/` and `data/`. Every row gets an `existing_id` (`<ID>@<site>`) and a `ref` (`<type>-<sourceID>`). Links become `ref:<ref>` (another exported row) or `slug:<slug>`. Text cells have their backslashes doubled. Pages, About and images embedded in rich text are left out, and Interactive figures are rebuilt from their settings on import.
7. Blank template: `admin-post.php?action=graphic_data_transfer_tsv_template` → `Graphic_Data_Transfer_Tsv::write_template()`.

## 2. Import (`Graphic_Data_Transfer_Importer`)
A **job** spans many requests. Its state lives in the option `graphic_data_transfer_job_<token>` and its files in a private work folder `graphic-data-transfer/`. Jobs expire after one day, and each step has a time budget of about 10 seconds.
1. **Chunked upload**: AJAX `graphic_data_transfer_import_upload` → `ajax_import_upload()`. A chunk at offset 0 calls `create_job()`, and each chunk is passed to `append_chunk()`.
2. **Check** (after the last chunk): `check()` → `convert_bulk_import()`. If `Graphic_Data_Transfer_Tsv::is_bulk_zip()`, it converts the upload into a package in place (admins only). Then `open()` validates the format, schema version and checksums and runs the upgrades. `make_plan()` / `describe_plan()` produce the dry-run plan, which goes back to the JS. TSV problems come back together as `errors[]` (up to 200).
3. **User choices** (JS `linkChooser()` / `existingChooser()`):
   - What each reference to content *outside* the package points at on this site. The options come from `get_link_targets()` / `suggest_link()`. The suggested target is the same ID when the import is into the same site, otherwise an earlier import (source meta), otherwise a post of the same type with the same slug.
   - Which Modal tab each Figure goes in (`get_tab_targets()`).
   - **Update vs copy** for posts that match existing content.
   - Meanwhile `graphic_data_transfer_import_links` → `Graphic_Data_Transfer_Validator::check_urls()` checks that URLs can be reached, in the background.
4. **Run**: AJAX `graphic_data_transfer_import_run` → `run_step()`. The first call sends `choices` JSON and starts the batch (`start_batch()`). Steps:
   - `media` (repeated): `import_media_step()` sideloads a few files per request, reusing existing media where it can.
   - `content` (a single step), `import_content()`:
     - `import_terms()`: Instance Types are reused by slug, and optionally updated.
     - `create_post()` for every post, in schema order, to build `id_map`.
     - `import_data_files()` writes `wp-content/data/figure_<newID>/…`.
     - `finish_post()` for each post: writes meta, remaps meta and block references, runs `rewrite_figure_id()` / `rewrite_urls()` (source URLs → new media URLs), validates, and holds or describes problems.
     - Imported figures are queued with `Graphic_Data_Figure_Html_Rebuild::enqueue()`.
   - Any `Throwable` triggers an automatic `undo()` of the batch.
5. **Import rules**:
   - Posts are created new and owned by the importing user unless the user chose *update*.
   - A matched post that isn't updated is imported as a **copy** and held as Draft. Unique meta (`instance_slug`) gets a `-2` suffix.
   - An update changes only the fields in the package; it leaves the author, the date and the data files it used alone. A backup is written to `graphic_data_transfer_backup_*` and a revision is saved.
   - The **About** post is overwritten rather than copied, after a backup.
   - The validator checks every post the way its edit screen would. A new post that fails is held; an update that fails is not applied.
   - A reference left empty is cleared (a block ID becomes 0). A missing required parent means the post is held and reported.
6. **Undo**: AJAX `graphic_data_transfer_import_undo` → `Graphic_Data_Transfer_Importer::undo($batch_id)`. It deletes posts, attachments and terms tagged with the batch and restores the backups of updated posts and About. The history lives in the option `graphic_data_transfer_batches` (last 20).
7. **Cancel**: `graphic_data_transfer_import_cancel` deletes the job and its work folder.

## 3. Bulk import TSV format (`Graphic_Data_Transfer_Tsv`)
- Files, read in this order: `instance_types.tsv`, `instances.tsv`, `scenes.tsv`, `modals.tsv`, `figures.tsv`, plus `media/` and `data/`. `README.tsv` is reference only. The TSVs may sit inside a subfolder of the zip (`find_base()`).
- **Columns are generated** from each type's Exopite field definitions (`create_*_fields()` in `includes/admin-{instance,scene,modal,figure}.php`), intersected with `Schema::get_meta_keys()`. Values are sanitized as the edit screen would sanitize them, blank cells take the field's default, and select options are checked.
- Rows get source IDs starting at `ID_OFFSET = 1000000000`, so they can't collide with real IDs. The source site is `bulk-import:<zip hash>`, so re-importing the same zip is detected as copies.
- **Matching existing content**: `existing_id` (`ID`, or `ID@site`, which is ignored on other sites) takes priority; otherwise the row matches by slug. If it matches and the user picks update, columns that are missing from the file keep their stored values, and a blank `figure_upload_file` keeps the existing data.
- **Reference cells**: `ref:<ref>` (a row in this zip), `id:<ID>` or `slug:<slug>` (existing content). References to existing content become the suggested link choices.
- **Image cells**: `media/<file>`, an `https://` URL (downloaded) or `attachment:<ID>`. Until import, the converted package uses the placeholder `https://graphic-data-bulk-import.invalid/media/`.
- **`figure_upload_file`**: `data/<file>`. A CSV is converted with `csv_to_json()`, which mirrors the browser's CSV → JSON conversion; JSON and GeoJSON are used as-is.
- **`figure_interactive_arguments`**: the settings JSON, copied with the **"Copy settings for bulk import"** button on the Figure edit screen (`includes/figures/js/interactive/file-upload.js`). `parse_settings()` checks it against the data columns, and settings that can't be used mean the figure is imported as Draft.
- Supported graph types (`GRAPH_TYPES`): Plotly bar, Plotly line (time series), Tabulator table, Leaflet map, Image Carousel and Image Comparison Slider. The last two have no data file.
- `figure_interactive_args_rendered` is **never imported** (`SKIPPED_FIELDS`). Bulk-imported Interactive figures get the meta `_graphic_data_render_pending` instead.

## 4. After import: saved figure and standalone HTML
The server writes the HTML. The queue is worked through in the browser because a bulk-imported Interactive figure's saved JSON can only be built there:
1. `Graphic_Data_Figure_Html_Rebuild` keeps a queue in the option `graphic_data_figure_html_queue`. Only figures whose `figure_published` is Published get HTML, and Interactive figures only once they have saved JSON (`is_buildable()`).
2. JS `buildFigureHtml()` handles each figure in turn: AJAX `graphic_data_transfer_html_build` (`ajax_html_build()`) has the server write both files with `build()`, or answers with the figure's settings if its saved JSON is still to be built.
   - In that case (`needs_render()`, a bulk import), `renderSavedFigure()` builds the saved JSON from the settings using the edit screen's own code: `producePlotlyBarFigure` / `producePlotlyLineFigure` in an off-screen div, `buildTabulatorSpecForFigure`, `buildLeafletMapSpecForFigure`, or the carousel / comparison specs. The result is saved with AJAX `graphic_data_transfer_render_save` → `save_render()`, which writes `figure_interactive_args_rendered` and clears the pending flag.
   - Then `html_build` is asked again. It writes `figure-<ID>.html` and `figure-<ID>_figure_only.html` in `wp-content/data/figure_<ID>/` and sets `figure_iframe_code`. No request accepts HTML.
3. The "Standalone figure HTML" panel (`setUpRebuild()`, `graphic_data_transfer_html_list`) lets admins rebuild every figure, or one Instance's figures, for example after a domain change.
4. **Redraw charts** (administrators only): the panel's checkbox "Also redraw line and bar charts from their settings" adds `redraw=1` to both requests. It is for updates that correct how charts are drawn, as a chart otherwise keeps the JSON it was saved with.
   - For a figure that `is_chart()` (`CHART_TYPES`: bar and line), `ajax_html_build()` answers with the settings and `redraw: true`. `renderSavedFigure()` draws it, and `save_render( $id, $json, true )` replaces the saved JSON after putting the old one in a revision.
   - Nothing is marked as pending. A chart that can't be redrawn keeps its saved JSON, its HTML is still written, and it is listed in `notRedrawn`. An interrupted run starts from the beginning.
   - `is_redraw_request()` ignores the parameter for Editors. "Build now" (the queue) never redraws.
   - Tests: `tests/e2e/specs/tools/rebuild.spec.ts`.

## Checklist when changing figure or content fields
- Add the meta key to `Graphic_Data_Transfer_Schema::get_meta_keys()`. If it holds a post ID, also add it to `get_post_references()` (and `get_required_references()` if it's a required parent).
- If an edit-screen validation rule changes, mirror it in `Graphic_Data_Transfer_Validator`.
- TSV columns follow the Exopite field definitions automatically, but check the help text and defaults in `README.tsv` (`get_column_help()`).
- If a new Interactive graph type should be bulk-importable, add it to `Tsv::GRAPH_TYPES`, to `renderSavedFigure()` in `content-transfer.js`, and to the figure's own page (`MODULES` in `class-figure-page.php` and `includes/figures/page/src/index.js`).
- Only bump `SCHEMA_VERSION` (and add an upgrade step) when an existing field's structure or meaning changes.

Related: @.claude/docs/interactive-figures-flow.md (how the edit screen produces `figure_interactive_args_rendered` and the standalone HTML).

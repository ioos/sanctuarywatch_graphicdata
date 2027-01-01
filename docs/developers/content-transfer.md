---
title: Content Transfer
parent: Developers
nav_order: 1.2
permalink: /developers/content-transfer/
---

# Content Transfer, step by step
{: .no_toc }

How **Graphic Data → Content Transfer** exports content, imports it and undoes an import, with the classes and functions that do each step. To use the tool, see its [guide]({{ '/content-transfer/' | relative_url }}). For a diagram of its classes, see [How the code works]({{ '/developers/architecture/' | relative_url }}#content-transfer).
{: .fs-5 .fw-300 }

<details open markdown="block">
  <summary>On this page</summary>
  {: .text-delta }
1. TOC
{:toc}
</details>

File paths are relative to `plugins/graphic_data_plugin/`.

## In short

The tool moves content between sites, or back into the same site, in one of two formats:

- **Package:** a zip file with `manifest.json`, `content.json`, `media/` and `data/`. It carries everything that can be transferred.
- **Spreadsheets:** a zip file of TSV files that people can edit. When uploaded, it is **converted into a package** first, and then imported by the same code. The code calls this a *bulk import*.

Don't confuse it with **Figure Reports** (`admin/class-export-figures.php`), which makes documents and slides from figures.

## The files
{: #files }

| File | Does |
|:--|:--|
| `admin/class-content-transfer.php` | `Graphic_Data_Content_Transfer`: the page, permissions, and every request from the browser. |
| `admin/class-transfer-schema.php` | `Graphic_Data_Transfer_Schema`: the one place that says which content types, fields, links and files are transferred, and how older packages are upgraded. |
| `admin/class-transfer-exporter.php` | `Graphic_Data_Transfer_Exporter`: collects the chosen content and writes the package. |
| `admin/class-transfer-tsv-exporter.php` | `Graphic_Data_Transfer_Tsv_Exporter`: writes the same content as spreadsheets. |
| `admin/class-transfer-tsv.php` | `Graphic_Data_Transfer_Tsv`: converts uploaded spreadsheets into a package, and makes the template and its `README.tsv`. |
| `admin/class-transfer-importer.php` | `Graphic_Data_Transfer_Importer`: upload, checks, the plan, the import itself, and undo. |
| `admin/class-transfer-validator.php` | `Graphic_Data_Transfer_Validator`: checks imported content as the edit screens do, and whether web addresses can be reached. |
| `admin/class-figure-html-rebuild.php` | `Graphic_Data_Figure_Html_Rebuild`: writes and removes the figures' own pages, and keeps the list of figures that still need them. |
| `admin/class-figure-page.php` | `Graphic_Data_Figure_Page`: makes the HTML of those pages. |
| `admin/js/content-transfer.js` | The page's script: forms, upload, choices, progress, undo and rebuild. |
| `admin/js/figure-html-build.js` | `renderSavedFigure()` and `buildFigureHtml()`, which finish figures in the browser. The Settings page uses them too, for the tutorial's figures. |

## Who can do what
{: #permissions }

| | Editors (`edit_others_posts`) | Administrators (`manage_options`) |
|:--|:--|:--|
| Export and import | One Figure at a time, as a package | Whole Instances, or chosen Scenes, Modals and Figures |
| Spreadsheets | No | Yes |
| Undo an import | Only their own imports of a Figure | Every import |
| Write figures' own pages | Only of imported figures that wait for it | Of every figure, and redraw charts |

Every request must carry a nonce for `graphic_data_content_transfer`. People also need permission to edit the items themselves.

## What is transferred
{: #schema }

`class-transfer-schema.php` decides this.

- **Content types,** in the order in which they are created: `instance`, `scene`, `modal`, `figure`, `about`, and then `page`, if pages are included. Posts in the Trash are never exported.
- **Fields:** `get_meta_keys()` is a list of what is allowed. A field that isn't on it is silently left out. Numbered fields are listed one by one, such as `scene_info1` to `scene_info6`.
- **Links to other posts:** `get_post_references()` lists the fields that hold the ID of another post, and `get_block_references()` the block attributes that do. Both get the new IDs on import.
- **Parents that an item needs:** `get_required_references()`. A Scene needs its Instance; a Modal its Instance and Scene; a Figure its Instance, Scene and Modal.
- **Paths of data files:** `get_data_path_keys()`. They are paths on the server, so they are made again on import.
- **Never exported:** the address and location of a figure's own page (`get_rebuilt_keys()`). The other site makes its own.

**Holding an item back.** A new item that isn't ready for visitors is *held*: its WordPress status is `publish`, as for all Graphic Data content, but its Graphic Data status is set to Draft. Pages use WordPress's own draft status.

**Versions of the format.** `SCHEMA_VERSION` is the version of the package format. Raise it only when the structure or the meaning of a field changes, and then add a step to `get_upgrades()`. A new field needs no new version. Never change or remove a step that has been released, as packages of that version may still be around.

**Hidden fields.** `_graphic_data_transfer_source` remembers the site and ID that an item came from, to recognize it in a later import. `_graphic_data_transfer_batch` remembers the import that created it, for undo.

## Exporting
{: #export }

1. **Preview export** sends the form to `ajax_preview()`. The answer lists what the export will hold, which links point outside it, and, for spreadsheets, what they can't carry.
2. The download is an ordinary form sent to `admin-post.php`, handled by `handle_export()`.
3. `get_selection_from_request()` reads what was chosen: `instances` (with or without pages and the About content), `selected` items, or a `single` figure. In the list of items, ticking one also ticks everything beneath it.
4. `Graphic_Data_Transfer_Exporter::build()` collects the posts, the Instance Types of whole Instances, links, media and data files. Media are items in the Media Library, and other files in the uploads folder that the content uses.
5. `write_zip()` writes the package:

   | In the zip | Holds |
   |:--|:--|
   | `manifest.json` | Format, versions, the site it came from, counts, and a checksum of every file |
   | `content.json` | Instance Types, posts with their original IDs, links, and lists of the media and data files |
   | `media/<ID>/` | Items from the Media Library |
   | `media/files/` | Other files from the uploads folder |
   | `data/figure_<ID>/` | The figures' CSV, JSON and GeoJSON files |

For **spreadsheets**, `Graphic_Data_Transfer_Tsv_Exporter` takes what the exporter collected and writes one TSV file for each type, with `README.tsv`, `media/` and `data/`. Pages, the About content, and images within formatted text are left out. So are the saved figures of Interactive figures, which are made again from their settings on import.

## Importing
{: #import }

An import is a *job* that runs over several requests, so that large packages don't run into limits of the server. Its state is in the option `graphic_data_transfer_job_<token>`, and its files are in a work folder in uploads. Jobs older than a day are removed when the next one starts.

1. **Upload.** The browser sends the file in parts to `ajax_import_upload()`. The first part starts the job with `create_job()`, and each is added with `append_chunk()`.
2. **Check.** After the last part, `check()` does three things:
   - `convert_bulk_import()` turns spreadsheets into a package. Problems in them are returned together, up to 200, and stop the import.
   - `open()` checks the format and the checksums, and upgrades older packages. A package from a newer version is imported with a warning about fields that this version doesn't know.
   - `make_plan()` and `describe_plan()` work out what would happen, without changing anything.
3. **Choices.** The page shows the plan and asks:
   - what each link to content *outside* the package should point to. `suggest_link()` suggests the same post if the package came from this site, otherwise an earlier import of it, otherwise a post of the same type with the same slug.
   - which tab a Figure goes in, if its Modal is outside the package (`get_tab_targets()`).
   - whether to **update** content that already exists here, or to import a **copy**.

   Meanwhile, `check_links()` checks in the background whether web addresses can be reached.
4. **Run.** `run_step()` is called until the import is done. The first call sends the choices.
   - **Media:** `import_media_step()` adds files for about 10 seconds per request. Files that are already on the site are used again.
   - **Content:** `import_content()` does the rest in one request. It adds the Instance Types, creates every post so that links have something to point to, and copies the data files. Then `finish_post()` writes each post's fields, with the new IDs and addresses.

   If anything fails, `undo()` removes everything the import did.

### The rules
{: #import-rules }

- **New posts** belong to the person who imports them.
- **A copy** of something that exists is held. Its `instance_slug`, which must be unique, gets a number at the end.
- **An update** only changes the fields in the package, and leaves the author and date alone. The post is backed up first, and a revision is saved. Earlier data files stay, for the revisions.
- **The About content** is replaced, after a backup, as a site has only one.
- **Every item is checked** as its edit screen would check it. A new item with errors is held, and an update with errors isn't made.
- **A missing parent** means the same: a new item is held, and an update isn't made. Both are reported. Other links that are left empty are cleared; in a block, the ID becomes 0.

### Undoing an import
{: #undo }

`undo()` deletes the posts, media, data files and Instance Types that the import created, and restores what it updated from the backups. It refuses if a later import updated some of the same content: that one has to be undone first. The last 20 imports are kept in the option `graphic_data_transfer_batches`; older ones can't be undone.

## The spreadsheets
{: #spreadsheets }

The zip holds `instance_types.tsv`, `instances.tsv`, `scenes.tsv`, `modals.tsv` and `figures.tsv`, and the folders `media/` and `data/`. Files that aren't needed can be left out, and everything may be in one folder within the zip. `README.tsv`, which explains every column, isn't read.

**Columns** are made from the fields of the edit screens (`create_*_fields()` in `includes/admin-<type>.php`), limited to those in `get_meta_keys()`. So are the template and its explanations. Values are cleaned as the edit screen does, and an empty cell takes the field's default.

**Rows that match existing content.** A row matches the item in its `existing_id`, and otherwise the one with its slug. The export writes `existing_id` as `<ID>@<site>`, which is ignored on other sites. In an update, a column that isn't in the file leaves its values as they are, and an empty `figure_upload_file` keeps the figure's data.

**What cells can hold:**

| Cell | Values |
|:--|:--|
| Link to other content | `ref:<ref>` for a row in this zip; `id:<ID>` or `slug:<slug>` for existing content |
| Image | `media/<file>`, an `https://` address to download, or `attachment:<ID>` |
| `figure_upload_file` | `data/<file>`: CSV, JSON or GeoJSON. `csv_to_json()` converts CSV as the edit screen does. |
| `figure_interactive_arguments` | The settings of an Interactive figure. **Copy settings for bulk import** on the Figure's edit screen gives them. |

Backslashes in exported text are doubled, because `\n`, `\t` and `\\` in a cell mean a line break, a tab and a backslash.

**Interactive figures** can be of any type in `GRAPH_TYPES`: bar chart, line chart, table, map, image carousel and image comparison. The last two have no data file. If the settings of a new figure can't be used, for example because they name a column that isn't in the data, the figure is held.

To keep rows apart from existing content, they get IDs from 1,000,000,000 up (`ID_OFFSET`), and the "site" they come from is a hash of the zip file. That is how importing the same zip again is recognized.

## After an import: finishing the figures
{: #after-an-import }

The server writes the figures' [own pages]({{ '/developers/interactive-figures/' | relative_url }}#own-page). But the saved figure of an Interactive figure can only be made in a browser, and one from a spreadsheet doesn't have it yet. So the browser goes through the list:

1. `Graphic_Data_Figure_Html_Rebuild` keeps the figures to do in the option `graphic_data_figure_html_queue`. Only published figures are on it.
2. For each figure, `buildFigureHtml()` asks `ajax_html_build()` to write the pages.
3. If the saved figure is still missing (`needs_render()`), the server answers with the settings instead. `renderSavedFigure()` then makes it with the code of the edit screen, and `ajax_render_save()` stores it. After that, the browser asks for the pages again.

If this is interrupted, **Build now** in the "Standalone figure HTML" panel continues it.

### Redrawing charts
{: #redrawing-charts }

Administrators can use the same panel to write the pages of every figure again, or of those in one Instance, for example after the site has moved to another address. With **Also redraw line and bar charts from their settings**, it also replaces the saved charts. That is for updates that correct how charts are drawn, as a chart otherwise keeps the JSON it was saved with.

- Only line and bar charts are redrawn (`is_chart()`). The other types read their data when they are shown, or have none.
- The chart as it was is kept in a revision.
- A chart that can't be redrawn keeps what it has, and is listed afterwards. Its pages are still written.
- If the run is interrupted, a new one starts from the beginning.
- **Build now** never redraws.

Tests: `tests/e2e/specs/tools/rebuild.spec.ts`.

## Checklist for changing fields
{: #checklist }

When you add, rename or remove a field of a content type:

1. Change `get_meta_keys()` in `class-transfer-schema.php`. If the field holds the ID of a post, also add it to `get_post_references()`, and to `get_required_references()` if it is a parent that the item needs.
2. If a rule of the edit screen changes, change it in `class-transfer-validator.php` too.
3. Spreadsheets get the column by themselves. Check what `README.tsv` says about it, which `get_column_help()` writes.
4. Raise `SCHEMA_VERSION`, with an upgrade step, only if the structure or the meaning of an existing field changes. Renaming a field is such a change.

When you add a type of Interactive figure, also add it to:

- `GRAPH_TYPES` in `class-transfer-tsv.php`, and `NO_DATA_GRAPH_TYPES` if it has no data file
- `renderSavedFigure()` in `admin/js/figure-html-build.js`
- `MODULES` in `class-figure-page.php` and `includes/figures/page/src/index.js`, for the figure's own page

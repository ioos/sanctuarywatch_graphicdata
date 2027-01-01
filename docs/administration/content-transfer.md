---
title: Content Transfer
parent: Site administration
nav_order: 3
permalink: /content-transfer/
---

# Content Transfer
{: .no_toc }

**Graphic Data → Content Transfer** moves content between sites: from a test site to the live one, between partner organizations, or back into the same site as a backup. It can also create or update many items at once from spreadsheets.
{: .fs-5 .fw-300 }

1. TOC
{:toc}

---

## Editors

Editors can export and import **one Figure at a time**. They narrow the Figures by Instance, Scene and Modal and choose the figure to export. When importing, they choose its Instance, Scene, Modal and tab before anything changes. Editors can undo their own figure imports. Everything else on this page needs an administrator.

## Two formats

| | Package | Spreadsheets (TSV) |
|:--|:--|:--|
| Use it to | Move content to another site, exactly as it is | Edit many items at once in a spreadsheet, or create new content in bulk |
| Contains | All content, images and figure data files | One spreadsheet per content type, with images and figure data |
| Pages and the About page | Can be included | Not included |
| Interactive figures | Settings and data; charts are rebuilt on import | Settings and data; charts are rebuilt on import |

Both are zip files. Exporting and importing need the PHP ZipArchive extension on the server.

## Export

![The Export panel: Format (Package or Spreadsheets), Whole Instances or Selected Scenes, Modals and Figures, the Instances list, options for pages and the About content, Preview export and Download export package]({{ '/assets/images/transfer-export.png' | relative_url }})

1. Choose the **Format**.
2. Choose what to export:
   - **Whole Instances**: check one or more Instances. Optionally **Include WordPress pages tagged with these Instances** and **Include the About content** (which replaces the About content on the destination site).
   - **Selected Scenes, Modals and Figures**: check individual items in the tree. Checking a Scene or Modal checks everything in it.
3. Select **Preview export** to see what will be included, which links point to content outside the export, and (for spreadsheets) what can't be carried.
4. Select **Download export package**.

What's included:

- The content, its Instance Types, and the images it uses, with their alternative text and captions.
- Each figure's data file.
- **Not included:** images and files linked inside formatted text (those links keep pointing to the original site), and the standalone figure pages, which are rebuilt on the destination site.

## Import

1. Under **Import**, choose the zip file and select **Upload and check package**. Nothing changes yet. The package is checked, and you see a plan of what will be created and updated, plus any problems.
2. Make your choices:
   - **Links**: content in the package may point to things that aren't in it, such as a Modal whose Scene wasn't exported. Choose what each should point to on this site. Graphic Data suggests a match: the same item when importing into the same site, an earlier import of it, or an item with the same slug.
   - **Existing content**: for each item that already exists on this site, choose whether to **update** it or import a **copy**.
3. Start the import and wait for it to finish. Large imports with many images take a few minutes.

**Import rules**

- New content is created and assigned to you.
- Copies are imported with their Status set to **Draft**, so they don't appear until you've checked them.
- Updates change only what's in the package; the previous version is kept as a revision.
- Everything is checked as its edit screen would check it. New content with errors is imported as **Draft**, and updates with errors aren't made.
- Scenes, Modals and Figures left without their Instance, Scene or Modal are imported as **Draft** and listed under **Needs attention**.
- Instance Types with the same slug as an existing one are reused, or updated if you choose.
- An About page in the package replaces this site's About content.
- Images already in this site's Media Library aren't added again.

### Undo an import

**Recent imports** lists the last 20 imports, with who ran them and what they created and updated. **Undo import** deletes what an import created and restores what it updated, including the About content.

## Bulk import from spreadsheets

A bulk import is a zip of tab-delimited (TSV) spreadsheets, one per content type, with the images and figure data files they use. It's checked and imported like a package. Start from either:

- **Download the bulk import template**, a blank set of spreadsheets. Its `README.tsv` explains every column; or
- an export of existing content in the **Spreadsheets (TSV)** format.

The zip contains:

| File | Contents |
|:--|:--|
| `instance_types.tsv`, `instances.tsv`, `scenes.tsv`, `modals.tsv`, `figures.tsv` | One row per item, one column per field. |
| `media/` | Images referred to in the spreadsheets. |
| `data/` | Figure data files (CSV, JSON or GeoJSON). |
| `README.tsv` | Column descriptions, for reference. |

**Filling in the spreadsheets**

- **Links between rows** use `ref:<ref>`, where `<ref>` is the other row's `ref` value. Links to content already on the site use `id:<ID>` or `slug:<slug>`.
- **Images** are `media/<file name>`, an `https://` address to download, or `attachment:<ID>` for an image already in the Media Library.
- **Figure data** goes in `figure_upload_file` as `data/<file name>`.
- **Interactive figure settings** go in `figure_interactive_arguments`. The easiest way to get them is to set up one figure in the editor and select **Copy settings for bulk import**. Settings that don't match the data file's columns mean the figure is imported as **Draft**.
- **Updating content**: keep the `existing_id` column as exported. Columns you delete keep their current values, and a blank `figure_upload_file` keeps the existing data.
- Blank cells take the field's default.

Bulk import supports bar charts, time series, tables, maps, image carousels and image comparison sliders; other Interactive types are imported as **Draft**.

{: .warning }
Spreadsheet programs can change values as they open a file, for example turning text that looks like a date or number into one. Check the files before uploading, and save them as **tab-delimited text in UTF-8**.

### After the import

Right after the import, the page builds the imported figures' charts and standalone pages in your browser, showing *Building standalone figure HTML (n of total)*. Keep the page open until it finishes. If it's interrupted, the **Standalone figure HTML** panel shows how many figures are waiting, with a **Build now** button.

## Rebuild standalone figure HTML

**Standalone figure HTML** rebuilds the [standalone pages]({{ '/sharing/#standalone-figure-pages' | relative_url }}) used by figure embeds. Rebuild them:

- after the site moves to a new address;
- after changing the **Figure resource links** setting;
- if an import's build was interrupted;
- after a plugin update whose release notes ask for it.

Choose **every Figure** or one Instance's figures, then select **Rebuild**. Only figures whose Status is **Published** have standalone pages.

### Redraw charts after an update

A line or bar chart keeps the drawing it was saved with. An update that corrects how charts are drawn therefore only changes existing charts when they are redrawn. You don't have to open and save each one:

1. Back up the site's database.
2. Choose **every Figure**, and tick **Also redraw line and bar charts from their settings**.
3. Select **Rebuild**, and keep the page open until it finishes. Hundreds of charts can take half an hour or more. If it's interrupted, start it again.
4. Look at a few charts on the site. If the site uses a page cache, clear it.

Each chart is redrawn from its current settings and data file, as if you opened and saved it. The earlier chart is kept in the figure's **Post Revisions**, so you can restore a single one. A chart that can't be redrawn, for example because its data file is missing, stays as it was and is listed.

Charts that aren't published are left out. They are redrawn when someone saves them. Only administrators can rebuild existing figures.

### Web pages that aren't rebuilt

If the figures' folders hold web pages that **Rebuild** leaves as they are, the panel lists them: pages of figures that are deleted, in the Trash or not published, and files with another name. They are never deleted for you. If you don't recognize one, look at what it holds, and delete it from the server if nobody needs it.

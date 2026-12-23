---
title: Preparing data files
parent: Figure types
nav_order: 9
permalink: /figure-types/data-files/
---

# Preparing data files
{: .no_toc }

Bar charts, time series and tables are built from a **CSV** or **JSON** file, and maps from a **GeoJSON** file. This page explains how to format them.
{: .fs-5 .fw-300 }

1. TOC
{:toc}

---

## Where data files are kept

Each figure has one data file, uploaded in its **Upload Interactive Figure File** field. Files are kept in their own folder on the server (`wp-content/data/figure_<ID>/`), not in the Media Library, so they aren't lost if the plugin is reinstalled. From the figure editor you can **Download Your File** or **Delete File**.

The **Help Guide** under the upload field has example files to download: `example.csv`, `example.json` and `example.geojson`. The tutorial's figures are good examples too: open any of them and download its file.

## CSV files

A CSV file is a table saved as text, with commas between values. Spreadsheet programs can save one with **File → Save As → CSV**.

```text
Year,Tranquility_Base,Copernicus_City,Shackleton_Station
2040,62.1,39.3,75.8
2041,64.0,41.4,78.8
2042,65.3,42.4,78.6
```

**Rules**

- **The first complete row is the header.** Every column needs a name, and names should be unique.
- **One column per variable** (a time or category column, then one column per series) and **one row per observation**.
- **No commas inside values**, and **no quotation marks**. Graphic Data splits each line at every comma, so `"Smith, J."` would become two columns. Write `Smith J.` instead, or use a JSON file.
- **Missing values**: leave the cell blank or write `NA`. Time series can show a gap or connect across it.
- **Numbers** must be plain numbers: `1250.5`, not `1,250.5` or `$1250`.
- **Dates** use `YYYY`, `YYYY-MM` or `YYYY-MM-DD`.

**Metadata lines.** Lines above the header with fewer than two values, or with empty cells, are treated as notes about the data rather than as data. Lines with a colon, such as `Dataset: Northeast US Fall survey`, become labeled notes. They're shown in the editor to remind you where the data came from, and aren't displayed to visitors.

When you upload a CSV file, Graphic Data also saves a JSON copy of it, which the figure uses.

## JSON files

A JSON file has a `data` object containing one list of values per column, and an optional `metadata` object:

```json
{
  "metadata": {
    "Dataset": "Oxygen reserves of the lunar colonies"
  },
  "data": {
    "Year": [2040, 2041, 2042],
    "Tranquility_Base": [62.1, 64.0, 65.3],
    "Copernicus_City": [39.3, 41.4, 42.4]
  }
}
```

Every list should be the same length. Use JSON when values contain commas or quotation marks.

## GeoJSON files

Maps use GeoJSON, with the `.geojson` extension. Each FeatureCollection in the file becomes a map layer. See [Maps → Prepare the GeoJSON file]({{ '/figure-types/maps/#prepare-the-geojson-file' | relative_url }}).

## File size

Uploads can be up to 300 MB, but keep files under 5 MB where you can. Large files slow down the editor and, for tables and maps, the pages visitors see. Remove columns you don't need, round long decimals, and simplify detailed map boundaries.

## Replacing data

To update a figure with new data, upload the new file, check that the column choices still apply, then **preview and save** the figure. Charts are saved as they were drawn at the last save, so they don't change until you save again, unless they have a live data URL (below). Tables and maps read the file each time they're shown.

## Live data URL (line and bar charts)

A line or bar chart can also read its data from a **live data URL**: a JSON file somewhere else on the web that is kept up to date by its producer. The chart then reads that file each time it is shown, in the figure preview and on the site, so new values appear without uploading the file again or saving the figure.

1. Upload a copy of the file as usual. The editor needs it for the column choices, and it is shown whenever the live file can't be read.
2. Choose the columns and settings as for any chart.
3. Paste the file's address in **Live data URL (optional)**, below the chart settings, then **preview and save**.

![The Live data URL field under a line chart's settings]({{ '/assets/images/figure-live-data-url.png' | relative_url }})

The live file must:

- be in the same JSON layout as above (a `data` object of columns) **with the same column names** as the uploaded file;
- be served over `https://`;
- allow other sites to read it (its server sends `Access-Control-Allow-Origin`; most data stores and GitHub Pages do).

If the file can't be read, or has no `data` object, the chart shows the uploaded file and the browser console says why. Clear the field to go back to the uploaded file alone.

For example, [Ocean Metrics](https://oceanmetrics.io/dashboards/) publishes one such file per sanctuary and indicator, updated daily, with a `settings.json` to paste in for the chart's settings: `https://storage.oceanmetrics.io/indicators/sanctuarywatch/ONMS_FKNMS/ONMS_FKNMS__erddap_dhw_5km_CRW_SST_mean/data.json` is sea surface temperature in the Florida Keys. The list of files is at `https://storage.oceanmetrics.io/indicators/sanctuarywatch/index.json`.

A figure's [standalone pages]({{ '/sharing/' | relative_url }}) are still drawn from the data at the last save.

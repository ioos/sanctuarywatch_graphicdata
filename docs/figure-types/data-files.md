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
- **Values with commas** go in double quotes: `"Smith, J."`. Spreadsheet programs add these quotes when they save a CSV file. To use a double quote inside such a value, write it twice: `"Ann ""Annie"" Smith"`.
- **Missing values**: leave the cell blank or write `NA`. Time series can show a gap or connect across it. Means, standard deviations and percentiles leave missing values out.
- **Numbers** must be plain numbers: `1250.5`, not `1,250.5` or `$1250`. Scientific notation, such as `1e-05`, works too.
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

Every list should be the same length.

## GeoJSON files

Maps use GeoJSON, with the `.geojson` extension. Each FeatureCollection in the file becomes a map layer. See [Maps → Prepare the GeoJSON file]({{ '/figure-types/maps/#prepare-the-geojson-file' | relative_url }}).

## File size

Uploads can be up to 300 MB, but keep files under 5 MB where you can. Large files slow down the editor and, for tables and maps, the pages visitors see. Remove columns you don't need, round long decimals, and simplify detailed map boundaries.

## Replacing data

To update a figure with new data, upload the new file, check that the column choices still apply, then **preview and save** the figure. Charts are saved as they were drawn at the last save, so they don't change until you save again. Tables and maps read the file each time they're shown.

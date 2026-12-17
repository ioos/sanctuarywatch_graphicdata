---
title: Tables
parent: Figure types
nav_order: 3
permalink: /figure-types/tables/
---

# Tables
{: .no_toc }

Use a table when readers need exact values: to look a record up, sort by a column, filter to the rows they care about, or download the data. Tables are built with [Tabulator](https://tabulator.info/) from an uploaded CSV or JSON file.
{: .fs-5 .fw-300 }

1. TOC
{:toc}

---

## Examples from the tutorial

The tutorial's **Table** modal has three tabs.

**Simple Table**: *Galactic Freighter Fleet Registry* shows every row with sortable columns. Select a column heading to sort by it; select it again to reverse the order.

![A table of freighters with sortable column headings]({{ '/assets/images/fig-table-simple.png' | relative_url }})

**Filter and Sort**: *Catalog of Known Alien Species* adds a filter box under each heading, shows ten rows per page and freezes the first column, so the species name stays in view when readers scroll sideways. Type *Hungry* in the **Temperament** filter to see only the hungry species. The footer shows which rows are on screen.

![A table of alien species with a filter box under each column heading and page buttons below]({{ '/assets/images/fig-table-filter.png' | relative_url }})

**Download Data**: *Starship Perihelion Mission Telemetry* adds a **Download CSV** button, so readers can take the data away.

![A table of mission telemetry with a Download CSV button]({{ '/assets/images/fig-table-download.png' | relative_url }})

## Prepare the data

A table shows the columns of the uploaded file. Use one row per record and a header row with a name for every column. The table's text comes from the file, so write values the way readers should see them. Column headings can be renamed in the settings.

See [Preparing data files]({{ '/figure-types/data-files/' | relative_url }}).

## Set up the table

1. Create the figure, set **Figure type** to **Interactive** and save it.
2. Choose **Table** as the **Interactive Type** and upload the CSV or JSON file.
3. Choose the columns, their order and headings, and the table options.
4. Preview, then save.

![Table settings: a Columns list with order, data column, show or hide, header label, format and decimal places, followed by the table-wide options]({{ '/assets/images/table-settings.png' | relative_url }})

### Columns

Each column of the file is a row in the **Columns** list.

| Setting | What it does |
|:--|:--|
| **Order** (↑ ↓) | Moves the column left or right in the table. |
| **Show** / **Hide** | Whether the column appears in the table. |
| **Header label** | The heading readers see. Leave it blank to use the column name from the file. |
| **Format** | **Automatic**, **Text** or **Number**. Number columns sort numerically. |
| **Decimal places** | For numbers, how many decimal places to show. |

### Table options

| Setting | Choices | What it does |
|:--|:--|:--|
| **Rows per page** | Show all rows, 10, 25, 50, 100 | Splits long tables into pages, with page buttons below. |
| **Column widths** | Fit to content; Fill the available width | Whether columns are as wide as their contents or stretch to fill the window. |
| **Narrow screens** | Scroll sideways; Collapse extra columns into rows | On phones, either let readers scroll the table, or move the columns that don't fit into an expandable section under each row. |
| **Freeze first column** | No, Yes | Keeps the first column in view while scrolling sideways. Ignored when narrow screens collapse extra columns. |
| **Column filters** | No, Yes | Adds a filter box under each heading. |
| **Download button** | No, Yes | Adds **Download CSV**, which downloads the table's data. |

## Tips

- Hide columns readers don't need; fewer columns are easier to scan, especially on phones.
- For long tables, turn on column filters and set a page size.
- If readers will want the data, turn on the download button, and consider adding a **Data link** to the full dataset as well.

---
title: Bar charts
parent: Figure types
nav_order: 1
permalink: /figure-types/bar-charts/
---

# Bar charts
{: .no_toc }

Bar charts compare values across groups or over time, and stacked bars show what makes up a total. They're drawn with [Plotly](https://plotly.com/javascript/), so visitors can hover over a bar for its value, zoom, pan and download the chart as an image.
{: .fs-5 .fw-300 }

1. TOC
{:toc}

---

## Examples from the tutorial

The tutorial's **Bar Chart** modal has three tabs, each showing a different arrangement.

**Stacked Bars**: *Visits from Seven Alien Civilizations, 2870 to 3024* stacks seven civilizations in each year's bar. One series uses a slanted line fill so it can be told apart without relying on color.

![A stacked bar chart of alien visits by civilization, with a legend above the plot]({{ '/assets/images/fig-bar-stacked.png' | relative_url }})

**Stacked Categories**: *Cargo Manifests of the Outer Rim Freighters* makes one bar per freighter, stacked by cargo type.

![A bar chart with one stacked bar for each freighter]({{ '/assets/images/fig-bar-categories.png' | relative_url }})

**Error Bars**: *Ray Gun Field Trials* places three proving grounds side by side for each ray gun model. Mars has symmetric error bars, the Lunar Test Range has asymmetric ones (different upper and lower errors), and a dashed event marker on the Y axis shows the required minimum range. Pattern fills distinguish the series.

![A side-by-side bar chart with error bars]({{ '/assets/images/fig-bar-errors.png' | relative_url }})

## Prepare the data

Arrange the data in columns: one column for the horizontal axis (years, dates or category names) and one column for each series. For example, the stacked bar example starts like this:

```text
Year,Zarklon_5,Proxima_Centuri_B,Zeta_Empire,Arkanoid_Collective,Keplox_Imperium,Wolf_359,Sorox_Palatinate
2870,0.6,60.0,0.0,63.3,901.4,0.0,315.0
2913,141.1,15.9,0.0,100.1,709.3,0.0,285.3
```

Error bars come from columns too. *Ray Gun Field Trials* has one error column for a symmetric series (`Mars_Error`) and an upper and a lower column for an asymmetric one:

```text
Model,Mars_Proving_Ground,Mars_Error,Lunar_Test_Range,Lunar_Error_Upper,Lunar_Error_Lower,Venus_Cloud_Station
Zap-O-Matic 3000,220,25,265,40,15,150
XZ-38 Disintegrator,450,60,520,90,35,300
```

See [Preparing data files]({{ '/figure-types/data-files/' | relative_url }}) for the formatting rules.

## Set up the chart

1. Create the figure, set **Figure type** to **Interactive** and save it.
2. Choose **Bar chart** as the **Interactive Type** and upload the CSV or JSON file.
3. Set the X and Y axes, the bar arrangement and the number of bars, then configure each bar series.
4. Preview, then save.

### X axis

![X Axis Options: title, low and high bounds, X Axis Column, X Axis Data Type, Evaluation Period and Event Markers]({{ '/assets/images/bar-x-axis.png' | relative_url }})

| Setting | What it does |
|:--|:--|
| **Title** | The axis label. |
| **Low Bound** / **High Bound** | The axis range. Set both, or leave both blank for an automatic range. |
| **X Axis Column** | The column for the horizontal axis. |
| **X Axis Data Type** | How the axis treats its values. See below. |
| **X Axis Date Format** | For dates: show the year, year and month, or full date. |
| **Evaluation Period** | Shades a date range. See [Time series → Evaluation period]({{ '/figure-types/time-series/#evaluation-period' | relative_url }}); bar charts get the shaded band but not the status and trends panel. |
| **Event Markers** | Dashed reference lines with labels at chosen positions. See [Time series → Event markers]({{ '/figure-types/time-series/#event-markers' | relative_url }}). |

**X Axis Data Type** matters when values are uneven. With observations in 2018, 2019 and 2023:

- **Date** keeps the real spacing, so the four-year gap after 2019 is visible. Dates can be `YYYY`, `YYYY-MM` or `YYYY-MM-DD`.
- **Category** spaces the three labels evenly.
- **Number** treats the values as numbers.
- **Automatic** chooses for you.

The evaluation period and event markers on a date only line up correctly on a date axis, or on a number axis with years.

### Y axis and arrangement

![Y Axis Options, Bar Arrangement, Number of Bars to Be Plotted, Show X&Y Lines on Grid, and Apply Custom Bar Styles to All Bars]({{ '/assets/images/bar-y-axis.png' | relative_url }})

| Setting | What it does |
|:--|:--|
| **Title**, **Low Bound**, **High Bound** | As for the X axis. |
| **Bar Arrangement** | How the series are combined. See below. |
| **Number of Bars to Be Plotted** | How many series (columns) to draw, up to 40. |
| **Show X&Y Lines on Grid** | Adds grid lines. |
| **Apply Custom Bar Styles to All Bars** | Applies the site's default bar styles, set in [Settings → Advanced]({{ '/settings/#advanced' | relative_url }}), to every series. |

| Bar Arrangement | Result | X Axis Column |
|:--|:--|:--|
| **Side by Side** | The series appear next to each other at each X value. | Optional |
| **Stack Series by X Value** | Each X value is one bar, with the series stacked inside it. Used by *Visits from Seven Alien Civilizations*. | Required |
| **Stack Categories by Series** | Each series is one bar, stacked by the values of the X Axis Column. Used by *Cargo Manifests*. | Required |

### Each bar series

![Bar Column 1 settings: column, reorder buttons, title, color, fill type, legend, mean line, error bars and percentile lines]({{ '/assets/images/bar-series.png' | relative_url }})

| Setting | What it does |
|:--|:--|
| **Bar Column *n* (Series)** | The data column for this series. |
| **Reorder Bar up/down** | Moves the series earlier or later in the legend and the stack. |
| **Title** | The series name in the legend and hover labels. |
| **Color** | The bar color. |
| **Fill Type** | **Solid**, or a pattern: **Slanted Line**, **Crosshatch**, **Dots**, **Horizontal Line** or **Vertical Line**. Patterns help readers who can't distinguish the colors. |
| **Add Bar to Legend** | Lists the series in the legend. |
| **Mean Line** | Draws the series' mean. Not available with **Stack Categories by Series**, like the error bars and percentile lines: there, each series is a single bar. |
| **Error Bars** | Adds error bars. Choose **Symmetric** and the column holding the error values, or **Asymmetric** and separate upper and lower columns. **Example Error Bars** draws placeholder bars for trying out the layout. |
| **90th & 10th Percentile Lines** | Draws the series' 90th and 10th percentiles. |

## Tips

- Keep category names short so labels don't overlap.
- With many series, a stacked arrangement is usually easier to read than side by side.
- Give each series a readable **Title**; the column names in the file can stay short.
- Hover-label values come straight from the file, so round them in the data if they have many decimal places.

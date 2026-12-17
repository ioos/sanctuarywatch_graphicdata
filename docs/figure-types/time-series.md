---
title: Time series, line and scatter plots
parent: Figure types
nav_order: 2
permalink: /figure-types/time-series/
---

# Time series, line and scatter plots
{: .no_toc }

The **Timeseries / line / scatter plot** type follows measurements over time, or plots any numeric column against another. It can add reference lines (mean, standard deviation and percentiles), error bars, event markers, and a shaded **evaluation period** with a status and trends summary. Like bar charts, these are interactive [Plotly](https://plotly.com/javascript/) charts.
{: .fs-5 .fw-300 }

1. TOC
{:toc}

---

## Examples from the tutorial

The tutorial's **Line Chart** modal has three tabs.

**Many Lines**: *Invasion Threat from Seven Alien Civilizations, 3002 to 3024* plots seven series, each with its own color and marker shape.

![A line chart with seven series, each with a different marker]({{ '/assets/images/fig-line-many.png' | relative_url }})

**Markers and Spread**: *Listening for Aliens: The Wow! Signal* shows nightly readings on two channels. Channel 2 has error bars and a mean line. Channel 7 is a scatter plot (markers without a line) with ±1 standard deviation lines. Two event markers flag the date of the signal and a detection threshold, and the gap in late August is missing data that's left unconnected.

![A time series with a spike on August 15, error bars, a mean line, dashed standard deviation lines and two event markers]({{ '/assets/images/fig-line-markers.png' | relative_url }})

**Evaluation Period**: *Oxygen Reserves of the Lunar Colonies* shades the last ten years and summarizes them in a status and trends panel below the chart. Shackleton Station also has 10th and 90th percentile lines, and an event marker shows the Great Moonquake of 2057.

![A time series with the years 2066 to 2075 shaded, and a Status and Trends panel below showing Percentile Status Within 10th & 90th and Slope Decreasing]({{ '/assets/images/fig-line-evaluation.png' | relative_url }})

## Prepare the data

Put the time (or other X value) in one column and each series in its own column:

```text
Year,Tranquility_Base,Copernicus_City,Shackleton_Station
2040,62.1,39.3,75.8
2041,64.0,41.4,78.8
```

Dates can be years (`2040`), months (`2040-06`) or full dates (`2040-06-15`). Leave a cell blank, or enter `NA`, where there's no measurement. See [Preparing data files]({{ '/figure-types/data-files/' | relative_url }}).

## Set up the chart

1. Create the figure, set **Figure type** to **Interactive** and save it.
2. Choose **Timeseries / line / scatter plot** and upload the CSV or JSON file.
3. Set the axes, the number of lines and each line's style.
4. Add an evaluation period or event markers if you need them.
5. Preview, then save.

### X axis

![X Axis Options: title, bounds, X Axis Column and X Axis Date Format]({{ '/assets/images/line-x-axis.png' | relative_url }})

| Setting | What it does |
|:--|:--|
| **Title** | The axis label. |
| **Low Bound** / **High Bound** | The axis range. Set both, or leave both blank. |
| **X Axis Column** | The time column (or any numeric column, for a scatter plot). |
| **X Axis Date Format** | **YYYY**, **YYYY-MM** or **YYYY-MM-DD** to match the dates in the column, or **None** if the column isn't dates. |

### Y axis and lines

![Y Axis Options, Number of Lines to Be Plotted, Show X&Y Lines on Grid, and Apply Custom Line Styles to All Lines]({{ '/assets/images/line-y-axis.png' | relative_url }})

| Setting | What it does |
|:--|:--|
| **Title**, **Low Bound**, **High Bound** | As for the X axis. |
| **Number of Lines to Be Plotted** | How many series to draw. |
| **Show X&Y Lines on Grid** | Adds grid lines. |
| **Apply Custom Line Styles to All Lines** | Applies the site's default line styles, set in [Settings → Advanced]({{ '/settings/#advanced' | relative_url }}), to every series. |

### Each line

![Line Column 1 settings: column, reorder, title, color, line type, marker type and size, scatter mode, legend, gaps, mean line, standard deviation, error bars and percentile lines]({{ '/assets/images/line-series.png' | relative_url }})

| Setting | What it does |
|:--|:--|
| **Line Column *n*** | The data column for this series. |
| **Reorder Line up/down** | Moves the series earlier or later in the legend. |
| **Title**, **Color** | The series name in the legend and its color. |
| **Line Type** | Solid, Dash, Dot, Dashdot, Longdash or Longdashdot. |
| **Marker Type** / **Marker Size** | The point symbol (circle, square, diamond, star and others) and its size; 0 px hides the markers. |
| **Scatter Mode (Remove Line)** | Shows only the markers, for a scatter plot. |
| **Add Line to Legend** | Lists the series in the legend. |
| **Connect Missing Data Gaps** | Draws the line across missing values instead of leaving a gap. |
| **Mean Line** | Draws a horizontal mean line. **Mean Source Column** calculates it from the series, or uses values from another column. |
| **+-1 Std Dev Lines** | Draws lines one standard deviation above and below the mean. |
| **Error Bars** | Adds error bars from a column of values, or example error bars. |
| **90th & 10th Percentile Lines** | Draws the series' 90th and 10th percentiles. |

## Evaluation period

An evaluation period shades a date range, typically the most recent years, so readers can compare it with the full record. Turn on **Evaluation Period** under the X axis options.

![Evaluation Period settings: start and end dates, fill color, fill transparency, display text, and trend indicators for percentile status, slope and position]({{ '/assets/images/line-evaluation.png' | relative_url }})

| Setting | What it does |
|:--|:--|
| **Start Date** / **End Date** | The shaded range. |
| **Fill Color** / **Fill Transparency (%)** | The band's color, and how see-through it is (0–100%; the default is 91.8%). |
| **Display Text** | The band's name in the legend and the title of the status and trends panel, for example *Last 10 years*. |

### Status and trends panel

The **Trend indicators** add a summary panel to the chart: a heading (*Last 10 years Status and Trends*), the date range, an information button that explains the indicators, and one or both of these readouts:

| Indicator | Choices | What it tells readers |
|:--|:--|:--|
| **Percentile Status** | Above the 90th percentile; Within the 10th–90th percentile range; Below the 10th percentile | How the evaluation-period average compares with the series' historical 10th and 90th percentiles. |
| **Slope** | Increase greater than 1 S.D.; Within ±1 S.D.; Decrease greater than 1 S.D. | Whether values rose, fell or had no clear trend *during* the evaluation period. |

**Position** puts the panel below the graph, or above it with the legend moved below.

{: .important }
Graphic Data doesn't calculate these indicators. They are your assessment, so choose them from the results of your own analysis.

The panel appears only when the evaluation period has both dates and at least one indicator is set. A thin vertical line marks the start of the period. Bar charts can shade an evaluation period too, but have no status and trends panel.

## Event markers

Event markers are labeled reference lines: a date when something happened, or a threshold value. Turn on **Event Markers** under the X axis options.

![Event Markers settings: number of event markers, and for each marker its axis, line type, date or value, display text and color]({{ '/assets/images/line-events.png' | relative_url }})

For each marker, choose:

- **Event Marker Axis**: **X Axis** for a vertical line at a date, or **Y Axis** for a horizontal line at a value;
- **Line Type** and **Line Color**;
- the **Event Date** or value;
- the **Display Text** shown in the legend.

The Wow! Signal example uses both: a vertical marker on August 15 and a horizontal *Alien detection threshold*.

## Tips

- Keep the number of lines manageable. Past six or seven, consider splitting the figure into tabs.
- Use different marker shapes as well as colors, so lines can be told apart in print and by readers with color vision deficiencies.
- After replacing the data file, preview and save again; the saved chart doesn't update on its own.

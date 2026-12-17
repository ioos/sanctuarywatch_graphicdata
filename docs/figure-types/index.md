---
title: Figure types
nav_order: 4
has_children: true
permalink: /figure-types/
redirect_from:
  - /figures-interactive/
---

# Figure types
{: .no_toc }

A figure's **Figure type** decides what it shows and which fields the editor offers. This section describes each type, with an example from the tutorial and a guide to its settings. For the fields that every figure shares, such as placement, title and captions, see [Figures]({{ '/figures/' | relative_url }}).
{: .fs-5 .fw-300 }

1. TOC
{:toc}

---

## Choose a type

| If readers need to… | Use | Data |
|:--|:--|:--|
| Compare groups, or see what makes up a total | [Bar chart]({{ '/figure-types/bar-charts/' | relative_url }}) | CSV or JSON |
| Follow a measurement over time, or explore individual points | [Time series, line or scatter plot]({{ '/figure-types/time-series/' | relative_url }}) | CSV or JSON |
| Look up, sort, filter or download exact values | [Table]({{ '/figure-types/tables/' | relative_url }}) | CSV or JSON |
| Explore locations and boundaries | [Map]({{ '/figure-types/maps/' | relative_url }}) | GeoJSON |
| Step through a series of photographs | [Image carousel]({{ '/figure-types/image-carousel/' | relative_url }}) | Media Library images |
| Compare two aligned views of the same place | [Image comparison slider]({{ '/figure-types/image-comparison/' | relative_url }}) | Media Library images |
| See a finished graphic | [Image]({{ '/figure-types/images/' | relative_url }}) | An image in the Media Library or on another website |
| See something no other type offers, such as a video or an embedded tool | [Code]({{ '/figure-types/code/' | relative_url }}) | HTML and JavaScript (administrators only) |

The first six are **interactive** figures. Set **Figure type** to **Interactive**, then choose the **Interactive Type**.

![The Interactive Type list: Bar chart, Image Carousel, Image Comparison Slider, Map, Table, and Timeseries / line / scatter plot]({{ '/assets/images/figure-interactive-type.png' | relative_url }})

## How interactive figures are made

Charts, tables and maps are built from a data file that you upload to the figure. The two image types use the Media Library and need no data file.

1. **Save the figure first.** A new figure must be saved once before a data file can be uploaded to it.
2. **Choose the Interactive Type.**
3. **Upload the data file** in **Upload Interactive Figure File**: CSV or JSON for charts and tables, GeoJSON for maps. See [Preparing data files]({{ '/figure-types/data-files/' | relative_url }}).
4. **Configure the settings** that appear for that type: columns, colors, axes, layers and so on.
5. **Preview.** Select **Preview Figure (Desktop Mode)**. For charts, previewing is also what generates the chart that will be saved.
6. **Save.** When you select **Save**, Graphic Data waits for the chart to finish drawing, then saves it with the figure, along with the figure's [standalone pages]({{ '/sharing/' | relative_url }}).

![The Upload Interactive Figure File field, showing the current file with Delete File and Download Your File links, the upload information, and the help guide]({{ '/assets/images/figure-upload.png' | relative_url }})

Uploads can be up to 300 MB, but files under 5 MB keep the site fast. The **Help Guide** under the upload field has formatting rules and example CSV, JSON and GeoJSON files to download.

{: .note }
> Visitors see the chart as it was when the figure was last saved. If you replace the data file or change a setting, preview and save the figure again to update what visitors see.

### Copy settings for bulk import

**Copy settings for bulk import**, beside the Interactive Type, copies all of the figure's settings as one line of text. Paste it into the `figure_interactive_arguments` column of a bulk import spreadsheet to create more figures with the same settings. See [Content Transfer]({{ '/content-transfer/#bulk-import-from-spreadsheets' | relative_url }}).

### Site-wide chart defaults

Administrators can set the default styles of new bar charts and line charts (colors, line types, markers and so on) in [Settings → Advanced]({{ '/settings/#advanced' | relative_url }}). In any chart, **Apply Custom Bar Styles to All Bars** or **Apply Custom Line Styles to All Lines** applies those defaults to every series at once.

### Older map figures

Figures made with the retired Plotly map type still display. Their editor shows **Map (legacy Plotly)** as the Interactive Type. Use **Map** for new maps.

## Figure types in the tutorial

Every tutorial Scene has a Modal for each figure type, so you can open each example and its editor side by side.

| Tutorial Modal | Figures |
|:--|:--|
| **Image** | *Illustration* and *Chart* (internal images), *External image* |
| **Video** | *Video* (Code) |
| **Bar Chart** | *Visits from Seven Alien Civilizations*, *Cargo Manifests of the Outer Rim Freighters*, *Ray Gun Field Trials* |
| **Line Chart** | *Invasion Threat from Seven Alien Civilizations*, *Listening for Aliens: The Wow! Signal*, *Oxygen Reserves of the Lunar Colonies* |
| **Code Block** | *Code Block* |
| **Table** | *Galactic Freighter Fleet Registry*, *Catalog of Known Alien Species*, *Starship Perihelion Mission Telemetry* |
| **Map** | *Famous UFO Reports*, *The Martian Invasion of New Jersey*, *Apollo Splashdown Sites* |
| **Slider** | *From Blueprint to Habitat* |
| **Image Gallery** | *Visions of the Space Age* |

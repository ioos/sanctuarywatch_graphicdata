---
title: Features
parent: Getting started
nav_order: 1
permalink: /features/
---

# Features
{: .no_toc }

Graphic Data turns a WordPress site into a place to explore data. Visitors click through illustrated scenes, open windows of charts, maps and tables, and take figures with them to other websites. Editors build all of it from forms, without writing code.
{: .fs-5 .fw-300 }

1. TOC
{:toc}

---

## Charts, maps and tables without code

Showing numbers well on a WordPress site usually means writing code, or piecing together separate plugins that each handle one kind of figure. Graphic Data puts many kinds of figure behind one set of forms. Upload a data file, choose a figure type, fill in the settings and preview the result. You don't write any code.

| Figure type | Good for | Highlights |
|:--|:--|:--|
| [Bar charts]({{ '/figure-types/bar-charts/' | relative_url }}) | Comparing groups, or showing what makes up a total | Side-by-side or stacked bars, error bars and pattern fills |
| [Time series, line and scatter plots]({{ '/figure-types/time-series/' | relative_url }}) | Following a measurement over time | Many lines on one chart, an [evaluation period]({{ '/figure-types/time-series/#evaluation-period' | relative_url }}) that shades recent years, a status and trends panel, and [event markers]({{ '/figure-types/time-series/#event-markers' | relative_url }}) |
| [Tables]({{ '/figure-types/tables/' | relative_url }}) | Looking up exact values | Sorting, column filters, pages of rows, a **Download CSV** button, and layouts for phones |
| [Maps]({{ '/figure-types/maps/' | relative_url }}) | Locations and boundaries | Several base maps, styled layers readers can turn on and off, and details when hovering over a feature |
| [Image carousels]({{ '/figure-types/image-carousel/' | relative_url }}) | Stepping through a series of photographs | Labels, captions and optional automatic playback |
| [Image comparison sliders]({{ '/figure-types/image-comparison/' | relative_url }}) | Before-and-after views of the same place | A handle that readers drag across two aligned images |
| [Images]({{ '/figure-types/images/' | relative_url }}) | Finished graphics | From the Media Library or another website |
| [Code]({{ '/figure-types/code/' | relative_url }}) | Anything else, such as a video or an embedded tool | Your own HTML and JavaScript (administrators only) |

![A time series with a shaded evaluation period and its status and trends panel]({{ '/assets/images/fig-line-evaluation.png' | relative_url }})

Charts, tables and maps are built from [CSV, JSON or GeoJSON files]({{ '/figure-types/data-files/' | relative_url }}). Graphic Data draws each figure when you save it and stores the result, so pages load quickly and visitors see exactly what you previewed. To update a figure, upload a new data file and save again. [Site-wide defaults]({{ '/settings/#interactive-figure-defaults' | relative_url }}) keep fonts and styling consistent from one chart to the next.

## Share and embed figures on other websites

Every figure can be used outside the site it was built in. The **Share** menu above each figure has three options:

![The Share menu open above a figure, with Embed Figure & Context, Embed Figure Only and Copy Figure Link]({{ '/assets/images/fig-share.png' | relative_url }})

| Option | What it gives you |
|:--|:--|
| **Embed Figure & Context** | Code to paste into another website, showing the figure with its title, resource links and captions. |
| **Embed Figure Only** | Code to paste into another website, showing just the figure and its title. |
| **Copy Figure Link** | A short link, such as `your-site/f/123/`, that opens the figure in its scene, window and tab. |

Embedded figures stay interactive: readers can still hover over charts, zoom maps, and sort and filter tables. The embed code works in any website or content system that accepts HTML, such as a partner's website, a news story or a project report. It points to a standalone page that Graphic Data generates for each published figure, and that page works without the rest of your site. When you save a figure, its embeds update everywhere they're used. Short links keep working if you rename the scene or the figure.

Figures can be reused in other ways too:

- **On your own site:** the [Graphic Data blocks]({{ '/blocks/' | relative_url }}) place a figure, scene, modal window or Instance tile in any WordPress page or post, with its own size and styling.
- **In documents and slides:** [Figure Reports]({{ '/figure-reports/' | relative_url }}) gather an Instance's figures, with their captions, into a Word-compatible document or a PowerPoint deck.

See [Sharing and embedding figures]({{ '/sharing/' | relative_url }}) for details.

## Clickable scenes and windows

![The Graphic Data demo front page]({{ '/assets/images/front-page.jpg' | relative_url }})

- **[Scenes]({{ '/scenes/' | relative_url }})** are pages built around an SVG illustration. Each labeled icon in it opens a window of figures, another scene, a page or another website. A scene can also have link menus, a table of contents of its icons and highlight colors. The illustration can be drawn in Adobe Illustrator or Inkscape; see [Creating SVG illustrations]({{ '/creating_svg_files/' | relative_url }}).
- **[Modal windows]({{ '/modals/' | relative_url }})** open when an icon is clicked. Each has an introduction, lists of links and up to six topic tabs of figures, with customizable tab buttons.
- **Phones and tablets:** scenes, windows and figures adjust to small screens. Tables can collapse extra columns, and charts resize to fit.
- **[Pages and an About page]({{ '/pages-and-about/' | relative_url }})** sit alongside the scenes, using ordinary WordPress pages.

Content is organized in five levels: Instance Type → Instance → Scene → Modal → Figure. [How Graphic Data is organized]({{ '/concepts/' | relative_url }}) explains each one.

## Tools for editors

- **Forms, not code:** every Instance, Scene, Modal and Figure is built from fields on its edit screen. Your entries are checked when you save, and problems are listed at the top of the screen.
- **[Desktop and mobile previews]({{ '/editing/#preview-before-saving' | relative_url }})** show unsaved changes as visitors would see them.
- **[Edit links on the site]({{ '/editing/#edit-from-the-site' | relative_url }})** take you from a scene or figure straight to its edit screen.
- **[Search]({{ '/editing/#search' | relative_url }})** looks through every text field of every scene, window and figure, so you can find every figure that mentions a dataset, or every link to a page that has moved.
- **[Duplicate a figure]({{ '/editing/#duplicate-a-figure' | relative_url }})** to start a new one from an existing one.
- **[Revisions]({{ '/editing/#compare-and-restore-revisions' | relative_url }})** keep every save of an Instance, Scene, Modal or Figure. Compare versions field by field and restore one, including the data file a figure used at the time.

## Tools for site administrators

- **[Content Transfer]({{ '/content-transfer/' | relative_url }})** moves content between sites, for example from a test site to the live one, or between partner organizations. It also creates or updates many items at once from spreadsheets, and an import can be undone.
- **[Site Checker]({{ '/site-checker/' | relative_url }})** finds broken links, images without alternative text, and windows or scenes with missing content. Its reports can be downloaded as CSV or PDF.
- **[Site Analytics]({{ '/site-analytics/' | relative_url }})** shows which scenes, windows and figures visitors use, from your Google Analytics data, labeled with your own titles.
- **[Users and permissions]({{ '/users-and-permissions/' | relative_url }})** use the standard WordPress roles. Authors can be limited to the Instances they look after.
- **[Settings and theme options]({{ '/settings/' | relative_url }})** control site colors, the header, window tab styles, chart defaults and Google Analytics.
- **Updates** come from GitHub and appear in **Dashboard → Updates** like any other plugin or theme.

## Built for small teams

Graphic Data is open source and is built for small-yet-mighty organizations that have big website ambitions but not necessarily big website capacity. It powers [Sanctuary Watch](https://sanctuarywatch.ioos.us/), which reports conditions for the National Marine Sanctuary System.

To see it working, [try the demo]({{ '/tutorial/' | relative_url }}): it runs a complete site in your browser, with tutorial content for every figure type. When you're ready, [install Graphic Data]({{ '/installation/' | relative_url }}) and use the [Planning Companion]({{ '/planning-companion/' | relative_url }}) to plan your content.

---
layout: home
title: Home
nav_order: 1
description: "Graphic Data is a WordPress plugin and theme that combines artwork with data in clickable scenes, modal windows and interactive figures."
permalink: /
---

# Graphic Data documentation
{: .fs-9 }

Graphic Data is an open-source WordPress plugin and theme for combining artwork with data. Visitors explore clickable illustrations, open windows of charts, maps, tables and images, and share or embed what they find. Editors build all of it from forms in the WordPress dashboard, without writing code.
{: .fs-6 .fw-300 }

[Try the demo site](https://playground.wordpress.net/?blueprint-url=https://raw.githubusercontent.com/ioos/sanctuarywatch_graphicdata/refs/heads/main/blueprint.json){: .btn .btn-primary .fs-5 .mb-4 .mb-md-0 .mr-2 }
[Install Graphic Data]({{ '/installation/' | relative_url }}){: .btn .fs-5 .mb-4 .mb-md-0 }

---

![The front page of the Graphic Data demo site, with two Instance tiles under the heading First Instance Type]({{ '/assets/images/front-page.jpg' | relative_url }})

Graphic Data is built for small-yet-mighty organizations that have big website ambitions but not necessarily big website capacity. It powers [Sanctuary Watch](https://sanctuarywatch.ioos.us/), which reports conditions for the National Marine Sanctuary System.

## What you can build

| | |
|:--|:--|
| **Clickable scenes** | Upload an SVG illustration. Each labeled icon in it becomes a link to a window of figures, another scene, a page or another website. [Scenes]({{ '/scenes/' | relative_url }}) |
| **Modal windows** | Each icon opens a window with an introduction, link lists and up to six topic tabs of figures. [Modals]({{ '/modals/' | relative_url }}) |
| **Interactive figures** | [Bar charts]({{ '/figure-types/bar-charts/' | relative_url }}), [time series]({{ '/figure-types/time-series/' | relative_url }}), [tables]({{ '/figure-types/tables/' | relative_url }}), [maps]({{ '/figure-types/maps/' | relative_url }}), [image carousels]({{ '/figure-types/image-carousel/' | relative_url }}) and [image comparison sliders]({{ '/figure-types/image-comparison/' | relative_url }}), built from CSV, JSON or GeoJSON files and the Media Library. |
| **Static figures** | [Images]({{ '/figure-types/images/' | relative_url }}) from the Media Library or another website, and [custom HTML or JavaScript]({{ '/figure-types/code/' | relative_url }}) such as embedded video. |
| **Sharing** | Every figure has a short link and two embed codes, so it can be [shared or placed on another website]({{ '/sharing/' | relative_url }}). |
| **Site tools** | [Bulk import and export]({{ '/content-transfer/' | relative_url }}), [figure reports]({{ '/figure-reports/' | relative_url }}), a [broken link checker]({{ '/site-checker/' | relative_url }}), [usage analytics]({{ '/site-analytics/' | relative_url }}) and [revisions]({{ '/editing/#compare-and-restore-revisions' | relative_url }}). |

For a fuller tour, see [Features]({{ '/features/' | relative_url }}).

## How content is organized

Learn how to compare reef photos, create stacked bar charts and restore an earlier version of a figure. Find out what’s coming next for Sanctuary Watch maps and tables.

```mermaid
flowchart LR
    T[Instance Type] --> I[Instance] --> S[Scene] --> M[Modal] --> F[Figure]
```

An **Instance Type** groups Instances on the front page. An **Instance** is a self-contained section of the site, such as one sanctuary or one project. A **Scene** is a page built around a clickable illustration. A **Modal** is what one icon in a scene does, usually opening a window. A **Figure** is a chart, map, table or image in one tab of that window.

Because each level belongs to the one above it, you build content from the top down. [How Graphic Data is organized]({{ '/concepts/' | relative_url }}) explains each level with examples from the tutorial.

## Where to start

| If you want to… | Read |
|:--|:--|
| Find out what Graphic Data can do | [Features]({{ '/features/' | relative_url }}) |
| See Graphic Data working before installing anything | [Try the demo and tour the tutorial content]({{ '/tutorial/' | relative_url }}) |
| Set up your own site | [Installation]({{ '/installation/' | relative_url }}) |
| Plan the content for a new site | [How Graphic Data is organized]({{ '/concepts/' | relative_url }}) and the [Planning Companion]({{ '/planning-companion/' | relative_url }}) |
| Build a scene from scratch | [Instance Types]({{ '/instance-types/' | relative_url }}) → [Instances]({{ '/instances/' | relative_url }}) → [Scenes]({{ '/scenes/' | relative_url }}) → [Modals]({{ '/modals/' | relative_url }}) → [Figures]({{ '/figures/' | relative_url }}) |
| Choose and configure a chart, map or table | [Figure types]({{ '/figure-types/' | relative_url }}) |
| Load a lot of content at once | [Content Transfer and bulk import]({{ '/content-transfer/' | relative_url }}) |
| Work on the code | [Development setup]({{ '/development/development.html' | relative_url }}) |

## What's new

**[Issue #1 of the Graphic Data newsletter]({{ '/whats-new-2026/issue-1.html' | relative_url }})** (December 2026) introduces interactive maps, tables, image carousels and comparison sliders, evaluation periods with status and trends, customizable topic buttons, desktop and mobile previews, and revisions.

## Getting help

Questions, bug reports and suggestions are welcome as [GitHub issues](https://github.com/ioos/sanctuarywatch_graphicdata/issues). In WordPress, **Graphic Data → Support** has contact details for the development team.

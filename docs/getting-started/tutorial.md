---
title: Try the demo and tutorial
parent: Getting started
nav_order: 2
permalink: /tutorial/
---

# Try the demo and tour the tutorial content
{: .no_toc }

1. TOC
{:toc}

---

## Open the demo site

[Open the Graphic Data demo](https://playground.wordpress.net/?blueprint-url=https://raw.githubusercontent.com/ioos/sanctuarywatch_graphicdata/refs/heads/main/blueprint.json){: .btn .btn-primary }

The demo runs a complete WordPress site in your browser using [WordPress Playground](https://wordpress.org/playground/). It installs the latest Graphic Data release, adds the tutorial content, builds the example figures and then opens the front page. Setup takes a minute or two.

You're signed in as an administrator, so you can open any editor and change anything. Nothing is saved: closing or reloading the tab starts a fresh site.

{: .tip }
The demo uses the `blueprint.json` file at the root of the [GitHub repository](https://github.com/ioos/sanctuarywatch_graphicdata). You can install the same tutorial content on your own site from **Graphic Data → Settings → Tutorial**.

## What's in the tutorial

The tutorial is a small, space-themed site written to show every option in action. Each Scene, Modal and Figure explains what it demonstrates, and most end with "To see how this is put together, click Edit…", so you can compare what visitors see with the settings that produce it.

| Content | What it demonstrates |
|:--|:--|
| **First Instance Type**, **Second Instance Type** | Two front page sections. Their navigation bar names are *Example 1* and *Example 2*. |
| **Example Instance 1** | An Instance with several Scenes. Its **Overview** scene links to three thematic scenes. |
| **Example Instance 2** | An Instance with one Scene, **Space Base**, whose table of contents uses a *sectioned list*. |
| **Example Instance 3** | An Instance with one Scene, **Space Dome**, whose table of contents uses an *accordion*. |
| **Example Pages 1–3** | WordPress pages attached to each Instance's navigation bar. |
| **About Graphic Data** | An About page with a central section and two information boxes. |

### The scenes

All three thematic scenes in Example Instance 1, and the Space Base and Space Dome scenes, contain the same set of icons, so you can compare how each Scene setting changes their presentation.

| Scene | Illustration | Settings to look at |
|:--|:--|:--|
| **Example Scene 1 (Default)** | The plain illustration produced by the [Create SVG]({{ '/creating_svg_files/#the-create-svg-tool' | relative_url }}) tool | List table of contents; no text toggle |
| **Example Scene 2 (Table)** | The same icons laid out as a report card | List table of contents |
| **Example Scene 3 (Space)** | A finished illustration of a space colony | Full screen button; text toggle off by default; one icon with no Modal, shown semi-transparent |
| **Space Base** | A spaceship | Sectioned list with two colored sections |
| **Space Dome** | A planetary colony | Accordion with two colored sections |

![Example Scene 3 (Space): a colorful space colony illustration with the table of contents to the right]({{ '/assets/images/scene-space.jpg' | relative_url }})

### The modals and figures

Every scene has one icon for each thing a Modal can do:

| Icon | What it opens | Figures to look at |
|:--|:--|:--|
| **Image** | A modal window | Two Media Library images (*Internal link* tab) and an image from another website (*External link* tab) |
| **Video** | A modal window | A YouTube video embedded with the Code figure type |
| **Interactive-Bar-Chart** | A modal window | *Visits from Seven Alien Civilizations* (stacked bars), *Cargo Manifests of the Outer Rim Freighters* (stacked categories), *Ray Gun Field Trials* (error bars) |
| **Interactive-Line-Chart** | A modal window | *Invasion Threat from Seven Alien Civilizations* (many lines), *Listening for Aliens: The Wow! Signal* (markers and spread), *Oxygen Reserves of the Lunar Colonies* (evaluation period with status and trends) |
| **Code-Block** | A modal window | An interactive 3D planet embedded from CodePen with the Code figure type |
| **Table** | A modal window | *Galactic Freighter Fleet Registry* (simple table), *Catalog of Known Alien Species* (filter and sort), *Starship Perihelion Mission Telemetry* (download data) |
| **Map** | A modal window | *Famous UFO Reports, 1945 to 1975* (points), *The Martian Invasion of New Jersey, 1938* (polygons), *Apollo Splashdown Sites, 1968 to 1972* (basemaps) |
| **Slider** | A modal window | *From Blueprint to Habitat* (image comparison slider) |
| **Gallery** | A modal window | *Visions of the Space Age* (image carousel) |
| **External-Link** | Another website | |
| **Page** | A WordPress page | |
| **Nothing** | Nothing: the icon has no Modal yet | Shown according to the scene's icon visibility setting |

The overview scene's three robots show the fourth action: opening another Scene.

## A suggested tour

1. On the front page, open **Example Instance 1**. You arrive at its **Overview** scene.
2. Select the **Default** robot to go to **Example Scene 1 (Default)**.
3. Select **Interactive-Line-Chart**. Switch to the **Evaluation Period** tab and read the status and trends panel below the chart.
4. Hover over the chart, then open **Share** beside the figure number to see the embed and link options.
5. Select **Edit Figure** in the figure's header to open the settings that produced it. (Edit links appear only when you're signed in.)
6. In the figure editor, change a line color and select **Preview Figure (Desktop)** in the top toolbar to see the change before saving.
7. Back on the site, try the **Table**, **Map**, **Slider** and **Gallery** icons, then compare **Space Base** and **Space Dome** to see the two sectioned table of contents styles.
8. Narrow your browser window, or use **Preview (Mobile)**, to see the phone layout.

## Starting your own site

The tutorial content lives alongside your own content. When you no longer need it, remove it from **Graphic Data → Settings → Tutorial**. Removal deletes only the tutorial's own content and images, plus the front page introduction, site-wide footer and front page code block.

Ready to build? Start with [How Graphic Data is organized]({{ '/concepts/' | relative_url }}).

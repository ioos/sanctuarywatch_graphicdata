---
title: Scenes
parent: Building a site
nav_order: 4
permalink: /scenes/
---

# Scenes
{: .no_toc }

A Scene is a page built around a clickable illustration. Each labeled **icon** in the illustration is connected to a [Modal]({{ '/modals/' | relative_url }}), which opens a window of figures or goes to another Scene, a page or a website. Every Scene belongs to an [Instance]({{ '/instances/' | relative_url }}).
{: .fs-5 .fw-300 }

1. TOC
{:toc}

---

## What visitors see

![Space Base: a spaceship illustration with the table of contents to the right, organized into First Section and Second Section]({{ '/assets/images/scene-sectioned.jpg' | relative_url }})

A Scene page has:

- the **title** and **tagline** (an introduction) at the top;
- **More Info** and **Media** menus of links to the right of the tagline, if you add any;
- the **illustration**, where icons light up in a highlight color when the pointer is over them;
- a **table of contents** beside the illustration, listing the same icons as text links;
- optional **Full Screen** and **Show Text / Hide Text** buttons in the corner of the illustration.

On phones, the illustration is replaced by a grid of buttons, one for each icon.

There are two ways to use a Scene. An **overview scene** is the landing page of its Instance; choose it in the Instance's **Overview page or scene** field. A **thematic scene** covers one topic and is reached from an icon in another Scene or from the navigation bar.

## Before you start

You need an SVG illustration prepared for Graphic Data: the icons must be in a layer named `icons`, each in its own labeled group. [Creating SVG illustrations]({{ '/creating_svg_files/' | relative_url }}) explains how, and **Tools → Create SVG** builds a correctly structured starting file for you.

## Create a Scene

1. Go to **Scenes → Add New Scene**.
2. Enter the title, choose the **Instance** and upload the **Infographic**.
3. Set the table of contents style and the other display options.
4. Select **Save**.
5. Create a [Modal]({{ '/modals/' | relative_url }}) for each icon. The Scene's icons appear in the Modal editor's **Icons** list once the Scene is saved.

![The Scene editor: Scene Title, Scene Status, Instance, Infographic and Tagline]({{ '/assets/images/scene-edit-top.png' | relative_url }})

## Fields

### Basics

| Field | Required | What it does |
|:--|:--|:--|
| **Scene Title** | Yes | The page heading and its name in the navigation bar. |
| **Scene Status** | Yes | **Draft** hides the Scene from visitors. **Published** makes it live, as long as its Instance is published too. |
| **Instance** | Yes | The Instance this Scene belongs to. |
| **Infographic** | Yes | The SVG illustration. It's checked when you save; an SVG without an `icons` layer is rejected with an explanation. |
| **Tagline** | No | Formatted introductory text above the illustration. A short paragraph or two works best. |
| **Order** | No | The Scene's position in the Instance's navigation bar, from 1 to 10. Give the overview scene 1. |

### Link menus

![Number of Info Entries and Number of Media Entries, with their link fields]({{ '/assets/images/scene-edit-links.png' | relative_url }})

| Field | What it does |
|:--|:--|
| **Number of Info Entries** | Zero to six links in the Scene's **More Info** menu. Each has the **Text** visitors see and a **URL**. |
| **Number of Media Entries** | Zero to six links in the **Media** menu, usually photos or videos. For each, choose **Within this site** and pick the file from the Media Library, or **Outside of this site** and enter a URL. Give each a **Link Text**. |

Links are checked when you save, and a warning tells you if one couldn't be reached.

### Illustration options

| Field | Options | What it does |
|:--|:--|:--|
| **Full Screen Button** | No, Yes | Adds a **Full Screen** button so visitors can see the illustration in detail. |
| **Text Toggle** | No Toggle, Toggle Default Off, Toggle Default On | If the SVG has a `text` layer, adds a **Show Text / Hide Text** button and sets whether the text starts visible. **No Toggle** always shows the text. |
| **Icon Visibility in Scene, If No Associated Modal** | Keep icons as they are, Hide icons, Make icons semi-transparent, Color in icons with specific color | What happens to icons that have no Modal yet, or whose Modal is a draft. See below. |

#### Icon visibility

You don't have to finish every icon before a Scene goes live. Icons with no published Modal can be:

- **Kept as they are**: shown normally, but they don't highlight or respond to clicks.
- **Hidden** completely.
- **Made semi-transparent**: dimmed, with a *Not currently available* tooltip. The faded vehicle in the foreground of **Example Scene 3 (Space)** is an example.
- **Colored in** with the color you choose in **Color For Icons With No Associated Modal**.

![Example Scene 3 (Space), with an unconnected vehicle in the foreground shown semi-transparent]({{ '/assets/images/scene-space.jpg' | relative_url }})

### Table of contents and highlight colors

**Table of Contents Style** controls the list beside the illustration:

| Style | What visitors see | Example |
|:--|:--|:--|
| **List** (default) | One list of icons. No sections. | Example Scene 1 (Default) |
| **Sectioned List** | Icons grouped under section headings. | Space Base |
| **Accordion** | Sections that expand and collapse. | Space Dome |

Within a list or section, icons are sorted by their Modal's **Icon order**, then alphabetically.

| Field | What it does |
|:--|:--|
| **Scene Hover Color** / **Scene Hover Text Color** | The highlight color of an icon under the pointer, and the text color used with it. |
| **Number of Scene Sections** | For sectioned lists and accordions: one to six sections. Each needs a **Section Title**. Assign each Modal to a section with its **Icon Section** field. |
| **Single Color For Sections** | **Yes** uses the scene hover colors for every section. **No** gives each section its own **Section Hover Color** and **Section Hover Text Color**, so icons light up in their section's color. |

![The Space Base editor: Order, Full Screen Button, Text Toggle, Icon Visibility, Table of Contents Style set to Sectioned List, and two sections with their own colors]({{ '/assets/images/scene-edit-display.png' | relative_url }})

![Space Dome, whose table of contents is an accordion with two sections]({{ '/assets/images/scene-accordion.jpg' | relative_url }})

### Preview

**Preview Scene (Desktop Mode)** and **Preview Scene (Mobile Mode)** at the bottom of the form, and the matching links in the top toolbar, show your unsaved changes.

## Checklist

- The illustration displays and its icons highlight when you hover over them.
- Every icon has a Modal, or the icon visibility setting handles the ones that don't yet.
- The table of contents is in the order you want, with sections titled.
- More Info and Media links work.
- The Scene and its Instance are **Published**.
- The mobile preview shows a sensible button grid.

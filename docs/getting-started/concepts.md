---
title: How Graphic Data is organized
parent: Getting started
nav_order: 4
permalink: /concepts/
---

# How Graphic Data is organized
{: .no_toc }

1. TOC
{:toc}

---

Graphic Data content has five levels. Each level belongs to the one above it:

```mermaid
flowchart LR
    T["Instance Type<br/><small>groups Instances on the front page</small>"] --> I["Instance<br/><small>a section of the site</small>"]
    I --> S["Scene<br/><small>a page with a clickable illustration</small>"]
    S --> M["Modal<br/><small>what one icon does</small>"]
    M --> F["Figure<br/><small>a chart, map, table or image</small>"]
```

Because of this, you always create content from the top down. Before you can create a Figure, its Instance Type, Instance, Scene and Modal must exist. To create a Modal, you only need an Instance Type, an Instance and a Scene.

The examples on this page come from the [tutorial content]({{ '/tutorial/' | relative_url }}).

## Instance Types

An **Instance Type** is a category of Instances. On the front page, each Instance Type is a heading with a short description, followed by a tile for each of its Instances. In the navigation bar, each Instance Type is a drop-down menu of its Instances.

![The demo front page: the heading First Instance Type with its description and two Instance tiles]({{ '/assets/images/front-page.jpg' | relative_url }})

The tutorial has two Instance Types. **First Instance Type** contains Example Instances 1 and 2. **Second Instance Type** contains Example Instance 3. On Sanctuary Watch, the Instance Types are regions, and each Instance is a sanctuary.

[Instance Types reference]({{ '/instance-types/' | relative_url }})

## Instances

An **Instance** is a self-contained section of the site, such as one sanctuary, one program or one project. It has its own tile on the front page, its own entry in the navigation bar and its own footer columns. Inside an Instance, the navigation bar lists its Scenes and pages.

Every Instance has an **overview**: the Scene or page that visitors see first when they select its tile.

[Instances reference]({{ '/instances/' | relative_url }})

## Scenes

A **Scene** is a page built around a clickable illustration in SVG format. The illustration is divided into named **icons**. Each icon is wired to a Modal, and a table of contents beside the illustration lists the same icons for visitors who prefer text links. On phones, the icons become a grid of buttons.

![Example Scene 1 (Default): a plain illustration with twelve labeled circles, and a list of the same icons beside it]({{ '/assets/images/scene-default.png' | relative_url }})

There are two kinds of Scenes, which differ only in how they're used:

- An **overview scene** is the landing page of an Instance. In the tutorial, **Overview** introduces Example Instance 1, and its three robots link to the other three Scenes.
- A **thematic scene** goes into depth on one topic and is reached from the overview scene or the navigation bar.

[Scenes reference]({{ '/scenes/' | relative_url }}) · [Creating SVG illustrations]({{ '/creating_svg_files/' | relative_url }})

## Modals

A **Modal** defines what happens when a visitor clicks one icon. Usually that's a pop-up window, the *modal window*, but a Modal can instead open another Scene, a WordPress page or an external website.

A modal window has a title, an introduction (the tagline), optional **More Info** and **Media** link lists, and one to six **tabs** that organize its figures by topic.

![The Bar Chart modal window: title, introduction, More Info and Media menus, three topic tabs and the first figure]({{ '/assets/images/modal-anatomy.png' | relative_url }})

[Modals reference]({{ '/modals/' | relative_url }})

## Figures

A **Figure** is one piece of content inside a modal tab: a chart, map, table, image, image carousel, comparison slider or block of custom code. A tab can hold several figures, one above another. Each figure has an optional title, a short caption, an optional extended caption under **More Details**, and links to its monitoring program and data.

[Figures reference]({{ '/figures/' | relative_url }}) · [Figure types]({{ '/figure-types/' | relative_url }})

## Pages and the About page

Ordinary WordPress **pages** can be attached to an Instance and shown in its navigation bar, or set as its overview. A single **About** page describes the site as a whole and appears in the main navigation bar.

[Pages and the About page]({{ '/pages-and-about/' | relative_url }})

## Status: what visitors can see

Instances, Scenes, Modals and Figures each have their own **Status** field (Draft or Published), separate from WordPress's own publishing. Content is visible to visitors only when it and everything above it are published. For example, a published Figure in a draft Modal stays hidden.

This lets you go live with part of a Scene and finish the rest later. Icons whose Modal is still a draft can be hidden, dimmed or recolored; see [Icon visibility]({{ '/scenes/#icon-visibility' | relative_url }}). Instances also have a **Coming soon** status, which shows the tile on the front page without linking it to anything yet.

The site's sitemap (`/wp-sitemap.xml`), which search engines read, follows the same status: it lists published Scenes of published Instances, and the About page if it is published. Modals and Figures are not listed separately, because they are part of a Scene.

## How the levels map to the screen

| Level | Where visitors see it | Where you edit it |
|:--|:--|:--|
| Instance Type | Front page headings; navigation drop-down menus | **Instance Types** |
| Instance | Front page tiles; the Instance's navigation bar and footer | **Instances** |
| Scene | A page with a clickable illustration and table of contents | **Scenes** |
| Modal | The window that opens when an icon is clicked | **Modals** |
| Figure | One item in a modal tab | **Figures** |

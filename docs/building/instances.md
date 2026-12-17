---
title: Instances
parent: Building a site
nav_order: 2
permalink: /instances/
---

# Instances
{: .no_toc }

An Instance is a self-contained section of your site, such as one sanctuary, program or project. It has a tile on the front page, its own navigation bar and its own footer. Instances contain [Scenes]({{ '/scenes/' | relative_url }}) and can also contain [pages]({{ '/pages-and-about/' | relative_url }}).
{: .fs-5 .fw-300 }

1. TOC
{:toc}

---

## What visitors see

- **On the front page**, a tile with the Instance's image and title, under its [Instance Type]({{ '/instance-types/' | relative_url }}).
- **In the navigation bar**, the Instance's short title in its Instance Type's menu.
- **Inside the Instance**, a navigation bar with the Instance title and links to its Scenes and pages, and a footer with up to three columns of your own.

![Example Scene 1 (Default), with the Example Instance 1 navigation bar listing the Instance's scenes and Example Page 1]({{ '/assets/images/scene-header.jpg' | relative_url }})

Selecting the tile opens the Instance's **overview**: a Scene or a page that introduces it. In the tutorial, Example Instance 1 opens on its **Overview** scene.

{: .note }
The overview has to exist before you can choose it, so a new Instance is usually saved without one at first. Save the Instance, create its first Scene, then come back and set **Overview page or scene**.

## Create an Instance

Go to **Instances → Add New Instance**, fill in the fields and select **Save**.

![The Instance editor, with Example Instance 1's title, short title, URL component, instance type, overview, status, tile image and colors]({{ '/assets/images/instance-edit.png' | relative_url }})

## Fields

| Field | Required | What it does |
|:--|:--|:--|
| **Instance Title** | Yes | The full name, shown on the front page tile and at the top of the Instance's navigation bar. Keep it to a few words. |
| **Short title** | Yes | A shorter name for the Instance Type's menu in the navigation bar. Aim for 20 characters or fewer. |
| **URL component** | Yes | The part of the web address for this Instance, for example `example-instance-1` in `https://yoursite.org/example-instance-1/overview/`. Use lowercase letters, numbers and dashes, and make it unique. |
| **Instance type** | Yes | The [Instance Type]({{ '/instance-types/' | relative_url }}) this Instance belongs to. |
| **Overview page or scene** | Recommended | The Scene or page that visitors see first. Without one, the tile has nowhere to go and you'll see a warning when you save. |
| **Status** | Yes | **Draft** hides the Instance. **Coming soon** shows its tile, labeled *Coming Soon*, but doesn't link it anywhere. **Published** makes it live. |
| **Tile image** | Recommended | The front page tile picture. See the requirements below. |
| **Legacy content** / **Legacy content URL** | No | Set to **Yes** to send the tile to another web address, such as an older version of the site, instead of the overview. |
| **Tile background color** / **Tile text color** | No | Colors of the Instance's tile on phones, where tiles are shown as buttons. Choose colors with good contrast. |
| **Number of instance footer columns** | No | Zero to three footer columns that appear only in this Instance. Each needs a **Column header** and **Column content**. |

### Tile image requirements

The image is checked when you save:

- It must be a pixel image such as JPEG or PNG, not an SVG.
- It must be **exactly 25% wider than it is tall** (a 5:4 ratio).
- It must be between **250 × 200** and **1000 × 800** pixels. **500 × 400** is recommended.

Keep file sizes small (under 1 MB) so the front page loads quickly.

### Footer columns

Instance footer columns appear to the left of the site-wide footer, which is set in [Settings]({{ '/settings/#site' | relative_url }}). The column content is formatted text, so it can include links and lists.

![The Number of instance footer columns field set to 3, with Footer column 1's header and content]({{ '/assets/images/instance-footer.png' | relative_url }})

## Checklist

- The title, short title and URL component are set.
- The tile image is 5:4 and loads on the front page.
- The overview Scene or page exists and is selected.
- Status is **Published**, or **Coming soon** if you want to announce the Instance first.

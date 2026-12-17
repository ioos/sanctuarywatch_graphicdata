---
title: Graphic Data blocks
parent: Building a site
nav_order: 8
permalink: /blocks/
---

# Graphic Data blocks
{: .no_toc }

Graphic Data adds four blocks to the WordPress block editor, so that figures, scenes, modal windows and Instance tiles can be placed in ordinary pages and posts. Find them by typing **Graphic Data** in the block inserter.
{: .fs-5 .fw-300 }

1. TOC
{:toc}

---

## The blocks

| Block | What it shows |
|:--|:--|
| **Graphic Data - Figure** | One figure, exactly as it appears in its modal window, including interactive charts, maps, tables, carousels and sliders. |
| **Graphic Data - Scene** | A Scene's clickable illustration. Clicking its icons opens their Modals. |
| **Graphic Data - Modal** | A modal window's content, with its tabs and figures, laid out in the page instead of a pop-up. |
| **Graphic Data - Instance** | An Instance's front page tile, linked to its overview (or labeled *Coming Soon*). |

Only published content can be shown. A block whose content is a draft shows nothing to visitors.

## Choose the content

Each block opens with a picker. Type part of a title, or a post ID, into the search box, or open **Full list** and narrow it by Instance (and, for figures, by Scene, Modal and figure type). If you've turned on [Show post IDs]({{ '/editing/#show-post-ids' | relative_url }}), IDs appear in the list too.

{: .tip }
Several figures can share a title, for example the same chart in different scenes. Searching by post ID always finds the one you mean.

## Size and appearance

Select the block, then use the settings sidebar.

**Figure block**

| Panel | Settings |
|:--|:--|
| **Figure dimensions** | **Desktop width** and unit (%, px, rem or vw); **Use desktop width on mobile**, or a separate **Mobile width** for screens 768 pixels wide or narrower; **Maximum width** (0 for none); **Height** (0 for automatic); **Horizontal alignment**. |
| **Figure appearance** | Background color; **Show border** with its color and **Border thickness**; **Corner radius**; **Inner padding**. |

**Scene and Modal blocks** have the same kinds of settings: width and unit, maximum width, height, alignment, background color, border, corner radius and inner padding. The Modal block also sets the background colors of the selected and unselected tabs. Both show a **Mobile preview** in the editor.

**Instance block** has a width and unit, and a maximum width.

{: .note }
A fixed height on a Figure block applies to the figure's viewing area. For image carousels and comparison sliders, it sets the height of the image area.

## Blocks and Content Transfer

When pages are exported with [Content Transfer]({{ '/content-transfer/' | relative_url }}), the IDs inside Graphic Data blocks are updated to point at the imported copies of the figures, scenes, modals and Instances on the destination site.

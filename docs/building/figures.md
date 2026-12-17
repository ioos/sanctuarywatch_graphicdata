---
title: Figures
parent: Building a site
nav_order: 6
permalink: /figures/
---

# Figures
{: .no_toc }

Figures are the charts, maps, tables, images and other content inside a [modal window]({{ '/modals/' | relative_url }}). Each figure belongs to one tab of one Modal, and a tab can hold as many figures as you like, one above another. This page covers the fields every figure has. The fields that depend on the kind of figure are described in [Figure types]({{ '/figure-types/' | relative_url }}).
{: .fs-5 .fw-300 }

1. TOC
{:toc}

---

## What visitors see

![A figure in the Line Chart modal: the figure number, Share and Close links, title, monitoring program link, the chart, and its caption]({{ '/assets/images/fig-line-evaluation.png' | relative_url }})

From top to bottom, a figure shows:

- an **information bar** with the figure's number in its tab (*Figure 1 of 1*), **Share** and **Close**, plus **Edit Figure** for signed-in editors;
- the **Figure Title**, if there is one;
- the **Monitoring program** and **Data** links, if there are any (here, *Moonbase*);
- the **figure** itself;
- the **short caption**;
- **More Details…**, which expands to show the extended caption, if there is one.

By default the monitoring program and data links sit in their own gray bar. [Settings → Modals & Figures]({{ '/settings/#modals--figures' | relative_url }}) can move them into the information bar instead, and can give alternate figures in a tab a shaded background.

## Create a Figure

1. Make sure the Modal and its tab titles are saved.
2. Go to **Figures → Add New Figure**.
3. Choose the **Instance**, **Scene**, **Icon** (the Modal) and **Tab**.
4. Choose the **Figure type** and fill in its fields. See [Figure types]({{ '/figure-types/' | relative_url }}).
5. Add a title and captions.
6. Use **Preview Figure (Desktop Mode)** to check it, then set **Status** to **Published** and select **Save**.

{: .tip }
To make a figure like one you already have, open the existing figure and select **Duplicate Figure** in the top toolbar. The copy is a new draft with all of the saved settings, ready to change. See [Editing and previewing]({{ '/editing/#duplicate-a-figure' | relative_url }}).

![The Figure editor: Figure Post Title, Status, Instance, Scene, Icon, Tab and Order]({{ '/assets/images/figure-edit-top.png' | relative_url }})

## Fields

### Placement

| Field | Required | What it does |
|:--|:--|:--|
| **Figure Post Title** | Yes | A name for the figure in the dashboard. Visitors never see it, so make it easy to find, for example *Kelp canopy area, 2000–2024 (Channel Islands)*. |
| **Status** | Yes | **Published** shows the figure, as long as its Modal, Scene and Instance are published. **Draft** hides it. |
| **Instance**, **Scene** | Yes | Where the figure's Modal is. Each list is narrowed by the choice above it. |
| **Icon** | Yes | The Modal the figure appears in, listed by Modal title. |
| **Tab** | Yes | The tab in that Modal. |
| **Order** | No | The figure's position within the tab, when the tab has more than one figure. Lower numbers come first. |

### Links

![Monitoring program link and Data link fields, Figure type, Figure Title and title formatting]({{ '/assets/images/figure-edit-links.png' | relative_url }})

| Field | What it does |
|:--|:--|
| **Monitoring program link** | **Text** and **URL** for the program or study that produced the figure. Shown with a clipboard icon. |
| **Data link** | **Text** and **URL** for the underlying data, such as a data portal or a downloadable file. Shown with a database icon. |

Both are optional and are checked when you save.

### Type and title

| Field | What it does |
|:--|:--|
| **Figure type** | **Internal image**, **External image**, **Interactive** or **Code**. Interactive figures then have an **Interactive Type**: bar chart, time series, table, map, image carousel or image comparison slider. See [Figure types]({{ '/figure-types/' | relative_url }}). |
| **Figure Title** | A title shown above the figure. Leave it blank for no title. |
| **Figure Title Formatting** | Alignment (left, center or right), **Bold** and **Larger font**. |

### Captions

![The Short figure caption and Extended caption editors]({{ '/assets/images/figure-captions.png' | relative_url }})

| Field | What it does |
|:--|:--|
| **Short figure caption** | One or two sentences directly below the figure: what it shows and why it matters. |
| **Extended caption** | Shown when visitors expand **More Details…**: methods, caveats, sources and credits. If it's blank, the section is empty. |

Both captions are formatted text, so they can include links, lists and emphasis.

### Preview

**Preview Figure (Desktop Mode)** and **Preview Figure (Mobile Mode)**, and the matching links in the top toolbar, show your unsaved figure in its modal window. For interactive figures, the preview is also where the chart is generated, so preview after every change to the data or settings.

## Behind the scenes: standalone figure pages

When you save a published figure, Graphic Data also writes two standalone web pages for it: one with the figure and its context, and one with the figure alone. They are used by the **Share** menu's embed codes and keep working even if they're embedded on another website. See [Sharing and embedding]({{ '/sharing/' | relative_url }}).

## Checklist

- The figure is in the right Modal and tab, and in the right order within the tab.
- The preview shows the figure correctly on desktop and on mobile.
- The short caption states the key message; details are in the extended caption.
- Monitoring program and data links work.
- Status is **Published**.

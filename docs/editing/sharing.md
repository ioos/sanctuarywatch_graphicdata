---
title: Sharing and embedding figures
parent: Editing and maintaining content
nav_order: 1
permalink: /sharing/
---

# Sharing and embedding figures
{: .no_toc }

Every figure can be linked to directly or embedded in another website.
{: .fs-5 .fw-300 }

1. TOC
{:toc}

---

## The Share menu

Each figure in a modal window has a **Share** menu above it.

![The Share menu open above a figure, with Embed Figure & Context, Embed Figure Only and Copy Figure Link]({{ '/assets/images/fig-share.png' | relative_url }})

| Option | Copies to the clipboard |
|:--|:--|
| **Embed Figure & Context** | HTML code for an iframe showing the figure with its title, resource links and captions. |
| **Embed Figure Only** | HTML code for an iframe showing just the figure and its title. |
| **Copy Figure Link** | A short link that opens the figure in its Scene, modal window and tab. |

Paste embed code into any web page or content system that accepts HTML. The iframe is full width; adjust its `min-height` if the figure needs more or less room.

## Short links

Figures and Modals have short, stable links:

| Link | Opens |
|:--|:--|
| `https://your-site/f/<ID>/` | The figure's Scene, with its modal window open at the figure's tab. |
| `https://your-site/m/<ID>/` | The Modal's Scene, with that modal window open. |

These keep working if you rename the Scene or the figure's title. They're also what the **View** links in the Figures and Modals lists open. To find an ID, turn on [Show post IDs]({{ '/editing/#show-post-ids' | relative_url }}).

If the Figure or Modal is a draft, or its Scene is, the link shows visitors a page saying it's unavailable.

In a page that uses the [Figure or Scene blocks]({{ '/blocks/' | relative_url }}), **Copy Figure Link** copies the page's address with a link to the figure on it.

## Standalone figure pages

The embed codes point to two standalone HTML pages that Graphic Data generates for each published figure when it's saved: one with the figure's context and one with the figure only. They're stored with the figure's data in `wp-content/data/figure_<ID>/` and work without the rest of the site.

Because they're generated, they need regenerating when something they depend on changes:

- **Saving a figure** regenerates its pages.
- **After an update that corrects how charts are drawn**, [redraw the charts]({{ '/content-transfer/#redraw-charts-after-an-update' | relative_url }}).
- **After a Content Transfer import, a domain change, or a change to the [Figure resource links setting]({{ '/settings/#modals--figures' | relative_url }})**, rebuild them from [Content Transfer → Standalone figure HTML]({{ '/content-transfer/#rebuild-standalone-figure-html' | relative_url }}).

{: .note }
Figures that aren't published don't get standalone pages, and their embeds and short links don't show them.

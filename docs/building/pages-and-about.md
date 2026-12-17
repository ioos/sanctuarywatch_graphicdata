---
title: Pages and the About page
parent: Building a site
nav_order: 7
permalink: /pages-and-about/
---

# Pages and the About page
{: .no_toc }

Alongside Scenes, a Graphic Data site can include ordinary WordPress pages, attached to an Instance or shared across the site, and one About page that describes the whole site.
{: .fs-5 .fw-300 }

1. TOC
{:toc}

---

## WordPress pages

Use pages for content that isn't built around an illustration: methods, glossaries, contact details or longer narratives. Pages are written in the WordPress block editor, so they can include text, images, layout blocks and Graphic Data's own [blocks]({{ '/blocks/' | relative_url }}) for figures, scenes, modals and Instance tiles.

### Attach a page to an Instance

In the block editor's **Page** settings sidebar, the **Instance** panel has three settings:

| Setting | What it does |
|:--|:--|
| **Instance** (required) | **An Instance**: the page belongs to that Instance and uses its navigation bar and footer, like *Example Page 1* in Example Instance 1. **Global**: the page belongs to the site as a whole and uses the front page's navigation. **None** (the default): the page isn't browsable; visitors who open it are sent to the front page. |
| **Include in navigation bar?** | Adds the page to its Instance's navigation bar. |
| **Order** | The page's position in the navigation bar, from 1 to 10, among the Instance's Scenes. |

{: .warning }
New pages start with the Instance set to **None**, so they redirect to the front page until you choose an Instance or **Global**.

A page attached to an Instance can also be the Instance's **overview**, which is what visitors see when they select its front page tile, or the destination of a Modal whose icon action is **Link to Page**.

### Title appearance

The **Title Appearance** panel in the page settings sets the page title's **Alignment** (theme default, left, center or right) and its **Left padding** and **Right padding** (0 to 200 pixels). Leave them blank to use the theme's defaults.

## The About page

The About page introduces the site: who runs it, where the content comes from and how to get in touch. When it's published, **About** appears in the main navigation bar.

![The tutorial's About Graphic Data page: a central introduction with a Learn More link, and two boxes titled Graphic Data Credits and Learn More]({{ '/assets/images/about-page.jpg' | relative_url }})

There is one About page per site. Edit it from **About Page** in the dashboard menu.

![The About page editor, showing Status and the Central About Content fields]({{ '/assets/images/about-edit.png' | relative_url }})

| Field | Required | What it does |
|:--|:--|:--|
| **Status** | Yes | **Published** shows the page and its navigation link. |
| **Central content: main** | Yes | The introduction at the top of the page. |
| **Central content: detail** | No | More text, revealed when visitors select **Learn More…** under the introduction. |
| **Number of About Boxes** | No | Zero to ten boxes below the introduction. |
| **Box title**, **Box content: main** | Yes, for each box | The box heading and its text. |
| **Box content: detail** | No | More text, revealed by the box's own **Learn More…**. |

When you export whole Instances with [Content Transfer]({{ '/content-transfer/' | relative_url }}), you can include the About page. Importing it replaces the About page on the destination site.

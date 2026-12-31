---
title: Settings
parent: Site administration
nav_order: 1
permalink: /settings/
---

# Settings
{: .no_toc }

Site-wide options live in two places: **Graphic Data → Settings** for content behavior, and **Appearance → Customize** for the theme's header and colors.
{: .fs-5 .fw-300 }

1. TOC
{:toc}

---

## Site

![The Site tab of Graphic Data Settings: Front Page Introduction, Front Page Break Text and the Site-wide Footer]({{ '/assets/images/settings-site.png' | relative_url }})

| Setting | What it does |
|:--|:--|
| **Front Page Introduction** | Formatted text at the top of the front page, above the Instance tiles. Doesn't apply when the theme's **Single Instance View** is on. |
| **Front Page Break Text** | A word or phrase in Instance names that should start a new line on the front-page tiles. Leave it blank for normal wrapping. |
| **Site-wide footer title** and **content** | The first column of the footer on every page. Leave the title blank for no site-wide footer. Each Instance can add its own footer columns (see [Instances]({{ '/instances/' | relative_url }})). |
| **Should all links open in a new tab by default?** | If checked, every Scene and Modal **More Info** and **Images** link opens in a new tab, and so do links in taglines and figure captions by default. Individual caption and tagline links can still be set to open in the same tab. |

## Modals & Figures

### Modal tab styles

These control how the tab buttons at the top of modal windows look across the whole site.

![The Modal Tab Styles settings: layout, desktop tab size, spacing, justification, button corners, selected tab colors and topic prompt]({{ '/assets/images/settings-modals.png' | relative_url }})

| Setting | Choices |
|:--|:--|
| **Layout** | **Standard grid** (equal-width buttons), **Compact wrap** (each button fits its label), **Folder tabs** (fitted, with a classic tab outline), **Standard grid folder tabs** (equal widths with the tab outline), or **Classic mode** (the original folder-style tabs; turns off the other style controls). |
| **Desktop tab size** | Large (the default), Medium or Small. |
| **Spacing between tabs** | In pixels; blank uses the default. |
| **Justification** | Where the buttons sit across the window. |
| **Button corners** | Layout default, Slightly rounded, Rounded or Pill. |
| **Selected tab highlight**, **text color** and **border color** | Pick colors, or use the theme color and automatic contrast. |
| **Topic prompt** and **Topic prompt text** | Whether a prompt such as *Select a Topic:* appears before the tabs on desktops, and where. On phones, the tabs become a dropdown that always shows the prompt. |
| **Selected tab arrow** | Adds a small arrow under the selected tab. |

### Figures in modals

| Setting | What it does |
|:--|:--|
| **Modal figure backgrounds** | Alternates the background color of figures in a tab that has more than one, so readers can tell where one ends and the next begins. Choose the color. |
| **Figure resource links** | Condenses each figure's Monitoring Program and Data links into the figure's info bar instead of a separate gray bar. After changing it, rebuild the standalone pages of every figure from [Content Transfer]({{ '/content-transfer/#rebuild-standalone-figure-html' | relative_url }}). |

## Advanced

![The Advanced tab: Interactive Figure Defaults, and Google Analytics and Tags]({{ '/assets/images/settings-advanced.png' | relative_url }})

### Interactive figure defaults

Default styles for each series of new line charts and bar charts: colors, line types, markers, fill patterns and so on. Editors apply them to a chart with **Apply Custom Line Styles to All Lines** or **Apply Custom Bar Styles to All Bars**. Set them to your organization's palette to keep charts consistent.

### Google Analytics and Tags

| Setting | What it does |
|:--|:--|
| **Google Analytics Measurement ID** | Your GA4 measurement ID (`G-…`). Adds Google Analytics to every page. Without an ID, nothing is loaded from Google Analytics. |
| **Google Tags Container ID** | Your Google Tag Manager container ID (`GTM-…`). Without an ID, Tag Manager isn't loaded. |
| **Download Container File** | With both IDs entered, downloads a ready-made container to import into Google Tag Manager. It records Graphic Data events such as Scene and modal views, tab views, figure loads and link clicks, each with the Scene, Modal or Figure ID. |

Use [Site Analytics]({{ '/site-analytics/' | relative_url }}) to view the results in WordPress.

### Front page code block

HTML or embed code shown as the first element under the navigation bar on the front page, such as an announcement banner. Only administrators can edit it.

{: .warning }
The code block isn't checked or sanitized. Only enter code from a trusted source.

## Tutorial

Installs or removes the [tutorial content]({{ '/tutorial/' | relative_url }}): example Instances, Scenes, Modals, Figures, pages and an About page.

![The Tutorial tab, with the tutorial installed and a Remove Tutorial Content button]({{ '/assets/images/settings-tutorial.png' | relative_url }})

{: .warning }
Removing the tutorial permanently deletes all of its content, including any changes you made to it. It also clears the front page introduction, the site-wide footer and the front page code block.

## Theme options (Appearance → Customize)

| Section | Settings |
|:--|:--|
| **Header Row** | An optional row above the main header, with a background color and a linked image exactly 433 × 50 pixels, its alternative text, and the name shown in the breadcrumb row. Typically used for a parent organization's logo. |
| **Other Settings** | **Enable Site Logo & Site Name Row** above the navigation bar. **Single Instance View**: choose an Instance to use its overview as the home page and its navigation and footer across the whole site, for sites with only one Instance. |
| **Theme Colors** | Six colors used throughout the theme: the navigation bar, breadcrumb bar, titles, the Scene table of contents and buttons, and the page background. Each color's description lists where it's used. |

The site logo and name are set in the Customizer's **Site Identity** section.

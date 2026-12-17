---
title: Modals
parent: Building a site
nav_order: 5
permalink: /modals/
---

# Modals
{: .no_toc }

A Modal decides what happens when a visitor clicks one icon in a [Scene]({{ '/scenes/' | relative_url }}). Usually it opens a **modal window**: a pop-up with an introduction, link menus and tabs of [Figures]({{ '/figures/' | relative_url }}). A Modal can instead go to another Scene, a WordPress page or an external website.
{: .fs-5 .fw-300 }

1. TOC
{:toc}

---

## What visitors see

![The Bar Chart modal window from the tutorial]({{ '/assets/images/modal-anatomy.png' | relative_url }})

A modal window has:

1. the **Modal Title** at the top;
2. the **tagline**, an introduction to the topic;
3. **More Info** and **Media** menus of links, if you add any;
4. one to six **tabs**, each holding one or more figures. Visitors switch topics with the tabs, which are styled site-wide in [Settings → Modals & Figures]({{ '/settings/#modals--figures' | relative_url }}).

On phones, the tabs become a drop-down topic picker with a prompt (set in **Topic prompt text**), and the window fills the screen.

<img src="{{ '/assets/images/mobile-modal.jpg' | relative_url }}" width="320" alt="The Table modal window on a phone, with the topic picker above the first table">

Every Modal also has a stable web address, `/m/<ID>/`, which opens its Scene with the window already open. See [Sharing and embedding]({{ '/sharing/' | relative_url }}).

## Create a Modal

1. Save the Scene first, so that its icons are available.
2. Go to **Modals → Add New Modal**.
3. Choose the **Instance**, then the **Scene**, then the **Icon** this Modal belongs to.
4. Choose the **Icon Action** and fill in the fields it shows.
5. For a modal window, add a tagline, links and tab titles.
6. Select **Save**, then create the [Figures]({{ '/figures/' | relative_url }}) for each tab.

![The Modal editor: title, status, instance, scene, icon, icon order and icon action]({{ '/assets/images/modal-edit-top.png' | relative_url }})

## Fields

### Placement

| Field | Required | What it does |
|:--|:--|:--|
| **Modal Title** | Yes | The window title, and the icon's name in the Scene's table of contents. |
| **Modal Status** | Yes | **Published** makes the icon clickable. While it's a **Draft**, the icon follows the Scene's [icon visibility]({{ '/scenes/#icon-visibility' | relative_url }}) setting. |
| **Instance** | Yes | The Instance the Scene belongs to. |
| **Scene** | Yes | The Scene containing the icon. Only Scenes in the chosen Instance are listed. |
| **Icons** | Yes | The icon in the Scene's illustration that this Modal belongs to. Each icon should have only one Modal; you'll see a warning if another Modal already uses it. |
| **Icon order** | No | The icon's position in the Scene's table of contents. Lower numbers come first; icons with the same number are sorted alphabetically. |
| **Icon Section** | If the Scene has sections | The table of contents section this icon is listed under. |

### Icon action

| Icon Action | What happens | Extra field |
|:--|:--|:--|
| **Open Modal** (default) | Opens the modal window. | |
| **Link to Scene** | Goes to another Scene, typically a thematic scene from an overview scene. | **Icon Scene Out** |
| **Link to Page** | Goes to a WordPress page on this site. | **Icon Page Out** |
| **Link to External URL** | Goes to another website. | **Icon External URL** |

In the tutorial, the robots in the **Overview** scene use **Link to Scene**, and the **Page** and **External-Link** icons use the other two link actions.

The remaining fields apply only to **Open Modal**.

### Window content

![The Bar Chart modal window with its More Info menu open, showing two links]({{ '/assets/images/modal-info-open.png' | relative_url }})

| Field | What it does |
|:--|:--|
| **Modal Tagline** | Formatted introduction at the top of the window. |
| **Number of Info Entries** | Zero to six links in the window's **More Info** menu, each with **Text** and **URL**. |
| **Number of Media Entries** | Zero to six links in the **Media** menu. Each points either to a file **Within this site** (chosen from the Media Library) or to a URL **Outside of this site**. |

### Tabs

**Number of Modal Tabs** sets how many topic tabs the window has, from one to six. Give each a **Modal Tab Title**.

![Number of Modal Tabs set to 3, with three tab titles, each showing its display order and Move Up and Move Down buttons]({{ '/assets/images/modal-edit-tabs.png' | relative_url }})

- **Move Up** and **Move Down** change the order in which tabs appear. *Display order: 1 of 3* shows each tab's current position; the first tab is the one visitors see when the window opens.
- The number in a tab's title field (*Modal Tab Title 2*) identifies the tab and stays the same when you move it. Figures are assigned to tabs by that identity, so reordering never moves figures between tabs.
- Reducing the count hides the highest-numbered tab titles, whatever their display order. Increasing it brings them back.

{: .tip }
After reordering tabs, check both **Preview Modal (Desktop Mode)** and **Preview Modal (Mobile Mode)**.

### Preview

**Preview Modal (Desktop Mode)** and **Preview Modal (Mobile Mode)**, and the matching links in the top toolbar, open the Scene with your unsaved Modal in its window.

## Checklist

- The Modal is attached to the right icon, and no other Modal claims the same icon.
- For **Open Modal**, every tab has a title and at least one published figure.
- The first tab is the one you want visitors to see first.
- Info and Media links work.
- The Modal, its Scene and its Instance are **Published**.

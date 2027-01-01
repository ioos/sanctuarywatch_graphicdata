---
title: Building a site
nav_order: 3
has_children: true
permalink: /building/
---

# Building a site

These pages cover each kind of Graphic Data content in the order you create it. Each page explains what the content does, then describes its fields.

| Step | Page | You'll need |
|:--|:--|:--|
| 1 | [Instance Types]({{ '/instance-types/' | relative_url }}) | A name for each group of Instances |
| 2 | [Instances]({{ '/instances/' | relative_url }}) | A tile image, 25% wider than it is tall |
| 3 | [Creating SVG illustrations]({{ '/creating_svg_files/' | relative_url }}) | A vector graphics editor (Illustrator or Inkscape) |
| 4 | [Scenes]({{ '/scenes/' | relative_url }}) | The SVG illustration |
| 5 | [Modals]({{ '/modals/' | relative_url }}) | One for each icon in the illustration |
| 6 | [Figures]({{ '/figures/' | relative_url }}) | Images, data files or code; see [Figure types]({{ '/figure-types/' | relative_url }}) |
| 7 | [Pages and the About page]({{ '/pages-and-about/' | relative_url }}) | Optional |
| 8 | [Graphic Data blocks]({{ '/blocks/' | relative_url }}) | Optional: place content in ordinary pages |

## How the edit screens work

The Instance, Scene, Modal, Figure and About editors share the same layout and conventions.

- **Required fields** have red titles ending in an asterisk (\*).
- **Save** is in the right-hand sidebar, which stays in view as you scroll down long forms.
- **Status** decides whether visitors can see the content. It's separate from WordPress's own *Published* date in the sidebar. See [Status: what visitors can see]({{ '/concepts/#status-what-visitors-can-see' | relative_url }}).
- **Preview** buttons at the bottom of the form, and **Preview (Desktop)** and **Preview (Mobile)** in the top toolbar, show your unsaved changes as visitors will see them.
- **Fields that depend on other fields** appear only when they apply. For example, the Scene list for a Modal fills in after you choose its Instance.

### When you save

Graphic Data checks your entries before saving, much as a spreadsheet checks a formula.

- An **error** (for example, a required field left blank, or a tile image of the wrong shape) stops the save. The form reloads with your entries intact and a list of what to fix at the top.
- A **warning** (for example, a link that couldn't be reached) lets the save go ahead but tells you what to check.
- **A chart that can't be drawn**, for example because its data file is gone, gives a message when you save a published Figure. Your settings are saved, but visitors keep seeing the chart as it was before, if there was one. Check the data file and the settings, and save again. A draft is saved without this message, so look at its preview before you publish it.

{: .tip }
Web addresses are checked automatically when you save. Some websites block automated checks, so a warning about a link doesn't always mean it's broken. Open it yourself to be sure.

### Finding your way around

- Each content type has its own menu in the dashboard: **Instance Types**, **Instances**, **Scenes**, **Modals**, **Figures** and **About Page**. The lists can be filtered by Instance, and by Scene or Modal where that applies.
- **Graphic Data → Search** searches the text of every field in every Instance, Scene, Modal and Figure.
- On the public site, signed-in editors see **Edit** links on every Scene, Modal and Figure. See [Editing and previewing]({{ '/editing/' | relative_url }}).

![The Graphic Data menus in the WordPress dashboard]({{ '/assets/images/admin-menu.png' | relative_url }})

---
title: Editing and maintaining content
nav_order: 5
has_children: true
permalink: /editing/
---

# Editing and maintaining content
{: .no_toc }

Tools for finding content, previewing changes, getting from a page to the right edit screen, reusing figures and undoing mistakes.
{: .fs-5 .fw-300 }

1. TOC
{:toc}

---

## Edit from the site

When you're signed in, the site itself links to the edit screens.

![A modal window with Edit Modal and Edit All Figures links in its header, and Edit Figure above the figure]({{ '/assets/images/edit-links.png' | relative_url }})

| Link | Where | Opens |
|:--|:--|:--|
| **Edit Scene** | The WordPress toolbar at the top of a Scene | The Scene's edit screen |
| **Edit Modal** | A modal window's header | The Modal's edit screen |
| **Edit All Figures** | A modal window's header | The Figures list, filtered to that Modal's figures |
| **Edit Figure** | Above each figure | That Figure's edit screen |

The links only appear for people who can edit that content.

## Preview before saving

The WordPress toolbar on Scene, Modal and Figure edit screens has preview links that show your unsaved changes as visitors would see them:

![The WordPress toolbar on a Figure edit screen: View Figure, Preview Figure (Desktop), Preview Figure (Mobile) and Duplicate Figure]({{ '/assets/images/toolbar-figure.png' | relative_url }})

- The same previews are at the bottom of each edit screen, as **Preview … (Desktop Mode)** and **Preview … (Mobile Mode)**. Use the mobile preview to check long titles, wide tables and crowded charts at phone width.
- **View** opens the saved, published version.

Edit screens check your entries when you save. Errors (such as a missing required field or a badly shaped image) stop the save and are listed at the top of the screen. Warnings, such as a link that can't be reached, let the save go ahead.

## Find content

### Search

**Graphic Data → Search** searches the titles and every text field of Instances, Scenes, Modals, Figures and the About page: captions, link text, URLs, taglines and so on. Select a column heading to sort the results, and a result to open its edit screen. Use it to find every figure that mentions a dataset, or every link to a page that has moved.

### List filters

The Scenes, Modals and Figures lists can be filtered by Instance, and the Figures list also by Scene and Icon (Modal). Your choices are remembered for 20 minutes, so you can open a figure and come back to the same filtered list. The list's own search box searches titles.

![The Figures list with Instance, Scene and Icon filters, and columns for Instance, Scene, Icon, Tab, Order, Type, Published and Status]({{ '/assets/images/figures-list.png' | relative_url }})

### Show post IDs

Each person can choose to show post IDs in the lists. Go to **Users → Profile** and check **Show post IDs in Instances, Scenes, Modals, and Figures**. IDs are useful when filling in a [bulk import spreadsheet]({{ '/content-transfer/#bulk-import-from-spreadsheets' | relative_url }}) or sharing a [short link]({{ '/sharing/#short-links' | relative_url }}).

![The Graphic Data post IDs option on the user profile screen]({{ '/assets/images/profile-ids.png' | relative_url }})

## Duplicate a figure

To make a figure like an existing one, duplicate it rather than starting from scratch:

- in the Figures list, hover over a figure and select **Duplicate**; or
- on a Figure edit screen, select **Duplicate Figure** in the WordPress toolbar.

The copy is titled *…&nbsp;- Copy*, sits in the same Modal and tab, and has the same settings and a copy of the data file. Its **Status** is **Draft**, so visitors don't see it until you publish it. The copy is made from the last saved version, so save your changes before duplicating.

## Compare and restore revisions

Every save of an Instance, Scene, Modal, Figure or the About page is kept as a revision, including all of its fields, not just the title.

1. Open the edit screen and expand **Post Revisions** near the bottom.
2. Select a revision to open the **Revisions** screen, which compares two versions field by field.
3. Use the slider to step through versions, and **Restore This Revision** to go back.

Restoring a Figure also restores the data file it used then: uploading a new file never overwrites an old one while a revision still uses it. Its standalone HTML is queued to be rebuilt.

The **Post Revisions** section appears once there's at least one earlier version.

## Delete content

Deleted posts go to the Trash, from which they can be restored for 30 days. Before deleting a Scene or Modal, decide what should happen to the Modals and Figures that belong to it: move them elsewhere, or delete them too.

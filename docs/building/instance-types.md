---
title: Instance Types
parent: Building a site
nav_order: 1
permalink: /instance-types/
---

# Instance Types
{: .no_toc }

Instance Types are the top level of Graphic Data. They group [Instances]({{ '/instances/' | relative_url }}) into sections of the front page and into drop-down menus in the navigation bar. Every Instance must belong to an Instance Type, so create at least one before you create an Instance.
{: .fs-5 .fw-300 }

1. TOC
{:toc}

---

## What visitors see

Each Instance Type is a section of the front page: its **Name** as a heading, its **Description** below, then a tile for each Instance. In the navigation bar, its **Navbar Name** opens a menu of the same Instances.

![The front page section for First Instance Type, with its description and the tiles for Example Instance 1 and Example Instance 2]({{ '/assets/images/front-page.jpg' | relative_url }})

*In the tutorial, **First Instance Type** (navbar name **Example 1**) contains Example Instances 1 and 2, and **Second Instance Type** (navbar name **Example 2**) contains Example Instance 3.*

## Create an Instance Type

Instance Types have a single screen for creating, editing and deleting them. Go to **Instance Types** in the dashboard menu.

![The Manage Instance Types screen: a form for a new Instance Type above a table of existing ones]({{ '/assets/images/instance-types.png' | relative_url }})

1. Fill in the fields under **Add New Instance Type**.
2. Select **Add New Instance Type**. It appears in the **Existing Instance Types** table.
3. To change one later, select **Edit** in its row. To remove it, select **Delete**.

{: .warning }
Deleting an Instance Type can't be undone. Move its Instances to another Instance Type first.

## Fields

| Field | Required | What it does |
|:--|:--|:--|
| **Name** | Yes | The heading for this section of the front page, for example *Pacific Islands*. |
| **Slug** | Yes | A unique identifier made of lowercase letters, numbers and dashes, for example `pacific-islands`. It's used internally and in [Content Transfer]({{ '/content-transfer/' | relative_url }}) files. |
| **Description** | No | Introductory text shown under the heading on the front page. |
| **Order** | Yes | The position of this section on the front page and in the navigation bar: 1 is first. Leaving gaps (10, 20, 30) makes it easy to insert another Instance Type later. |
| **Navbar Name** | Yes | The label of this Instance Type's menu in the navigation bar. Keep it short so the bar doesn't wrap. |

## Checklist

- The Name reads well as a front page heading.
- The Navbar Name is short.
- The Order puts the sections in the sequence you want.
- Every Instance Type has at least one published Instance; an empty section shows only its heading.

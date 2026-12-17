---
title: Users and permissions
parent: Site administration
nav_order: 2
permalink: /users-and-permissions/
---

# Users and permissions
{: .no_toc }

Graphic Data uses the standard WordPress roles. Use **Authors** for people who look after particular Instances, and **Editors** or **Administrators** for people who manage the whole site.
{: .fs-5 .fw-300 }

1. TOC
{:toc}

---

## What each role can do

| | Author | Editor | Administrator |
|:--|:--:|:--:|:--:|
| Edit Scenes, Modals and Figures | Assigned Instances only | ✓ | ✓ |
| Create and edit Instances, Instance Types, pages and the About page | | ✓ | ✓ |
| Write the code of Code figures | | | ✓ |
| Search, Figure Reports, Create SVG | ✓ | ✓ | ✓ |
| Settings, Site Checker | | ✓ | ✓ |
| Content Transfer | | Single figures only | ✓ |
| Site Analytics, Support, Front page code block | | | ✓ |
| Manage users and Instance assignments | | | ✓ |

## Assign Instances to Authors

Authors can only work on the Instances they've been assigned.

1. Go to **Users** and open the person's profile (or **Add New User**).
2. Set **Role** to **Author**. An **Instance Assignments** section appears.
3. Check the Instances they should be able to edit, then save.

An Author then sees only content from those Instances in the Scenes, Modals and Figures lists, in **Search** and in the Media Library's Instance filter. Opening any other Scene, Modal or Figure, or restoring one of its revisions, takes them back to the list. An Author with no assignments can't edit any Graphic Data content.

## Media Library

The Media Library has an **Instance** field on each file and an Instance filter, to keep images for different Instances apart. Authors see only their Instances in the filter.

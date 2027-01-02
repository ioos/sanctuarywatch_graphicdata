---
title: Site Checker
parent: Site administration
nav_order: 5
permalink: /site-checker/
---

# Site Checker
{: .no_toc }

**Graphic Data → Site Checker** looks for common problems across your content, so you can fix them before visitors find them.
{: .fs-5 .fw-300 }

![The Site Checker page, with an Instance list and a Run Content Checks button]({{ '/assets/images/site-checker.png' | relative_url }})

## Run the checks

Choose **All Instances** or one Instance, then select **Run Content Checks**. Link checking contacts every address in your content, so it can take a few minutes on a large site; progress is shown as it goes.

Each problem in the results links to the edit screen where it can be fixed.

## What it checks

| Check | Finds |
|:--|:--|
| **Broken Links** | Links in Instances, Scenes, Modals and Figures that don't respond or return an error, such as More Info, Images, Monitoring Program and Data links. |
| **Missing Alt Text** | Images from the Media Library used in Instances, Scenes, Modals and Figures that have no alternative text. Add it in the Media Library. |
| **Instance Issues** | Instances with no overview Scene selected, or whose overview Scene isn't published. |
| **Scene Issues** | Scenes whose illustration can't be found or read, and clickable icons in the illustration that have no published Modal, or more than one. |
| **Modal Issues** | Modal tabs with no Figure, and tabs whose only Figure isn't published. Icons that lead to a Page, another Scene or an external address have no tabs, so they aren't checked. |

Some results can be there on purpose, such as a Modal that you haven't finished yet. The placeholder Modal that comes with Graphic Data is one of them: it has no Figure.

## Download the results

When the checks are done, two buttons appear above the results. Each one puts all five reports in a single file:

| Button | Use it to |
|:--|:--|
| **Download as CSV** | Open the results in a spreadsheet, for example to sort them or to divide the work. Each problem is a row, and its last column has the address of the screen where you can fix it. |
| **Download as PDF** | Share or print the results. It has the name of the site, the Instance and the date, and its links work. People need to be logged in to open the edit screens. |

The file has the results that are on the page. After fixing something, run the checks again before you download a new one.

{: .tip }
Run the Site Checker before publishing a new Instance, and from time to time afterwards: external links break as other websites change.

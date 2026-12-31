---
title: Figure Reports
parent: Site administration
nav_order: 4
permalink: /figure-reports/
---

# Figure Reports
{: .no_toc }

**Graphic Data → Figure Reports** gathers an Instance's figures into a Word-compatible document or a PowerPoint slide deck, for reviewing content with colleagues, preparing a briefing, or keeping a record.
{: .fs-5 .fw-300 }

![The Figure Reports page, with an Instance list and a Choose Instance button]({{ '/assets/images/figure-reports.png' | relative_url }})

## Make a report

1. Choose an Instance and select **Choose Instance**.
2. The figures are listed by Scene and Modal. Check the ones to include, or **Select all figures**.
3. Under **Select export format**, choose **Document** or **Slide**.
4. Select **Export Figures**.

| Format | File | Contents |
|:--|:--|:--|
| **Document** | `figure-export.rtf`, which opens in Word, Pages, LibreOffice and Google Docs | A heading with the Instance name and date, then for each figure: its title, Scene and Modal, short and long captions, and image. |
| **Slide** | `export-figures.pptx`, for PowerPoint, Keynote and Google Slides | A title slide, then one slide per figure with its title, Scene and Modal, captions, image and slide number. |

Images, external images and interactive figures are included as pictures: interactive figures as a snapshot of the saved chart. Code figures get a placeholder note instead, and so do figures whose image is missing or can't be loaded. In a document, images of a kind that it can't hold, such as SVG, WebP and GIF, are converted to PNG.

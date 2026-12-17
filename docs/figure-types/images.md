---
title: Images
parent: Figure types
nav_order: 7
permalink: /figure-types/images/
---

# Images
{: .no_toc }

Use an image figure for a finished graphic: a chart made in another program, a photograph, a diagram or an infographic. The image can be stored in your site's Media Library (**Internal image**) or on another website (**External image**).
{: .fs-5 .fw-300 }

1. TOC
{:toc}

---

## Examples from the tutorial

The tutorial's **Image** modal has two tabs. **Internal link** has two Media Library images, *Illustration* and *Chart*, one above the other. **External link** shows an image hosted on another website.

![The Illustration figure: a space-themed illustration from the Media Library, with its caption]({{ '/assets/images/fig-image-internal.jpg' | relative_url }})

## Internal image

Choose **Internal image** for images you can upload to your site. This is the most reliable choice: the image lives with the rest of your content and is included in [Content Transfer]({{ '/content-transfer/' | relative_url }}) exports.

| Field | Required | What it does |
|:--|:--|:--|
| **Figure image** | Yes | Choose or upload the image in the Media Library. Its alternative text is set there. |
| **Open image to another URL when clicked?** | No | Makes the image a link. |
| **URL for image to open to when clicked** | If the box above is checked | Where the link goes, for example a full-resolution version or the source report. |

- Use JPEG for photographs and PNG for charts and diagrams.
- Keep files under 1 MB so modal windows open quickly.
- Give files descriptive names, so you can find them in the Media Library later.
- Set alternative text in the Media Library describing what the image shows.

## External image

Choose **External image** to show an image hosted elsewhere, such as on a partner's website.

![The tutorial's External image figure]({{ '/assets/images/fig-image-external.jpg' | relative_url }})

| Field | Required | What it does |
|:--|:--|:--|
| **External URL** | Yes | The address of the image file itself, ending in `.png`, `.jpeg`, `.jpg` or `.tiff`, not of the page it appears on. |
| **Alt text for external image** | Yes | A description of the image for readers who can't see it. |

The address is checked when you save, and you'll see a warning if it can't be reached.

{: .warning }
If the other website moves or deletes the image, your figure breaks. External images also aren't copied by Content Transfer. Use an internal image wherever you can.

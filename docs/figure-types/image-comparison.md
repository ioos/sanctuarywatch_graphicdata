---
title: Image comparison slider
parent: Figure types
nav_order: 6
permalink: /figure-types/image-comparison/
---

# Image comparison slider
{: .no_toc }

An image comparison slider places two images of the same place or subject on top of each other. Readers drag a divider to reveal more of one or the other, which makes changes easy to see: before and after, then and now, day and night. Sliders use images from the Media Library and need no data file.
{: .fs-5 .fw-300 }

1. TOC
{:toc}

---

## Example from the tutorial

*From Blueprint to Habitat*, in the tutorial's **Slider** modal, compares a blueprint of a space habitat with the finished painting. Each image has a label at the top.

![A comparison slider with a blueprint on the left and a painted space habitat on the right, divided by a handle]({{ '/assets/images/fig-slider.jpg' | relative_url }})

Readers can drag the divider, or the slider below the images, on a desktop or touch screen. Keyboard users can Tab to the slider and use the arrow keys.

## Choose images that line up

The comparison works only if matching features stay in place as the divider moves. Use **coregistered** images: both should show the same area or subject at the same scale, orientation and alignment, with the same proportions and crop. Graphic Data doesn't align images for you, so prepare them in an image editor first.

Both images are shown at the proportions of the left image.

## Set up the slider

1. Create the figure and set **Figure type** to **Interactive**.
2. Choose **Image Comparison Slider** as the **Interactive Type**. No upload is needed.
3. Set the **Number of image comparison sliders**.
4. For each pair, choose the left and right images and add their labels and alternative text.
5. Preview, then save.

![Image Comparison Slider settings: guidance on coregistration, number of sliders, and image set 1 with its left and right images, text, text position and alt text]({{ '/assets/images/slider-settings.png' | relative_url }})

| Setting | What it does |
|:--|:--|
| **Number of image comparison sliders** | 1 to 16 pairs, shown one below another. Lowering the number hides extra pairs without deleting their settings. |
| **Left image** / **Right image** → **Choose image** | Opens the Media Library. Both images are required; the same image can be used on both sides. |
| **Image text (optional)** | A short plain-text label laid over the image. The left image's label is at the left edge and the right image's at the right edge. |
| **Text position** | **Top**, **Center** (the default) or **Bottom**. Place labels away from the features readers should compare. |
| **Image alt text** | A description of each image for readers who can't see it. |

As with carousels, Graphic Data prepares display copies no more than 2,048 pixels on their longest side and leaves the originals untouched. In a [Figure block]({{ '/blocks/' | relative_url }}), a fixed height applies to each pair's viewing area.

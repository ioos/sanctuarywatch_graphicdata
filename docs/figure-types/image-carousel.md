---
title: Image carousel
parent: Figure types
nav_order: 5
permalink: /figure-types/image-carousel/
---

# Image carousel
{: .no_toc }

An image carousel presents up to 16 images in one figure. Readers step through them with arrow and number buttons, or select **Play** to watch them in turn. Each image can have a short label laid over it and a formatted caption below it. Carousels use images from the Media Library and need no data file.
{: .fs-5 .fw-300 }

1. TOC
{:toc}

---

## Example from the tutorial

*Visions of the Space Age*, in the tutorial's **Image Gallery** modal, shows three of NASA's 1970s space colony paintings. Each has a label in a different corner.

![A carousel showing the inside of a toroidal space colony, with the label Inside a toroidal colony, numbered buttons 1 to 3, arrows and Play]({{ '/assets/images/fig-gallery.jpg' | relative_url }})

Readers can:

- use **‹** and **›** to go back and forward, or a number to jump to an image;
- select **Play** to start automatic playback and **Pause** to stop it;
- use the keyboard: all of the buttons can be reached with Tab.

Selecting an arrow or number, or moving keyboard focus onto the buttons, pauses playback. Playback also pauses while the page or modal window is hidden. For readers who have asked their device to reduce motion, the carousel doesn't start automatically and doesn't fade between images.

## Set up the carousel

1. Create the figure and set **Figure type** to **Interactive**.
2. Choose **Image Carousel** as the **Interactive Type**. No upload is needed.
3. Set the playback options and the number of images.
4. For each image, select **Choose image**, then add its text and alternative text.
5. Preview, then save.

![Image Carousel settings: autoplay, time fully visible, fade duration, number of images, and Image 1 with its image, overlay text, text position and alt text]({{ '/assets/images/carousel-settings.png' | relative_url }})

### Playback

| Setting | Default | What it does |
|:--|:--|:--|
| **Autoplay** | Off | **On** advances through the images automatically. Readers can still pause. |
| **Time fully visible (seconds)** | 3.5 | How long each image stays on screen before the next fade, when playing. |
| **Fade duration (seconds)** | 1 | The length of the transition between images. 0 switches instantly. |
| **Number of images** | | 1 to 16. Lowering the number hides the extra images without deleting their settings, so you can bring them back later. |

### Each image

| Setting | What it does |
|:--|:--|
| **Choose image** | Opens the Media Library. |
| **Image text (optional)** | A short plain-text label laid over the image, such as a year or place. |
| **Text position** | Top left, top center, top right (the default), bottom left, bottom center or bottom right. |
| **Image alt text** | A description of the image for readers who can't see it. Separate from the label. |
| **Caption below image (optional)** | Formatted text below the image: bold, italic, lists, links and alignment. Leave it blank to hide the caption area. |
| **Caption padding (pixels)** | Space inside the caption, 0 to 100 pixels. |

## About the images

- Images are shown whole, without cropping, in a 16:9 viewing area. Choose images with the same proportions for a consistent look.
- When you choose an image, Graphic Data prepares a display copy no more than 2,048 pixels on its longest side. The original in the Media Library is never changed.
- The first image loads straight away and the next one is loaded in advance; later images load as they're needed.
- In a [Figure block]({{ '/blocks/' | relative_url }}), a fixed height changes the height of the viewing area.

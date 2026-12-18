# What’s new in Graphic Data

**Issue #1 · December 2026**

**In this issue**

**[Exploring figures](#exploring-figures)**

- [Switch topics with the new buttons](#switch-topics-with-the-new-buttons)
- [Send someone directly to a figure](#send-someone-directly-to-a-figure)
- [Put a figure on another website](#put-a-figure-on-another-website)

**[Interactive figures](#interactive-figures)**

- [Choose an interactive figure type](#interactive-figures)
- [Image Carousel](#image-carousel)
- [Image Comparison Slider](#image-comparison-slider)
- [Bar charts](#bar-charts)
- [Time series](#time-series)

**[Editing in WordPress](#editing-in-wordpress)**

- [Go from the live site straight to the editor](#go-from-the-live-site-straight-to-the-editor)
- [Preview desktop and mobile layouts](#preview-desktop-and-mobile-layouts)
- [Duplicate a saved figure](#duplicate-a-saved-figure)
- [Save without scrolling back up](#save-without-scrolling-back-up)

**[Organizing content](#organizing-content)**

- [Find the right figure](#find-the-right-figure)
- [Put topics in reading order](#put-topics-in-reading-order)
- [Compare and restore revisions](#compare-and-restore-revisions)

**[Coming soon](#coming-soon)**

- [Interactive maps](#interactive-maps)
- [Interactive tables](#interactive-tables)

## Exploring figures

### Switch topics with the new buttons

Sanctuary Watch will use the same topic buttons across all sites. The rounded buttons line up on the left, are medium in height and fit the length of each topic name. The active button is **white with a dark blue outline, bold blue text and a small ▼ triangle**. The other topics are light gray with blue text.

At **Flower Garden Banks → Coral Reef Community**, select **Coral bleaching curves** to switch figures without closing the window. The ▼ triangle moves to the topic you select.

On a phone, open **Make a selection** to switch topics. **More Info** and **Media** sit above the topic picker.

<img src="phone.jpg" width="300" alt="Flower Garden Banks coral bleaching window on a phone, with More Info and Media above the Make a selection topic picker">

### Send someone directly to a figure

Open **Share** beside the figure number and choose **Copy Figure Link**. A colleague can open the figure you were discussing without retracing your steps through the scene.

![Share menu on the Flower Garden Banks coral bleaching figure with two embed choices and Copy Figure Link](share.jpg)

To show the figure on a web page instead, see [Put a figure on another website](#put-a-figure-on-another-website).

### Put a figure on another website

Any published Sanctuary Watch figure can appear on another website, such as a partner’s site, a project page or a news story. The figure stays interactive there. Readers can still hover over values, zoom in on charts, sort tables and step through photos.

Open **Share** beside the figure number and choose one of the two embed options. The embed code is copied to your clipboard. Paste it anywhere the other website accepts HTML, such as a **Custom HTML** block in WordPress.

| Choose | When the other page… |
| --- | --- |
| **Embed Figure & Context** | Needs the figure’s title, captions and resource links to make sense |
| **Embed Figure Only** | Already explains the figure, so it only needs the figure and its title |

You don’t need to update embedded copies. When you save a change to the figure in WordPress, every website that embeds it shows the new version. If the figure looks cut off, increase the `min-height` value in the embed code.

## Interactive figures

In the WordPress figure editor, set **Figure type** to **Interactive**, then choose an **Interactive Type**. The two image options use the Media Library, so you can skip the data upload.

| What readers want to do | Choose |
| --- | --- |
| Step through a sequence of photographs | [Image Carousel](#image-carousel) |
| Compare two aligned views of the same place | [Image Comparison Slider](#image-comparison-slider) |
| Compare groups or see what contributes to a total | [Bar chart](#bar-charts) |
| Follow a measurement over time or explore individual points | [Timeseries / line / scatter plot](#time-series) |

### Image Carousel

In the Papahānaumokuākea invasive species example, the **Photos** topic brings three reef images together. Use the arrows to step through them, jump to a numbered photo or choose **Play** to start playback.

![Sanctuary Watch carousel showing a diver collecting algae, three numbered buttons and photo credit](carousel-front.jpg)

**In the editor**, choose **Image Carousel** and select up to 16 images. Leave **Autoplay** off for reader-controlled browsing, or turn it on and set how long each image stays visible. **Fade duration** controls the transition separately. Set it to zero for an instant switch.

![Carousel editor with autoplay off, 3.5 seconds per image, a one-second fade and three images](carousel.jpg)

For each image, add a short overlay such as the survey year, a caption below the photo and alternative text describing the scene.

### Image Comparison Slider

Readers drag the divider left or right to reveal changes between two images. Keyboard users can focus the slider and use the arrow keys.

![Flower Garden Banks reef photographs on opposite sides of a movable divider](slider-front.jpg)

*This demonstration uses two Flower Garden Banks photographs from Sanctuary Watch. Compare the color of the same coral colonies on either side of the divider.*

**In the editor**, choose **Image Comparison Slider** and select a left and right image for each pair. Match the crop, scale and camera angle before uploading so features stay in place as the divider moves. The slider supports up to 16 pairs.

![Comparison editor with left and right image pickers, image labels, position and alternative text fields](slider.jpg)

Use labels such as “Coral reef” and “Bleaching.” Position each label at the top, center or bottom, away from the feature readers should compare.

### Bar charts

In Monterey Bay’s **Whale entanglement** topic, the second figure breaks the annual total down by species. Read the full bar height for the total and match the colored segments to the legend to see which species contributed. Hover over a segment to inspect its value.

![Sanctuary Watch stacked bars showing reported West Coast whale entanglements by species and year](bar-front.jpg)

**In the editor**, choose **Bar chart** and select the column for the horizontal axis. **X Axis Data Type** lets you control how the chart handles gaps. For example, with observations in 2018, 2019 and 2023, **Date** preserves the four-year gap after 2019. **Category** spaces the three labels evenly. Date labels can show a year, month or full date.

![Bar chart X Axis Options showing the Year column, Automatic data type and date formatting guidance](bar-options.jpg)

Under **Bar Arrangement**, choose **Side by Side** to compare individual series. For the chart above, choose **Stack Series by X Value**. **Stack Categories by Series** reverses the grouping so each bar represents a series.

![Bar Arrangement set to Stack Series by X Value with nine series](arrange.jpg)

### Time series

The first **Whale entanglement** figure shows annual totals. The highest points in the mid-2010s sit well above the dashed range. Compare those years with the [species breakdown](#bar-charts) to see which groups account for the peaks.

![Monterey Bay time series of reported West Coast whale entanglements with a historical mean and dashed reference lines](time-front.jpg)

**In the editor**, choose **Timeseries / line / scatter plot**. Select the column that contains the dates and match the date format to your data. Preview the chart to check that each point lines up with the correct year.

Both time series and bar charts let you flag important dates with **Event Markers**. You can also apply the same style to all lines or bars at once.

## Editing in WordPress

### Go from the live site straight to the editor

**Sign in to WordPress first.** The edit links appear on the public site only when your account has permission to edit that content. Open **Monterey Bay → Human Connections → Whale entanglement** to see the three shortcuts marked in red.

![Monterey Bay Human Connections window with Edit Modal and Edit All Figures in the header and Edit Figure beside Share above the whale entanglement chart](edit-controls.svg)

![Signed-in front-end view of the annual whale entanglement figure with Edit Figure immediately before Share and Close](edit-detail.svg)

*Look beside Share for the pencil icon. This link opens just the annual whale entanglement figure. Visitors without editing permission won’t see it.*

For a change that affects the whole window, use **Edit Modal** at the top to revise the introduction or reorder the topics. Choose **Edit All Figures** to find the other charts in that modal.

### Preview desktop and mobile layouts

The WordPress top bar keeps the preview links and **Duplicate Figure** together. They use different versions of your work.

![WordPress toolbar with red boxes around Preview Figure (Desktop) and Preview Figure (Mobile)](previews.svg)

**Preview Figure (Desktop)** and **Preview Figure (Mobile)** show your current edits before you save. Scene and modal editors also have both preview links.

### Duplicate a saved figure

**Duplicate Figure** creates a new draft from the last saved version. Save first if you want the copy to include your latest changes.

![Duplicate Figure outlined in red to the right of the two preview controls](duplicate.svg)

### Save without scrolling back up

On long scene, modal and figure forms, the right sidebar follows you as you scroll. Here the editor is down at **Figure type**, and **Save** is still in the upper right.

![Figure editor scrolled to the figure type and title with the blue Save button still visible in the right sidebar](save-control.svg)

On short screens or in a single-column editor, the sidebar scrolls with the page.

## Organizing content

### Find the right figure

In WordPress, open **Figures** and search for **whale**. Two Monterey Bay charts have similar names. Choose the annual total to edit the number of reports each year, or the species breakdown to edit the stacked bars.

![Sanctuary Watch figure search showing two Monterey Bay whale entanglement results](figure.jpg)

### Put topics in reading order

Open the window that contains your topics and choose **Edit Modal**. Use **Move Up** or **Move Down** beside a topic name to put the topic you want readers to see first at the top. Check the order in both desktop and mobile previews before saving.

![Modal editor with Coral bleaching first, Coral bleaching curves second, and desktop and mobile previews](order.jpg)

### Compare and restore revisions

To see who changed a figure and when, open the figure in WordPress. Choose **Post Revisions** or select **Browse** beside the number of saved versions.

![Graphic Data figure history with Post Revisions and Browse outlined in red](history.svg)

Select a date and time to see what changed. Use **Previous** and **Next** to move between saves. In this example, someone published a draft.

![Comparison showing the status change from draft to published and Restore This Revision outlined in red](restore.svg)

Choose **Restore This Revision** to bring back the selected version, including the data file saved with it. Choose **Go to editor** to leave without changing the figure.

## Coming soon

We’re preparing Sanctuary Watch recommendations for maps and tables. Please wait for the guidance before creating your own. **If you need a map or table now, contact Grace or Kelly** for help getting started.

### Interactive maps

Readers can zoom in on sanctuary boundaries and turn layers on or off. Our guidance will cover how to choose a background map, colors and symbols so readers can tell the layers apart.

![Map of five California sanctuary boundaries with test points visible and test lines switched off](map-front.jpg)

*This preview shows sample points and lines, not monitoring observations.*

### Interactive tables

Readers can sort records and filter them to find exact values. We’ll recommend how many columns to display and a maximum number of rows so tables stay easy to read on desktop and mobile.

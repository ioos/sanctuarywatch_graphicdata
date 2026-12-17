# What’s new in Graphic Data

**Issue #1 · December 2026**

**In this issue**

**[Exploring figures](#exploring-figures)**

- [Read the recent trend against the full record](#read-the-recent-trend-against-the-full-record)
- [Choose topics with buttons or classic tabs](#choose-topics-with-buttons-or-classic-tabs)
- [Send someone directly to a figure](#send-someone-directly-to-a-figure)

**[Interactive figures](#interactive-figures)**

- [Choose an interactive figure type](#interactive-figures)
- [Image Carousel](#image-carousel)
- [Image Comparison Slider](#image-comparison-slider)
- [Interactive maps](#interactive-maps)
- [Bar charts](#bar-charts)
- [Time series](#time-series)
- [Interactive tables](#interactive-tables)

**[Editing in WordPress](#editing-in-wordpress)**

- [Go from the live site straight to the editor](#go-from-the-live-site-straight-to-the-editor)
- [Preview desktop and mobile layouts](#preview-desktop-and-mobile-layouts)
- [Duplicate a saved figure](#duplicate-a-saved-figure)
- [Save without scrolling back up](#save-without-scrolling-back-up)

**[Organizing content](#organizing-content)**

- [Search blocks and explore tutorial examples](#more-editing-shortcuts)
- [Find the right figure](#find-the-right-figure)
- [Put topics in reading order](#put-topics-in-reading-order)
- [Compare and restore revisions](#compare-and-restore-revisions)
- [Show post IDs in WordPress](#show-post-ids)

**[Site settings](#site-settings)**

- [Customize topic buttons in Settings](#modal-tab-styles)
- [Choose where source links appear](#figure-resource-links)

## Exploring figures

### Read the recent trend against the full record

Graphic Data’s **Alaska Chlorophyll-a** example highlights 2020–2024 in green. The summary above the chart shows that levels were above the 90th percentile of the historical record and increased during the selected period.

![Alaska Chlorophyll-a chart from graphicdata.local with the evaluation period shaded in green and the status and slope above the plot](trend.jpg)

The two labels answer different questions.

| Indicator | Question it answers |
| --- | --- |
| Percentile Status | How high or low were recent values compared with the historical record? |
| Slope | During the selected period, were values rising, falling or relatively stable? |

The line dips in the final year, but the slope describes the full evaluation period. [See how to configure a time series](#time-series).

### Choose topics with buttons or classic tabs

At **Flower Garden Banks → Coral Reef Community → Coral bleaching**, look just below the introduction. The outline and down arrow mark **Coral bleaching** as the active topic. Select **Coral bleaching curves** to switch figures in the same window. The highlight moves with your selection.

![Flower Garden Banks topic buttons with an outline and arrow marking Coral bleaching beside Coral bleaching curves](indicator.jpg)

**Classic mode** keeps the original folder tabs with a white selected tab and disables custom styling. The new layouts let editors choose how the buttons fit and how the current topic stands out.

| Layout | What readers see |
| --- | --- |
| Standard grid | Equal-width buttons, even when topic names differ in length. |
| Compact wrap | Buttons that fit each label and wrap onto another row as needed. |
| Folder tabs | A tab outline sized to each label, as in the example above. |
| Standard grid folder tabs | The folder outline with equal-width tabs. |

In [Modal Tab Styles](#modal-tab-styles), editors can adjust spacing, colors and the arrow. In the mobile preview below, **More Info** and **Media** span the content column. **Make a selection** puts the same topics in a dropdown. The count tells you how many choices are available.

<img src="phone.jpg" width="300" alt="Flower Garden Banks coral bleaching topic picker on a phone with two choices">

### Send someone directly to a figure

Open **Share** beside the figure number and choose **Copy Figure Link**. A colleague can open the figure you were discussing without retracing your steps through the scene.

![Share menu on the Flower Garden Banks coral bleaching figure with two embed choices and Copy Figure Link](share.jpg)

For a web page, choose **Embed Figure & Context** to include the surrounding explanation or **Embed Figure Only** when your page already supplies it. Standalone figure pages also support interactive tables, image comparisons and carousels.

## Interactive figures

In the WordPress figure editor, set **Figure type** to **Interactive**, then choose an **Interactive Type**. The two image options use the Media Library, so you can skip the data upload.

| What readers want to do | Choose |
| --- | --- |
| Step through a sequence of photographs | [Image Carousel](#image-carousel) |
| Compare two aligned views of the same place | [Image Comparison Slider](#image-comparison-slider) |
| Compare groups or see what contributes to a total | [Bar chart](#bar-charts) |
| Follow a measurement over time or explore individual points | [Timeseries / line / scatter plot](#time-series) |
| Explore locations and boundaries | [Map](#interactive-maps) |
| Sort, filter and download individual records | [Table](#interactive-tables) |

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

### Interactive maps

Use **+** and **−** to zoom, then drag the map to explore a boundary. In the legend, clear **Test Points** to see the sanctuary outlines alone. Select **Test Lines** to add the third layer.

![Map of five California sanctuary boundaries with test points visible and test lines switched off](map-front.jpg)

*This preview uses Sanctuary Watch’s sample GeoJSON over a local Natural Earth basemap with a generalized coastline. The points and lines are synthetic examples. They do not represent monitoring observations.*

**In the editor**, choose **Interactive → Map**. Save the figure first to enable uploads. Select one **.geojson** file, upload it, then save the figure to configure its layers.

![Sanctuary Watch Map editor showing the GeoJSON upload and reminder to save a new figure first](map-setup.jpg)

Choose a background map and decide which layers readers see first. Give the layers meaningful names, set colors and symbols, then preview the map to check its opening extent and legend.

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

**In the editor**, choose **Timeseries / line / scatter plot**. Select the time column and date format, then enable **Evaluation Period**. Set the dates, fill color, transparency and label. Under **Trend indicators**, choose the assessed **Percentile Status** and **Slope**, then place the summary above or below the graph. These are editor selections, so use the results of your analysis.

![Sanctuary Watch evaluation period options expanded with dates, fill, percentile status, slope and position still to be set](period.jpg)

Both chart editors offer **Event Markers** to call out dates and controls to apply a shared style to all bars or lines. For site-wide styling, open **Graphic Data → Settings**, choose the **Advanced** tab and, under **Interactive Figure Defaults**, expand the bar or line chart options.

### Interactive tables

Use a table when readers need exact values. In this fictional mission log from Graphic Data’s tutorial, select **Mission day** to reverse the order, or type **Wistful** in the **Crew morale** filter to find the matching days. The footer shows which rows are on screen.

![Graphic Data tutorial table showing day, distance, oxygen and crew morale with column filters, pagination and Download CSV](table.jpg)

**In the editor**, choose **Interactive → Table** and upload a CSV or JSON file. Choose the columns and their order, rename headings and set the number of rows per page. Enable column filters and **Download CSV** if readers need to search or reuse the records.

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

On short screens or in a single-column editor, the sidebar scrolls with the page. In **Graphic Data → Settings**, **Save Changes** stays at the top as you move through the options.

## Organizing content

### More editing shortcuts

| When you want to… | What to do |
| --- | --- |
| Find one figure among similar titles | In a Graphic Data block, search by title or post ID. Narrow the figure list by instance, scene or modal. Each user can choose to show IDs in lists and edit screens. |
| Change which topic readers see first | Reorder the tabs in the modal editor, then check the desktop and mobile previews. Switching previews no longer leaves the screen dimmed. |
| Try a new figure type | Explore the refreshed space-themed tutorial examples, including charts, maps, tables and image sliders. Administrators install or remove them on the **Tutorial** tab of **Graphic Data → Settings**. The map upload options also offer a sample GeoJSON file. |

### Find the right figure

In **Figures**, search for **whale**. The first two Monterey Bay results belong to the same topic. Use the title and order to distinguish the species breakdown from the annual total. To display numeric IDs too, see [Show post IDs](#show-post-ids).

![Sanctuary Watch figure search showing two Monterey Bay whale entanglement results](figure.jpg)

### Put topics in reading order

Use **Move Up** or **Move Down** beside a tab title. The display order shows which topic comes first. Use the two **Preview** buttons below the list to check both layouts.

![Modal editor with Coral bleaching first, Coral bleaching curves second, and desktop and mobile previews](order.jpg)

### Compare and restore revisions

Open **Post Revisions** in the figure editor or select **Browse** next to the revision count. This example from graphicdata.local shows 16 versions of the Gulf of America Chlorophyll-a figure.

![Graphic Data figure history with Post Revisions and Browse outlined in red](history.svg)

Choose a timestamp to inspect a save. Use **Previous** and **Next** to step through versions or select **Compare any two revisions**. In the example, the status changed from draft to published.

![Comparison showing the status change from draft to published and Restore This Revision outlined in red](restore.svg)

To recover a version, select it and choose **Restore This Revision**. A figure revision retains its associated data file even after you replace the file. To leave without restoring anything, choose **Go to editor**.

### Show post IDs

**Post IDs appear only in the WordPress admin area.** Visitors won’t see them on the public site. This is a personal setting, so each user chooses it for themselves. Go to **Users → Profile** and, under **Personal Options**, turn on **Show post IDs** to see IDs beside edit headings and in the final column of the Instances, Scenes, Modals and Figures lists.

![Profile page Personal Options with the Graphic Data post IDs checkbox switched off](ids.jpg)

## Site settings

Open **Graphic Data → Settings**. Its tabs are **Site** (front page, site-wide footer and link behavior), **Modals & Figures** (the settings below), **Advanced** (chart defaults, analytics and the front page code block) and **Tutorial**. The screenshots show this site's choices. Your settings may differ.

### Modal Tab Styles

Choose a layout and a small, medium or large desktop tab size. Adjust the gap, alignment and corners to fit your topic labels.

![Modal Tab Styles with Folder tabs, Medium size and centered alignment](topics.jpg)

The selected tab can have its own colors and arrow. **Topic prompt** controls placement on desktop. Phones always show a prompt. **Topic prompt text** supplies the “Make a selection” wording in the [phone example](#choose-topics-with-buttons-or-classic-tabs).

![Selected tab colors, prompt placement, custom prompt text and arrow option](prompt.jpg)

### Figure resource links

On the **Modals & Figures** tab, under **Figures in Modals**, leave **Figure resource links** unchecked for the separate gray bar shown in the Monterey Bay example. Check it to move **Monitoring Program** and **Data** into the figure information bar.

![Figure resource links setting with the option to condense links unchecked](resources.jpg)

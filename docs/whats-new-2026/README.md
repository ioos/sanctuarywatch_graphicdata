# What’s new in Graphic Data

**November 15 – December 15, 2026** · [Exploring figures](#exploring-figures) · [Interactive figures](#interactive-figures) · [Editing in WordPress](#editing-in-wordpress) · [Managing content](#managing-content)

How unusual is a measurement? Is it rising or falling? Figures with an evaluation period now put both answers next to the chart. This walkthrough follows one example from the Biological scene, **Alaska Chlorophyll-a**.

## Exploring figures

### Read the recent trend against the full record

![Alaska Chlorophyll-a line chart with a green evaluation period and a summary showing Above 90th and Increasing](trend.jpg)

*The shaded years on the right correspond to the dates in the green summary above the chart.*

In this example, the two labels answer different questions about 2020–2024.

| Look at | What it tells you |
| --- | --- |
| **Percentile Status** · Above 90th | Values during the evaluation period were high compared with the full historical record. |
| **Slope** · Increasing | Values rose over the evaluation period, even though the line dips in the final year. |

Use the **i** icons for definitions. The revised bar and time-series layouts give labels and plotted data more room. When a figure includes source links, you can also go straight to the monitoring program or its data.

### Switch regions on a desktop or phone

Open **Biological → Chlorophyll a**. On desktop, the selected topic has a dark background. Choose **Atlantic & Gulf** to see a different group of figures without leaving the scene.

![Chlorophyll a window with Pacific selected beside Atlantic and Gulf above the first of three figures](indicator.jpg)

On a phone, the same choices appear in a dropdown. Look for **Make a selection** below **More Info**. The count shows how many topics are available, while **Figure 1 of 3** counts figures within the selected topic.

<img src="phone.jpg" width="300" alt="Phone view showing the Pacific dropdown, two topics and the first Alaska figure">

### Send someone directly to a figure

Open **Share** beside the figure number and choose **Copy Figure Link**. A colleague can open the figure you were discussing without retracing your steps through the scene.

![Share menu above the Alaska chart with two embed choices and Copy Figure Link](share.jpg)

For a web page, choose **Embed Figure & Context** to include the surrounding explanation or **Embed Figure Only** when your page already supplies it. Standalone figure pages also support interactive tables, image comparisons and carousels.

## Interactive figures

In the WordPress figure editor, set **Figure type** to **Interactive**, then choose an **Interactive Type**. The two image options use the Media Library, so you can skip the data upload.

| What readers want to do | Choose |
| --- | --- |
| Step through a sequence of photographs | [Image Carousel](#image-carousel) |
| Compare two aligned views of the same place | [Image Comparison Slider](#image-comparison-slider) |
| Compare groups or see what contributes to a total | [Bar chart](#bar-charts) |
| Follow a measurement over time or explore individual points | [Timeseries / line / scatter plot](#time-series) |
| Explore locations or look up individual values | Map or Table |

### Image Carousel

Readers can move through a sequence with the arrows, jump to a numbered image or pause playback. For example, a sanctuary could show the same reef over several survey years.

![Front-end carousel showing a valley with previous, next, numbered and Play controls](carousel-front.jpg)

*Tutorial example · Use the numbered buttons to jump to a view or select Play to cycle through all three.*

**In the editor**, choose **Image Carousel** and select up to 16 images. Leave **Autoplay** off for reader-controlled browsing, or turn it on and set how long each image stays visible. **Fade duration** controls the transition separately. Set it to zero for an instant switch.

![Carousel editor with autoplay on, 3.5 seconds per image, no fade and three images](carousel.jpg)

For each image, add a short overlay such as the survey year, a caption below the photo and alternative text describing the scene.

### Image Comparison Slider

Readers drag the divider left or right to reveal changes between two images. Keyboard users can focus the slider and use the arrow keys.

![Front-end comparison slider showing a space station blueprint on the left and its daylight view on the right](slider-front.jpg)

*Tutorial example · Drag the center handle to compare the blueprint with the daylight view. Both image examples use the plugin’s front-end controls with bundled tutorial artwork.*

**In the editor**, choose **Image Comparison Slider** and select a left and right image for each pair. Match the crop, scale and camera angle before uploading so features stay in place as the divider moves. The slider supports up to 16 pairs.

![Comparison editor with left and right reef photographs, image labels, position and alternative text fields](slider.jpg)

Use labels such as “Before restoration” and “One year later.” Position each label at the top, center or bottom, away from the feature readers should compare.

### Bar charts

![Published stacked bar chart with a color legend and a gap between the first two years](bar-front.jpg)

*On the live site, the gap between the first two bars shows how the date axis preserves uneven time intervals.*

In the desktop preview below, each bar represents one year. Read the full height to compare annual totals, then use the legend to see how each series contributes. Hover over a segment to inspect its value.

![Stacked bar chart with seven series distinguished by colors and patterns and years along the horizontal axis](stacked.jpg)

**In the editor**, choose **Bar chart** and select the column for the horizontal axis. **X Axis Data Type** lets you control how the chart handles gaps. For example, with observations in 2018, 2019 and 2023, **Date** preserves the four-year gap after 2019. **Category** spaces the three labels evenly. Date labels can show a year, month or full date.

![Bar chart X Axis Options showing the Year column, Date data type and date format selector](bar-options.jpg)

Under **Bar Arrangement**, choose **Side by Side** to compare individual series. For the chart above, choose **Stack Series by X Value**. **Stack Categories by Series** reverses the grouping so each bar represents a series.

![Bar Arrangement set to Stack Series by X Value with seven series](arrange.jpg)

### Time series

The [Alaska chlorophyll chart](#read-the-recent-trend-against-the-full-record) shows a long record with the most recent evaluation period shaded. The summary tells readers how those years compare with the full record.

![Published Alaska time series with a shaded evaluation period, trend summary and reference lines identified below the plot](time-front.jpg)

*On the live site, match the green shading to the dates above the chart. The legend below identifies the mean and percentile lines.*

**In the editor**, choose **Timeseries / line / scatter plot**. Select the time column and date format, then enable **Evaluation Period**. Set the dates, fill color, transparency and label. Under **Trend indicators**, choose the assessed **Percentile Status** and **Slope**, then place the summary above or below the graph. These are editor selections, so use the results of your analysis.

![Alaska editor showing the 2020–2024 evaluation period, green fill, percentile status, slope and summary position](period.jpg)

Both chart editors offer **Event Markers** to call out dates and controls to apply a shared style to all bars or lines. For site-wide styling, open **Graphic Data → Settings → Interactive Figure Defaults** and expand the bar or line chart options.

## Editing in WordPress

### Go from the live site straight to the editor

If you spot a broken data link while reading **Alaska Chlorophyll-a**, choose **Edit Figure** beside **Share**. WordPress opens that chart directly. These shortcuts appear when you’re signed in and have permission to edit the content.

![Chlorophyll a window with Edit Modal and Edit All Figures in the header and Edit Figure beside Share above the Alaska chart](edit-links.jpg)

![Signed-in front-end view of the Alaska figure with Edit Figure immediately before Share and Close](editor-front.jpg)

*Look beside Share for the pencil icon. This link opens just the Alaska figure. Visitors without editing permission won’t see it.*

For a change that affects the whole window, use **Edit Modal** at the top to revise the introduction or reorder the topics. Choose **Edit All Figures** to find the other charts in that modal.

### Preview your changes or duplicate a figure

The WordPress top bar keeps the preview links and **Duplicate Figure** together. They use different versions of your work.

![WordPress toolbar with Preview Figure (Desktop), Preview Figure (Mobile) and Duplicate Figure](toolbar.jpg)

- **Preview Figure (Desktop)** and **Preview Figure (Mobile)** show your current edits before you save. Scene and modal editors also have both preview links.
- **Duplicate Figure** creates a new draft from the last saved version. Save first if you want the copy to include your latest changes.

### Save without scrolling back up

On long scene, modal and figure forms, the right sidebar follows you as you scroll. Here the editor is down at **Monitoring program link**, and **Save** is still in the upper right.

![Figure editor scrolled to the monitoring program fields with the blue Save button still visible in the right sidebar](save.jpg)

On short screens or in a single-column editor, the sidebar scrolls with the page. In **Graphic Data → Settings**, **Save Changes** stays at the top as you move through the options.

### More editing shortcuts

| When you want to… | What to do |
| --- | --- |
| Find one figure among similar titles | In a Graphic Data block, search by title or post ID. Narrow the figure list by instance, scene or modal. Administrators can show IDs in lists and edit screens. |
| Change which topic readers see first | Reorder the tabs in the modal editor, then check the desktop and mobile previews. Switching previews no longer leaves the screen dimmed. |
| Try a new figure type | Explore the refreshed space-themed tutorial examples, including charts, maps, tables and image sliders. The map upload options also offer a sample GeoJSON file. |

### Find the right figure

In **Figures**, check the ID in the last column. The Alaska chart from the walkthrough is **524**. If your list has no ID column, see [Admin Display](#admin-display).

![Figures list showing Alaska Chlorophyll-a in the Biological scene with ID 524](figure.jpg)

### Put topics in reading order

Use **Move Up** or **Move Down** beside a tab title. The display order shows which topic comes first. Use the two **Preview** buttons below the list to check both layouts.

![Modal editor with Pacific first, Atlantic and Gulf second, and desktop and mobile previews](order.jpg)

### Compare and restore revisions

Open a figure and expand **Post Revisions**. Choose a timestamp to inspect that version, or use **Browse** beside the revision count. This Gulf of America figure has 16 saved versions.

![Figure 527 with Post Revisions expanded and the Browse link in the right column](revisions.jpg)

Use **Previous** and **Next** to step through saves. Check **Compare any two revisions** to compare versions farther apart. Here the **Status** row shows the change from draft to published.

![Revision comparison highlighting draft under Removed and published under Added](compare.jpg)

To recover a version, select it and choose **Restore This Revision**. A figure revision retains its associated data file even after you replace the file. To leave without restoring anything, choose **Go to editor**.

## Managing content

### Update a collection in bulk

**1. Choose a format.** Open **Graphic Data → Content Transfer**. Choose **Spreadsheets (TSV)** to edit a collection on this site. Choose **Package** to move content, images and figure data to another site. Packages can match items by slug so subsequent imports can update them without creating duplicates.

![Content Transfer export formats with Spreadsheets selected](export.jpg)

**2. Select the figures.** Choose **Selected Scenes, Modals and Figures** and expand the instance. Checking **Chlorophyll a** selects the five figures beneath it. Uncheck any you want to leave out, then choose **Preview export** and **Download spreadsheets**.

![Biological scene with the Chlorophyll a modal and five regional figures checked](selection.jpg)

**3. Check the import.** Keep the `existing_id` column unchanged so each row matches its original item. Save the files as UTF-8 tab-delimited text, bundle them with the required images and data in a ZIP, then choose **Upload and check package**.

![Import panel with the bulk spreadsheet template, ZIP file picker and Upload and check package button](transfer.jpg)

Review the proposed changes and link destinations before confirming. For matching items, choose whether to update them or create draft copies. Validation errors block affected updates. New items with errors arrive as drafts.

**4. Verify the results.** Open the affected figures and check their data. If you need to reverse overlapping imports, start with the most recent one under **Recent imports**.

### Customize the display

Open **Graphic Data → Settings**. The screenshots show this site's choices. Your settings may differ.

#### Modal Tab Styles

Choose a layout and a small, medium or large desktop tab size. Adjust the gap, alignment and corners to fit your topic labels.

![Modal Tab Styles with Folder tabs, Medium size and centered alignment](topics.jpg)

The selected tab can have its own colors and arrow. **Topic prompt** controls placement on desktop. Phones always show a prompt. **Topic prompt text** supplies the “Make a selection” wording in the [phone example](#switch-regions-on-a-desktop-or-phone).

![Selected tab colors, prompt placement, custom prompt text and arrow option](prompt.jpg)

#### Figure resource links

Under **Theme Display**, leave **Figure resource links** unchecked for the separate gray bar shown in the Alaska example. Check it to move **Monitoring Program** and **Data** into the figure information bar.

![Theme Display with alternating figure backgrounds enabled and condensed links unchecked](resources.jpg)

#### Admin Display

Turn on **Show post IDs** to see IDs beside edit headings and in the final column of the Instances, Scenes, Modals and Figures lists.

![Admin Display with the post ID checkbox selected](ids.jpg)

=== Graphic Data Plugin ===
Contributors: superjai, robbiecarroll, skanda-vasishta
Tags: data visualization, charts, maps, infographic, svg
Requires at least: 6.8
Tested up to: 7.2
Requires PHP: 7.4
Stable tag: 1.13.0
License: MIT
License URI: https://opensource.org/license/mit

Combine artwork with data: clickable illustrations that open windows of interactive charts, maps, tables and images. No coding needed.

== Description ==

Graphic Data turns a WordPress site into a place to explore data. Visitors click through illustrated scenes, open windows of charts, maps and tables, and share or embed what they find. Editors build all of it from forms in the WordPress dashboard, without writing code.

It is open source, and made for small-yet-mighty organizations that have big website ambitions but not necessarily big website capacity. It powers [Sanctuary Watch](https://sanctuarywatch.ioos.us/), which reports conditions for the National Marine Sanctuary System.

[Try the demo](https://playground.wordpress.net/?blueprint-url=https://raw.githubusercontent.com/ioos/sanctuarywatch_graphicdata/refs/heads/main/blueprint.json) in your browser, with nothing to install, or [read the documentation](https://ioos.github.io/sanctuarywatch_graphicdata/).

= What you can build =

* **Scenes:** pages built around an SVG illustration. Each labeled icon in it opens a window of figures, another scene, a page or another website.
* **Modal windows:** an introduction, lists of links and up to six topic tabs of figures.
* **Bar charts, time series, line charts and scatter plots,** made from your data files.
* **Tables** that visitors can sort, filter and download.
* **Maps** with layers that visitors can turn on and off.
* **Image carousels and image comparison sliders.**
* **Images** from the Media Library or another website.
* **Code figures** for anything else, such as a video. Only administrators can write their code.

Charts and tables are made from CSV or JSON files, and maps from GeoJSON files.

= Sharing =

* Every published figure has a short link and two embed codes, for use on other websites.
* Four blocks place a figure, modal, scene or instance in any WordPress page or post.
* Figure Reports collect figures and their captions in a Word-compatible document or a PowerPoint file.

= Tools =

* **Content Transfer** moves content between sites, and creates or updates many items from spreadsheets. An import can be undone.
* **Revisions** compare and restore earlier versions, including the data file that a figure used.
* **Site Checker** finds broken links, images without alternative text and missing content. Its reports can be downloaded as CSV or PDF.
* **Site Analytics** shows which scenes, modals and figures visitors use, from your Google Analytics data.
* **Search** looks through the text of all scenes, modals and figures.
* **Permissions** use the standard WordPress roles. Authors only work on the instances assigned to them.

= How content is organized =

Instance Type > Instance > Scene > Modal > Figure. An instance is a self-contained section of the site, such as one sanctuary or one project. See [How Graphic Data is organized](https://ioos.github.io/sanctuarywatch_graphicdata/concepts/).

== Installation ==

You need WordPress 6.8 or later, PHP 7.4 or later (8.2 or later is recommended), and the free [SVG Support](https://wordpress.org/plugins/svg-support/) plugin. Graphic Data isn't in the WordPress.org plugin directory; it is distributed from GitHub.

1. Download `graphic_data_plugin.zip` and `graphic_data_theme.zip` from the [latest release](https://github.com/ioos/sanctuarywatch_graphicdata/releases/latest).
2. In WordPress, go to **Plugins > Add Plugin > Upload Plugin**, choose `graphic_data_plugin.zip` and select **Install Now**.
3. Install and activate SVG Support when WordPress asks for it, then activate **Graphic Data Plugin**.
4. Go to **Appearance > Themes > Add Theme > Upload Theme**, choose `graphic_data_theme.zip`, install it and activate it.
5. Go to **Graphic Data > Settings** to set up the front page and footer.

To see an example of everything, install the tutorial content from **Graphic Data > Settings > Tutorial**. It can be removed from the same place.

The [installation guide](https://ioos.github.io/sanctuarywatch_graphicdata/installation/) has more detail.

== Frequently Asked Questions ==

= Do I need the Graphic Data theme? =

It is recommended. The plugin also works with other themes, where you can place figures, modals and scenes in pages with its blocks. Without the Graphic Data theme there are no scene pages and no tiles on the front page.

= How do I get updates? =

The plugin checks GitHub for new releases. Updates to the plugin and theme then appear under **Dashboard > Updates**, like any other.

= How do I make the illustration for a scene? =

Draw it in Adobe Illustrator or Inkscape, and name the parts that visitors can click. See [Creating SVG illustrations](https://ioos.github.io/sanctuarywatch_graphicdata/creating_svg_files/).

= Do embedded figures update when I change them? =

Yes. Saving a figure also updates it on the websites that embed it.

= What happens to my content if I remove the plugin? =

When you deactivate the plugin, it asks whether to permanently delete its data and images if the plugin is later deleted. Deactivating alone deletes nothing. To keep a copy, export your content with Content Transfer first.

= Where can I ask a question or report a problem? =

Open an issue on [GitHub](https://github.com/ioos/sanctuarywatch_graphicdata/issues).

== External services ==

The plugin uses these services. When a browser loads a file from one of them, that service receives the visitor's IP address and browser details, as with any website.

* **Plotly** (cdn.plot.ly): the library that draws charts, loaded on pages with a chart.
* **jsDelivr** (cdn.jsdelivr.net): the libraries for tables (Tabulator), maps (Leaflet), scenes and modals placed with blocks (Bootstrap), and tools in the admin area.
* **Esri** (server.arcgisonline.com) and **USGS** (basemap.nationalmap.gov): the background of maps, depending on the base map chosen.
* **cdnjs** (cdnjs.cloudflare.com): icons in the admin area.
* **GitHub** (api.github.com): asked by your server whether there is a new release.
* **Google Analytics Data API** (googleapis.com): asked by your server for the figures in Site Analytics, only if an administrator connects it.

Figures can load more from other websites, such as external images and whatever a Code figure contains. The tutorial content includes code that loads a font from Google Fonts.

== Changelog ==

These are the latest releases. All [release notes](https://github.com/ioos/sanctuarywatch_graphicdata/releases) are on GitHub.

= Next release =
* On phones, a link to a modal leaves the section of its icon open, so that visitors see where they are after closing the modal.
* The list of instances shows when an instance was saved in the time zone of the site.
* Means, standard deviations and percentiles in charts leave missing values out. They were wrong before, or their lines weren't drawn.
* Percentile lines also work with dates, and in bar charts with names. So do mean lines in bar charts with names.
* In bar charts, the evaluation period and event markers also show if the years are plain numbers, and markers at a height if no column is chosen for the x axis.
* Bar charts that stack categories are drawn even if a series has a mean line, percentile lines or error bars. Those are left out.
* If a scene, a modal or a figure doesn't load, visitors see a message in its place, which screen readers announce. Scenes, modals and blocks have a button to try again.
* After a lost connection, charts are drawn again without loading the page again.
* Saving a published figure says so if its chart can't be drawn. The settings are saved, and visitors keep seeing the chart from before.
* Graphic Data works on a site in a subfolder, such as `example.org/graphicdata`.
* Administrators get a notice if the site uses "Plain" permalinks or is a WordPress network (multisite), which Graphic Data doesn't support.
* The container file for Google Tag Manager, under Settings, Advanced, has both IDs in the right place. They were swapped. If you imported it before, check that the Tag ID of the four "GTag" tags is your measurement ID, which begins with `G-`.
* That file also has IDs that were entered but not saved yet.
* WordPress's automatic updates work for the plugin and the theme. Until now they could be switched on, but nothing was installed. Start the update to this version yourself: it takes effect with the next one.
* The switch for automatic updates always shows on the Plugins and Themes screens, not only while an update is waiting.
* Administrators get a notice if the plugin or the theme is older than the other. Scenes can stay empty until both have the same version, so update them together.
* Bar charts with unevenly spaced years or other numbers have round labels, such as 2900 and 2920, also in modals.
* Figures' own pages get the new messages, and the same version of Plotly as the site, when they are rebuilt in Content Transfer.
* A scene opens with far fewer database queries on a site with a lot of content. Update the theme too.
* A scene with more than 100 modals and figures no longer shows a field of another scene, such as its tagline (theme).
* Icons whose names end with a number open their modals, and are in the scene's list of contents (theme).
* The reports of the Site Checker can be downloaded as CSV or PDF.
* The Site Checker no longer calls links broken that end with a parenthesis, or misses figures of icons that lead to a page. Titles with an ampersand show as they were entered.
* Tutorial: the images have alternative text. To get it, remove the tutorial content and install it again.
* Existing charts keep the lines and labels they were saved with until they are redrawn. After updating, back up the database, go to Content Transfer, "Standalone figure HTML", tick "Also redraw line and bar charts from their settings", and rebuild every figure.

= 1.13.0 =
* Update the plugin and the theme together. Then rebuild the figures' own pages once in Content Transfer, under "Standalone figure HTML", so that they get these changes too.
* Public pages work with a keyboard and a screen reader, also on phones, and faint text is easier to read.
* Restored content is visible to visitors again, if it was before it went to the Trash. What was restored earlier has to be published once more.
* Scripts in a figure's code can use the HTML that comes with it.
* In blocks, "Embed Figure", images that link to a page and the height chosen for a picture work.
* Titles with an ampersand no longer show HTML codes in the infographic, modals, lists and filters.
* Pages no longer grow heavier with every modal that is opened, and a modal never shows contents of the one before. Charts stop loading quietly when their modal closes.
* Figure Reports list every scene, modal and figure, and include SVG, WebP and GIF images.
* Lists and filters no longer offer scenes of another instance, or only the first ten.
* Admin screens say whether something was saved and why a file was refused. Green messages show again, also those of other plugins.
* Google Analytics and Tag Manager only load with an ID, and only once. The sitemap only lists pages that visitors can open.
* With another theme, the addresses of categories, tags, authors and `/about/` work. So do pages under another page, with any theme.
* Two settings without effect are gone from the Customizer: the switch for the row with the site's logo and name, which always shows, and the header name in the breadcrumb row (theme).
* Deleting the plugin with its data also deletes the Instance Types, the Trash and all settings of the plugin.
* The older Plotly map is gone. A figure that still has this type asks for another one in its edit form; use "Map" for maps.
* Tutorial: the Code Block figure draws a planet with code of its own, instead of showing one from CodePen. To get it, remove the tutorial content and install it again.
* Lists of content always say who saved it last, and on phones the text of the About page has a margin (theme).
* Many smaller corrections in the edit forms and in the HTML of pages.

= 1.12.0 =
* Security: the server now makes the figures' own pages, which other sites can embed. To update existing pages, rebuild them once in Content Transfer, under "Standalone figure HTML".
* A figure's own pages are removed when it is unpublished and updated when an earlier version is restored. A refused change no longer shows on them.
* When a save is refused, the form keeps everything that was entered, and what is stored stays as it was.
* Draft scenes and modals can be chosen in the forms of modals and figures.
* Line breaks from the text editors show on the site, in previews and in Figure Reports.
* Figure Reports no longer garble titles and captions.
* The text editors are white again, and long help text no longer pushes them apart.
* The page behind an open modal stays still (theme).
* A long site name no longer pushes the menu button off the screen of a phone (theme).

= 1.11.0 =
* Security: permission is now checked when a figure's files are uploaded or deleted, and custom fields can no longer go around the checks of the edit screens.
* Security: fetching external images and checking links no longer reach internal addresses.
* The Back button and Escape close a modal.
* Double quotes, the character < and altered code no longer damage titles, text and figures.
* Double quotes and small numbers in CSV files are read correctly.
* Sections of a scene in the Insert Scene block stay open on a phone held sideways.

= 1.10.0 =
* New: Content Transfer, to export, import and undo.
* New: revisions, and a panel for the status and trends of an evaluation period.
* New look for figures and modals, on computers and phones.

== Upgrade Notice ==

= 1.13.0 =
Fixes many bugs, and makes public pages easier to use with a keyboard or a screen reader. Update the plugin and the theme together, then rebuild all figures once in Content Transfer.

= 1.12.0 =
Fixes a security problem in the figures' own pages. After updating, rebuild all figures once in Content Transfer.

= 1.11.0 =
Fixes several security problems. Update as soon as you can.

== License ==

Graphic Data is available under the [MIT license](https://github.com/ioos/sanctuarywatch_graphicdata/blob/main/LICENSE).

The plugin includes software by others, which keeps its own license. The [Exopite Simple Options Framework](https://github.com/JoeSz/Exopite-Simple-Options-Framework), which draws the edit forms, is under the GNU General Public License, version 3 or later. It comes with a color picker under version 2 of that license. Both license texts are in `admin/exopite-simple-options`.

== Credits ==

* Jai Ranganathan, lead developer: [superjai](https://github.com/superjai)
* Robert (Robbie) Carroll, developer: [robbiecarroll](https://github.com/robbiecarroll)
* Skanda Vasishta, developer: [skanda-vasishta](https://github.com/skanda-vasishta)

Graphic Data is based on [Infographiq](https://github.com/marinebon/infographiq) by Ben Best. The plugin's structure comes from the [WordPress Plugin Boilerplate Tutorial](https://github.com/JoeSz/WordPress-Plugin-Boilerplate-Tutorial) by Joe Sz, which builds on the [WordPress Plugin Boilerplate](https://github.com/DevinVinson/WordPress-Plugin-Boilerplate) by Devin Vinson.

# Graphic Data end-to-end test strategy

Status: phases 0 to 4 built, 24 Dec 2026; more tests since, mostly with bug fixes, and all 93 bugs that were found are fixed; phase 5 built on 31 Dec 2026, and done on 1 Jan 2027 · compared with the code on 31 Dec 2026

## 1. What the suite must answer

On every pull request:

1. **Does every admin form work?** It loads cleanly, shows and hides the right fields, rejects bad input, saves, and reloads with the same values.
2. **Does the theme work on desktop, phone and tablet?** Every scene layout, modal, figure type and navigation path.
3. **Does content get from admin to visitor?** What an editor saves appears on the public site and in the standalone figure pages.
4. **Do visitors and each role see only what they should?** Drafts stay hidden, Authors stay in their own Instances, and every server action checks permissions.

The tutorial content is the main fixture. It covers every table-of-contents style, every icon action and every figure type.

### Not covered

- WordPress core and third-party libraries (Exopite, Plotly, Leaflet, Tabulator), except where our code uses them.
- Real Google Analytics reports, and GitHub's own answers about updates. These are stubbed. The updates themselves are really installed (TL-18).
- MariaDB, which many hosts use instead of MySQL. Nothing was tried with it.
- How screens look in Safari and Firefox, on a tablet, or to an Editor or Author. Pictures (QA-05) are of Chrome, as a computer and for public pages also as a phone, signed in as an administrator.

---

## 2. Where things stand

**On 2 Jan 2027, just after the release of version 1.13.0:** 79 spec files with 725 tests, of which 31, in three files, only run at night. Those of the public pages also run as a phone and a tablet, which makes 1,010 by day (those that don't apply to a device are skipped, and listed with the reason in `fixtures/known-slow-and-skipped.ts`). Apart from these, 62 tests in `pictures/` compare how 50 screens look (QA-05). No known bug is open. The suite runs on GitHub on every push and pull request, and every night; [HANDOFF.md](HANDOFF.md) keeps the results.

### 2.1 Baseline, before phase 0

Measured on 2026-12-19 at version 1.10.2 (PHP 8.3, WordPress 6.8).

**39 tests: 20 passed, 8 failed, 11 did not run. 23 minutes, one worker.** The 11 were skipped because they come after a failure in the two Content Transfer files.

| Failing test | Cause |
|---|---|
| Figure data revisions, modal edit flow, icon already claimed, scene hotspot | Test is out of date. It looks for tutorial titles that were renamed (`Interactive Bar Chart` is now `Bar Chart`) |
| Settings page loads | **Plugin bug** (B2) |
| Figure block picker, filters by parents | **Plugin bug** (B3) |
| Content Transfer, every field is transferred | **Plugin bug** (B4) |
| Content Transfer, spreadsheet update and undo | The rig (R2). The import builds figures that the test site never built, so they show up as changes. Passes once they are built |
| Content Transfer, whole Instances move (failed in a later run) | The rig (R2). Passes once the figures are built |

The four Node unit tests (`bar-order`, `carousel`, `comparison`, `line-order`) could not start: they loaded `jsdom` from the plugin's `node_modules`. Once they could, all four turned out to be out of date with the code too. The PHP schema test passed.

**After phase 0 (21 Dec 2026): all 51 test runs pass, except one that is skipped on purpose: phones have no scene to click.** That takes about 10 minutes with three workers, plus about 5 when the test site has to be built. They also pass on PHP 8.4 with WordPress 7.2, and on PHP 7.4 with WordPress 6.8, the oldest versions that the installation guide promises. The four Node tests and the PHP test pass.

### 2.2 Plugin bugs found while preparing this strategy

B1 to B15 are fixed. B9 to B14 were found in phase 1, and B15 while fixing B14. B16 to B34 were found in phase 2, B35 to B47 in phase 3, B48 to B59 in phase 4, B60 to B66 with the check of HTML standards, B67 in the nightly run on PHP 7.4, B68 while looking into a failure of that run, B69 through a security report, B70 and B71 while checking that report, B72 and B73 while planning the figure's own page, B74 while testing what this plan promised but no test did, B75 in a nightly run in Safari's engine, B76 and B77 while fixing the accessibility bugs, B78 while fixing B39, B79 through a report of the owner, B80 while checking that, B81 through another report of the owner, B82 while fixing B51 to B53, B83 while testing B82, B84 while fixing B83, B85 and B86 while fixing B57, B87 while fixing B63, B88 while fixing B54, B89 in a nightly run, B90 while building the pictures of phase 5, B91 and B92 while looking at GitHub's first pictures, B93 while adding tests for accordions, B94 while correcting the time in the pictures, B95 to B102 while testing the settings of charts, B103 while fixing B100, B104 to B107 while building the messages for what doesn't load, B108 while looking for what the tests leave out, B109 while fixing B108, B110 while fixing B109, B111 to B113 while testing real updates, B114 while fixing B111, B115 and B116 while building the tests with MySQL, B117 while fixing B116, B118 and B119 through a report of the owner, and B120 while building the downloads of the Site Checker. **All of them are fixed.** A bug that is found but not fixed yet gets a test marked as an expected failure, so the suite passes, and reports it as soon as it is fixed.

Bugs that were fixed as soon as they were reported have an issue on GitHub, but no number here. On 29 Dec 2026: help text that pushed the text editors apart ([684](https://github.com/ioos/sanctuarywatch_graphicdata/issues/684)), their gray background ([685](https://github.com/ioos/sanctuarywatch_graphicdata/issues/685)), line breaks that visitors ([686](https://github.com/ioos/sanctuarywatch_graphicdata/issues/686)) and Figure Reports ([688](https://github.com/ioos/sanctuarywatch_graphicdata/issues/688)) didn't show, and previews without the new tagline ([687](https://github.com/ioos/sanctuarywatch_graphicdata/issues/687)). Their tests are FRM-07, FRM-08, FE-12 and TL-03.

On 31 Dec 2026 the older Plotly map was removed ([707](https://github.com/ioos/sanctuarywatch_graphicdata/issues/707)). It wasn't a bug, but it never was a working map either: it always drew the same example, and only in the edit form. FIG-23 checks what the form does with a figure that still has this type.

On the same day the CodePen in the tutorial's Code Block figure was replaced by a planet that the figure's own code draws ([708](https://github.com/ioos/sanctuarywatch_graphicdata/issues/708)). The tests can check that it really runs (FF-02, MD-07), which they couldn't with a page of another site.

| # | Bug | Evidence |
|---|---|---|
| B1 | **Sectioned scenes fail on tablets and touchscreen laptops.** *Fixed 19 Dec 2026.* An error stops the icon highlighting on Space Base and Space Dome | `flicker_highlight_icons()`, `scene-render.js:1475`: cannot read `scene_section_hover_color2` of undefined. Reproduced with iPad Mini and touch-enabled desktop profiles |
| B2 | **The Settings page's default chart style controls don't load while tutorial figures are waiting to be built.** *Fixed 20 Dec 2026.* One error each from the line and bar controls; they work again once the queue is empty | `tutorial-figures.js` loaded the figure editor's `plotly-bar.js` and `plotly-timeseries-line.js`, which replaced the page's own `plotlyBarParameterFields()` and `plotlyLineParameterFields()` on `window`. The replacements read `figure_interactive_arguments` (`plotly-utility.js:531`), a field this page doesn't have. Present since 14 Dec 2026 (b6b39c41). The page's functions now have their own names |
| B3 | **The Figure block's Instance and Scene filters can't match anything.** *Fixed 20 Dec 2026.* | `post-picker.js` filters on `location` and `figure_scene`. `register_figure_rest_fields()` exposed neither. It did when the picker was added (d1faed54, 1 Dec 2026); a merge conflict the next day (301220e0) dropped both. They are now back |
| B4 | **Content Transfer drops a modal's custom tab order.** *Fixed 20 Dec 2026.* | `modal_tab_order` was missing from `Graphic_Data_Transfer_Schema::get_meta_keys()` |
| B5 | **Short links to draft content send visitors to a page where nothing opens, and show the draft modal's title in the address.** *Fixed 21 Dec 2026.* They now return the "unavailable" page (404) | `modal-shortlinks.php` checked the WordPress status but not `modal_published` or `scene_published`; `figure-shortlinks.php` checked neither status |
| B6 | **One icon without a usable section breaks its whole scene.** *Fixed 19 Dec 2026.* The contents list and modals failed on desktop and tablet, and phones showed no icons. An empty first section broke desktop and tablet the same way | Reproduced by switching a list scene to sections in the scene form, which leaves its modals with a blank `icon_toc_section`. Such icons now go in a "No Section" group |
| B7 | **Installing the tutorial causes a PHP warning,** once per example scene. *Fixed 21 Dec 2026.* It had no visible effect | `create_tutorial_modals()` lists 7 modals but had 6 taglines. Found by the new PHP error check (R8) |
| B8 | **On PHP 7.4, an Instance's tile image can be an SVG,** which the form and Content Transfer should refuse. *Fixed 21 Dec 2026* | PHP 7.4 identifies some SVG files as `image/svg`; both checks looked only for `image/svg+xml`. Found by running the suite on PHP 7.4 (R4) |
| B9 | **Authors could change content of Instances they aren't assigned to.** *Fixed.* The screens hid it, but the server didn't refuse saving the edit form, REST requests (deleting too), or uploading and deleting a Figure's files | The limit was only checked when an edit screen opened. `limit_authors_to_assigned_instances()` in `class-new-capabilities.php` now makes it part of WordPress's permission check (`map_meta_cap`), the form refuses an Instance, Scene or Icon that isn't theirs, and the upload, deletion and slug actions check permission. Tests: `specs/access/roles.spec.ts`, `specs/access/actions.spec.ts` |
| B10 | **The `scene_preview` action crashed.** *Fixed.* Nothing in the plugin used it, so it had no visible effect | `includes/admin.php` registered `scene_preview()` on the Scene class, which has no such method. The registration is gone. Test: `specs/inventory` compares the plugin's actions with `fixtures/action-list.ts` |
| B11 | **The page editor didn't load the theme's Bootstrap styles,** so a page could look different while editing. *Fixed* | `style.css` imported `assets/css/bootstrap.css` by a relative address, which gave a 404 in the editor. `functions.php` now loads it before `style.css`, on the site and in the editor. Test: `specs/crawl/admin.spec.ts` |
| B12 | **The first click on Show Text did nothing** in a scene whose text starts hidden. *Fixed* | `toggle_text()` in `scene-render.js` hid the text with `display="None"`, but the click compared it with `none`. Test: `specs/frontend/scenes.spec.ts` |
| B13 | **Escape didn't close a modal, and closing one sent keyboard users back to the start of the page.** *Fixed.* Escape first closes what is open in the modal, such as an enlarged image | There was no handler for Escape, the focus wasn't put back, and the modal's focus trap was never released. All three are handled in `scene-render.js` and `modal-render.js`. Test: `specs/frontend/modals.spec.ts` |
| B14 | **The Back button didn't close a modal.** *Fixed.* The address changed, but the modal stayed; it could take three presses to leave the page | Opening, switching topics and closing each added steps to the browser's history, and nothing listened for going back. `modal-history.js` now gives an open modal exactly one step. In a page with Insert Scene blocks, `scene-history.js` in the block does the same for all scenes in the page. Tests: `specs/frontend/modals.spec.ts`, `specs/frontend/scene-block.spec.ts`, `specs/blocks/modal-blocks.spec.ts` |
| B15 | **Tables and maps didn't appear in the Insert Modal block.** *Fixed* | The block shows its modal in an iframe without an address of its own, where `window.location.origin` is `null`. `tabulator-table.js` and `leaflet-map.js` now take the site's address from the page's base URL. Test: `specs/blocks/modal-blocks.spec.ts` |
| B16 | **A double quote in a text field cut off the rest of the text, and let a script in.** *Fixed 23 Dec 2026.* The form showed the text up to the quote, and the next save lost the rest. Someone who can edit content could also store text that ran as a script when another person opened the form. **A new figure lost the text the first time it was published,** since that saves twice. Text that was cut off before the fix has to be typed again | The fields in `admin/exopite-simple-options/fields/` printed the stored value as it was; now all of them escape it. Tests: every spec in `specs/forms/` that uses `form-suite.ts`, `specs/forms/shared.spec.ts` and `specs/figures/create.spec.ts` |
| B17 | **After a refused save, a newly chosen image is gone** and the old one is back. *Fixed 29 Dec 2026* | Refused values were put back by a script, through `data-depend-id`, which for images is on the box around the field. The server draws the form with them now (`Graphic_Data_Refused_Save`), which fixes B17 to B19, B24 and B26 together |
| B18 | **After a refused save, formatted text loses its bold, links and paragraphs,** and the code of a Code figure is gone. *Fixed 29 Dec 2026* | `extract_field_values()` ran `sanitize_text_field()` on every field |
| B19 | **A refused save still changes the title,** also to a blank one. *Fixed 29 Dec 2026* | WordPress saves the title itself, and the validation only held back the plugin's fields. A post that exists keeps its title now; a new one gets the title that was entered |
| B20 | **The warning about long words in a modal title counts accented letters twice**. *Fixed 30 Dec 2026* | `strlen()` in `validate_modal()` counted bytes; `mb_strlen()` counts letters, also for the length of the whole title. Test: `specs/forms/modal.spec.ts` |
| B21 | **The warning "No overview scene is set" is missing when the instance has no scenes yet,** which is when it is needed most. *Fixed 30 Dec 2026.* | The field isn't sent if it has nothing to choose. A missing field counts as empty now (`class-validation.php`). Test: `specs/forms/instance.spec.ts` |
| B22 | **A PHP warning, and no picture, if the form's image is not in the Media Library any more**. *Fixed 30 Dec 2026* | `fields/image.php` expected to find it. Solved with B65: a picture that can't be found is left empty. Test: `specs/forms/effects.spec.ts` |
| B23 | **About page: typing the number of boxes doesn't show them.** Only the slider does. The save is then refused because of boxes that can't be seen. *Fixed 30 Dec 2026* | `admin-about.js` only followed the slider. It now also looks at the number once it is typed in full, as a lower number empties the boxes after it. Test: `specs/forms/about.spec.ts` |
| B24 | **With two posts of the same type open, a refused save in one tab can put its values in the other.** *Fixed 29 Dec 2026* | Refused values were kept for a person, not for a post; the messages were kept for a post. Test: `specs/forms/shared.spec.ts` |
| B25 | **The Icon Section of a draft modal is shown as blank,** and the next save is refused. *Fixed 29 Dec 2026* | The form read it with a REST request that wasn't signed in. The server fills it in now, and the requests of the modal and figure forms are signed in. So scenes and modals that are WordPress drafts are in their lists too. Test: `specs/forms/modal.spec.ts` |
| B26 | **After a refused save, a modal's Icon Section is the stored one,** not the chosen one. *Fixed 29 Dec 2026* | The same. A scene of another instance was lost too. Test: `specs/forms/modal.spec.ts` |
| B27 | **Google Tag Manager was loaded on every page, even without an ID.** *Fixed 30 Dec 2026* | `header.php` of the theme printed its code without a condition. Test: `specs/forms/settings.spec.ts` |
| B28 | **The Media Library's Filter button gives an empty list if no instance is chosen**. *Fixed 30 Dec 2026* | "Instances Not Selected" has the value -1, which was taken for post 1. Test: `specs/forms/shared.spec.ts` |
| B29 | **Two Customizer settings do nothing:** the switch for the row with the site's logo and name, and Header Name Within Breadcrumb Row. *Fixed 30 Dec 2026* | Nothing read `breadcrumb_row_enable` or `header_row_breadcrumb_name`. The owner chose to take both out; nothing changes for visitors. Test: `specs/forms/customizer.spec.ts` |
| B30 | **Settings doesn't say that the changes are saved**. *Fixed 30 Dec 2026.* | The page never called `settings_errors()`. Test: `specs/forms/settings.spec.ts` |
| B31 | **The Customizer doesn't check the header row while it is being turned on,** so it can go live without its image, text or link. *Fixed 30 Dec 2026.* An image that was removed while the row was off is noticed too. | The checks looked at whether it was on before. `is_header_row_on()` in the theme's `customizer.php` reads the change itself, and `validate_header_row_enable()` checks what wasn't changed. The Customizer picks the IOOS logo by itself, so the row can still be turned on right away. Test: `specs/forms/customizer.spec.ts` |
| B32 | **A scene whose picture has no `text` layer had no table of contents and no modals,** unless Text Toggle was No Toggle. *Fixed 24 Dec 2026.* A new scene starts with the toggle on. Phones were not affected. Such a scene now works, without the Show Text button | `toggle_text()` in `scene-render.js` stopped at the missing layer. The Insert Scene block already allowed for it. Test: `specs/frontend/scenes.spec.ts` |
| B33 | **Opening the Customizer logs PHP notices.** No visible effect. *Fixed 30 Dec 2026* | The theme used `remove_panel( 'nav_menus' )`; WordPress asks for the `customize_loaded_components` filter, which runs before a theme is loaded, so it is in the plugin (`remove_customizer_menus()` in `class-admin.php`). Test: `specs/forms/customizer.spec.ts` |
| B34 | **The Google Analytics code was on each page twice.** Visits may have been counted twice; that can only be seen in Analytics itself. *Fixed 30 Dec 2026* | Both `header.php` and `functions.php` of the theme printed it. Only `functions.php` does now, if there is an ID. The container for Tag Manager that the plugin offers sets Analytics up too; that is unchanged. Test: `specs/forms/settings.spec.ts` |
| B35 | **Visitors saw an extra box with the name of the series when they pointed at a chart.** *Fixed 23 Dec 2026,* with B42. The chart was right in Preview and on its standalone page. Charts saved before the fix need to be saved again | The saved chart was cleaned as if it were HTML, which took `<extra></extra>` out and turned `&` into `&amp;`. Test: `specs/figures/restore.spec.ts` |
| B36 | **Code of a figure changed when the figure was saved again.** *Fixed 23 Dec 2026,* with B16. `&lt;b&gt;`, meant to be shown as `<b>`, became a real tag after the next save | The code was printed in its box without escaping. Test: `specs/forms/figure.spec.ts` |
| B37 | **Preview of a Code figure without code stops with a JavaScript error**. *Fixed 30 Dec 2026* | `admin-preview-buttons.js` removed `code_display_window` without checking that it is there. Test: `specs/forms/figure.spec.ts` |
| B38 | **"Embed Figure" didn't work for a figure in the Insert Figure block.** Visitors were told that the code is unavailable. *Fixed 30 Dec 2026* | `blocks/insert-figure/src/view.js` passed `figure_iframe_code` on, but `figure-render.js` reads `iframeCode`. Test: `specs/frontend/blocks.spec.ts` |
| B39 | **An image that links to a page wasn't a link in the Insert Figure block,** nor in the modals of the Insert Scene block. *Fixed 30 Dec 2026.* In the editor it still isn't, so that a click there selects the block | `view.js` and `blocks/insert-scene/src/root-modal.js` left out `figure_internal_url_checkbox` and `figure_internal_url`. Tests: `specs/frontend/blocks.spec.ts` and `scene-block.spec.ts` |
| B40 | **A data file that the server refuses gets the message "Upload failed: error is not defined".** A file name that ends in capitals, such as `DATA.CSV`, is enough. *Fixed 30 Dec 2026.* Endings in capitals are accepted, and any other refusal gives the server's reason. | `fields/upload.php` used a variable that doesn't exist there, and `custom_file_upload_handler()` compared the ending without ignoring case. Test: `specs/figures/life.spec.ts` |
| B41 | *Fixed 30 Dec 2026.* **A script in the code of a figure couldn't use the HTML that comes with it.** In a modal or block, it ran before that HTML was on the page, so a chart or widget that fills an element of its own stayed empty | `renderTabInfo()` in `figure-render.js` added the scripts to the head of the page first. Now `includes/figures/js/figure-code.js` puts the code on the page in the order it was written in, and waits for scripts with an address. The figure's own page, which already did so, uses the same file. Tests: `specs/figures/create.spec.ts` and `specs/frontend/blocks.spec.ts` |
| B42 | **A chart, table or map with `<` in a title or name disappeared for visitors.** *Fixed 23 Dec 2026.* "Pups < 1 year old" as the title of an axis was enough. Figures saved before the fix need to be saved again | The same cleaning as B35 left data that couldn't be read. `Graphic_Data_Figure::sanitize_json()` now writes `<`, `>` and `&` as JSON escapes, so the settings and the saved figure keep their text and hold no HTML. Titles of table columns are cleaned in `tabulator-table.js`, since Tabulator prints them as HTML. Opening such a figure again also showed none of its settings, because the form took every backslash out of them; it now does that only for old figures whose settings can't be read otherwise. Test: `specs/figures/life.spec.ts` |
| B43 | *Fixed 30 Dec 2026.* **A figure restored from the trash stayed hidden from visitors, while its Status and the list of figures said Published.** The same for scenes, modals, instances and About | WordPress restores posts as drafts. `restore_previous_status()` in `class-utility.php` now gives them the status they had. What was restored before the fix stays hidden until it is opened and published again. Tests: `specs/figures/life.spec.ts` and `specs/forms/shared.spec.ts` |
| B44 | **After a data file is refused, the form shows it as the current file.** The file is gone, but there is no way to upload another until "Delete File" is clicked. *Fixed 30 Dec 2026.* The same happened with a file that was chosen but never uploaded. | The file field had a name, so every save stored the name of the chosen file as `uploaded_file`. It has none now: only an upload stores it. Test: `specs/figures/life.spec.ts` |
| B45 | **A CSV file with a double quote in it couldn't be used, though the form said that the upload was successful.** *Fixed 23 Dec 2026,* in the form and in bulk import. A quote that is never closed is refused, with its line number | `csvToJson()` in `fields/upload.php` split lines at every comma, and `formatJsonCompact()` wrote JSON without escaping. `csv_to_json()` in `class-transfer-tsv.php` is the same in PHP; the test checks that both give the same file. Test: `specs/figures/life.spec.ts` |
| B46 | **Numbers such as `1e-05` in a CSV file became `1`, without a warning.** *Fixed 23 Dec 2026,* in the form and in bulk import. Files with such numbers that were uploaded before the fix need to be uploaded again | Numbers without a decimal point were read with `parseInt()`, which stops at the `e`. Test: `specs/figures/life.spec.ts` |
| B47 | **"Embed Figure" copied broken code if the figure's title had a double quote in it.** The title ended at the quote, and what followed became part of the code, on the site where it was pasted. *Fixed 30 Dec 2026* | `figure-render.js` put the title in the code without escaping, in two places. `createEmbedCode()` now leaves that to the browser. Test: `specs/frontend/figures.spec.ts` |
| B48 | **Adding an Instance Type whose name is taken does nothing, without a word.** The page loads again as if it worked. Adding, changing and deleting never give a message at all. *Fixed 30 Dec 2026.* All three say what happened now, and a refused form keeps what was entered. A change to a slug that was taken used to save the order and the navbar name but not the rest; now it is saved as a whole or not at all. | `admin-instance-type.php` didn't look at the answers of `wp_insert_term()` and `wp_update_term()`. Test: `specs/tools/instance-types.spec.ts` |
| B49 | **The Instance form and the list of instances show the slug of the Instance Type, not its name:** "Tutorial-instance-example-1" instead of "First Instance Type". *Fixed 30 Dec 2026* | `admin-instance.php` used the slug in both places. Test: `specs/tools/instance-types.spec.ts` |
| B50 | **Figure Reports garbled titles and captions.** *Fixed 29 Dec 2026.* A semicolon in a title cut it and shifted the scene and modal; `&` showed as `&#038;`; codes such as `<p>` and `<strong>` showed in captions; letters such as é came out wrong in the document. Captions now keep their formatting and lists, and in documents their links | `admin-export-figures.js` joined the ID and titles with semicolons and split them again, used titles as HTML, removed only some tags, and wrote the document as UTF-8 while it said it was Windows-1252. Tests: `specs/tools/figure-reports.spec.ts` |
| B51 | **A document report said "undefined" where an image should be, if the image wasn't a PNG or JPEG,** such as an SVG, WebP or GIF, or couldn't be loaded. *Fixed 30 Dec 2026:* it is shown as a PNG. If there is no image, or it can't be loaded, the document says so, and so does the slide, which was left empty | `imageToRtf()` in `admin-export-figures.js` then returned nothing, which was added to the text. Test: `specs/tools/figure-reports.spec.ts` |
| B52 | **Figure Reports left out figures without saying so, if there were more than ten** scenes in the instance, modals in a scene, or figures in a modal. *Fixed 30 Dec 2026:* all are listed, also more than 100 | The three lists in `admin-export-figures.js` were asked for without `per_page`, and WordPress then sends ten. Test: `specs/tools/figure-reports.spec.ts` |
| B53 | **Figure Reports: "Choose Instance" without a choice listed figures of the whole site.** *Fixed 30 Dec 2026:* it says that no instance is selected | The blank choice has a space as its value, and the script checked for an empty one. Test: `specs/tools/figure-reports.spec.ts` |
| B54 | **Deleting the plugin and its data leaves the Instance Types behind**. *Fixed 30 Dec 2026* | By then the plugin is off, so WordPress doesn't know the `instance_type` taxonomy, and `get_terms()` gave an error instead of the types. `class-deactivation-cleanup.php` now registers it first. Test: `specs/lifecycle/deactivate-uninstall.spec.ts` |
| B55 | **On the profile of an Author, the choice of instances stays when another role is chosen,** though it is meant to disappear. *Fixed 30 Dec 2026* | The script in `class-new-capabilities.php` expected the table right after its heading, but the hidden security fields are between them. It now hides the section as a whole. Test: `specs/tools/screens.spec.ts` |
| B56 | **The X that closes a modal had no name for screen readers,** which said only "button". *Fixed 30 Dec 2026,* also in the previews. The modal is now a dialog with its title as its name | The button `#close` had just an image or sign, without `aria-label`. Test: `specs/frontend/accessibility.spec.ts`. It also found, and these were fixed too: gray and light blue text that was hard to read (the bar above a figure, links, sections on phones), a list of topics on phones that was an item of no list, a Play button with another name than its text, and tables with parts that aren't rows |
| B57 | **The site's sitemap listed pages that visitors can't open or aren't meant to see:** placeholders, drafts, all instances, modals and figures, pages without an instance, categories and authors. *Fixed 30 Dec 2026:* it has published scenes of published instances, About, posts, and pages of an instance or the whole site | WordPress puts every public post type in `wp-sitemap.xml`. `includes/sitemap.php` in the plugin leaves out what it adds, and `functions.php` of the theme what that theme has no page for. Tests: `specs/access/drafts.spec.ts`, `specs/lifecycle/placeholders.spec.ts`, `specs/smoke/parts-missing.spec.ts` |
| B58 | **The plugin hides every green message in the whole admin area.** "Settings saved.", "The tutorial content was installed.", "The tutorial figures are ready" and the success messages of WordPress and other plugins are never seen. *Fixed 30 Dec 2026.* So was the message that an earlier version was restored. | `admin/css/admin.css` hid `.notice-success` everywhere, to get rid of WordPress's "Post updated." on the edit screens, which is also there after a refused save. `remove_post_updated_messages()` leaves out only that one now. Test: `specs/tools/screens.spec.ts`; `form-suite.ts` checks the edit screens |
| B59 | *Fixed 30 Dec 2026.* **Closed modals stayed in memory, so a page grew heavier with every modal a visitor opened,** until it was loaded again. A modal with a table left about 500 event listeners each time, with maps 300, with a chart 200 and with a picture 35 | Four causes. All figures: `figure-render.js` added a click listener to the document for each Share menu and never removed it; now one listener serves all. Tables, maps and charts were also kept by Tabulator's list of tables, Leaflet's `resize` listener on the window, and listeners of Plotly, because closing a modal removed their elements without shutting them down; `destroyFigures()` in `includes/figures/js/figure-cleanup.js` now does that, for scene pages and the Insert Scene block. **A new kind of figure that keeps something must be added there.** Found while fixing it: what a modal was still loading when it was closed was put on the page anyway, so its tabs and figures showed up in the next modal; that is left out now. Tests: `modals.spec.ts`, `scene-block.spec.ts` and `blocks.spec.ts` in `specs/frontend/` |
| B60 | **HTML of every public page: a block in the site's name and logo is where only text may be.** Browsers coped with it. The character set also came too late in the page. *Fixed 30 Dec 2026* | `header.php` had `<div class="site-name-logo-header">` in a `<span>`, and `width="65px"` on the logo, which should be `65`. Test: `specs/quality/html.spec.ts` |
| B61 | **HTML of the front page: the introduction's paragraphs were in a heading, the page was closed twice, and the space around the code block wasn't set** as meant. Without instance types, the page stopped halfway, without a footer. *Fixed 30 Dec 2026* | `index.php`: `wpautop()` in an `<h4>`, `</body>` after `get_footer()`, `margin 0` without a colon, and a `return` if there were no types. Tests: `specs/quality/html.spec.ts` and `specs/forms/settings.spec.ts` |
| B62 | **Headings skipped levels,** which made a page harder to follow with a screen reader: titles in the footer were `<h6>` right after an `<h1>` or `<h2>`, the front page and the scene's full-screen window went from `<h2>` to `<h4>`. *Fixed 30 Dec 2026* | `footer.php`, `index.php`, `single-scene.php` and the sectioned list in `scene-render.js` chose headings by size. They are `<h2>` now, with a class for the size; the front page's introduction is no heading. Test: `specs/quality/html.spec.ts` |
| B63 | **`<style>` blocks were in the middle of pages** instead of in the head: the front page, About, sliders, galleries and Status and Trends, the Settings page, the box of a page and the upload field of a figure. Browsers accepted it. *Fixed 30 Dec 2026.* Styles in the code block of the front page are moved to the head; those in scripts, comments and drawings stay | `index.php` uses `graphic_data_split_styles()`; About has `about.css`; the admin screens use `admin.css`. Sliders, galleries and trends share `figure-styles.js`, which adds their styles once, also to the frame of the block editor. Tests: `specs/quality/html.spec.ts`, `specs/forms/settings.spec.ts`, `specs/frontend/figures.spec.ts` and `specs/blocks/editor.spec.ts` |
| B64 | **HTML of scenes and modals:** modals and accordions had a name for screen readers that didn't count, because the element had no role; pictures of a gallery that weren't shown yet had no address. *Fixed 30 Dec 2026.* The scene's introduction was a paragraph in a paragraph: *fixed 29 Dec 2026* | `aria-labelledby` on a plain `<div>` in `single-scene.php`, `scene-render.js` and `scene-shared.js`; `image-carousel.js` put pictures in the page before loading them. Test: `specs/quality/html.spec.ts` |
| B65 | **HTML of the edit forms:** descriptions were paragraphs in headings; the upload field of a figure was a form in the form; preview pictures had no address, also if there was an SVG, which was shown as a broken picture; buttons were written as `<a ... />`; there was no space before `/>`; a `<` wasn't escaped; the scene form's default hover text color was `#000`, where a color field needs `#000000`; on pages, the box and the list for the instance had the same ID. *Fixed 30 Dec 2026* | Mostly the bundled Exopite library, which PHPCS skips, so **a new version of it would bring these back**; `upload.php`; `admin-scene.php`; `class-page-options.php`. Tests: `specs/quality/html.spec.ts` and `specs/forms/shared.spec.ts` |
| B66 | **HTML of lists and other admin screens:** pictures in the lists of instances and scenes had no text for screen readers; the filters above the lists had the same IDs as column headings; Instance Types and Settings used IDs twice; empty `action` and `target`; lists in paragraphs on Create SVG; a level of heading skipped in the Site Checker. *Fixed 30 Dec 2026* | `admin-instance.php`, `admin-scene.php`, `admin-modal.php`, `admin-figure.php`, `admin-instance-type.php`, `admin-settings-page.php`, `class-create-svg.php` and others. Tests: `specs/quality/html.spec.ts` and `specs/forms/shared.spec.ts` |
| B67 | **On PHP 7.4, the header image's alternative text and link in the Customizer are never saved,** nor is Header Name Within Breadcrumb Row. If the header row is turned on at the same time, there is no message, and visitors get "IOOS emblem link" and the link to ioos.us. By the code, if it was on already, the Customizer says that the field is required, though it is filled in. PHP 8 is not affected. *Fixed 30 Dec 2026.* | `validate_required_when_header_enabled()` in the theme's `customizer.php` had `0 == $value`, and PHP 7 takes any text that isn't a number for 0. Test: `specs/forms/customizer.spec.ts`; only PHP 7.4 shows it |
| B68 | **In the Insert Scene block, a section of a scene closed by itself right after it was opened, on a phone held sideways,** so its icons couldn't be reached. On phones held upright, the tiles were drawn twice and jumped. *Fixed 27 Dec 2026.* A block now shows its tiles in rows of three however the phone is held. The scene's own page was not affected | The block shows its scene in an iframe as high as its content, and `scene-render.js` took the shape of that iframe for the way the phone is held. Opening a section made it taller than wide, so everything was drawn again. `inline-scene.js` now always tells it upright, as it did in the editor's phone preview. Test: `specs/frontend/scene-block.spec.ts` |
| B69 | **Anyone who may write content, from Contributor up, could have the site fetch pictures from addresses that only the server can reach,** also through a redirect. *Fixed 28 Dec 2026,* after a report from outside | `proxy_external_image_handler()` in `admin-figure.php`, which Figure Reports uses for external images, fetched any address. It now uses `wp_safe_remote_get()`, which refuses internal ones. Test: `specs/access/image-proxy.spec.ts` |
| B70 | **Authors could set any field of their own figures, scenes and modals through WordPress's custom fields,** and Editors those of Instances and About. That went around the cleaning of text, and around the rule that only administrators enter code. *Fixed 28 Dec 2026* | The fields were only protected on admin screens (`register_meta()` on `admin_menu`), not in background requests. `refuse_custom_fields()` in `class-new-capabilities.php` now makes it part of WordPress's permission check. Test: `specs/access/custom-fields.spec.ts` |
| B71 | **The checks of links also visited addresses that only the server can reach,** on saving (Authors and up) and in the Site Checker (Editors and up), and showed whether they answered. *Fixed 28 Dec 2026* | `check_url_is_accessible()` in `class-validation.php` and `check_url()` in `class-graphic-data-site-checker.php` now use WordPress's safe requests. Those also refuse ports other than 80, 443 and 8080; public links with such a port aren't visited, and aren't called broken. Test: `specs/access/link-checks.spec.ts` |
| B72 | **A change to a figure that was refused was still on its own pages,** the ones that other sites embed, though not on the site itself. *Fixed 28 Dec 2026* | The browser made the pages and sent them before it sent the form, so before the server checked it. The server now writes them after saving, from the saved fields (`sync()` in `class-figure-html-rebuild.php`). Test: `specs/access/figure-pages.spec.ts` |
| B73 | **The server stored a figure's own pages as the browser sent them,** from Authors (their figures) and Editors, without checking what was in them. *Fixed 28 Dec 2026* | `custom_file_upload_handler()` in `admin-figure.php` and Content Transfer's `ajax_html_save()` took HTML files. Neither does now: `class-figure-page.php` makes the pages. Pages from before are only replaced when they are written again: Rebuild in Content Transfer. Test: `specs/access/figure-pages.spec.ts` |
| B74 | **The page behind an open modal moved,** when a visitor turned the mouse wheel past the end of the modal. *Fixed 29 Dec 2026,* also for modals that are too short to scroll, and in the Insert Scene block. Whether a finger did the same on phones and tablets wasn't checked | `.modal` in the theme's `style.css` had no `overscroll-behavior: contain`. Safari ignores that in modals that can't scroll ([WebKit bug 243452](https://bugs.webkit.org/show_bug.cgi?id=243452)), so the page itself is now locked too while a modal is open. Tests: `specs/frontend/modals.spec.ts`, `specs/frontend/scene-block.spec.ts` |
| B75 | **A long site name pushed the menu button off the screen of a phone,** and the page scrolled sideways: 465 pixels wide in a window of 393 with "Channel Islands Sanctuary" as the name. *Fixed 29 Dec 2026* | The theme's `style.css` kept the name on one line (`white-space: nowrap`), in a column as wide as the name. It wraps now, at every width, also within a word that is too long for a line. Wider windows had the same problem with very long names, of about 60 letters in a window of 993 pixels. Test: `specs/frontend/site.spec.ts` |
| B76 | **On phones, sections of a scene couldn't be opened with a keyboard, a switch or a screen reader.** The headings that fold sections open were plain boxes that reacted to a tap, and nothing said whether one was open. *Fixed 30 Dec 2026* | `buildAccordionLayout()` in `scene-render.js` made them `<div>`s with a click handler. Each is a heading with a button now, and `showSection()` in `scene-shared.js` keeps `aria-expanded` right. Test: `specs/frontend/accessibility.spec.ts` |
| B77 | **On phones, the tiles of a scene couldn't be opened with a keyboard, a switch or a screen reader,** in sections and in scenes with a plain list. *Fixed 30 Dec 2026* | `buildAccordionLayout()` and `updateLayout()` in `scene-render.js` make them `<div>`s, and `add_modal()` gave those only a click handler. `makeTileOperable()` now makes each a button, or a link if it leads to a page, that Tab, Enter and Space work on. Tests: `specs/frontend/accessibility.spec.ts` and `scene-block.spec.ts` |
| B78 | **The height chosen for an Insert Figure block did nothing for pictures,** on the page and in the editor's preview. They kept their own height. *Fixed 30 Dec 2026.* They keep their proportions, and are in the middle if that leaves room beside them | `blocks/insert-figure/src/view.js` looked for `.figure > img`, but the picture is in a `<span>` (for the full-screen viewer) or in a link; `edit.js` did nothing for pictures. Both now use `picture-height.js`. Tests: `specs/frontend/blocks.spec.ts` and `specs/blocks/editor.spec.ts` |
| B79 | **Filters showed codes instead of characters such as &,** for example `Kelp &#038; crabs`. In the list of figures it was in the filters by scene and by icon, after an instance or scene was chosen; in the form of a modal, in the lists of scenes. *Fixed 30 Dec 2026* | `admin-figure-columns.js` and `admin-modal.js` put the title from the REST API, which is HTML, in the list as text. Both now use `titleToText()` of `utility.js`. Tests: `specs/forms/shared.spec.ts` |
| B80 | **The filters by scene and by icon offered ten at most** right after an instance or scene was chosen, in the lists of modals and figures. The others were missing, without a word, until the list was filtered. *Fixed 30 Dec 2026:* up to 100, as in the forms | `admin-modal-columns.js` and `admin-figure-columns.js` asked the REST API without `per_page`, and it gave ten, the newest. Test: `specs/forms/shared.spec.ts` |
| B81 | **Titles with characters such as & showed HTML codes,** for example `Kelp &#038; crabs`, in the box that appears when pointing at an icon of a scene, and in the heading of a modal in the Insert Scene block. The list beside the scene, the tiles on phones and modals on scene pages were right. *Fixed 30 Dec 2026* | WordPress gives titles as HTML, but `highlight_icons()` in `scene-render.js` and `root-modal.js` showed them as text. Both use `decodeHtmlEntities()` now. Tests: `specs/frontend/scenes.spec.ts` and `specs/frontend/scene-block.spec.ts` |
| B82 | **Scenes of another instance were listed too, if its ID contained the ID of the chosen one,** such as 112 or 120 when 12 was chosen: in Figure Reports, in the Scene lists of the modal and figure forms, and in the filters above the lists of modals and figures. Modals of other scenes likewise. *Fixed 30 Dec 2026* | `filter_scene_by_scene_location()` in `admin-scene.php` and the filter by `modal_scene` in `admin-modal.php` compared with `LIKE` instead of `=`. Tests: `specs/forms/shared.spec.ts`, `specs/tools/figure-reports.spec.ts` |
| B83 | **Lists in the forms of modals and figures could be for the wrong choice,** if someone changed the instance, scene or icon twice in a short time and the answer for the first choice came last: scenes, icons and tabs of the wrong one, or of both. *Fixed 30 Dec 2026* | `admin-modal.js` and `admin-figure.js` used every answer, also one that was no longer wanted. They now ask `rememberChoice()` in `utility.js`. Test: `specs/forms/shared.spec.ts` |
| B84 | **The filters above the lists of modals and figures had the same problem as B83:** after two quick changes they offered the scenes or icons of both choices. *Fixed 30 Dec 2026* | `admin-modal-columns.js` and `admin-figure-columns.js` added every answer to the list. Test: `specs/forms/shared.spec.ts` |
| B85 | **While the plugin was on, any address of two parts was taken for a scene,** so with another theme the pages of categories, tags and authors couldn't be found, and with any theme a page under another page couldn't. *Fixed 30 Dec 2026* | `add_scene_rewrite_rules()` in `admin-scene.php` put a rule for any address of two parts before all others. The rule is now for the slugs of the instances only, and is made again at each request, as WordPress stores its rules. The Graphic Data theme has no pages for categories, authors and dates, so there they are "not found". Tests: `specs/smoke/parts-missing.spec.ts`, `specs/forms/effects.spec.ts`, `specs/frontend/site.spec.ts` |
| B86 | **With another theme, `/about/` was an empty page,** also if the site had a page of its own there, and PHP logged two warnings. *Fixed 30 Dec 2026* | `handle_about_template()` in `admin-about.php` included `single-about.php` of the active theme without looking whether it is there. If not, it now leaves the address to WordPress. Test: `specs/smoke/parts-missing.spec.ts` |
| B87 | **In the editor of an existing page, the legend of a bar chart, or of a line chart with Status and Trends, wasn't put in its place,** so it could lie under the chart's buttons. Only the preview in the editor; visitors saw it right. *Fixed 30 Dec 2026* | `plotly-timeseries-line.js` and `plotly-bar.js` filled in the field `figure_interactive_args_rendered` on every address with `post.php`, but only the form of a figure has it. The script stopped there, before `placePlotlyLegend()`. Test: `specs/blocks/editor.spec.ts` |
| B88 | **Deleting the plugin and its data left behind what is in the Trash,** new posts that were never saved, and most settings, such as the history and backups of Content Transfer. *Fixed 31 Dec 2026* | `delete_custom_post_type_posts()` in `class-deactivation-cleanup.php` asked for posts with `any` status, which leaves out the Trash; it now asks for every status. All options whose names start with `graphic_data_` are deleted instead of two, and the folder of unfinished imports too. The theme's own settings stay, as they belong to the theme. Test: `specs/lifecycle/deactivate-uninstall.spec.ts` |
| B89 | **A chart whose modal closed before it was drawn kept looking for its place, and then logged an error:** for 1 second if it was about to be drawn, for 45 if Plotly was still loading. Visitors saw nothing of it, but it turned a nightly run red by chance. *Fixed 31 Dec 2026* | `renderInteractivePlots()` in `figure-render.js` didn't know that the modal had closed. It now stops waiting then, and logs nothing. If the place is missing in a modal that is open, it still logs the error. Tables and maps didn't have this. Tests: `specs/frontend/modals.spec.ts` and `scene-block.spec.ts`, which fail with the old code |
| B90 | **The edit form of a modal didn't always mark the modal's icon in the drawing of its scene.** It was left out if the drawing arrived more than a second after the form had opened, as on a slow connection. The icon that was chosen stayed chosen. *Fixed 31 Dec 2026* | `modalSceneChange()` in `admin-modal.js` marked the icon only while `isPageLoad` was true, which a timer ends after a second. It now marks it whenever the drawing arrives. Test: `specs/forms/modal.spec.ts` |
| B91 | **On phones, the title and text of the About page touched the edges of the screen.** The boxes below them had a margin. *Fixed 1 Jan 2027* | The theme's margin for this text only starts at 769 pixels. `about.css` now gives it the margin of the boxes on narrower screens. Test: `specs/frontend/site.spec.ts` |
| B92 | **In the lists of instances, scenes, modals and figures, Status ended with "by" and no name** for someone without a first and last name. *Fixed 1 Jan 2027* | The four lists put both names together without looking whether there were any. They now share `get_last_editor_name()` in `class-utility.php` with the edit forms: first and last name, otherwise the display name. Instances named the author instead of whoever saved last, and a user who was deleted gave PHP warnings. Test: `specs/forms/shared.spec.ts` |
| B93 | **On a phone, a link to a modal opened the modal, but its section was closed again behind it.** Whoever closed the modal didn't see the tile it belongs to. Only in scenes with sections. *Fixed 1 Jan 2027* | `handleHashNavigation()` opened the section. About 30 ms later, `scene-render.js` had measured the last icon of each section and closed them all, whether someone had opened them or not. Now a section that was opened meanwhile stays open. Test: `specs/frontend/modals.spec.ts` |
| B94 | **The list of instances showed a wrong time under Status** on sites with another time zone than UTC, sometimes with the wrong day: ten hours too early on a site ten hours behind UTC. The other lists were right, and what is stored was too. *Fixed 1 Jan 2027* | The time zone was applied twice: `get_post_modified_time( 'U', false )` already adds it, and `wp_date()` added it again. The list now asks for the finished text, as the lists of scenes, modals and figures do. Found while testing T23 with another time zone. Test: `specs/forms/shared.spec.ts` |
| B95 | **Line charts: the standard deviation from a column is too small if a cell of that column is empty.** 2, 2, empty, 2 gives 1.5. *Fixed 1 Jan 2027* | `producePlotlyLineFigure()` leaves `NA` out of the sum, but divides by the number of all rows. Since B95 to B100 were fixed, both kinds of chart use the same calculations, in `plotly-utility.js`. Tests: `specs/figures/chart-settings.spec.ts` for all up to B103, and the unit test `tests/chart-lines` |
| B96 | **Line and bar charts: no line for the mean from a column if a cell of that column is empty.** *Fixed 1 Jan 2027* | The sum only leaves out empty text, but the upload stores an empty cell as `NA`. A number plus `NA` is text, so the result is no number |
| B97 | **Line charts: the percentile lines are at a wrong height, or missing, if a value of the data is missing.** *Fixed 1 Jan 2027* | `computePercentile()` sorts `NA` with the numbers |
| B98 | **Bar charts: a missing value counts as 0 in the calculated mean and the percentiles,** so they are too low. Line charts leave it out of the mean. *Fixed 1 Jan 2027* | `producePlotlyBarFigure()` has turned missing values into 0 before it calculates them. They are still drawn as 0, but left out of the calculations |
| B99 | **Line and bar charts: no percentile lines if the x axis has dates** such as 2020-01 or 2020-01-15. In bar charts also with years, if X Axis Data Type is Date. *Fixed 1 Jan 2027* | The lines start and end at the smallest and largest *number* of the x axis. Dates have none. The mean allows for that |
| B100 | **Bar charts: no mean and no percentile lines if the x axis has names.** The preview also shows bars called "NaN" and "Invalid Date". With months and the data type Automatic, visitors too see two extra names on the axis, such as "2020-01-01T00:00:00.000Z". *Fixed 1 Jan 2027* | The ends of the lines are made into numbers or dates, and a category axis takes each new value for a new name. The lines now have a point at every name, in the order of the data |
| B101 | **Bar charts without an x axis column can't have an event marker at a height.** The preview stays empty. Save gives no message, and visitors keep seeing the chart as it was before. *Fixed 1 Jan 2027* | `injectOverlays()` in `plotly-bar.js` reads the length of a column that doesn't exist. The error is caught and dropped, so the chart isn't stored, but its settings are. The marker now takes its place from the bars |
| B102 | **Bar charts: the evaluation period and event markers on a date aren't drawn if the years on the x axis are numbers.** That is so with the data type Number, and with Automatic, which new charts have. They are in the legend. The documentation says that a number axis works. *Fixed 1 Jan 2027* | A date such as 2003-07-01 has no place on an axis of numbers. Dates now get a place between the years, such as 2003.5 for 2 July 2003 |
| B103 | **Bar charts with "Stack Categories by Series" weren't drawn if a series had a mean, percentile lines or error bars,** and an event marker at a height added all the categories to the x axis. *Fixed 1 Jan 2027* | `producePlotlyBarFigure()` read the values of bars that don't exist in this arrangement. The error was caught and dropped. Each series is a single bar there, so these lines and error bars are left out now. Found while fixing B100 |
| B104 | **Nothing said that something didn't load.** The drawing of a scene, the contents or the figures of a modal, a chart: visitors saw an empty space, or an empty window without a title. An image gave the browser's sign for a broken one. *Fixed 1 Jan 2027* | The errors were caught and only logged. An error from the server wasn't even noticed for a modal: `renderModal()` didn't look at `response.ok`. The message is in `includes/figures/js/load-error.js` |
| B105 | **After one failure to load Plotly, no chart was drawn until the page was loaded again.** Opening the modal once more didn't help. *Fixed 1 Jan 2027* | `loadPlotlyScript()` kept the failed attempt, and the script tag that goes with it |
| B106 | **If a chart can't be drawn, the figure form saved without saying so,** and visitors kept seeing the chart from before. *Fixed 1 Jan 2027* | The functions that draw a chart log an error and return nothing. The form took the drawing it had before for the new one. It still saves the settings, but says what happened |
| B107 | **Blocks showed visitors technical texts** such as the address of a file, or the number of a figure. The modal of an Insert Scene block had no way to try again. *Fixed 1 Jan 2027* | The text of the error was shown as it was. It is in the console now |
| B108 | **Graphic Data didn't work on a site in a subfolder,** such as `example.org/graphicdata`. Modals stayed empty, "Copy Figure Link" gave an address that doesn't exist, "About" in the menu left the site, and edit forms and blocks missed lists and previews. *Fixed 1 Jan 2027* | About 45 places in 21 scripts took the top of the domain for the address of the site. They ask `site-urls.js` now, which gets the address from WordPress. Tests: `setup/subfolder` |
| B109 | **The container file for Google Tag Manager, from Settings → Advanced, has its two IDs swapped.** The four general Google tags got the container ID, and the container the measurement ID. *Fixed 1 Jan 2027* | `google_tags_container_id_field_callback()` gave the script the container ID as the measurement ID, and the other way round. It also looked for the container's own ID among the tags, so `GTM-EXAMPLE` stayed there. The tags for events weren't affected, as they get the ID from the page. Test: `forms/settings` |
| B110 | **The container file has the saved IDs, not those just entered.** The page says to enter both IDs, download the file, and save at the end. Who did that the first time got a file without IDs. *Fixed 1 Jan 2027* | `google_tags_container_id_field_callback()` put the saved IDs in the script when the page was made. The script reads the fields now. Test: `forms/settings` |
| B111 | **Automatic updates never run.** WordPress offers "Enable auto-updates" for the plugin and the theme, and says that it is on, but nothing is ever installed. The links on "Plugins" and "Themes" do work. *Fixed 1 Jan 2027* | WordPress's automatic updater looks for the name of the plugin or theme in the offer (`$item->plugin`, `$item->theme`). `update_state()` in `class-github-updater.php` didn't put it there, so the updater skipped it. Each site uses the updater it has, so the first update to a corrected version still has to be started by hand. Test: `updates/night/installing` |
| B112 | **Scenes stay empty while only the plugin or only the theme is updated.** They are updated separately, and nothing says that the other one is needed too. It concerns updates from before 1.13.0: from 1.9.0 in both cases, from 1.10.4 and 1.12.0 if the theme comes first. Once both are updated, everything works. *Fixed 1 Jan 2027* with a notice: administrators are asked to update the one that is older | The theme tells the browser which scripts the plugin has, and both use names from the other's scripts. Names in `scene-shared.js` changed after 1.9.0, and `plotly-map.js`, which the older plugin still asks for, was removed in 1.13.0. From 1.13.0 to now, either can be updated alone. The newer of the two gives the notice, as the older one doesn't know it: `graphic_data_older_theme_notice()` in the plugin, and `graphic_data_theme_older_plugin_notice()` in the theme. Tests: `setup/notices`, `updates/night/installing` |
| B113 | **In a modal, a bar chart by year can have odd labels,** such as 2870, 2888 and 2906, while the figure's own page has 2880, 2900 and 2920. *Fixed 1 Jan 2027* Existing charts get the new labels when they are redrawn | The site loaded Plotly 3.0.0, and the figures' own pages 2.35.2. For numbers, the newer one starts at the first bar and counts on by the smallest distance between two bars, which fits only if they are evenly spaced. Both load the same version now, and `roundNumberSteps()` in `plotly-bar.js` gives unevenly spaced numbers round steps. Tests: `figures/modals`, `figures/chart-settings` |
| B114 | **Automatic updates can only be switched on or off while an update is waiting.** If the site has the latest release, the "Plugins" and "Themes" screens have no switch for Graphic Data, also if they are on. *Fixed 1 Jan 2027* | WordPress shows the switch for what it has an update for, or what is listed as having none (`no_update`). `update_state()` only added to the first list. Now it lists both as up to date, until it finds a newer release. That comes before the question to GitHub, so the switch also shows if GitHub doesn't answer. Test: `lifecycle/updater` |
| B115 | **A scene can show a field of another scene,** such as its tagline, or none at all. It takes more than 100 modals and figures, and a field that was first saved after them, for example because an import or a newer version added it. *Fixed 1 Jan 2027* | `single-scene.php` got its data with one query: up to 100 rows of the post meta table in which the number of the scene is the ID of the row, the ID of the post, the name of the field or its value. So each modal and figure of the scene took a place, and a row of any post whose own ID was that number got in. Now it only asks for the fields of the scene, as the Insert Scene block does, and whether it is the overview of its instance, which is for Google Analytics. Tests: `forms/effects`, `forms/settings` |
| B116 | **Opening a scene gets slower with everything else on the site.** With 41 times the tutorial content, it took 4,872 queries instead of 158, and about four times as long. *Fixed 1 Jan 2027:* it takes 27 | `get_modal_array()` loaded every modal of the site that has an icon with the same name, and gave them all to the page, which then left out those of other scenes. Sites that use the same icons in many scenes noticed it most. Besides, the query of B115 read the whole table. Now the theme also passes the ID of the scene, and one query gets its modals with their fields. Without the ID, as older themes call it, it works as before. Tests: `database/large-site`, `forms/effects` |
| B117 | **An icon whose name ends with a number doesn't open its modal,** and is missing from the list of contents. *Fixed 1 Jan 2027* | The second modal of an icon gets a number after the icon's name. `processChildObj()` in the theme's `script.js` took any name that ends with a digit for such a second one, and renamed it to the name of its icon. If that was the same name, the modal was deleted. Now it compares the two names. Test: `forms/effects` |
| B118 | **The Site Checker calls links broken that work,** such as `https://en.wikipedia.org/wiki/First_contact_(science_fiction)`. *Fixed 2 Jan 2027* | `extract_urls()` took a closing bracket at the end of an address for punctuation of the text around it, and left it out. Now it stays if the address has an opening one too, and an address that is alone in its field is taken as it is. Test: `tools/site-checker` |
| B119 | **The Site Checker misses figures in the tabs of icons that lead to a page.** They have no tabs. *Fixed 2 Jan 2027* | `check_modal_tab_figures()` only looked at the number of tabs, which can be saved with any icon. Now it only checks icons that open a modal. The tutorial's "Page" icons have such a number; those to another site don't. Test: `tools/site-checker` |
| B120 | **In the Site Checker, titles with an ampersand show an HTML code,** as in B81. *Fixed 2 Jan 2027* | `get_the_title()` gives HTML, and the script escaped it again. Test: `tools/site-checker` |

### 2.3 Problems in the rig

*All fixed 21 Dec 2026, except where the last column says otherwise.*

| # | Problem | Evidence | Fix |
|---|---|---|---|
| R1 | **"Visitor" tests run as an administrator.** | `"login": true` in the test blueprint signs in every browser, even one that never logged in. The admin bar was on all 60 public pages crawled | Remove it. The fixtures already log in explicitly |
| R2 | **No tutorial figure is ever built.** | 0 of 70 interactive figures have saved chart data, so bar, line, table, map, slider and gallery modals open without their figure. The public demo builds them by opening the Settings page; the test blueprint doesn't | Build them during setup (§4.1). In a trial, all 95 built without errors, and the 19 in one scene then displayed on desktop and phone |
| R3 | **CI never runs the suite.** | The workflow is in `tests/e2e/.github/workflows/`. GitHub reads only the root `.github/workflows/` | Move it |
| R4 | **The PHP and WordPress versions in CI have no effect.** | The fixture hard-codes PHP 8.3 and WordPress 6.8 | Read them from environment variables |
| R5 | **Setup is slow.** | 97 s to boot and seed, plus 226 s to build the figures | Build once and reuse (§4.1) |
| R6 | **Playground sometimes answers 503.** | Three page opens in a row failed this way in one run. Likely cause: WordPress auto-updating itself mid-run, since one failed page named its `.maintenance` file | Turn off auto-updates (`AUTOMATIC_UPDATER_DISABLED`) in the test blueprint. No 503 has been seen since. A retry will be added only if they come back |
| R7 | **The URL-check bypass is broken.** | The test blueprint sets `gd_skip_url_accessibility_check`; the plugin now reads `graphic_data_skip_url_accessibility_check` | Renamed. `specs/inventory` checks that both blueprints use hooks, functions and methods that exist |
| R8 | **PHP warnings are never caught.** | Nothing scans the HTML for them | Scan every page (§4.2) |
| R9 | **Tests select content by title,** so renaming breaks them | Four of the eight failures | Select by `tutorial_id` (§4.2) |
| R10 | **Tests need the live internet** | Plotly, Leaflet, Tabulator, Bootstrap, Font Awesome, Google Fonts and map tiles all load from CDNs | Serve them from a local cache (§4.4) |
| R11 | **Only one desktop browser profile** | `playwright.config.ts` | `desktop`, `phone` and `tablet` added. WebKit and `touch` came later; see §3 |
| R12 | **Block builds can go stale** | `blocks/*/build` is committed and bundles the rendering code | CI rebuilds them and fails if they differ |
| R13 | **Two Content Transfer tests are out of date,** hidden until now because they come after a failure | "New data for a figure" expects `line_chart.csv`, but the figure it picks uses `line_lunar_oxygen.csv`. "The target exports the same package" compares a table's `dataUrl`, which holds the figure's own ID and so differs between sites | Use the figure's own file name, and don't read its HTML page after the undo if it has none. Ignore the ID in `dataUrl`. With these changes and R2 worked around, all 13 Content Transfer tests pass, with 20 reordered Modals in the site-to-site file |

The good news: with R1 and R2 worked around, the tutorial's public pages loaded on desktop, narrow desktop, Pixel 7 and iPhone profiles with no console errors, PHP notices or sideways scrolling. 52 admin screens loaded without PHP notices.

---

## 3. Devices

A scene's layout depends on **touch support and the user agent together**, not on window width:

| Visitor | Scene layout |
|---|---|
| Touch + phone user agent | Phone: icon grid and a "View Full Scene" button |
| Touch + anything else (tablets, touchscreen laptops) | Tablet: full scene with pulsing icons |
| No touch | Desktop: full scene with hover effects |

CSS breakpoints (mainly 600, 768 and 992 px) and parts of the modal also depend on width. Resizing a desktop window therefore does **not** test the phone layout.

| Project | Profile | Purpose | When |
|---|---|---|---|
| `desktop` | Desktop Chrome, 1440×900 | All admin tests, main frontend run | PR |
| `phone` | Pixel 7 | Phone layout, touch | PR |
| `tablet` | iPad Mini | Tablet layout. Home of B1 | PR |
| `narrow` | Desktop Chrome, 480 to 1000 px wide | CSS breakpoints with desktop behaviour | *Not a project:* tests in `scenes`, `modals` and `blocks.spec.ts` make the window narrower |
| `touch` (`GD_TOUCH=1`) | Desktop Chrome with touch, 1180×820; with `GD_BROWSER=webkit`, a current iPad | Tablet layout with a desktop user agent. Current iPads identify themselves this way too | Nightly |
| `phone-landscape` | Pixel 7, landscape | Four-column grid, rotation | *Not a project:* tests in `scenes.spec.ts` and `scene-block.spec.ts` turn the phone |
| `GD_BROWSER=webkit` | The three devices on WebKit, as a Mac, iPhone 15 and iPad Mini | Differences in Safari | Nightly |
| `GD_BROWSER=firefox` | Desktop Firefox, 1440×900. No phone or tablet: Playwright can't imitate one in Firefox | Differences in Firefox | Nightly |

---

## 4. How the rig works

### 4.1 Build the site once, then reuse it

*Built in phase 0; [README.md](README.md) describes how to use it, and has the rules for writing tests.*

1. **Global setup** boots one Playground, seeds the tutorial, opens the Settings page as an administrator and waits for all 95 figures to be built. It saves the whole site as the **golden site**. A second golden site has no Graphic Data content. Both are kept until the tutorial content or the code in `includes/figures/` changes.
2. **Each spec file** gets its own copy, which starts in about 2 seconds. Saved content contains the site's address, so the port in it is replaced in the copy.
3. **Tests that change content** therefore can't affect another file. Tests within a file share a copy.
4. **The database** is SQLite, which Playground brings. With `GD_DB=mysql` it is a MySQL server, with a database for each copy (`fixtures/mysql.ts`, 1 Jan 2027). All tests passed with it the first time, so no query of ours fails in MySQL.

`specs/lifecycle/tutorial.spec.ts` installs the tutorial the way users do, from **Settings → Tutorial**, and compares the result with the golden site.

### 4.2 Fixtures

| Fixture | Purpose |
|---|---|
| `visitorPage` | Signed out. Fails if an admin bar appears |
| `adminPage`, `editorPage`, `authorPage` | Signed in as each role. The Author is assigned to Instance 2 only |
| `scene` | A scene and its modal, used as a visitor does on the device of the test |
| `tutorial` | Looks up content by `tutorial_id`: `tutorial('scene', 9)`, never by title |
| `php(code)` | Runs PHP on the site, to check saved fields, files and options |
| `allowConsoleErrors`, `allowPhpErrors` | Lists errors a test causes on purpose |

A test fails on a JavaScript error in any page fixture, or a PHP warning, notice or fatal error in the plugin or theme. PHP errors come from a log, so ones in AJAX and REST requests count too. Exceptions must be listed by name.

A failed request of a page counts as a JavaScript error. The crawls also fail on sideways scrolling.

### 4.3 Helpers

Small page objects: `EditForm` (fill, save, read messages) and `ScenePage`, which includes the modal; `FigureForm` adds graphs, data files, settings and Preview. `form-suite.ts` makes the shared form tests from a description of a form. `settle()` waits until a page has stopped loading, also after a click. `recordWrittenHtml()` keeps the HTML that scripts write, for QA-04. Tests find things by their role and name, as a screen reader does, or by the ids of WordPress and the forms. No `data-testid` attributes were needed.

### 4.4 Network and reliability

- CDN libraries come from a local cache; map tiles, analytics and embedded YouTube videos are stubbed. A nightly job tests figures and modals with all of these loaded live from the internet.
- No fixed waits. Tests wait for a visible result, or with `settle()` until nothing is loading.
- No automatic retries of tests. Only the downloads of WordPress and the SVG Support plugin, for building the test site, are tried again.

### 4.5 Inventory guard

"Test everything" only stays true if the suite notices new features. One test lists every form field (from `create_*_fields()`), setting, AJAX action, REST route, block and figure type, and compares the list with a checked-in coverage map. Adding a feature without a test, or an explicit exemption, fails the build.

*Built in phase 1:* `specs/inventory/coverage-map.json` names, for each item, the spec that tests it, or the reason it has none. Every AJAX and form action is in `fixtures/action-list.ts`, from which `specs/access/actions.spec.ts` makes a test for each. Since 29 Dec 2026, `specs/inventory` also fails if a test is missing from [playwright-tests.md](../../docs/developers/playwright-tests.md), or is there but gone, and a run fails if a test is skipped that isn't in `fixtures/known-slow-and-skipped.ts`. A file that takes over 5 minutes and isn't there, or takes longer than it may, gives a warning. Then find out whether the site or only the file has grown.

### 4.6 CI

| Job | Runs | Contents | Time |
|---|---|---|---|
| Pull request | Every pull request and push to `main` that changes the plugin, theme or tests | The whole suite on PHP 8.3 with WordPress 6.8, on desktop, phone and tablet; the pictures of the screens; Node and PHP unit tests; block-build check | 25 to 36 min, longer if another run goes at the same time |
| Nightly | Daily, or by hand | The same, also on PHP 7.4 with WordPress 6.8 and on PHP 8.4 with the latest; every Figure, also in its modal, and every edit screen (`GD_FULL`); real updates from older versions (`specs/updates/night`); the public pages in WebKit, in Firefox, on a touchscreen computer and as a current iPad; figures and modals with files, map tiles and videos loaded live from the internet; scenes, modals and figures on a site in a subfolder; what depends on our own queries, with a MySQL server (`GD_DB`) | 41 to 54 min (29 to 31 Dec) |

The suite runs in six parts at once. The first has Content Transfer and the crawls, which are the slowest; the other five share the rest. A part is stopped after 75 minutes. The report, with traces and screenshots of failures, is kept for 14 days. [github-actions.md](../../docs/developers/github-actions.md) explains the workflow.

---

## 5. Test catalogue

Each row is one test or one parameterised family. The tests by name, for each spec file, are in [playwright-tests.md](../../docs/developers/playwright-tests.md); the test of each bug is in section 2.2. **M** = changes content. **Dev**: D desktop, N narrow, P phone, L landscape, T tablet and touch laptop, All.

### A. Settings (Site, Modals & Figures, Advanced, Tutorial tabs)

| ID | Test | Key assertions | M | Dev |
|---|---|---|---|---|
| SET-01 | **Install** the tutorial from the Tutorial tab on a clean site | 2 instance types, 3 instances, 6 scenes, 3 pages, 58 modals, 95 figures, 1 About. The progress notice ends with all 95 ready. All 70 interactive figures have saved chart data, and every figure has its standalone HTML | ✓ | D |
| SET-02 | **Remove** it | Needs the confirmation tick. Removes all tutorial posts, terms, images and `data/figure_*` folders and clears the example text. **Non-tutorial content survives** | ✓ | D |
| SET-03 | Leave the page while figures are building, then return | Building resumes and finishes; no duplicates | ✓ | D |
| SET-04 | Blueprint seeding matches a Tutorial-tab install | Same content by `tutorial_id`. Known difference: the blueprint also sets Mars theme colours | ✓ | D |
| SET-05 | Page loads on each tab, both **while tutorial figures are waiting** and with none waiting | No errors, and all line and bar default controls are there, show the saved values and survive a save (**regression for B2**); tab stays selected after saving; unsaved edits survive switching tabs | | D |
| SET-06 | Every setting saves, reloads, and reaches the public site | Front page introduction, break text and code block; site-wide footer; link behaviour; figure backgrounds; condensed resource links | ✓ | D |
| SET-07 | Modal tab styles: each layout, size, prompt and colour option | Applied in the open modal on desktop and phone. Switching to Classic and back keeps the other style settings | ✓ | D, P |
| SET-08 | Google Analytics and Tag Manager IDs | Tags appear only when set (**regression for B27**), and once (**B34**); opening a scene, modal and figure sends the expected events (stubbed), and that of a scene says whether it is the overview of its instance. The container file for Tag Manager has each ID in its place (**B109**), also if it was entered but not saved yet (**B110**) | ✓ | D |
| SET-09 | Line and bar chart defaults | Go into a figure when "Click to Apply Styles" is clicked, and not before | ✓ | D |
| SET-10 | Invalid input | Bad colours and bad JSON are rejected or fall back safely | ✓ | D |

### B. Instance Types (`admin.php?page=manage-instance-types`)

| ID | Test | Key assertions | M | Dev |
|---|---|---|---|---|
| ITY-01 | List shows both tutorial types with order and navbar name | — | | D |
| ITY-02 | Add type; required fields enforced (name, order, navbar name); a name that is taken is refused with a message (**regression for B48**) | New term exists with the right term meta; appears by its name in the Instance form's type select and in the list of instances (**regression for B49**) | ✓ | D |
| ITY-03 | Edit inline (the `#edit-form` reveal) | Values pre-filled; save updates the term; navbar label changes on the frontend; a slug that is taken is refused as a whole, and what was entered stays | ✓ | D |
| ITY-04 | Order controls frontend grouping | Swapping `instance_order` swaps the front page sections and navbar dropdown order | ✓ | D |
| ITY-05 | Delete | Term removed; what happens to instances using it (pin the current behaviour) | ✓ | D |

### Forms: shared tests for every content type

Run for Instance, Scene, Modal, Figure and About, driven by each form's own field list, so new fields are included automatically.

| ID | Test | Key assertions | M | Dev |
|---|---|---|---|---|
| FRM-01 | **Round trip:** give every field a non-default value, save, reload | Every field returns the value entered, including quotes, accents, `&` and HTML in rich text | ✓ | D |
| FRM-02 | **Validation:** one case for every message in `class-validation.php` (52 errors, plus warnings). A figure's messages are in `specs/forms/figure.spec.ts`. One can't be caused by a test: a server without `DOCUMENT_ROOT` | The right message shows, the stored fields are unchanged, and the editor's input is kept on screen | ✓ | D |
| FRM-03 | Warnings save but still show | Long modal title (letters with accents count once: **regression for B20**), icon already claimed, unreachable link, missing tile | ✓ | D |
| FRM-04 | Two posts open in two tabs, one invalid | Each tab shows its own messages and values | ✓ | D |
| FRM-05 | Admin-bar buttons: Preview (Desktop), Preview (Mobile), View, Duplicate | Each opens the right result for the current, unsaved form values | | D |
| FRM-06 | List screens: columns, filters, sorting by status, search by title and by ID, remembered filters. Titles in the filters, and in the lists of the forms, read as they were entered (**regression for B79**), and the filters offer more than ten (**B80**). They leave out those of others with a similar ID (**B82**), and like the lists of the forms they are for what was chosen last (**B83**, **B84**). Status shows the time in the time zone of the site (**B94**) | No way to change or delete several posts at once | | D |
| FRM-07 | Text editors (`specs/forms/editor-layout.spec.ts`) | Title, help text and editor stay in one piece in wide and narrow windows; the background is white, with a margin | | D |
| FRM-08 | Previews of a Scene, Modal and Figure show what is in the form, saved or not | Taglines and captions, with their line breaks and paragraphs | | D |

### C. Instance form

| ID | Test | Key assertions | M | Dev |
|---|---|---|---|---|
| INS-01 | Each tutorial instance loads with saved values | short title, slug, type, overview scene, status, tile preview, colours, 3 footer columns | | D |
| INS-02 | Overview-scene select is limited to the instance's own scenes | Instance 1 offers Overview, Default, Table, Space only | | D |
| INS-03 | Legacy content = yes shows the URL field; = no hides it | | | D |
| INS-04 | Footer columns range 0–3 shows exactly N fieldsets, with the slider or by typing | | | D |
| INS-06 | Create a valid instance end to end | Appears on the front page in its type section with its tile; mobile tile uses the bg/text colours | ✓ | D, P |
| INS-07 | Status Draft hides the instance from the front page and navbar | | ✓ | D |
| INS-08 | Uploaded tile image is linked to the instance (`add_instance_id_to_media`) | Media item has the instance field; the Media Library instance filter (`media-filter.js`) finds it | ✓ | D |

### D. Scene form

| ID | Test | Key assertions | M | Dev |
|---|---|---|---|---|
| SCN-01 | Each of the 6 tutorial scenes loads with saved values | (Covers TOC styles list / sectioned / accordion, text toggle, full-screen and section settings) | | D |
| SCN-02 | *Existing:* TOC style and orphan-colour field visibility | Keep these | | D |
| SCN-03 | Info/photo link ranges show N fieldsets; photo **location** Internal shows the image picker, External shows the URL field | | | D |
| SCN-04 | Section count shows N section fieldsets; "same hover colour for sections" hides the per-section colours | | | D |
| SCN-05 | Desktop **Preview** renders the infographic with icons, hover colour and TOC | Preview panel has the SVG, the right number of TOC items, no errors | | D |
| SCN-06 | **Mobile preview** renders the mobile grid layout | | | D |
| SCN-07 | Slug validation AJAX (`scene_validate_slug`) warns on a duplicate slug in the same instance | | | D |
| SCN-08 | SVG validation | Extra SVG cases for FRM-02: missing `icons` layer, malformed file, script inside the SVG | ✓ | D |
| SCN-09 | Create a scene with the infographic from **Create SVG** (section J) | Publishes; its icons follow the orphan-icon setting until modals exist | ✓ | D, P |
| SCN-10 | Quick-edit validation in the list screen (`scene-quick-edit-validation.js`) and admin columns and filters | | ✓ | D |
| SCN-12 | Each orphan-icon option (`visible`, `hide`, `translucent`, `color`) | Icon without a live modal looks right on the public scene | ✓ | All |
| SCN-11 | `scene_published` = draft | Anonymous visitor cannot see it; admin can preview it | ✓ | D |

### E. Modal form

| ID | Test | Key assertions | M | Dev |
|---|---|---|---|---|
| MOD-01 | A sample of tutorial modals loads with saved values: one per `icon_function` (Modal, External URL, Page, Scene) and one per tab count (1, 2, 3) | | | D |
| MOD-02 | Cascade Instance → Scene → Icons; icon list equals the scene SVG's icon IDs | *Existing test, updated to select by `tutorial_id`* | | D |
| MOD-03 | *Existing:* icon-claimed warning | Keep | | D |
| MOD-04 | `icon_function` switches fields: External URL → URL; Page → page select; Scene → scene select; Modal → tagline, links and tabs | | | D |
| MOD-05 | TOC-section select appears only when the scene's TOC style is not list (Space Base / Space Dome) | | | D |
| MOD-06 | Tab count range shows N tab-title fields; **tab reorder** (`tab-order.js`) saves `modal_tab_order` and the frontend tab order follows it | | ✓ | D |
| MOD-07 | Desktop and mobile **Preview** show the title, tagline, tabs and figures of the selected tab | | | D |
| MOD-09 | Create a modal for an orphan icon (from SCN-09) | Icon becomes clickable on the frontend | ✓ | D, P |
| MOD-11 | The drawing of the scene marks the modal's icon, also if it arrives late (**regression for B90**) | | | D |
| MOD-10 | `modal_published` draft | Icon behaves as an orphan for anonymous visitors | ✓ | D |
| MOD-11 | List columns and filters (`admin-modal-columns.js`) | Filter by instance → scene narrows rows | | D |

### F. Figure form (largest area)

**F1. Form behaviour (read-only)**

| ID | Test | Key assertions | Dev |
|---|---|---|---|
| FIG-01 | Cascade Instance → Scene → Modal (Icon) → Tab | Tab options match the modal's tab titles | D |
| FIG-02 | `figure_path` shows exactly the right fields: Internal image, External image, Code, Interactive | | D |
| FIG-03 | Title alignment, bold, large; internal URL checkbox shows the URL field; science/data link fieldsets | | D |
| FIG-04 | **Each tutorial figure kind** (one per kind, from one scene) loads and restores its interactive settings with `fillFormFieldValues()`. The settings controls appear for the graph type | Bar, line, table, map, slider, carousel all restore with no errors | D |
| FIG-05 | **Preview parity:** for each interactive tutorial figure, click Preview and compare the rendered JSON with the saved `figure_interactive_args_rendered` | Same trace count and data arrays, same layout keys. This is a strong regression test for the Plotly, Tabulator and Leaflet builders | D |
| FIG-06 | Desktop and mobile Preview for each figure kind | A figure without code asks for it, without errors (**regression for B37**) | D |

**F2. Create each figure kind end to end** (each test creates its own figure on a tutorial modal tab ✓)

Each kind follows the same pattern:

1. New figure → choose instance, scene, modal and tab → choose path/type.
2. Supply the source: upload a file from `example_files/tutorial/`, pick media, or enter a URL or code.
3. Configure the type-specific settings → **Preview** → assert the admin plot.
4. **Publish.** Assert: `figure_interactive_arguments` and `figure_interactive_args_rendered` are saved; `figure_iframe_code` is set; full and figure-only HTML files exist under `data/figure_<id>/`.
5. Frontend: open the modal → select the tab → assert the figure renders.
6. Open the standalone HTML URL → `Plotly.react` (or the equivalent) renders it; the figure-only file has no captions.

| ID | Kind | Source | Type-specific checks |
|---|---|---|---|
| FIG-10 | Internal image | Media Library pick | Frontend `<img>` src/alt; image-viewer expand opens and closes |
| FIG-11 | External image | URL + alt (`proxy_external_image` AJAX) | Missing alt → validation error |
| FIG-12 | Code block | Ace editor HTML/JS | Renders in `.code_display_window`; script runs |
| FIG-13 | Plotly bar | `bar_chart.csv` (tests CSV → JSON in the browser) | Trace count = selected columns; colours and stacking options apply |
| FIG-14 | Plotly line / time series | `line_chart.json` | Date axis; evaluation-period trends overlay and its transparency field; scatter mode |
| FIG-15 | Tabulator table | `table_freighter_fleet.csv` | Column order and titles, decimals, sort/filter/download toggles take effect on the frontend |
| FIG-16 | Leaflet map | `map_ufo_sightings.geojson` | Basemap select, layer style and colour, legend, hover tooltip, extent |
| FIG-17 | Image comparison slider | two media images | Captions; initial handle position |
| FIG-18 | Image carousel | N media images + caption editor | Order, captions, autoplay setting |

Additional figure tests:

| ID | Test | Key assertions | M | Dev |
|---|---|---|---|---|
| FIG-20 | **New-post flow:** Publish on a post that has no ID yet saves it once, and the server writes its pages | HTML files exist after the single Publish click; no orphaned draft | ✓ | D |
| FIG-21 | **Bar and line charts use only the saved chart:** delete the source file with `php()` after publishing | The modal and the standalone page still draw them. Tables and maps read their file when displayed, so they should show a clear message instead | ✓ | D |
| FIG-22 | Replace the data file (re-upload) and delete it (`custom_file_delete`) | Settings controls rebuild; old file kept for revisions (existing revision test extended) | ✓ | D |
| FIG-23 | The form offers each interactive type. A figure whose type no longer exists (the older Plotly map) asks for one | No error; "Choose an interactive type" is selected | ✓ | D |
| FIG-24 | `figure_published` draft is skipped on the frontend | Tab shows the remaining figures; no errors | ✓ | D |
| FIG-25 | Figure order: two figures on one tab render in `figure_order` | | ✓ | D |
| FIG-26 | Permanently deleting a figure removes its `data/figure_<id>/` folder; trashing it does not | Restoring from the trash gives back a working figure | ✓ | D |
| FIG-27 | Figure list columns and filters (`admin-figure-columns.js`) | | | D |
| FIG-28 | **Duplicate** from the list and the admin bar | Copy is a draft titled "… - Copy"; data files are copied and paths point to the new folder; changing or deleting the copy leaves the original intact | ✓ | D |
| FIG-29 | Only administrators can change figure code | An Editor can save the other fields; the stored code is unchanged | ✓ | D |
| FIG-30 | A CSV file is read as it is (**regression for B45 and B46**) | Notes, empty cells, commas, quotes and line breaks in quotes, numbers such as `1e-05`; the form and bulk import give the same result | ✓ | D |
| FIG-31 | Line and bar charts: what their settings add to the data (**regression for B95 to B103, and B113**) | Mean, standard deviation and percentiles, from the data and from a column, have the heights worked out by hand and reach from the first x value to the last. Also with missing values, months and names. Gaps are left or connected; evaluation period and event markers are in the right place; stacked categories are drawn without reference lines. The unit test `tests/chart-lines` covers the calculations. A visitor sees them in the modal and on the standalone pages | ✓ | D |
| FIG-32 | A figure that doesn't load (**regression for B104 to B107**) | A chart, table, map or image gives a message in its place, in a modal, in the Insert Figure block and on its own page; the title and caption stay. It is drawn the next time. The form says so if a chart can't be drawn, and keeps the one from before | | D |

### G. About form

| ID | Test | Key assertions | M | Dev |
|---|---|---|---|---|
| ABT-01 | Tutorial About loads; the box count range shows N boxes, with the slider or by typing (**regression for B23**) | | | D |
| ABT-04 | Only one About page can exist | The Add button is hidden or blocked, with a notice | ✓ | D |
| ABT-03 | Edit and add a box → frontend About page shows it | | ✓ | D, P |

### H. WordPress Pages with an instance

| ID | Test | Key assertions | M | Dev |
|---|---|---|---|---|
| PAG-01 | The Instance meta box on a page saves `scene_location`, the navbar flag and the order | | ✓ | D |
| PAG-02 | Page permalink includes the instance slug (`filter_instance_page_link`) and the URL resolves (`resolve_instance_page_request`) | | | D |
| PAG-03 | Page with no instance redirects to home (`graphic_data_page_instance_redirect`) | | ✓ | D |
| PAG-04 | Overview-scene editor notice on the instance's overview page | | | D |

### I. Gutenberg blocks

| ID | Test | Key assertions | M | Dev |
|---|---|---|---|---|
| BLK-01 | *Existing:* post-picker for all 4 blocks | Keep; the Figure filter test is the **regression for B3** | | D |
| BLK-02 | **Insert Scene** block: pick a tutorial scene → editor preview → publish page → frontend scene works inline; icons open modals through `root-modal` / `modal-bridge`; figure controls apply | | ✓ | D, P |
| BLK-03 | **Insert Modal** block: inline modal in the editor; frontend shows tabs and figures | The "Mobile preview" switch shows the modal as on a phone and changes nothing in the page | ✓ | D, P |
| BLK-04 | **Insert Figure** block: each figure kind; width (desktop and mobile), height, alignment, background, border and padding controls; chart resizes with the window | | ✓ | D, N, P |
| BLK-05 | **Insert Instance** block: tile renders and links to the overview scene | | ✓ | D, P |
| BLK-06 | Block with a draft figure, or a figure deleted later, shows its empty or error state without JS errors | | ✓ | D |

### J. Tools and admin pages

| ID | Page | Test | M | Dev |
|---|---|---|---|---|
| TL-01 | Tools → **Create SVG** | Fill the form → SVG download. The SVG passes the scene validator and is used by SCN-09 | | D |
| TL-02 | Graphic Data → **Search** | Finds instances, scenes, modals and figures by title and field text (not by ID: the list screens do that); columns sort; links open the edit screens; an Author sees only their Instances | | D |
| TL-03 | **Figure Reports** | Report lists the chosen figures; each export format downloads a file that opens and contains them. Titles and captions keep special characters, formatting, links and line breaks (**regression for B50**). Images that a document can't hold are shown as PNG, and missing ones are reported (**B51**). All figures are listed, however many (**B52**), none without a choice of instance (**B53**), and none of another instance (**B82**) | | D |
| TL-04 | **Site Checker** | Gather URLs, check URLs in batches (external checks stubbed), alt-text check, structure check. Seed one known defect of each kind and assert it is reported. The tutorial content itself has no problem but the placeholder's modal, which has no figure on purpose (**regression for B118, B119**). The reports as CSV and PDF: what they have, also with letters that a PDF's own fonts lack, several pages, titles with `&` (**regression for B120**) and titles that a spreadsheet would take for a formula | ✓ | D |
| TL-05 | **Site Analytics** | With no credentials: a clear message. With stubbed Google responses: each report group shows the right rows. The saved credential is never sent to the browser | | D |
| TL-06 | **Support** | Loads | | D |
| TL-07 | **Content Transfer** | *Existing specs*, kept. They run on every PR, and check that no field is forgotten (**regression for B4**). Give one Modal a custom tab order first, so the round trips also cover it as a new copy, an update and a spreadsheet row. Add the Rebuild screen, and its option to redraw line and bar charts: the same result as saving them in the form, the old chart in the revisions, a chart without its data file stays, and not for Editors | ✓ | D |
| TL-08 | **Revisions** | *Existing.* Extend to scene and figure settings | ✓ | D |
| TL-09 | **Media** | Instance field on attachments; instance filter in the list and grid views; without a choice the list shows everything (**regression for B28**). A form whose image is gone from the library still opens (**B22**) | ✓ | D |
| TL-10 | **Login** | Custom logo and logo URL. `custom_login_title()` exists but nothing uses it, so the title is WordPress's own | | D |
| TL-11 | **Plugin deactivation** | Cleanup dialog: "keep data" keeps everything; "delete data" removes posts, terms, data folder and images | ✓ | D |
| TL-14 | **Uninstall** | "Keep data" leaves everything except the analytics credential; "delete data" removes the plugin's content, also what is in the Trash or was never saved, Instance Types, settings, files and images, and nothing else (**regression for B54 and B88**) | ✓ | D |
| TL-15 | **Placeholder content** | Deleting a placeholder brings it back, linked correctly; placeholders never appear on the public site, or in the sitemap, which only has pages that visitors can open (**regression for B57**) | ✓ | D |
| TL-16 | **Updater** | With stubbed GitHub responses: update offered, none available, rate limited. The switch for automatic updates is there, and remembers the choice, also if no update is offered (**B114**) | ✓ | D |
| TL-18 | **Real updates** (at night) | From 1.9.0, the latest release and this version: with the links, by uploading zip files, and automatically (**B111**). Afterwards the plugin is active and there once, its files are exactly those of the update, and settings and content are as before. With only the plugin or only the theme updated, a notice asks for the other one, and both work after that (**B112**). A damaged file leaves the older version working | ✓ | D |
| TL-19 | **Content of older versions,** after an update from 1.9.0 and the latest release | Scenes, modals, every kind of figure and blocks open; saving an instance, a scene, a modal and figures without a change loses nothing, and a chart has the same values, colours and texts; the figures' own pages open, and Rebuild replaces them; a package that the latest release exported can be imported. By day, only a scene with a chart, and one saved figure, of 1.9.0 | ✓ | D |
| TL-17 | **Profile option to show post IDs** | IDs appear in lists and headings for that user only | ✓ | D |
| TL-12 | **Frontend edit links** | Admin sees "Edit Scene" / "Edit Modal" / figure edit links (AJAX) on the frontend; anonymous visitors do not | | D |
| TL-13 | **Page title appearance** (`page-title-appearance.js`) | Setting saves and applies on the frontend | ✓ | D |

### K. Roles and permissions

| ID | Test | Key assertions | M | Dev |
|---|---|---|---|---|
| ROL-01 | The profile screen shows the instance picker only when the role is Author, also while another role is chosen on it (**regression for B55**); selections save | | ✓ | D |
| ROL-02 | An Author assigned to Instance 2 sees only Instance 2 content in the lists; Pages, Instances and About menus hidden; "New" admin-bar items restricted | | ✓ | D |
| ROL-03 | The Author cannot open an Instance 1 scene's edit URL directly (`restrict_editing`) | | ✓ | D |
| ROL-05 | Subscriber and signed-out users | Cannot reach any Graphic Data admin page | | D |
| ROL-04 | Editor has full Graphic Data access except admin-only pages (Support, Analytics) | | | D |

### Access rules (fast, mostly direct requests)

| ID | Test | Key assertions | M | Dev |
|---|---|---|---|---|
| ACC-01 | Draft scene, modal, figure and About as a visitor | Hidden from the page, navbar, search, REST lists, REST search, single REST requests (404) and the figure-block route | ✓ | D |
| ACC-02 | Short links `/f/<id>/` and `/m/<id>/` to draft, deleted, unassigned or wrong-type content | Drafts return 404 and never show a title, for figure links too when their modal or scene is a draft (**regression for B5**). A signed-in author's `/m/` link into a draft scene still opens | ✓ | D |
| ACC-03 | Every AJAX and `admin_post` action (27) | Refused when signed out, without a valid nonce, and for a role that lacks permission | | D |
| ACC-04 | An Author calls the same actions on another Instance's content | Refused | | D |
| ACC-05 | File uploads: wrong type, misleading extension, path tricks in the name. Empty files and broken CSV/JSON/GeoJSON | Rejected with a message; nothing written outside the figure's folder | ✓ | D |
| ACC-06 | Script typed into titles, taglines and link text. WordPress itself lets administrators and editors use HTML in titles, but not authors. Also captions and data files | Shown as text, never run, on the public page, in previews and in standalone HTML | ✓ | D |
| ACC-07 | Pictures of external figures, which the site fetches for Figure Reports (`proxy_external_image`) | Internal addresses are refused, also after a redirect; public ones still work (**regression for B69**) | | D |
| ACC-08 | WordPress's custom fields on Instances, scenes, modals, figures and About | Adding, changing and deleting are refused, also through a revision (**regression for B70**); those of posts still work | | D |
| ACC-09 | The checks of links, on saving and in the Site Checker | Internal addresses are not visited, also after a redirect (**regression for B71**); public ones still are; a public one with an unusual port is not called broken | | D |
| ACC-10 | A figure's own pages (`figure-<ID>.html`) | Nobody can send, replace or delete one; a script in any field isn't run there; a refused change isn't shown there; only a figure that visitors can see has them (**regression for B72 and B73**) | | D |

### L. Customizer

| ID | Test | Key assertions | M | Dev |
|---|---|---|---|---|
| CUS-01 | Header row enable, background colour, image, alt text, link → header on the frontend | | ✓ | D, P |
| CUS-02 | The Customizer has only settings that do something, and no menus; it opens without PHP notices (**regression for B29 and B33**). The switch for the row with the site's logo and name was one that did nothing, and is gone | | | D |
| CUS-03 | **Single Instance View**: front page redirects (302) to that instance's overview scene | | ✓ | D |
| CUS-04 | Theme colours 1–6 appear in the generated CSS and on the expected elements (navbar, modal controls) | | ✓ | D |
| CUS-05 | Header settings validation on save (`validate_header_settings_on_save`) | | ✓ | D |

### M. Crawls (broad and cheap; run on every PR)

| ID | Test | Assertions | Dev |
|---|---|---|---|
| CRL-01 | **Frontend crawl:** visit every published tutorial URL from the manifest: front page, 6 scenes, 3 pages, About, search results, `/f/<id>` and `/m/<id>` shortlinks | HTTP 200 (or the expected 302), no PHP notices, no console errors, no failed same-origin requests, and the main landmark is visible | All |
| CRL-02 | **Admin crawl:** every list screen, every Graphic Data admin page, each "Add new" screen, and the edit screens of one post of each kind (PR) or every tutorial post except pages (nightly, 163 posts) | Loads with no errors; the form has its title and fields, and its save button is enabled. Also as an Editor and an Author, for the screens in their menus | D |
| CRL-03 | **Standalone HTML crawl:** every `data/figure_<id>/` HTML file | Loads; the figure element renders; no errors | D |

### N. Theme frontend (desktop and mobile)

The tutorial scenes cover the scene variants:

| Scene (tutorial_id) | Instance | TOC | Full-screen | Text toggle | Sections |
|---|---|---|---|---|---|
| Overview (6) | 1 | list | yes | toggle_off | — |
| Default (7) | 1 | list | no | none | — |
| Table (8) | 1 | list | no | none | — |
| Space (9) | 1 | list | yes | toggle_off | — |
| Space Base (10) | 2 (single scene) | sectioned_list | yes | toggle_on | 2, separate colours |
| Space Dome (11) | 3 (single scene) | accordion | yes | toggle_on | 2, separate colours |

**N1. Front page, navigation, chrome**

| ID | Test | Dev |
|---|---|---|
| FE-01 | Front page: introduction text, code-block starfield, instance-type sections in order, 3 tiles with images, each tile links to its overview scene | All |
| FE-02 | Mobile tiles use the instance's mobile bg/text colours; layout stacks at breakpoints | P, N, T |
| FE-03 | Navbar: instance-type dropdowns list instances; per-instance scene menu follows `scene_order`; pages in the navbar appear at order 8 | D, N |
| FE-04 | Mobile navbar: hamburger opens and closes; dropdowns work by tap; menu closes on navigation; a long site name fits the window, and leaves room for the hamburger (All; **regression for B75**) | P, T |
| FE-05 | Search dialog: open, cancel, a click beside it closes it, submit → results include post-meta matches (`graphic_data_extend_search_to_postmeta`) | All |
| FE-10 | Theme without the plugin, and plugin without the theme: front page still loads with no PHP errors, and admin shows the warning. With another theme, that theme's own addresses keep working (**regression for B85 and B86**) | D |
| FE-06 | *Dropped:* the theme no longer has breadcrumbs, only a link with the site's name | |
| FE-07 | Footer: 3 instance footer columns on instance pages, plus the sitewide footer; columns stack on mobile. The site's footer is also available through REST | All |
| FE-08 | About page: central box and 2 boxes; its text has a margin on both sides (**regression for B91**) | All |
| FE-09 | Example Pages 1–3 render with their instance navbar and image | All |
| FE-11 | An address that doesn't exist gives a 404 page | All |
| FE-12 | Line breaks and paragraphs typed in the text editors, or that come from Content Transfer, show in taglines and captions, on the site, in the Insert Figure and Insert Scene blocks and on the figure's own pages | All |
| FE-13 | A scene, the contents of a modal and its figures that don't load give a message that screen readers announce, and "Try again" loads them. Also in the Insert Modal and Insert Scene blocks. With an error from the server and with a lost connection (**regression for B104 and B107**) | All |
| FE-14 | On a site in a subfolder, scenes, modals, links, blocks, edit forms, lists, Figure Reports and Content Transfer work, and nothing is requested outside the folder (**regression for B108**). Administrators get a notice with "Plain" permalinks and on a WordPress network, which aren't supported, and if the plugin or the theme is older than the other (**B112**) | D |

**N2. Scene page (parameterised over the 6 scenes)**

| ID | Test | Dev |
|---|---|---|
| SC-01 | SVG loads; every icon with a published modal is interactive, also if its name ends with a number (**regression for B117**); the page only gets the fields and modals of its own scene (**regression for B115, B116**); orphan icons are translucent (`scene_orphan_icon_action`) and do not respond to clicks (Space scene drone, Space Base helmet figure) | D, N, T |
| SC-02 | TOC matches the style: **list** (one item per icon), **sectioned_list** (2 headed groups), **accordion** (2 collapsible panels; expand and collapse) | D, N |
| SC-03 | Hover on an icon or TOC item highlights the pair with the scene/section hover colour; tooltip follows the pointer and shows the title as it was entered, also with characters such as & (**regression for B81**, on all devices for the list, tiles and modals) | D, N |
| SC-04 | Text toggle: `toggle_off` starts hidden, the button shows text; `toggle_on` starts shown; `none` has no button | D, N, T |
| SC-05 | Full-screen button present only when set; enter and exit work. The WebKit run does this as a Mac; its iPad has no full screen, and then there must be no button | D, T |
| SC-06 | Scene info and photo accordions: links present; each opens and closes without touching the others; Internal photo opens a site image; External opens in a new tab | All |
| SC-07 | Icon actions: **Modal** opens the modal; **External URL** opens a new tab with the right URL; **Page** navigates to the instance page; **Scene** (Overview) navigates to the target scene | All |
| SC-12 | **Tablet layout:** full scene; opening an icon or list item opens the modal: all 6 scenes, no errors (**regression for B1**). In two scenes, icons pulse in the colour of the scene or section, and a real tap on the screen opens the modal | T |
| SC-08 | **Mobile layout:** the icon grid (`mobileHelper`) shows one tile per icon, grouped by section for sectioned and accordion scenes; tap opens the modal; nothing depends on hover | P |
| SC-13 | "View Full Scene" on phones opens the scene image and closes again | P |
| SC-09 | Orientation change: portrait → landscape → portrait re-lays out the grid with no errors and no duplicated tiles | L |
| SC-10 | Resize desktop 1440 → 900 → 1440: layout and TOC stay consistent; no duplicated listeners (open a modal afterwards → one modal) | D |
| SC-11 | Width under 512 px on desktop (title container branch in `makeTitle`) | N |
| SC-14 | **Icons without a usable section** (blank, or a section the scene doesn't have), in both sectioned styles: they appear under "No Section", every other group is intact, modals open and hovering raises no errors. Also: a first section with no icons, one shared hover colour, a list scene switched to sections through the form, and a scene in the Insert Scene block (**regression for B6**) | D, T, P |

**N3. Modals**

| ID | Test | Dev |
|---|---|---|
| MD-01 | Opens from an icon **and** from a TOC item; shows title, tagline, info and photo links, tab bar | All |
| MD-02 | Tabs: the Image modal (2 tabs) and the Table/Map modals (3 tabs) switch content; only the active tab's figures are visible | All |
| MD-03 | **Deep links:** opening a modal updates the URL to `#<modal-title>/<tab>`; loading that address directly opens that modal and tab (`handleHashNavigation`); browser Back closes or returns. On phones, the section of its tile is open afterwards (**regression for B93**) | All |
| MD-04 | Shortlinks `/m/<id>` and `/f/<id>` redirect to the scene with the right hash and open the modal and tab | All |
| MD-05 | Close by X, Escape and backdrop; focus returns to the trigger; the page is where it was (All); the page behind an open modal doesn't move (**regression for B74**) | D, N |
| MD-09 | Phone modal: the topic picker replaces the tabs and switches topics. On wider screens, "View figures" jumps to the first figure if it is out of view | P, D |
| MD-10 | "Copy Figure Link" copies an address that opens the same figure (Chromium only). There is no link to copy for a modal or tab: `modal-render.js` still makes a "Copy Tab Link" button, but the line that puts it on the page is switched off. The address in the browser does the same (MD-03) | All |
| MD-11 | A modal with more than 24 figures shows them all, and loads them in one go, however many tabs it has | D, T |
| MD-12 | "More Info", "Media" and, on narrow screens, "Tagline": each opens and closes without touching the others, on scene pages and in the Insert Scene block, whose modal has code of its own for it | All |
| MD-06 | Mobile modal: full-screen layout; scroll within the modal; close button reachable | P |
| MD-07 | Open and close 10 different modals in a row: no errors, no leftover Plotly divs, no growing listener count, for each kind of figure, on scene pages and in the Insert Scene block (**regression for B59**). A modal that is closed while it loads leaves nothing in the next one (All), and its charts stop without an error, both when they are about to be drawn and while Plotly loads (**regression for B89**, All) | D |
| MD-08 | Logged-in admin sees "Edit Modal" in the modal; anonymous visitors do not (TL-12) | D |

**N4. Figures inside modals (the 19 tutorial figures in one scene)**

At night, `specs/figures/modals.spec.ts` opens all 95 in their modals, on a computer.

| ID | Kind | Assertions | Dev |
|---|---|---|---|
| FF-01 | Internal image ×2, External image | `<img>` loaded (`naturalWidth > 0`); alt text; image viewer opens and closes | All |
| FF-02 | Video, Code block | iframe or drawing present; size fits the modal. The script of the Code block runs: its planet turns, pauses, and waits for people who prefer less motion, in the modal and on the figure's own pages | All |
| FF-03 | Plotly bar, Plotly line | `.main-svg` present; **trace count = saved JSON**; hover shows a tooltip (desktop); modebar per config; resizes on tab switch (the hidden-tab sizing bug class) | All |
| FF-04 | Tabulator ×3 (simple / filter-sort / download) | Row count = data rows; header click sorts; filter narrows rows; download button triggers a download with the right file type | All |
| FF-05 | Leaflet ×3 (points / polygons / basemaps) | Feature count = GeoJSON features; legend entries; tiles requested from the right basemap; basemap switch; popup or tooltip on feature click; antimeridian shift for the splashdown data (`shouldShiftLongitudes`) | All |
| FF-06 | Comparison slider | Drag (mouse and touch) moves the clip; captions | All |
| FF-07 | Carousel | Next and previous, dots, keyboard arrows, captions; reduced-motion disables animation. It has no swiping, so there is nothing to test | All |
| FF-08 | Figure info bar | Science and data links (new tab per `link_behavior`); tooltips on hover and focus; index label; short and long captions (expand) | All |
| FF-09 | Figure title | Alignment, bold and large options applied | D |

**N5. Quality checks**

| ID | Test | Dev |
|---|---|---|
| QA-01 | Accessibility scan (`@axe-core/playwright`) on the front page, one scene per TOC style, an open modal per figure kind, tables with pages and with folded columns, an open section on phones, a page and About. Report only at first, then fail on *serious* and *critical* (§8). *Done: fails on every one; none is known since 30 Dec 2026* | All |
| QA-02 | Keyboard only: Tab reaches the TOC items, Enter opens the modal, Tab moves within the modal, Escape closes and focus returns (D). On phones, sections and tiles of a scene open with Enter and Space (in the Insert Scene block, only Enter is tested), and show an outline for the keyboard but not after a tap (P; **regression for B76 and B77**, in `specs/frontend/accessibility.spec.ts` and `scene-block.spec.ts`) | D, P |
| QA-03 | Performance budget (smoke level): the scene and front page stay under a number of requests and kilobytes, measured on 24 Dec 2026 plus about 30%, and a generous time limit; Plotly is not loaded until a Plotly figure is shown | D |
| QA-04 | HTML against [WordPress's coding standards](https://developer.wordpress.org/coding-standards/wordpress-coding-standards/html/): valid according to the W3C's validator, lowercase, quotes, a space before `/>`. Public pages, blocks, standalone figures, a scene and its modals, edit forms, lists and other admin screens, and the HTML that scripts write in scenes, modals, figures and blocks, before the browser repairs it (29 Dec 2026). *Fails on any problem of our own HTML; none is known since 30 Dec 2026 (**regression for B60, B61, B63, B65 and B66**).* Not checked: indentation (the owner decided against it), what scripts write in the admin area, and what is inside a wrongly placed element | D |
| QA-05 | Pictures of 50 screens, 39 of them in the admin area: colours, fonts and overlaps that no other test sees. On GitHub against approved ones that were made there; on any other computer against the version on `main`, drawn on the same computer just before. In `pictures/`, apart from `specs/`, with its own configuration. Built 31 Dec 2026; README.md, "Pictures", says how it works. *Left out:* the Video figure and the Code Block figure on public pages, tablets, other browsers, other roles | D, P |
| QA-06 | What our queries cost on a site with 6,900 posts and 183,000 fields: the number of queries of ten pages, and of the rows that MySQL reads for them, stay below about twice what was measured on 1 Jan 2027 (**regression for B116**). Only with MySQL, so at night | D |

---

## 6. Content the tutorial doesn't provide

| Need | Where it comes from |
|---|---|
| Drafts, legacy-content Instance, other orphan-icon options, non-default figure titles | Created by the tests |
| Editor, Author and Subscriber users | Created during global setup |
| Broken files and hostile text (ACC-05, ACC-06) | Made by `fixtures/files.ts` and by the tests |

**Rule:** put it in the tutorial if it helps users as an example. Otherwise the test creates it.

---

## 7. Phases

Each phase is useful on its own and leaves the suite green.

| Phase | Scope | Done when |
|---|---|---|
| **0. Trustworthy rig** | *Done 21 Dec 2026.* R1–R13, golden site, fixtures, CI. Update the four out-of-date tests and repair the Node unit tests. | Every existing test runs on GitHub on every PR, signed-out tests really are signed out, and a deliberate PHP warning or JavaScript error fails the build |
| **1. Broad safety net** | *Done 23 Dec 2026, except mobile tile colours (FE-02), narrow desktop windows (SC-11) and the listener count of MD-07, which came with phase 4.* Crawls (M), scenes and modals on desktop, phone and tablet (N1–N3), access rules, inventory guard | Every public page, admin screen and AJAX action is touched by at least one test |
| **2. Forms** | *Done 23 Dec 2026, except defaults in a new figure (SET-09) and Duplicate (FRM-05), which came with phase 3.* Shared form tests, then Instance, Scene, Modal, About, Page, Settings and Customizer | Every field round-trips and every validation message has a case |
| **3. Figures** | *Done 23 Dec 2026.* The older Plotly map was left out on purpose, and was removed from the plugin on 31 Dec 2026. Create, preview, publish and view each figure type; duplicate, replace and delete; all 95 tutorial figures; blocks | Every figure type is proven from upload to visitor and standalone page |
| **4. Everything else** | *Done 24 Dec 2026.* Tools, roles, tutorial lifecycle, uninstall, accessibility, WebKit, live-network nightly. Added the same day: HTML standards (QA-04) and the `touch` device (§3). Since then, with the fixes they belong to: ACC-07 to ACC-10, FRM-07, FRM-08 and FE-12; the HTML that scripts write (QA-04); and the public pages in Firefox (§3) | The coverage map has no unexplained gaps |
| **5. How the screens look** | *Built 31 Dec 2026.* Pictures of 50 screens, public and admin (QA-05), on GitHub and on any computer | On a Mac: done. The same screens gave the same pictures three times, also with a test site that was built anew, and changed colours and a footer that moved made it fail. On GitHub: done. All 61 pictures are approved since 1 Jan 2027, and matched in three runs in a row |

Access rules and the crawls come early because they cover the most ground for the least work. Figures come after forms because they reuse the form helpers.

### Keeping it healthy

- Every bug fix comes with a test that failed before the fix. README.md, "Rules", says how to check that without changing the plugin.
- A flaky test is fixed or removed from the PR job within a week. It is never left to retry.
- A renamed label or title should break only the tests that are about that wording.

---

## 8. Choices made

| Topic | Choice |
|---|---|
| Tablets | Full scene, as the code intends. The tests hold it to that |
| Accessibility | Serious findings fail. Since 30 Dec 2026 none is left. The scan finds only part of all problems, so a clean one doesn't prove that a page is accessible |
| WebKit | Nightly only. It is the engine of Safari, not Safari itself: what depends on macOS or iOS needs a look on a real device |
| `data-testid` | Not used. Roles, names and ids turned out to be stable enough |
| Known plugin bugs | Tests are written to the correct behaviour and marked as expected failures, so a fix shows up at once. None is marked since 1 Jan 2027 |
| Pictures | Never compared between computers, as each kind draws text differently. Approved ones are made on GitHub only. Coworkers compare with `main` on their own computer, so nobody has to keep pictures in step |
| How strict pictures are | 100 pixels, and hardly any difference in colour. The usual 1% of a picture would be 49,000 pixels of a long form, in which a button could vanish |

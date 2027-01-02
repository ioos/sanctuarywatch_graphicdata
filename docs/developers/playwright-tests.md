---
title: Playwright tests
parent: Developers
nav_order: 6
permalink: /developers/playwright-tests/
---

# Playwright tests
{: .no_toc }

Every end-to-end test of the plugin and theme, by subject, and when each one runs. For the workflow that runs them, and what to do when one fails, see [GitHub Actions]({{ '/developers/github-actions/' | relative_url }}#tests). You can also [run them on your own computer]({{ '/developers/github-actions/' | relative_url }}#on-your-own-computer).
{: .fs-5 .fw-300 }

<details open markdown="block">
  <summary>On this page</summary>
  {: .text-delta }
1. TOC
{:toc}
</details>

[Playwright](https://playwright.dev/) is a tool that uses a browser the way a person does: it opens pages, clicks, types and looks at the result. Here it does that on a real WordPress site with the plugin, the theme and the tutorial content. In every test, a JavaScript error, a failed request or a PHP error on a page counts as a failure too.

At the beginning of January 2027 there are 725 tests in 79 files, in [`tests/e2e/specs/`](https://github.com/ioos/sanctuarywatch_graphicdata/tree/main/tests/e2e/specs). Another 51, in [`tests/e2e/pictures/`](https://github.com/ioos/sanctuarywatch_graphicdata/tree/main/tests/e2e/pictures), compare [how the screens look](#pictures).

## When they run

**Nearly every test on this page runs all the time:** on each pull request and push to `main` that changes the plugin, the theme or the tests. Two groups wait for the night: 21 tests of [updates](#updates-night), as they take long, and 10 of [a site with thousands of posts](#large-site), as they need a MySQL server. The nightly run also repeats all the others in more situations, and some of them then look at more content.

| | Every pull request and push | Added at night |
|:--|:--|:--|
| **All tests** | PHP 8.3 with WordPress 6.8, in Chrome | PHP 7.4 with WordPress 6.8; PHP 8.4 with the newest WordPress |
| **[The public site](#public)** | As a computer, a phone and a tablet, in Chrome | Safari's engine, as a Mac, an iPhone and an iPad; Firefox, as a computer; a touchscreen computer; a current iPad |
| **[Modals](#modals) and [figures](#figures-as-visitors-use-them) of the public site** | With saved copies of Plotly, map tiles and other outside files | Also with the real ones from the internet, as a computer |
| **[How the screens look](#pictures)** | In a job of their own: PHP 8.3 with WordPress 6.8, in Chrome | The same |
| **[Scenes](#scenes), [modals](#modals) and [figures](#figures-as-visitors-use-them) of the public site** | On a site at the top of its domain | Also on one in a [subfolder](#setup), as a computer |
| **[Updates from older versions](#updates-night)** | Two tests, with content of version 1.9.0 | 21 more |
| **Database** | SQLite, which the test server brings | Also MySQL, as real sites have: 251 of the tests, as a computer, and 10 more about [a site with thousands of posts](#large-site) |
| **Tests marked "At night"** | One piece of tutorial content of each kind | All of it: every figure, modal and edit screen |

By day that makes 1,010 tests, as the 158 of the public site run three times, and 62 comparisons of pictures. At night it is about 4,500.

Starting the workflow by hand runs the nightly version.

## The tests at a glance

| Subject | Tests, January 2027 | What the night adds |
|:--|--:|:--|
| [The public site](#public) | 158 | With more versions of PHP and WordPress; in Safari's engine and Firefox, on a touchscreen computer and as a current iPad; figures and modals with the real internet too |
| [Edit forms and settings](#forms) | 204 | With more versions of PHP and WordPress |
| [Making and changing figures](#figures) | 94 | With more versions of PHP and WordPress; every modal and figure |
| [Blocks in the editor](#blocks) | 19 | With more versions of PHP and WordPress |
| [Permissions and safety](#access) | 72 | With more versions of PHP and WordPress |
| [Content Transfer](#transfer) | 18 | With more versions of PHP and WordPress |
| [Admin tools](#tools) | 52 | With more versions of PHP and WordPress |
| [Every screen opens](#screens) | 9 | With more versions of PHP and WordPress; every edit screen and standalone page |
| [HTML, keyboard and speed](#standards) | 28 | 10 of these tests, about a site with thousands of posts; the others with more versions of PHP and WordPress; every standalone page and edit screen |
| [How the screens look](#pictures) | 51 | The same |
| [Installing, updating and removing](#lifecycle) | 47 | 21 of these tests, which install updates and open older content; the others with more versions of PHP and WordPress; the tutorial is installed to the last figure |
| [Address and set-up of the site](#setup) | 15 | With more versions of PHP and WordPress |
| [The tests themselves](#inventory) | 9 | With more versions of PHP and WordPress |

The names below are those in the code, so you can search this page for a test that failed. Tests that only differ in one detail share a line. A note such as *(phones only)* means that the test is skipped on other devices, because it is about something they don't have. A run's page lists [all skipped tests]({{ '/developers/github-actions/' | relative_url }}#slow-and-skipped-tests) with the reason.

{: .note }
Some tests are for bugs that are known, but not fixed yet. They describe how it should work, and are *expected* to fail. In the code they have a line `test.fail(true, 'B12: …')`, and the numbers are explained in the [test plan](https://github.com/ioos/sanctuarywatch_graphicdata/blob/main/tests/e2e/TEST-PLAN.md), section 2.2. So a test on this page doesn't prove that something works today.

## When you change Graphic Data on purpose
{: #changing }

The tests describe how Graphic Data works and looks today. So a change that you make on purpose can turn them red, although nothing is broken. Then the tests have to change with it, in the same pull request.

| You change | What can fail | What to update |
|:--|:--|:--|
| [How something works](#changing-the-functionality) | The tests of that part, and `specs/inventory` if something is new or gone | The tests, and their list on this page |
| [How something looks](#changing-the-look) | The job **Pictures** | The approved pictures |
| [The tutorial content](#changing-the-tutorial) | Tests that count or use what you changed, and **Pictures** | The totals, those tests, and the approved pictures |

Often it is more than one: a new field in a form also changes how the form looks.

**For all three:**

- Work on a branch with a pull request. Everything runs there too, so `main` stays green until the change and its tests are merged together. You can also push to `main`, with the same steps, but then `main` is red in the meantime.
- **Before you change a test, make sure that it fails because of your change.** If it is about something you didn't mean to touch, it may have found a mistake: then correct the code, not the test.
- Run commands that start with `npx playwright` or `npm run test:pictures` in `tests/e2e/`, after you [set it up]({{ '/developers/github-actions/' | relative_url }}#on-your-own-computer). Don't edit the plugin, the theme or the tests while they run.

### A change in functionality
{: #changing-the-functionality }

1. Find the tests of the part you are going to change: search this page for a word such as "slider", or look under its subject. The name of the file is above each list.
2. Run them before you change anything, so that you know they pass. For example:

   ```bash
   npx playwright test specs/forms/scene.spec.ts --project=desktop
   ```

   For the public site, leave out `--project=desktop`, to test it as a phone and a tablet too.
3. Make the change. If it is in code that the blocks or the figures' own pages use, build those again with the `build:…` scripts in `plugins/graphic_data_plugin/`.
4. Change the tests to match:
   - **It works differently:** correct what the test expects. Change its name too, if that no longer fits.
   - **It is new:** write a test for it. `specs/inventory` fails until each new form field, setting, block, figure type, admin page or server action is listed with its test. The message says what is missing.
   - **It is gone:** delete its tests, and its line in `specs/inventory/coverage-map.json` or `fixtures/action-list.ts`.
   - **It is a corrected bug:** write a test that fails without the correction.
5. If you added, renamed or removed a test, change the lists on this page too. Otherwise this fails:

   ```bash
   npx playwright test specs/inventory --project=desktop
   ```

6. Run the tests from step 2 again, then push. GitHub runs all the others.

The [README of the tests](https://github.com/ioos/sanctuarywatch_graphicdata/blob/main/tests/e2e/README.md#writing-new-tests) explains how to write a test.

### A change in the look and feel
{: #changing-the-look }

The tests of the pictures stay as they are. Only the approved pictures have to be replaced:

1. Before you commit, compare the screens on your own computer:

   ```bash
   npm run test:pictures
   ```

   Check that only the screens you meant to change are in [the report]({{ '/developers/github-actions/' | relative_url }}#pictures-on-your-own-computer). A color or font that is used in many places changes many of them.
2. Push your branch and open a pull request. **Pictures** turns red there, as GitHub still compares with the old look.
3. [Approve the new pictures]({{ '/developers/github-actions/' | relative_url }}#approve-pictures): download them from that run, look at them, and copy them into the repository. Only those that GitHub made will do.
4. Commit and push them to the same branch. The next run should be green.

Other tests seldom notice a new look. Some do, for example if text gets too faint to read, or a page no longer fits a phone. Those are mistakes to correct.

If you add, rename or remove a screen, the tests do change: see [Pictures](https://github.com/ioos/sanctuarywatch_graphicdata/blob/main/tests/e2e/README.md#pictures) in the README of the tests.

### A change in the tutorial content
{: #changing-the-tutorial }

The tests run on a site with the tutorial content. Your computer keeps a copy of it, **which updates itself:** after a change to `example_files/`, `includes/admin-tutorial-content.php` or the code of figures, the next run first builds a new one, which takes about 5 minutes. GitHub builds its own each time.

1. Make the change. Tests find content by its number, the `tutorial_id` in `admin-tutorial-content.php`, and not by its title. So you can change titles and texts, but keep the numbers, and give new content a number of its own. A new image also needs alternative text, in `get_image_alt()` there.
2. **If you added or removed something,** correct the totals in `specs/lifecycle/tutorial.spec.ts`, and for scenes and pages also in `specs/frontend/crawl.spec.ts`.
3. **If you removed something, or changed its type,** tests that use it will fail. Let them use other content of the same kind. If there is none left, the test has to make its own.
4. Run a short test first, which also builds the new site, and then the two files with the totals:

   ```bash
   npx playwright test specs/smoke --project=desktop
   npx playwright test specs/lifecycle/tutorial.spec.ts specs/frontend/crawl.spec.ts --project=desktop
   ```

5. Push your branch and open a pull request. Any test can use the tutorial content, so wait for the whole run there before you merge.
6. If **Pictures** is red, [approve the new pictures](#changing-the-look).

Other code of the plugin can also affect what the tutorial saves, such as a new default of a field. Your computer doesn't notice that, so build the site anew once:

```bash
GD_FRESH=1 npx playwright test specs/smoke --project=desktop
```

Sites that already have the tutorial content, such as your own, keep the old one. To get the new one, remove it under **Graphic Data → Settings → Tutorial** and install it again.

## The public site
{: #public }

What a visitor who isn't signed in sees and does, on each kind of device. Folder: `frontend/`. **Always:** as a computer, a phone and a tablet. **At night:** also in Safari's engine, in Firefox, on a touchscreen computer and as a current iPad, and with the oldest and newest PHP and WordPress.

### Front page, menus, search and footer
{: .no_toc }

`frontend/site.spec.ts`

- the front page shows the introduction, code block and a tile for each instance
- a tile opens the overview scene
- the menu of the site lists instances by type
- the menu of an instance lists its scenes in order, then its pages
- the menu closes again *(phones and tablets only)*
- a long name of the site fits the window, and leaves room for the menu button (B75)
- search finds text in captions, and can be limited to an instance
- the footer has the columns of the instance and of the site
- the About page shows its boxes
- the text of the About page has a margin on both sides (B91)
- WordPress pages belong to their instance
- an address that does not exist gives a 404

### Front page and scenes in short
{: .no_toc }

`frontend/scene-rendering.spec.ts`. A first look at the front page and three scenes, by their tutorial number.

- home page loads without errors
- scene 7 shows its icons and opens a modal
- scene 8 shows its icons and opens a modal
- scene 10 shows its icons and opens a modal

### Scenes
{: .no_toc }

`frontend/scenes.spec.ts`. The picture with its icons, the list beside it, the buttons and the layout, for each scene of the tutorial. The scene "Overview" has no icon without content, so that test is always skipped for it.

- every icon is there and in the list, for each of these: Overview; Default; Table; Space; Space Base; Space Dome
- the icon without content is dimmed and does nothing, for each of these *(not on phones)*: Overview; Default; Table; Space; Space Base; Space Dome
- pointing at an icon or its list entry highlights the icon *(computers without a touchscreen only)*
- a title with reserved characters is shown as it was entered (B81)
- on a touchscreen the icons pulse, and a tap on one opens its modal *(touchscreens only: tablets, and at night also the touchscreen computer and the iPad)*
- the text button hides and shows the text *(not on phones)*
- the text button shows text that starts hidden *(not on phones)*
- a picture without a text layer gives a scene without the text button
- full screen shows the scene, with its modals, and ends *(not on phones, nor on an iPad in Safari's engine)*
- the tagline, links and media of a scene
- links open in a new tab if the setting says so *(computers without a touchscreen only)*
- icons lead to a modal, a page, a scene or another site
- every icon opens its modal, for each of these: Default; Table; Space; Space Base; Space Dome
- View Full Scene shows the whole picture on a phone *(phones only)*
- turning a phone keeps one tile for each icon *(phones only)*
- resizing the window keeps the scene in order *(computers only)*
- tiles have the colors of their instance *(phones only)*
- a very narrow window on a computer keeps the title and the scene in view *(computers only)*

### Lists with sections
{: .no_toc }

`frontend/sections.spec.ts`. The two kinds of list with sections, with icons that belong to none.

- icons without a section are under "No Section", and all work, for each of these: sectioned_list; accordion
- a scene switched from a list to sections still works

### From an icon to its modal
{: .no_toc }

`frontend/scene-hotspot-modal.spec.ts`. The most important path of the site.

- clicking the bar chart icon opens the Bar Chart modal *(not on phones)*

### Modals
{: .no_toc }

`frontend/modals.spec.ts`. **At night:** also with Plotly, map tiles and other files from the real internet.

- a modal opens from the list as from its icon, with everything in it
- tabs switch between figures, and the address follows
- phones pick a topic from a list, other devices have tabs
- an address with a modal and tab opens them
- on a phone, the address of a modal also opens the section of its tile (B93) *(phones only)*
- Back closes a modal, Forward opens it again, and the next Back leaves the page
- closing a modal leaves nothing to go back through
- Back from a link to a modal returns to where it was; its X stays on the scene
- Back closes a modal after the page was loaded again
- Back closes the full scene on phones *(phones only)*
- on phones, a modal fills the window and its X is within reach *(phones only)*
- a button leads to the figures where the window does not show them *(computers only)*
- short links open the modal, and the tab with the figure
- a copied figure link opens the same figure *(only in Chrome)*
- a modal closes with its X, the Close button of a figure and a click beside it
- after closing a modal, the page is where it was
- the page behind a long modal stays where it is *(computers only)*
- the page behind a short modal stays where it is *(computers only)*
- Escape closes a modal *(computers only)*
- Escape first closes what is open in a modal *(computers only)*
- Back returns the focus too *(computers only)*
- after closing a modal, the focus is back on what opened it *(computers only)*
- Tab stays inside an open modal *(computers only)*
- opening many modals in a row leaves nothing behind
- a modal that is closed while it loads its texts leaves nothing in the next one
- a modal that is closed while it loads its figures leaves nothing in the next one
- charts that are about to be drawn stop quietly when their modal closes (B89)
- charts that wait for Plotly stop quietly when their modal closes (B89)
- a closed modal is not kept in memory *(computer with Chrome only)*: Image; Code-Block; Interactive-Bar-Chart; Interactive-Line-Chart; Table; Map; Slider; Gallery
- people who may edit a modal get links to it *(computers without a touchscreen only)*

### How a modal asks for its figures
{: .no_toc }

`frontend/modal-figure-requests.spec.ts`

- a modal with more than 24 figures shows them all, and loads them in one go *(not on phones)*

### Figures, as visitors use them
{: .no_toc }

`frontend/figures.spec.ts`. **At night:** also with Plotly, map tiles and other files from the real internet.

- images load, with their alt text, and open full screen
- a video and a code block fit in their modal
- the code block draws its planet, which turns until it is paused
- charts show all their series, at the right size, on every tab
- tables show all rows, sort, filter and download
- maps show their features, legend and base map, and say what a feature is
- a comparison slider moves by dragging, tapping and with the keyboard
- a carousel goes forward, back and to any image, and stops playing when used
- the styles of sliders, galleries and trends are in the head of the page, once (B63)
- the bar above a figure and its captions
- resource links can be small buttons that explain themselves
- the code to embed a figure leads to its standalone page *(only in Chrome)*
- the code to embed a figure keeps a title with double quotes whole *(only in Chrome)*
- the title of a figure is as large, bold and aligned as chosen

### When something doesn't load
{: .no_toc }

`frontend/load-errors.spec.ts`. Keeps one thing from loading, looks at the message, and then lets it load again. Figures have [such tests](#when-a-figure-doesnt-load) too.

- a scene that doesn't load gives a message, and "Try again" draws it: an error from the server; a lost connection
- a modal whose contents don't load gives a message, and "Try again" fills it: an error from the server; a lost connection
- a modal whose figures don't load keeps its texts, and "Try again" adds the figures: an error from the server; a lost connection
- the Insert Modal block gives a message, and "Try again" fills it: an error from the server; a lost connection
- the Insert Scene block gives a message for its scene and for a modal, and "Try again" loads them: an error from the server; a lost connection

### Line breaks in texts
{: .no_toc }

`frontend/line-breaks.spec.ts`

- line breaks and paragraphs from an edit form are shown
- line breaks and paragraphs from Content Transfer are shown

### Blocks in a page
{: .no_toc }

`frontend/blocks.spec.ts`. The four blocks, Insert Figure, Insert Modal, Insert Scene and Insert Instance, as visitors see them.

- the Insert Figure block draws every type of figure
- the Insert Figure block has the size and looks chosen for it
- the Insert Modal block shows the tabs and figures of a modal
- the Insert Scene block shows a scene whose icons open modals
- the Insert Instance block is a tile that leads to the instance
- a figure that is a draft, or gone, leaves the rest of the page as it is
- the code to embed a figure works from a block too *(only in Chrome)*
- code in a block runs in the order it was written in
- a Share menu closes with a click elsewhere, or when another opens
- the height chosen for a block goes for pictures too
- an image that links to a page does so in a block too

### Back, Forward and closing in the Insert Scene block
{: .no_toc }

`frontend/scene-block.spec.ts`

- the page behind a short modal stays where it is *(computers only)*
- a title with reserved characters is shown as it was entered (B81)
- a closed modal of a block is not kept in memory *(computer with Chrome only)*: Image; Bar Chart; Table; Map
- charts that are about to be drawn stop quietly when the modal of a block closes (B89) *(computers only)*
- Back closes a modal, Forward opens it again, and the next Back leaves
- closing a modal leaves no steps behind, however it is closed
- a reloaded page shows its modal again, and Back closes it
- the address of a section of the page stays as it is
- two scenes in a page share its history
- an image that links to a page does so in the modal of a block
- the tagline, links and media of a modal open and close
- Back closes the full scene on phones *(phones only)*
- tiles of a scene open with the keyboard *(phones only)*
- sections of a scene stay open on a phone held sideways *(phones only)*
- a section stays open when a phone is turned *(phones only)*

### Accessibility
{: .no_toc }

`frontend/accessibility.spec.ts`. The tool [axe](https://github.com/dequelabs/axe-core) looks for problems for people who use a screen reader or a keyboard, or have poor eyesight. Serious problems fail the test.

- front page, About and a page
- a scene with a list
- a scene with a sectioned list
- a scene with an accordion
- an open modal with each kind of figure
- a modal is a dialog with a name, and so is its X
- a table with pages, and one that folds columns away
- sections on a phone open with the keyboard *(phones only)*
- tiles on a phone open with the keyboard: a list *(phones only)*
- tiles on a phone open with the keyboard: sections *(phones only)*
- sections and tiles on a phone get an outline from the keyboard, not from a tap *(phones only)*

### Every public page and link
{: .no_toc }

`frontend/crawl.spec.ts`. Finds the pages by itself, so new tutorial content is included.

- every public page loads and fits the window
- every short link leads to its scene, modal and tab *(computer with Chrome only)*

## Edit forms and settings
{: #forms }

The screens where editors fill in instances, scenes, modals, figures and the About page, and the settings. **Always**, as a computer. **At night:** also with the oldest and newest PHP and WordPress. Folders: `forms/` and `admin-js/`.

The five forms have the same tests. "Refused" means that the form isn't saved and says why; "saved with a warning" that it is saved and says what may be wrong.

### Instance form
{: .no_toc }

`forms/instance.spec.ts`

- every field keeps what is entered: three footer columns and older content; one footer column
- the tests above fill in every field
- double quotes and tags in a text field are kept, and stay text
- instance_footer_columns shows as many as are chosen, with the slider or by typing
- a refused save leaves the title alone, and still shows the new one (B19)
- a chosen image is still there after a refused save (B17)
- formatted text is still formatted after a refused save (B18)
- refused:
  - everything that is required left blank
  - an address that is not one
  - a tile that is gone
  - an SVG tile
  - a square tile
  - a small tile
  - a big tile
  - a warning with an error
- saved with a warning: no scene to choose; no tile and an unreachable address

### Scene form
{: .no_toc }

`forms/scene.spec.ts`

- every field keeps what is entered: links to other sites, and a colour for each section; images of the site, and one colour for all sections; a plain list
- the tests above fill in every field
- double quotes and tags in a text field are kept, and stay text
- scene_info_entries shows as many as are chosen, with the slider or by typing
- scene_photo_entries shows as many as are chosen, with the slider or by typing
- a refused save leaves the title alone, and still shows the new one (B19)
- a chosen image is still there after a refused save (B17)
- formatted text is still formatted after a refused save (B18)
- refused:
  - everything that is required left blank
  - a table of contents without sections
  - addresses that are not one
  - an infographic on another site
  - the infographic no-icons.svg
  - the infographic unclosed.svg
  - the infographic broken.svg
  - the infographic infographic.png
- saved with a warning: unreachable addresses

### Modal form
{: .no_toc }

`forms/modal.spec.ts`

- every field keeps what is entered:
  - another scene, with links to other sites and six tabs
  - images of the site
  - an icon that opens an address
  - an icon that opens a page
  - an icon that opens a scene
  - a draft
- the tests above fill in every field
- double quotes and tags in a text field are kept, and stay text
- modal_info_entries shows as many as are chosen, with the slider or by typing
- modal_photo_entries shows as many as are chosen, with the slider or by typing
- modal_tab_number shows as many as are chosen, with the slider or by typing
- a refused save leaves the title alone, and still shows the new one (B19)
- a chosen image is still there after a refused save (B17)
- formatted text is still formatted after a refused save (B18)
- refused:
  - everything that is required left blank
  - no section
  - no instance and scene
  - another place, but no title
  - no icon
  - no address to open
  - an address that is not one
  - no scene to open
  - no page to open
  - links that are not an address
- saved with a warning: unreachable links; an unreachable address to open; a long title, with a long word; an icon that another modal has
- saved: a word of 14 letters in a title of 70, with accents
- a modal can be in a scene that is still a draft
- the chosen icon is marked in the drawing of the scene, also if that arrives late (B90)

### Figure form
{: .no_toc }

`forms/figure.spec.ts`. For interactive figures, see [Making and changing figures](#figures).

- code keeps its HTML entities when the form is saved again
- a figure without code can be previewed: it asks for the code
- every field keeps what is entered: an image of the site that links to a page; an image of another site; code; a draft
- the tests above fill in every field
- double quotes and tags in a text field are kept, and stay text
- a refused save leaves the title alone, and still shows the new one (B19)
- a chosen image is still there after a refused save (B17)
- formatted text is still formatted after a refused save (B18)
- refused:
  - no title
  - code, but no title
  - another place, but no title
  - no place
  - no image
  - no address and description of an image of another site
  - an address of an image that is not one
  - links with only a text, or only an address
  - links that are not an address
- saved with a warning: unreachable links; an unreachable image
- a figure can be in a scene and modal that are still drafts

### About form
{: .no_toc }

`forms/about.spec.ts`

- every field keeps what is entered: ten boxes; one box
- the tests above fill in every field
- double quotes and tags in a text field are kept, and stay text
- numberAboutBoxes shows as many as are chosen, with the slider or by typing
- formatted text is still formatted after a refused save (B18)
- refused: everything that is required left blank
- saved: no boxes

### What the forms and lists have in common
{: .no_toc }

`forms/shared.spec.ts`

- content restored from the trash is as it was before
- Quick Edit warns of an address that another scene has
- the Media Library can be filtered by instance
- the pictures of the Media Library, too, can be filtered by instance
- the Media Library shows everything if no instance is chosen
- a quote in a text field cannot add a script to the edit screen
- a modal is refused if its form was changed to leave out what it always has
- **fields**
  - the titles in the form are headings, without their descriptions (B65), for each of these: instance; scene; modal; figure; about
  - an infographic is shown in the form, and there is no broken picture without one (B65)
  - a color written with three digits is shown as it is (B65)
- a new post that is refused keeps its title and what was entered
- View leads from the form to the public page
- scripts typed into the forms never run on the public site
- **two posts in two tabs**
  - each shows its own messages
  - each shows its own values (B24)
- **list screens**
  - columns, and search by title and number, for each of these: instances; scenes; modals; figures
  - pictures in the lists say what they are (B66)
  - scenes: the filter by instance is remembered, and Status sorts by date
  - modals: filters by instance and scene
  - filters show titles as they were entered (B79)
  - lists in the forms of modals and figures show titles as they were entered (B79)
  - filters offer all scenes and icons, also more than ten (B80)
  - lists of scenes and icons leave out those of others with a similar ID (B82)
  - lists in the forms of modals and figures are for what was chosen last (B83)
  - filters are for what was chosen last (B84)
  - Status says who saved a post last, also without a first and last name (B92)
  - Status shows when a post was saved in the time zone of the site (B94)
  - there is no way to change or delete content of several posts at once

### From the form to the public site
{: .no_toc }

`forms/effects.spec.ts`. Fields that appear when they are needed, previews, and what visitors see of a choice.

- a new instance, scene and modal go from the forms to the public site
- an instance's new URL component works at once, also with the address rules of an earlier version (B85)
- an instance offers only its own scenes as overview, and shows fields as they are needed
- a scene shows fields as they are needed
- a modal shows the fields of what its icon does
- the order of tabs that is set with Move Up and Move Down is the order visitors see
- an icon without a modal, set to "visible", is as it is
- an icon without a modal, set to "hide", is hidden
- an icon without a modal, set to "translucent", is faint
- an icon without a modal, set to "color", is in its colour
- previews of a scene show what is in the form, saved or not
- previews of a modal show what is in the form, saved or not
- the form still opens without PHP warnings once its image is gone from the Media Library
- there is one About page, and a new box shows on it
- the preview of a scene shows lines typed in its editor, saved or not
- the preview of a modal shows lines typed in its editor, saved or not
- the preview of a figure shows lines typed in its editor, saved or not
- a scene with over a hundred figures has its own tagline, also if that was first saved after them (B115)
- an icon whose name ends with a number opens its modal, and a scene only gets its own modals (B116, B117)

### Layout of the text editors
{: .no_toc }

`forms/editor-layout.spec.ts`

- the text editors stay in one piece: instance; scene; modal; figure; about
- the text editors are white, with a margin

### WordPress pages in an instance
{: .no_toc }

`forms/pages.spec.ts`

- a page can be put in an instance and its menu
- a page without an instance leads to the front page
- values that are not on offer are not saved
- the editor says so when a page is the overview of its instance

### Settings of the plugin
{: .no_toc }

`forms/settings.spec.ts`. The menu Graphic Data → Settings.

- every setting keeps what is entered, whichever tab it is saved from
- Settings says that the changes are saved
- the line and bar chart defaults are all there and survive a save, with figures waiting or not
- the front page and the footer show their settings
- styles in the code block of the front page go to the head of the page (B63)
- the front page is complete without instance types (B61)
- the break text gets a line of its own in the titles of instances
- figures in a modal have backgrounds in turn, and their links behind a button, if set
- the code of Google Analytics and Tag Manager is there only with an ID
- Analytics is told of a scene, a modal, its tabs and its figures
- Analytics is set up once (B34)
- without an ID, nothing is asked of Google (B27)
- the container file for Google Tag Manager has each ID in its place (B109)
- the container file for Google Tag Manager has the IDs that are in the fields (B110)
- input that is not valid falls back
- **modal tabs**
  - colours, prompt, shape and size
  - the layout grid works
  - the layout compact works
  - the layout folder works
  - the layout grid_folder works
  - the layout classic works
  - Classic turns the other controls off, but keeps what they were set to

### Settings of the theme
{: .no_toc }

`forms/customizer.spec.ts`. The menu Appearance → Customize.

- the header row
- an enabled header row needs an image of the right size, and its texts
- the header row is also checked while it is being turned on
- a header image of the wrong size, set another way, gives a warning
- the site can show a single instance
- the colours of the theme
- the Customizer has the settings of the theme and no menus, and opens without PHP notices

### Editing a modal from start to end
{: .no_toc }

`admin-js/modal.spec.ts`

- edit the Line Chart modal of Space Dome

### An icon that another modal has
{: .no_toc }

`admin-js/modal-icon-claimed.spec.ts`

- warns only when another Modal of the Scene has the icon

### Fields of the Scene form that come and go
{: .no_toc }

`admin-js/scene.spec.ts`

- **Scene admin: TOC style visibility rules**
  - setting TOC style to "list" hides section-number and per-section hover fields
  - setting TOC style away from "list" re-shows the section-number field
- **Scene admin: orphan icon color visibility**
  - orphan color field visibility tracks the orphan-icon-action select
- **Scene admin: red asterisk decoration (utility.js redText)**
  - inline spans inside asterisked titles are colored red
- **Scene admin: no JS errors on load**
  - opening a scene and toggling fields produces no JS errors

### Code that all forms share
{: .no_toc }

`admin-js/utility.spec.ts`

- **utility.js: plain-text paste into TinyMCE**
  - TinyMCE editors have a paste listener that strips HTML

### Revisions
{: .no_toc }

`admin-js/revisions.spec.ts`

- a Modal field change is revisioned, compared and restored
- fields of a scene are in its revisions, and come back with them
- fields of a figure are in its revisions, and come back with them

### Revisions of data files
{: .no_toc }

`admin-js/figure-data-revisions.spec.ts`

- a replaced data file is kept and comes back with its revision

## Making and changing figures
{: #figures }

Interactive figures, images and code in the admin area, and what visitors then see. **Always**, as a computer. **At night:** also with the oldest and newest PHP and WordPress. Folder: `figures/`.

### New figures of each type
{: .no_toc }

`figures/create.spec.ts`. Each is filled in, given its data and settings, and published. Then it is looked at in its modal and on its standalone pages.

- an image of the site, published with one click
- an image that links to a page
- an image of another site
- double quotes are kept when a new figure is published
- code, with a script
- a bar chart from a CSV file
- a line chart from a JSON file, with a period
- a table from a CSV file
- a map from a GeoJSON file
- an image comparison slider, published with one click
- an image carousel, published with one click
- a script in code can use the elements of that code

### Settings of charts
{: .no_toc }

`figures/chart-settings.spec.ts`. What the settings of line and bar charts add to the data: mean, standard deviation, percentiles, gaps, an evaluation period and event markers. The results are compared with values worked out by hand.

- **chart settings**
  - line chart: mean, standard deviation and percentiles
  - line chart with months: mean and standard deviation
  - line chart with months: percentiles (B99)
  - line chart with missing values: mean and standard deviation
  - line chart with missing values: mean from a column (B96)
  - line chart with missing values: standard deviation from a column (B95)
  - line chart with missing values: percentiles (B97)
  - bar chart: mean and percentiles
  - bar chart with months: mean
  - bar chart with months: percentiles (B99)
  - bar chart with missing values: mean (B98)
  - bar chart with missing values: percentiles (B98)
  - bar chart with missing values: mean from a column (B96)
  - bar chart with names: mean (B100)
  - bar chart with names: percentiles (B100)
  - bar chart with categories that are stacked: mean, error bars and an event marker leave the bars as they are (B103)
  - bar chart with months: a mean adds no names to the x axis (B100)
  - line chart: missing values leave gaps, or are connected
  - line chart: event markers on a date and at a height
  - bar chart: event markers on a date and at a height
  - bar chart without an x axis column: an event marker at a height (B101)
  - bar chart: an evaluation period
  - bar chart with years as numbers: each evenly spaced bar has its label, others get round years (B113)
  - bar chart with years as numbers: an evaluation period and an event marker (B102)
  - visitors see reference lines and event markers

### Opening a figure again
{: .no_toc }

`figures/restore.spec.ts`. The settings come back, and Preview draws what was saved.

- settings and preview are as saved, for each of these: bar chart; stacked bar chart; bar chart with error bars; line chart; line chart with events; line chart with a period; table; table with filters; table with a download; map with points; map with areas; map across the date line; slider; carousel
- a chart is stored as it was drawn

### What can happen to a figure later
{: .no_toc }

`figures/life.spec.ts`. New data, broken files, drafts, copies, the trash, and texts with code in them.

- charts are drawn without their data file; tables and maps say that they cannot be
- another data file brings settings for its own columns
- the form offers each type of chart, and asks for one if that of the figure no longer exists
- a draft is left out for visitors, and its standalone pages are gone
- figures on a tab follow their order
- a figure in the trash keeps its files; deleting it for good takes them away
- a duplicate is a draft with files of its own
- an editor can change a figure, but not its code
- the list of figures says where each belongs, and filters by place
- the bar chart defaults of the settings go into a figure when asked
- the line chart defaults of the settings go into a figure when asked
- a broken data file is refused with a message:
  - JSON that is cut off
  - JSON without columns
  - an empty JSON file
  - an empty CSV file
  - a CSV file with a quote that is never closed
  - a map without features
  - a map that is cut off
- after a refused data file, another can be uploaded
- a CSV file is read as it is: notes, empty cells and text; commas, quotes and line breaks inside quotes; numbers such as 1e-05
- a chart with &lt; in a title is still there after saving, as it was typed
- script in a title of a chart is never run
- script in a title of a table is never run
- script in a title of a map is never run
- a file that the server refuses is refused with the reason
- a data file with an ending in capitals works
- a file that was only chosen, not uploaded, is not taken for the current file
- script in captions and data files is shown as text or left out, never run
- a figure restored from the trash is back for visitors

### When a figure doesn't load
{: .no_toc }

`figures/load-errors.spec.ts`

- a chart, table or map that doesn't load gives a message, and is drawn the next time its modal opens: an error from the server; a lost connection
- an image that doesn't load gives a message: an error from the server; a lost connection
- the Insert Figure block gives a message, and "Try again" draws the figure: an error from the server; a lost connection
- a figure's own page gives a message: an error from the server; a lost connection
- the form says so when a chart cannot be drawn, and visitors keep the earlier one

### Every figure in its modal
{: .no_toc }

`figures/modals.spec.ts`. **Always:** the modals of one scene, which has a figure of every kind. **At night:** all modals, with all 95 figures of the tutorial.

- modals show all their figures
- a bar chart by year has round years below it, in a modal as on its own page (B113)

## Blocks in the editor
{: #blocks }

The four blocks in WordPress's block editor. What visitors see of them is under [The public site](#blocks-in-a-page). **Always**, as a computer. **At night:** also with the oldest and newest PHP and WordPress. Folder: `blocks/`.

### Preview and settings of a block
{: .no_toc }

`blocks/editor.spec.ts`

- the figure block shows its preview and keeps its settings
- the scene block shows its preview and keeps its settings
- the modal block shows its preview and keeps its settings
- the instance block shows its preview and keeps its settings
- the figure block shows a picture as high as chosen
- sliders, galleries and trends have their styles in the editor (B63)
- the legend of a line chart with trends is in its place in the editor (B87)
- the legend of a bar chart is in its place in the editor (B87)
- the modal block can preview a phone, without changing the page

### Choosing what a block shows
{: .no_toc }

`blocks/post-picker.spec.ts`

- **instance block picker**
  - full list and title or ID search
- **scene block picker**
  - full list and title or ID search
  - filters by parents
- **modal block picker**
  - full list and title or ID search
  - filters by parents
- **figure block picker**
  - full list and title or ID search
  - filters by parents

### The Insert Modal block in a page
{: .no_toc }

`blocks/modal-blocks.spec.ts`

- Back leaves a page with a modal in it at once, whatever its visitor looked at
- a modal in a page draws its figures: Table; Map

## Permissions and safety
{: #access }

Who may see and change what, and what happens to dangerous input. **Always**, as a computer. **At night:** also with the oldest and newest PHP and WordPress. Folders: `access/` and `rest/`.

### What each role can do
{: .no_toc }

`access/roles.spec.ts`

- an Author sees only the content of their instance in the lists
- an Author cannot open the edit screen of content in another instance
- an Author has no menus for Instances, About and Pages
- an Editor reaches everything but the pages for administrators
- visitors and Subscribers reach no admin page
- **an Author changing content of another instance**
  - gets no edit links
  - cannot replace the data file of a figure
  - cannot delete the standalone page of a figure
  - cannot change or delete a scene, whichever way they ask
  - cannot change or delete a modal, whichever way they ask
  - cannot change or delete a figure, whichever way they ask
  - cannot move their own content there, even around the form
- **an Author working in their own instance**
  - can change a scene, but not move it to another instance
  - can move a modal to another scene, also one that is a draft
  - can start a scene, correct it, and delete it
  - can replace the data file of a figure

### Requests to the server
{: .no_toc }

`access/actions.spec.ts`. Each is refused for visitors, for requests without a valid security code (nonce) and for people without the permission, and works for those who have it.

- who may use it, for each of these: `graphic_data_figure_edit_link`; `graphic_data_modal_edit_link`; `graphic_data_carousel_image`; `proxy_external_image`; `custom_file_upload`; `custom_file_delete`; `scene_validate_slug`; `graphic_data_gather_urls`; `graphic_data_check_url_batch`; `graphic_data_check_alt_text`; `graphic_data_check_content_structure`; `graphic_data_transfer_preview`; `graphic_data_transfer_import_upload`; `graphic_data_transfer_import_run`; `graphic_data_transfer_import_links`; `graphic_data_transfer_import_cancel`; `graphic_data_transfer_import_undo`; `graphic_data_transfer_html_list`; `graphic_data_transfer_html_build`; `graphic_data_transfer_render_save`; `graphic_data_transfer_export`; `graphic_data_transfer_tsv_template`; `gd_analytics_save`; `gd_analytics_test`; `gd_analytics_report`; `graphic_data_tutorial_content`; `graphic_data_set_uninstall_preference`

### Drafts
{: .no_toc }

`access/drafts.spec.ts`

- visitors cannot reach drafts by REST, search or the block
- a draft scene is not in the menu, the search or the front page, and does not open
- a draft modal has no icon to click, and a draft figure is not in its modal
- short links to content that is not available give a 404 without its title
- a signed-in author can follow a short link into a draft scene
- the sitemap only has pages that visitors can open (B57)

### Drafts in the REST API
{: .no_toc }

`rest/draft-visibility.spec.ts`

- visitors see published and unmarked content in REST lists and search, but no drafts
- hiding drafts from REST search does not join the post meta table

### WordPress's custom fields
{: .no_toc }

`access/custom-fields.spec.ts`

- custom fields don't change content: figure; modal; scene; instance; about
- a script in a custom field of an Author's figure doesn't reach visitors
- the custom fields of a post, and other plugins' hidden fields, still work

### Standalone pages of figures
{: .no_toc }

`access/figure-pages.spec.ts`

- a page for a figure can't be sent, replaced or deleted, for each of these: author; editor; admin
- a script in any field of a figure is not run on its pages
- the test for scripts notices one that runs
- an Author sees a change on the pages at once, but not one that was refused
- only a figure that visitors can see has pages

### Uploaded data files
{: .no_toc }

`access/uploads.spec.ts`

- uploads with a wrong type or name are refused or made safe
- deleting takes no path out of the folder

### Pictures fetched from other sites
{: .no_toc }

`access/image-proxy.spec.ts`

- pictures of external figures are fetched only from public addresses
- pictures of external figures on public addresses are still fetched

### Checks of links
{: .no_toc }

`access/link-checks.spec.ts`

- the checks of links visit only public addresses
- the checks of links still tell which public addresses work
- a public address with an unusual port is not visited, and not called broken

## Content Transfer
{: #transfer }

Moving content between sites, with packages and spreadsheets. These tests use up to two sites, and are the slowest. **Always**, as a computer. **At night:** also with the oldest and newest PHP and WordPress. Folder: `content-transfer/`.

### From one site to another
{: .no_toc }

`content-transfer/round-trip.spec.ts`

- every edit-screen field is transferred or deliberately left out
- whole Instances move from one site to another
- the target exports the same package as the source
- a package from a newer version imports with a warning; an unknown type is refused
- a spreadsheet bulk import builds bar and line charts
- Instances exported as spreadsheets come back through a bulk import

### Updating content, checks and undo
{: .no_toc }

`content-transfer/update-validate.spec.ts`

- edited spreadsheets update what they were exported from, and undo restores it
- new data for a figure redraws its chart and keeps the old file
- every validation check finds its problem
- errors hold new items and stop updates; later updates are undone first
- existing_id from another site is ignored; bad and repeated IDs stop the import
- a package from another site updates by slug, and only when chosen
- a failed update is put back, and an Editor can update a single Figure

### Making standalone pages again
{: .no_toc }

`tools/rebuild.spec.ts`. The section "Standalone figure HTML" of the screen.

- makes the pages of one instance again
- redraws the charts too if asked, as the form would, and keeps the old ones in the revisions
- an Editor cannot redraw a chart, also not one they imported
- an Editor can only build what they imported
- lists the web pages that are not made again, for administrators

## Admin tools
{: #tools }

The other screens of the Graphic Data menu. **Always**, as a computer. **At night:** also with the oldest and newest PHP and WordPress. Folder: `tools/`.

### Instance Types
{: .no_toc }

`tools/instance-types.spec.ts`

- the list shows each type with its order and menu name
- a new type needs a name, order and menu name, and can then be chosen for an instance
- the form and the list of instances show the types by name
- a type with a name that is taken says so
- a change to a slug that is taken is refused as a whole, and what was entered stays
- editing changes the menu and the front page
- the order decides the order on the front page and in the menu
- deleting a type asks first; its instances stay, but are no longer listed

### Search
{: .no_toc }

`tools/search.spec.ts`

- finds each type of content by its title, and leads to its edit screen
- finds text in a field, also with special characters, and nothing else
- the columns sort both ways
- an Author finds only what is in their instance

### Site Checker
{: .no_toc }

`tools/site-checker.spec.ts`

- checks every address once, in groups of ten, and reports none if all work
- an address ends where it ends, also with a bracket (B118)
- an icon that leads to a page, a scene or another site needs no figures (B119)
- reports links that fail, with where they are
- reports images without alt text and gaps in the content
- the reports can be downloaded, as CSV and as PDF
- a CSV keeps quotes, and a long PDF goes on over several pages

### Figure Reports
{: .no_toc }

`tools/figure-reports.spec.ts`. Figures in a document or slides.

- lists the figures of an instance by scene and modal
- without a choice of instance, there is nothing to export
- lists only the scenes and modals of the chosen instance (B82)
- asks for a figure
- a document has the chosen figures, with pictures of images and charts
- slides have the chosen figures, with pictures of images and charts
- captions keep their formatting, lists and links
- captions keep their lines and paragraphs
- a document shows images of a kind that it can't hold as PNG
- says so where an image is missing
- lists all figures of an instance with much content
- **titles and captions with special characters**
  - are readable in slides
  - are readable in a document

### Create SVG
{: .no_toc }

`tools/create-svg.spec.ts`

- says what is missing or not allowed
- Preview shows the picture
- the downloaded picture has the chosen icons, and works as a scene
- without icons, only the title is there

### Site Analytics
{: .no_toc }

`tools/site-analytics.spec.ts`. With made-up answers instead of Google's.

- without a connection, it explains the setup and shows no reports
- refuses wrong settings and files that are not a key
- saves a connection, and never shows the key again
- Test connection tells what works and what is missing
- reports show the counts by scene, figure and modal, and per instance
- Disconnect removes the key

### Smaller screens and options
{: .no_toc }

`tools/screens.spec.ts`

- Support loads for administrators, with its picture and links
- messages of success can be seen
- the login page has the logo, which leads to the site
- the footer of the site is available through REST
- everyone can choose to see post IDs, for themselves only
- an administrator assigns instances to Authors, and to nobody else
- the choice of instances is only there while the role on the form is Author
- visitors see no links to edit screens
- the title of a page can be moved, and goes back to the default
- a stubbed answer reaches the site (the tests of tools rely on it)

## Every screen opens
{: #screens }

Opens one screen after another and looks for errors. New menu pages are included by themselves. **Always**, as a computer. **At night:** also with the oldest and newest PHP and WordPress. Folder: `crawl/`.

### Admin screens
{: .no_toc }

`crawl/admin.spec.ts`. **Always:** the edit screen of one piece of content of each type. **At night:** those of all tutorial content.

- every screen in the admin menu loads
- the page editor loads the styles of the theme
- every screen in the admin menu loads for an Editor and an Author
- edit screens load: instance; scene; modal; figure; about

### Standalone pages of figures
{: .no_toc }

`crawl/standalone.spec.ts`. **Always:** those of one scene, which has a figure of every kind. **At night:** those of all figures.

- standalone figure pages draw their figure

## HTML, keyboard and speed
{: #standards }

**Always**; most as a computer. **At night:** also with the oldest and newest PHP and WordPress. Folders: `quality/` and `database/`.

### HTML standards
{: .no_toc }

`quality/html.spec.ts`. All HTML that the plugin and theme make, checked with the W3C's validator and against WordPress's coding standards. Any mistake fails the test, except those of WordPress itself. **Always:** the edit screens of one piece of content of each type, and the standalone pages of one scene. **At night:** all of them.

- public pages
- standalone pages of figures
- a scene and its open modals
- what scripts write in blocks and on the pages of figures
- edit screens
- lists and other admin screens
- the checker finds mistakes, and only those
- the checker quotes the HTML around a mistake in full, wherever it is in the page
- the checker sees what scripts write, before the browser repairs it
- **what scripts write, on a desktop**
  - scenes, modals and figures
- **what scripts write, on a phone**
  - scenes, modals and figures

### Using the site with the keyboard only
{: .no_toc }

`quality/keyboard.spec.ts`

- a modal opens, stays under the keys, and closes
- after a modal closes, the focus is back where it was
- tabs of a modal change with the keyboard
- sections of an accordion open with the keyboard
- the menu of the site opens with the keyboard

### What a page costs a visitor
{: .no_toc }

`quality/speed.spec.ts`. Counts requests and kilobytes, as time depends on the computer.

- a scene loads quickly, and without what only its figures need
- the front page is light

### A site with thousands of posts
{: .no_toc #large-site }

`database/large-site.spec.ts`. **Only at night, with MySQL.** The tutorial content is there 41 times, which makes 6,900 posts with 183,000 saved fields. MySQL tells how many rows it read for each query. Every page has a limit for its queries and for these rows, about twice what it needed in January 2027.

- few queries, and no more rows than needed, for each of these: the front page; a search by a visitor; the figures of a modal; the list of Scenes; the list of Modals; the list of Figures, with filters; the search of the admin area; the edit form of a Figure; the search for content in a block
- a scene: few queries, and no more rows than needed (B116)

## How the screens look
{: #pictures }

Each of these tests, except the one marked below, takes a picture of a screen and compares it with an earlier one. So they find what no other test sees: a color that changed, a font that is missing, or two buttons that overlap. Folder: `tests/e2e/pictures/`. **Always, and the same at night:** PHP 8.3 with WordPress 6.8, in Chrome's engine, as a computer, and for the public pages also as a phone.

On GitHub, the job "Pictures" compares with [approved pictures]({{ '/developers/github-actions/' | relative_url }}#pictures). On your own computer, `npm run test:pictures` compares [with the version on `main`]({{ '/developers/github-actions/' | relative_url }}#pictures-on-your-own-computer). They aren't part of `npm test`.

Left out are the Video figure, which is YouTube's player, and the Code Block figure on public pages, which moves. Both have [other tests](#modals).

### What visitors see
{: .no_toc }

`pictures/public.spec.ts`. Of a modal, the picture has what the window shows, and of the others the whole page.

- front page
- About page
- a scene
- a figure's own page
- an open modal: Image; Bar Chart; Line Chart; Table; Map; Slider; Image Gallery

### Lists and empty forms
{: .no_toc }

`pictures/lists.spec.ts`

- list: instance; scene; modal; figure; about
- empty form: instance; scene; modal; figure

### Filled forms and their previews
{: .no_toc }

`pictures/forms.spec.ts`

- filled form: instance; scene; modal; About page; figure with an image; figure with code; figure with a bar chart; figure with a line chart; figure with a table; figure with a map; figure with a comparison slider; figure with an image gallery
- preview: scene; modal; figure
- a refused form, with its messages

### The plugin's own pages, the Customizer and the blocks
{: .no_toc }

`pictures/tools.spec.ts`

- every page of the plugin in the menu has a picture *(takes none itself: it fails if the plugin gets a new page that isn't listed here)*
- page: Instance Types; Create SVG; Search; Support; Settings; Figure Reports; Site Checker; Content Transfer; Site Analytics
- tab of Settings: modals; advanced; tutorial
- the Customizer
- a page with the four blocks, in the block editor

## Installing, updating and removing
{: #lifecycle }

**Always**, as a computer, except for the tests in `updates/night/`. **At night:** all of them, also with the oldest and newest PHP and WordPress. Folders: `smoke/`, `lifecycle/` and `updates/`.

### After installing
{: .no_toc }

`smoke/activation.spec.ts`

- blueprint endpoint reports successful setup
- wp-admin dashboard loads without fatals
- custom post type list screens load: scene, modal, figure, instance, about
- tutorial content was seeded — at least one scene and one figure exist
- graphic data settings page loads

### Only the plugin or only the theme
{: .no_toc }

`smoke/parts-missing.spec.ts`

- the theme works without the plugin, and asks for it
- the plugin works without the theme
- **with another theme**
  - the sitemap has no Graphic Data content, which that theme has no pages for
  - categories, authors, dates and pages under a page have their addresses (B85)
  - /about/ is the page that the site has there, or not found (B86)

### Tutorial content
{: .no_toc }

`lifecycle/tutorial.spec.ts`. **Always:** leaves the page while the figures are being built. **At night:** also waits until all 95 are.

- installs everything, also when the page is left while figures are built
- removes it all after a confirmation, and nothing else

### Placeholder content
{: .no_toc }

`lifecycle/placeholders.spec.ts`. The hidden content that the plugin needs.

- deleted placeholders come back, linked to each other
- visitors do not see them on the front page, in the menu or in a search
- search engines are not told about them (B57)

### Updates
{: .no_toc }

`lifecycle/updater.spec.ts`. With made-up answers instead of GitHub's. These tests install nothing; those below do.

- a newer release is offered for the plugin and theme, with the right files
- nothing is offered if the site has the latest release
- automatic updates can be switched on and off also if no update is offered (B114)
- when GitHub refuses, a notice says that checks are paused, and it is left alone
- without an answer from GitHub, the admin area works as always

### Updates that are really installed
{: .no_toc }
{: #updates-night }

These tests start with a site that has an older version of the plugin and theme, with the tutorial content that this version made: **1.9.0**, from before the server made the figures' own pages, and the **latest release**. Then they update it to the code being tested. The older versions come from the tags of the repository, so you need those: `git fetch --tags`.

### Content of version 1.9.0, in short
{: .no_toc }

`updates/old-content.spec.ts`. **Always.** The two that matter most.

- a scene of version 1.9.0 opens, and its modal with a chart
- a chart of version 1.9.0 is the same after it is saved again

### Each way to update
{: .no_toc }

`updates/night/installing.spec.ts`. **Only at night.** WordPress downloads and installs the update, each time on a new site. "This version" is the code being tested: its updater has to find the next release.

- **from version 1.9.0**
  - the links on "Plugins" and "Themes" install the update, and nothing else changes
  - uploaded zip files replace what is installed
  - with only the plugin updated, a notice asks for the other one, which then has an update (B112)
  - with only the theme updated, a notice asks for the other one, which then has an update (B112)
- **from the latest release**
  - the links on "Plugins" and "Themes" install the update, and nothing else changes
  - uploaded zip files replace what is installed
  - with only the plugin updated, the site works, and a notice asks for the other one, which then has an update (B112)
  - with only the theme updated, the site works, and a notice asks for the other one, which then has an update (B112)
  - a damaged file leaves the installed version working
- **from this version**
  - the links on "Plugins" and "Themes" install the update, and nothing else changes
  - a damaged file leaves the installed version working
- **automatic updates**
  - WordPress installs the update by itself if that is switched on (B111)

### All content of older versions
{: .no_toc }

`updates/night/content.spec.ts`. **Only at night.** What the older version saved, after the update.

- **content of version 1.9.0**
  - all scenes open, and every modal and tab of one of them
  - blocks in a page show their content, and can still be edited
  - the own pages of figures still open, and Rebuild replaces them
  - the forms save an instance, a scene, a modal and every kind of figure as they were
- **content of the latest release**
  - all scenes open, and every modal and tab of one of them
  - blocks in a page show their content, and can still be edited
  - the own pages of figures still open, and Rebuild replaces them
  - the forms save an instance, a scene, a modal and every kind of figure as they were
  - a package exported by it can be imported

### Deactivating and deleting the plugin
{: .no_toc }

`lifecycle/deactivate-uninstall.spec.ts`

- deactivating asks what to do with the data, and remembers the answer
- deleting the plugin keeps the data if that was the answer
- deleting the plugin deletes its data if that was the answer, and nothing else
- a new site can install, use and delete the plugin again

## Address and set-up of the site
{: #setup }

**Always**, as a computer. **At night:** also with the oldest and newest PHP and WordPress. Folder: `setup/`.

### A site in a subfolder
{: .no_toc }

`setup/subfolder.spec.ts`. On a site such as `example.org/graphicdata`. Every request outside the folder is a failure, so a script that guesses the address of the site is noticed (B108).

- the front page and the menu lead to pages in the folder
- every kind of modal opens in a scene, with its figures
- links to a modal and a figure open them, also with the wrong scene or tab
- a copied figure link has the folder
- the blocks draw scenes, modals, figures and instances
- the block editor shows previews, and its links lead to new content
- the forms of instances and scenes save, and a scene has its previews
- the form of a modal has its lists, the drawing of its scene and its previews
- the form of a figure draws its data, and its own page shows it
- the filters of lists and Figure Reports find content
- the container file for Google Tag Manager can be downloaded from Settings
- Content Transfer moves a map between a site with a folder and one without

### Settings that Graphic Data doesn't work with
{: .no_toc }

`setup/notices.spec.ts`. Also that other sites don't get these notices.

- "Plain" permalinks give administrators a notice that leads to the setting
- a WordPress network gives administrators a notice, and other sites do not
- administrators are asked to update the plugin or the theme if it is older than the other (B112)

## The tests themselves
{: #inventory }

Make sure that nothing is left out. **Always. At night:** also with the oldest and newest PHP and WordPress. Folder: `inventory/`.

### Everything has a test
{: .no_toc }

`inventory/inventory.spec.ts`. Fails if the plugin gets a new field, setting, request, block, figure type or admin page that isn't on the list of what is tested. The [README of the tests](https://github.com/ioos/sanctuarywatch_graphicdata/blob/main/tests/e2e/README.md#new-features) says what to do then.

- everything the plugin offers has a test, or a plan for one
- the coverage map names specs that exist
- the Playground blueprints run hooks and functions that exist

### Slow and skipped tests
{: .no_toc }

`inventory/run-notes.spec.ts`. The notes on them at the bottom of each run.

- a skipped test is fine if it is on the list for that device
- a test on the list that is not skipped is mentioned
- a slow file is fine up to its limit
- the files on the lists exist

### This page
{: .no_toc }

`inventory/test-page.spec.ts`. Compares this page with the tests.

- every test is on the page of the documentation, and none that is gone
- the comparison with that page finds what is missing and what is gone

## Running a test yourself

Install what the tests need as the [README of the tests](https://github.com/ioos/sanctuarywatch_graphicdata/blob/main/tests/e2e/README.md) says. Then, from `tests/e2e/`:

| To run | Command |
|:--|:--|
| One file | `npx playwright test specs/frontend/modals.spec.ts` |
| One test, by its name | `npx playwright test -g "Escape closes a modal"` |
| One kind of device | `npx playwright test specs/frontend --project=phone` |
| What your change does to the screens | `npm run test:pictures` |
| As at night, with all tutorial content | `GD_FULL=1 npx playwright test specs/crawl` |
| Updates from older versions, also those of the night | `npm run test:updates` |
| With a MySQL server, also the tests of a site with thousands of posts | `npm run test:mysql` |
| As at night, with other versions | `GD_PHP=7.4 npx playwright test specs/forms/scene.spec.ts` |
| As at night, in Safari's engine or Firefox | `npm run test:webkit` or `npm run test:firefox` |

**When you add, rename or remove a test,** change this page too. Otherwise the Tests workflow turns red, and names what is missing here or gone. The numbers of tests aren't checked.

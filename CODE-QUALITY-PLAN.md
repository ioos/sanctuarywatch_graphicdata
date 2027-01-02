# Plan: fix all code quality errors

Written on 1 January 2027, just before the release of version 1.13.0. **Nothing in it has been started.**

It starts when all of these are done:

- the end-to-end tests, with "Pictures", have passed three times in a row on GitHub
- version 1.13.0 is released (**done on 1 January 2027**), so that this cleanup can't delay it or add risk
- the seven pieces of work under [Before the quality plan](#before-the-quality-plan) are merged, which themselves wait for the three green runs

How the checks work, and how to run them: [github-actions.md](docs/developers/github-actions.md), "Code Quality".

## Principles

**Decided on 1 January 2027:**

1. **Every error is corrected.** Done means zero errors in all five tools. Then the *baselines*, the lists of known errors, are deleted, and GitHub fails on any error.
2. **The rules aren't adjusted.** Rules that are switched off or relaxed today are switched on too, and so is TypeScript's strict mode. Errors aren't silenced with a comment either.
3. **The only exception is a contradiction:** two rules that can't both be met. That has to be shown with a small example first, and is then listed under [Exceptions](#exceptions).
4. **It is done in stages, with full tests after every stage.** The next one only starts when everything is green.

## Overview

| Tool | Errors now | Of these, red on GitHub | In a baseline | Hidden by today's settings |
|:--|--:|--:|--:|--:|
| TypeScript | 3,315 | 38 | 720 | 2,557 |
| PHPStan | 1,080 | 34 | 1,013 | 33 |
| PHPCS | 508 | | 21 | 487 |
| ESLint | 5,980 | | 5,587 | 393 |
| Stylelint | 508 | | 508 | |
| **Together** | **11,391** | **72** | **7,849** | **3,470** |

PHPStan shows one more error on GitHub, which is about its baseline and goes away with it. That baseline also lists over 100 errors that no longer exist.

Besides, 137 comments in the code each allow an exception: 123 for PHPCS, 11 for ESLint, 2 for Stylelint and 1 for TypeScript.

## How every stage works

1. Write a failing test first for everything that is a real bug.
2. Make the change. One stage is one commit, or a few if that is easier to check, with a GitHub issue for each group.
3. Rebuild the blocks and the figure page if their scripts changed: `npm run build:insert-figure`, `build:insert-scene`, `build:insert-modal` and `build:figure-page`, in `plugins/graphic_data_plugin`.
4. Run the affected tests and `npm run test:pictures` on the Mac. Pictures stay the same, except where a change is meant to show.
5. Push. GitHub runs **all tests of the day, "Pictures" and the five code checks**, about 30 minutes.
6. Shorten the baseline of that tool, and check that it only got shorter.

After the last stage of a group, also start the **nightly run by hand**, about an hour: other versions of PHP and WordPress, Safari's engine and Firefox.

**Work on a branch, with a pull request for each group.** Pull requests into `main` run the same tests, and `main` stays free for an urgent release. Merge with a merge commit, not by squashing, so that single stages can still be found and undone.

## Before the quality plan

Seven pieces of work come first. They improve the tests, or add something for users, and correct no code quality errors, so they aren't stages. Most of them touch scripts that the stages change too, and **their tests then protect those stages**.

| | What | Why before the stages | Size |
|:--|:--|:--|:--|
| 1 | [Tests for chart settings](#1-tests-for-chart-settings) | Stages B3, B6, B7 and E6 change this code, and no test ran it. Done | Small |
| 2 | [Messages when something doesn't load](#2-messages-when-something-doesnt-load) | Stages B3 to B6, B10 and E8 change the code that handles these failures. Done | Small to medium |
| 3 | [Graphic Data in a subfolder](#3-graphic-data-in-a-subfolder) | Touches 21 of the same scripts. Done | Medium |
| 4 | [Real updates, and content of older versions](#4-real-updates-and-content-of-older-versions) | Stages B6, F1 and group G can break sites that update, and no test would notice. Done | Medium |
| 5 | [Tests with MySQL](#5-tests-with-mysql) | Stages C1, E2 to E4 and F2 change code with database queries | Medium, and not certain yet |
| 6 | [Two editors, canceling an import, other browsers and large text](#6-two-editors-canceling-an-import-other-browsers-and-large-text) | One bug that loses people's work. And stages B, E8 to E10 and F2 change the forms and Content Transfer | Small to medium |
| 7 | [Remove 17 duplicate tests](#7-remove-17-duplicate-tests) | Less to maintain while the stages change the code | Small |

They are done in this order, each with its own branch, GitHub issue and pull request. Group A starts when all seven are merged and everything is green, the nightly run included. The only exception is number 5: if MySQL turns out to be hard, go on with numbers 6 and 7, and finish number 5 beside groups A and B, which hardly touch PHP.

### 1. Tests for chart settings

**The tests are written (1 January 2027):** 24, in `tests/e2e/specs/figures/chart-settings.spec.ts`. They compare the saved figure with values worked out by hand, and one looks at the chart as a visitor. They cover what no test did: for bar charts the evaluation period, event markers, percentile lines and the calculated mean; for line charts "Connect Missing Data Gaps", and the mean and standard deviation from a column.

**They showed eight bugs, all corrected on 1 January 2027:**

| | Setting | With | Result |
|:--|:--|:--|:--|
| B95 | Standard deviation from a column (line) | a missing value in that column | Too small: 2, 2, `NA`, 2 gives 1.5 and not 2 |
| B96 | Mean from a column (line and bar) | a missing value in that column | No line |
| B97 | Percentile lines (line) | a missing value in the data | A wrong height, or no line |
| B98 | Percentile lines and calculated mean (bar) | a missing value in the data | Too low: it counts as 0 |
| B99 | Percentile lines (line and bar) | dates on the x axis | No line |
| B100 | Mean and percentile lines (bar) | names on the x axis | No line. The preview shows extra bars, "NaN" and "Invalid Date". With months and "Automatic", visitors see extra names too |
| B101 | Event marker at a height (bar) | no x axis column | The chart can't be drawn. Save doesn't say so, and visitors keep seeing the old one |
| B102 | Evaluation period, and event marker on a date (bar) | years as numbers, as with "Automatic" | Only in the legend, not in the chart |

**What was done:**

1. The calculations are in `plotly-utility.js`, once for both kinds of chart, with unit tests for missing values, dates and names (`tests/chart-lines`).
2. A ninth bug turned up, B103: bars with "Stack Categories by Series" weren't drawn if a series had a mean, percentile lines or error bars.
3. ESLint reports 209 errors fewer, as the copies are gone. Write its baseline again with the next stage that changes it.

**Left for [number 2](#2-messages-when-something-doesnt-load), and done there:** if a chart can't be drawn for another reason, Save now says so. Visitors keep seeing the old one.

Figures keep the lines they were saved with. So a correction reaches an existing figure only when it is saved again, or when an administrator redraws all charts in Content Transfer. That option is new, and the changelog says to use it.

### 2. Messages when something doesn't load

**Done on 1 January 2027,** with 19 tests in `tests/e2e/specs/frontend/load-errors.spec.ts` and `tests/e2e/specs/figures/load-errors.spec.ts`. The message is in `includes/figures/js/load-error.js`, which everything below uses, except the blocks for scenes and modals and a figure's own page, which had a message of their own. The text below is the plan as it was.

Tried on 1 January 2027, by blocking one request at a time:

| What doesn't load | What visitors saw |
|:--|:--|
| The drawing of a scene | The title and the text. No picture, an empty list, **no message** |
| The data of a modal | An empty window, sometimes without a title, **no message** |
| The figures of a modal | The text of the modal, **no message** |
| Plotly, for a chart | The title and caption, with an empty space between them, **no message** |
| The file of an image | The browser's sign for a broken image |
| A table or map: its data or its library | "The table could not be loaded.", "The map could not be loaded." |
| The blocks for scenes and modals | A message, and a button to try again |
| The block for figures | "Failed to render figure 180." |

**The work:**

1. **Scenes and modals get a message and a "Try again" button,** as their blocks have. In a modal it is inside the window, which can still be closed.
2. **Charts and images get a message in the place of the figure,** as tables and maps have. The other figures of the modal stay usable.
3. **The block for figures** gets the same wording, without the number, which means nothing to visitors.
4. Screen readers announce each message (`role="alert"`).
5. **Tests:** one for each row above, both for an error from the server and for a lost connection, and one for each "Try again" that then works. Also one for a chart's own page, which already has a message in its code, but wasn't tried.

After this, rebuild the blocks and the figure page.

**Done besides:** Save in the figure form says so if a chart can't be drawn, which was left over from number 1. And the blocks for scenes and modals no longer show visitors technical texts.

### 3. Graphic Data in a subfolder

**Done on 1 January 2027,** as B108, with 14 tests in `tests/e2e/specs/setup/` and four unit tests in `tests/site-urls`. The addresses come from `includes/figures/js/site-urls.js`, and `includes/site-address.php` puts them in the page and shows the notices. New scripts must use them: see [Addresses of requests and files](docs/developers/interactive-figures.md#addresses).

**Found besides, and corrected too:** "Copy Figure Link" gave an address without the folder. And on a site where WordPress is in a folder but its pages aren't, the tiles of instances led to the folder of WordPress. The file for Google Tag Manager on the Settings page couldn't be downloaded; its two IDs were also swapped (B109), and IDs that weren't saved yet were left out (B110). Both are corrected. The issues are [717](https://github.com/ioos/sanctuarywatch_graphicdata/issues/717), [718](https://github.com/ioos/sanctuarywatch_graphicdata/issues/718) and [719](https://github.com/ioos/sanctuarywatch_graphicdata/issues/719).

What follows is the plan as it was. Graphic Data didn't work on a site in a subfolder, such as `example.org/graphicdata`.

#### What went wrong

WordPress knows its own address, but many scripts guess it: the top of the domain, followed by `/wp-json/` or `/wp-content/`. Tried on 1 January 2027, on a test site in a subfolder:

| What | In a subfolder |
|:--|:--|
| Scenes | They open, but their modals are empty. There is no message |
| Edit form of a modal | The drawing of the scene is missing |
| Links to a figure | Once the modals work, these lead out of the site, to a page that doesn't exist: `handleHashNavigation()` in `scene-shared.js` expects the name of the instance right after the domain |
| "About" in the menu | Leads to the top of the domain: `template-parts/navbar.php` and `parts/navbar-dropdown.php` in the theme |
| Previews of scenes and modals | A stylesheet is missing |

With the requests of the scripts corrected, charts, tables, maps, short links to modals and the four blocks worked, and the edit forms could be saved.

#### The change

1. **WordPress tells the scripts its addresses** (`home_url()`, `rest_url()` and `content_url()`), in a small block of data on public pages, admin pages and in the block editor. The previews and blocks that draw in a frame of their own need a copy of it.
2. **One new script reads them,** and makes the address of a request or a file. Without the block of data, it uses the top of the domain, as now. Import it by its relative path, as the figure modules are.
3. **About 45 places in 21 scripts use it:**
   - `includes/`: `scene-shared.js`, `modal-render.js`, `figure-render.js`, `file-upload.js`, `plotly-bar.js`, `plotly-timeseries-line.js`, `plotly-utility.js`, `tabulator-table.js` and `leaflet-map.js`
   - `admin/js/`: `admin-figure.js`, `admin-modal.js`, `admin-figure-columns.js`, `admin-modal-columns.js`, `admin-export-figures.js` and `admin-preview-buttons.js`
   - `blocks/`: `edit.js` of all four blocks, `inline-scene.js` and `inline-modal.js`
4. **PHP:** the two "About" links, and two places that look up the file of a picture by its address: the check of the tile image in `class-validation.php`, and `get_modal_array()` in `class-utility.php`. Those two were found by reading the code, and may only go wrong on some servers.
5. **Rebuild** the blocks and the figure page.

For a site at the top of its domain, every address stays exactly the same. Tables and maps save the address of their data: check that it has the folder in it, and that Content Transfer still corrects it between a site with a folder and one without.

#### Notices for administrators

- **"Plain" permalinks aren't supported.** Scenes and short links don't open with them. The notice links to Settings → Permalinks.
- **WordPress networks (multisite) aren't supported.** The files of a figure are stored by its number only (`wp-content/data/figure_<ID>/`), so two sites of a network can overwrite each other's files. Found by reading the code, not tried. Supporting networks would be a change of its own.

#### Tests and documentation

- **A new test file, on every push, of about ten tests** on a site in a subfolder: a scene, a modal with each kind of figure, links to a modal and a figure, the menu, the blocks, the edit forms with their previews, and a figure's own page. WordPress Playground can run such a site (`site-url`), but also answers outside the folder, so **a request outside it has to fail the test**. Then a new script can't bring the problem back.
- **At night,** the tests of scenes, modals and figures in a subfolder too. Many of them open addresses such as `/about/`, which the test rig then has to put in the folder.
- A test for each notice, which also checks that normal sites don't get one.
- The installation guide gets these requirements. `playwright-tests.md` and the documents in `tests/e2e` get the new tests and their numbers.

### 4. Real updates, and content of older versions

**The tests are written (1 January 2027):** 23, in `tests/e2e/specs/updates/`; two run on every push, the others at night. The trial showed that WordPress does install updates inside Playground.

**They showed that the links and uploaded zip files work, that a damaged file does no harm, and that older content survives an update.** They also found three bugs, and correcting the first showed a fourth. All were corrected on 1 January 2027:

| | What | When |
|:--|:--|:--|
| B111 | Automatic updates never ran, although WordPress offers them | Always |
| B112 | Scenes stay empty until the other one is updated too. A notice says so now | Only the plugin or only the theme is updated, from a version before 1.13.0 |
| B113 | Odd year labels below bar charts in modals, such as 2888 and 2906 | Years are plain numbers. Found on the way; not about updates |
| B114 | The switch for automatic updates didn't show | The site has the latest release |

**For the release notes:** update the plugin and the theme together, under Dashboard → Updates. And the first update to a version with B111 corrected has to be started by hand, as each site uses the updater it has.

What follows is the plan as it was.

**No test ever installs an update.** Today's tests only check that one is offered, with the right files. The plugin and theme of the test site *are* the folders you work in, so an update would overwrite them. **No test opens content that an older version saved** either: all content of the test site is made by the version being tested.

Real sites have both. And the stages change what older content relies on: names in scripts, comparisons of saved values (B6), file names (F1), IDs and classes (group G), and the plugin's main file (G8), where a mistake would switch the plugin off at every update.

**First a trial.** It hasn't been tried whether WordPress can install an update inside Playground. For this, the test site gets **copies** of the plugin and theme in its own temporary folder. The tests check that first, and stop if the folder is the real one.

**Two older versions:** the latest release, and 1.9.0 (November 2026), from before the server made the figures' own pages. Their files come from the tags in the repository, so nothing is downloaded. GitHub's checkout has to fetch those tags too; note that the one of 1.12.0 is called `v.1.12.0`. Each older version makes its own tutorial content, and the result is kept in the cache, because it never changes.

**Tests of the update:**

- In each way WordPress offers: the link on "Plugins", an uploaded zip, and automatically. The zip is made from the working tree, as for a release, and the answer of GitHub is imitated, as in today's tests.
- Afterwards, the plugin is active and listed once, in the same folder, with the new version. Settings and content are as they were, and a scene opens.
- The theme in the same way. Also **only the plugin, or only the theme**: they are updated separately, so for a while a site has a new one with an old one.
- A damaged file leaves the older version working.

**Tests of older content, after the update:**

- Scenes, modals, each kind of figure, and the blocks open and work.
- A figure, a modal and a scene are opened in their forms and saved without a change: nothing is lost, and the chart is the same.
- The figures' own pages that the older version made still open, and "Rebuild" in Content Transfer replaces them.
- A package exported by the older version can be imported.

**When:** everything at night. On every push, only the older content of 1.9.0: a scene with its modal and a chart, and one figure that is saved again.

What fails is a bug. If an older site can't be corrected by an update alone, the release notes have to say what its owner has to do.

### 5. Tests with MySQL

**Built on 1 January 2027.** Playground can use a MySQL server, so the ordinary PHP server wasn't needed. `GD_DB=mysql` switches the test sites to MySQL, `npm run test:mysql` runs everything with it on your own computer, and the nightly run has a new job, "Playwright, MySQL".

**All tests passed on MySQL the first time,** so none of our queries fails there. The test for a large site, `tests/e2e/specs/database/large-site.spec.ts`, found that nine of ten pages read no more than they need. **The tenth, a scene, showed two bugs. Both are corrected:**

| | What | When |
|:--|:--|:--|
| B115 | A scene can show a field of another scene, such as its tagline | More than 100 modals and figures, and a field that was first saved after them |
| B116 | Opening a scene gets slower with everything else on the site: 4,872 queries instead of 158 | A lot of content, and the same icons in many scenes |
| B117, found while correcting B116 | An icon whose name ends with a number doesn't open its modal, and is missing from the list of contents | Always |

They were in the theme's `single-scene.php` and `script.js`, and the plugin's `get_modal_array()`. On the large site, a scene now takes 27 queries and reads 11,425 rows, instead of 4,872 and 267,523.

What follows is the plan as it was.

**All tests use SQLite,** because WordPress Playground does, while real sites use MySQL or MariaDB. A plugin in between translates WordPress's queries. So a query of our own that only fails in MySQL, or is slow with a lot of content, isn't noticed.

SQLite stays for every push: it needs no server, and each test file gets a fresh site by copying one file. MySQL is added at night.

1. **First a trial on the Mac,** with the MySQL that comes with Local but a server and data folder of its own, never the databases of your sites. It has to show that Playground can use a MySQL server: it has a setting to leave out SQLite (`skip-sqlite-setup`), but **this hasn't been tried**. If it can't, the nightly job uses an ordinary PHP server instead, which takes more work.
2. **A switch in the test rig,** such as `GD_DB=mysql`. The test site is exported once. Each test file then gets a database of its own, with the address of the site replaced.
3. **One more job in the nightly run,** with a MySQL server beside it. It runs the tests that depend on our own queries: installing and removing the plugin, the tutorial content, the lists and their filters, search, the scene pages, figures, and Content Transfer with undo.
4. **One test for large sites,** in that job: with thousands of posts, it checks how many rows the queries of the scene page, the lists and search read. It doesn't measure time, which differs too much on GitHub.

A test that fails only with MySQL is a bug of the plugin or of the rig, and is never put on the list of skipped tests without a reason. The documents of the tests and [github-actions.md](docs/developers/github-actions.md) get the new job, and how to run it on your own computer.

### 6. Two editors, canceling an import, other browsers and large text

Four small, unrelated parts. Each can be a pull request of its own.

#### Two people editing the same item

WordPress lets one person edit at a time. A second person is told, and can take over. Tried on 1 January 2027, with a modal:

- **The first person's work is lost, although WordPress says it is saved.** They read: "… has taken over and is currently editing. Your latest changes were saved as a revision." That copy had the title they entered, but the tagline of the second person: the browser only sends WordPress's own fields for it, and nearly everything of ours is in other fields. Scenes, figures, instances and "About" are probably the same.
- **The last save wins.** The warning takes a few seconds. A save of the first person that still arrives replaces what the second one saved, without a word.

**The work:**

1. The copy also gets our fields. If that can't be done reliably, the message has to say what isn't saved.
2. A save is refused when someone else has taken over, with a message that names them. The form keeps what was entered, as it does for other refused saves (`class-refused-save.php`).
3. **About four tests:** the second person is told; taking over keeps the first person's fields in the copy; a late save is refused and keeps the form; and a person who takes over can save as usual. With each type of content where the forms differ.

#### Canceling an import

"Cancel" on the Content Transfer page appears after the check, before anything is imported. It deletes the uploaded file and resets the form. The code looks right, but no test uses it. If deleting fails, nobody is told, and the file stays until someone starts another import at least a day later.

**Three tests:** canceling leaves no job and no files behind; a new import works right after it; and an import that is interrupted, by closing the page, can be undone from the list of imports.

#### The admin area in Safari and Firefox

At night, only the public pages are tested in these browsers. The forms, previews and Content Transfer are only tested in Chrome's engine. Nothing is known to be wrong, and nothing was tried. Fields for dates and colors, uploads and the button "Copy settings for bulk import" are the likeliest to differ.

**About ten tests, at night in both browsers:** open and save the form of each type, build a bar and a line chart, upload a file, use a preview, copy the settings, and import a package. Use tests that exist, where possible, rather than copies of them.

#### Text at 200%

The accessibility rules (WCAG) ask that pages stay usable with text at 200%. Tried on the front page, a scene and a modal: **nothing was cut off, and no page scrolled sideways**. With larger text only, and not the zoom of the browser, the list beside a scene and the buttons "More Info" and "Media" hardly grow.

**One test,** so that it stays this way: these three pages with the browser's zoom at 200%, without anything cut off or a page that scrolls sideways.

### 7. Remove 17 duplicate tests

These are among the oldest tests. Newer ones check the same, mostly more strictly. Some of the old ones wait for a fixed time, which the rules of the test rig no longer allow. Removing them saves little time: the gain is less to maintain while the stages change the code.

| File in `tests/e2e/specs` | Tests | Covered by | Keep |
|:--|--:|:--|:--|
| `frontend/scene-rendering` | 4, the whole file | `frontend/site` (front page), `frontend/scenes` ("every icon opens its modal"), `frontend/crawl` | Clicking an entry of a list with sections |
| `frontend/scene-hotspot-modal` | 1, the whole file | `frontend/scenes`, and the charts in `frontend/figures` | |
| `smoke/activation` | 5, the whole file | `crawl/admin` ("every screen in the admin menu loads"). The test rig itself stops if the setup of the site failed | |
| `admin-js/scene` | 5, the whole file | `forms/effects` and `forms/shared` | "List" hides the number of sections, and the color for icons without a modal only shows for the choice that needs it |
| `admin-js/modal` | 1, the whole file | `forms/modal` and `forms/effects` | The drawing changes when another scene is chosen |
| `quality/keyboard` | 1: "after a modal closes, the focus is back where it was" | "after closing a modal, the focus is back on what opened it" in `frontend/modals`, which also runs in Safari's engine and Firefox | |

1. **First add what is in "Keep"** to tests that exist, as extra steps and without fixed waits: the list with sections in `frontend/scenes`, the rest in `forms/effects`.
2. **Show that each of these steps works:** break what it checks for a moment, see it fail, and put it back.
3. **Then remove the 17 tests.** That is 27 fewer runs by day, because tests of public pages run on a computer, a phone and a tablet.
4. **Update what names them:** `playwright-tests.md` with its counts, the list in `fixtures/known-slow-and-skipped.ts`, and the README, HANDOFF and TEST-PLAN in `tests/e2e`.

This comes last, so that no test goes before the new ones of numbers 1 to 6 are there. If one of the 17 is the only test that notices an error before then, it stays.

## The stages

| Stage | What | Errors | Risk |
|:--|:--|--:|:--|
| **A** | **Code Quality turns green** | | |
| A1 | [TypeScript: the errors that affect users](#group-a-code-quality-turns-green) | 20 | Medium |
| A2 | TypeScript: the other red ones | 18 | Low |
| A3 | PHPStan: the red ones | 34 | Low |
| A4 | PHPCS: today's errors | 21 | Very low |
| **B** | **ESLint** | | |
| B1 | Layout, automatically | 4,405 | Very low |
| B2 | Automatic changes to the code | 433 | Low |
| B3 to B5 | [Names with underscores](#names-with-underscores-stages-b3-to-b5): charts, then modals and figures, then scenes | 432 | Medium |
| B6 | Loose comparisons (`==`) | 99 | **Highest** |
| B7 | Variables with the same name as one outside | 74 | Medium |
| B8 | The rest, with `alert()` | 144 | Medium |
| B9 | Rules that only warn today: unused variables, and one about React | 52 | Low |
| B10 | `console` messages | 100 | Medium |
| B11 | Functions without a comment | 241 | Very low |
| **C** | **PHPCS's relaxed rules** | | |
| C1 | Short arrays, automatically, and comments | 281 | Low |
| C2 | Variables of the four blocks | 166 | Low |
| **D** | **Stylelint, without the names** | | |
| D1 | Layout and notation | 192 | Very low |
| D2 | Order of rules, and duplicates | 52 | Medium |
| **E** | **Types** | | |
| E1 | PHPStan: what its settings ignore | 33 | Medium |
| E2 to E4 | PHPStan: Content Transfer, then the other admin files, then the forms, theme and blocks | 1,013 | Medium |
| E5 | TypeScript: switch on strict mode, and add ready-made types for the blocks | 89 | Low |
| E6 | TypeScript: charts | 555 | Medium |
| E7 | TypeScript: the other figures (maps, tables, images) | 514 | Medium |
| E8 | TypeScript: scenes and modals | 545 | **High** |
| E9 | TypeScript: forms and lists of the admin area | 720 | Medium |
| E10 | TypeScript: the rest of the admin area, with Content Transfer | 458 | Medium |
| E11 | TypeScript: blocks, the figure page and the theme | 396 | Medium |
| **F** | **Files and exceptions** | | |
| F1 | Names of PHP files, except the plugin's main file | 39 | Medium |
| F2 | Exceptions in PHP | (123) | **High** |
| F3 | Exceptions in scripts and CSS | (14) | Low |
| **G** | **[Names of IDs and classes](#group-g-names-of-ids-and-classes), in a release of their own** | | |
| G1 | Delete unused CSS | 19 | Medium |
| G2 | Names with `__` or `--` | 73 | Medium |
| G3 | Older names of the admin area, and the ID column | 22 | Medium |
| G4 | Older names of public pages | 16 | **High** |
| G5 to G7 | `entire_thing`, `myModal`, and `myTab` with `myTabContent`: each on its own | 134 | **High** |
| G8 | [Name of the plugin's main file](#the-plugins-main-file-stage-g8) | 1 | **High** |
| **H** | **Delete the baselines** and the bridge file of G8, and let GitHub fail on any error | | Low |

These are 42 stages. Groups A to F can go into normal releases, each after its nightly run.

## Group A: Code Quality turns green

### Errors that affect users (20)

These were found by reading the code. None has been reproduced yet, so each needs a failing test first.

| Errors | What goes wrong | Cause | Where |
|--:|:--|:--|:--|
| 2 | Google Analytics doesn't record clicks on links under "More Info" and "Media" in modals | The code uses `modalID`, which doesn't exist (it is called `modal_id` there). The error is caught and ignored, so neither tracker is ever set up | `includes/modals/js/modal-render.js`, lines 979 and 983 |
| 2 | In some browsers, mainly Safari, a scene may keep its full-screen size after leaving full screen | The code uses a `width` and `height` that don't exist | `includes/scenes/js/scene-render.js`, lines 1541 and 1542 |
| 16 | In the settings of bar and line charts, clicking a label does nothing, and screen readers can't name the field | `label.for` has no effect in JavaScript; it has to be `label.htmlFor`, with the ID of an existing field | `plotly-bar.js` and `plotly-timeseries-line.js` |

### The other red ones

**A2, TypeScript (18):**

- Remove `activateCaseLink()` in `scene-shared.js`, which nothing calls, and the second `tickmode` in the layout of bar charts.
- Remove two unused arguments in `plotly-bar.js`.
- Describe the other 14 types correctly, such as the module `@graphic-data/figure-html-build`, the settings of the Insert Scene block, and `window.plotlyBarParameterFields`.

**A3, PHPStan (34):**

- 17 missing descriptions of types, mostly of what an array holds.
- 11 values of unknown type that are used as text, a number or an array, mostly in `admin-tutorial-content.php`: check the type first.
- 6 calls of WordPress functions: settings sections without a callback, and the registration of scripts and styles.

**A4, PHPCS (21),** all in `admin-settings-page.php`:

- 7 are corrected by `vendor/bin/phpcbf`, 10 are functions without a comment, and 3 are shortened conditions (`?:`).
- 1 is about output that isn't escaped: the hint above a modal's tabs. It is safe today, as line 632 prepares it for CSS. But no comment to silence it: the styles go through `wp_add_inline_style()`, which meets the rule.

## Group B: ESLint

- **B1:** a commit of its own. Check that the code means the same before and after, and add the commit to `.git-blame-ignore-revs`, so that GitHub's "Blame" still shows who really wrote a line.
- **B6:** check each comparison. `'1'` and `1` are no longer equal with `===`, and WordPress often gives numbers as text. Where the type can differ, convert it first. Test with saved content of an older version too.
- **B8:** `alert()` is used 13 times, and becomes a message on the page. Users see that, so each needs a test, also with a keyboard and a screen reader. The 10 bit operations, which read colors, become ordinary calculations.
- **B9, B10 and B11** start with switching the rules on in `.eslintrc.json`.
- **B10:** 25 `console.log()` are deleted. The 65 `console.error()` and 10 `console.warn()` need more care: the end-to-end tests find hidden mistakes through them. A mistake that users should know of becomes a message on the page. Others use `reportError()`, which the browser records as an error, and the tests notice. Check that with a test before changing all.
- **B11:** write the comments by hand. The automatic fix only adds empty ones.

### Names with underscores (stages B3 to B5)

**Decided on 1 January 2027:** the rule stays as it is, without exceptions. All 77 names are renamed, such as `info_obj` to `infoObj`.

The rule only looks at the names of our own variables and functions. It accepts the fields of data that comes from WordPress. So the database, the PHP code and exported content don't change:

```js
let figure_published = info_obj.figure_published; // Before: two errors, for both of our own names.
let figurePublished = infoObj.figure_published; // After: the field keeps its name.
```

- **60 names** (360 errors) are only used in the scripts.
- **17 names** (72 errors) are also names in the PHP code, such as `modal_id`. In the scripts, they are mostly variables that hold a copy of a value.

Rename them in small groups, one script at a time, with the affected tests after each. TypeScript and ESLint report most places that are missed.

**These keep their names,** as something else relies on them:

- **Messages from the plugin to the theme:** `graphic-data:modalTabLoaded`, for example, sends `tab_label`, `modal_id` and `tab_id` to the theme's `googletags.js`. Write `modal_id: modalId`. Otherwise tracking stops if only the plugin or the theme is updated.
- **Settings of Plotly,** such as `error_y`: write `error_y: errorY`.
- **Fields of data,** also where a variable with the same name fills them, as in `{ figure_data }`.

**Check first:** `modal-render.js` still offers `renderModal` under its old name, `render_modal`, for older copies of the blocks. Remove that only if nothing uses it any more.

## Group C: PHPCS's relaxed rules

Each stage removes its exceptions from `phpcs.xml.dist`.

- **C1:** 258 short arrays (`[]` becomes `array()`) are corrected automatically. 18 files have no comment at the top, and 5 comments have no full stop.
- **C2:** the 166 variables in `render.php` of the four blocks get names that start with `graphic_data_`. They are local variables, but the tool can't know that.
- Also remove the text domain `your-plugin-textdomain`, which is left over from a template.

## Group D: Stylelint, without the names

- **D1:** empty lines, units after a zero, and 16 colors given by name.
- **D2:** 46 times, a more general rule comes after a more specific one, and 6 selectors or properties are there twice. Moving a rule can change how a page looks: compare the pictures after each group of moved rules, not only at the end.

## Group E: types

Most of these errors say that a value *may* have another type than expected, not that something is wrong. Correct them by checking the value, or by describing it correctly, never by claiming a type that isn't certain.

- **E1:** removes the three ignored patterns from `phpstan.neon.dist`.
  - **11 checks that never notice a failure:** `wp_insert_post()` returns 0 if it fails, unless it is asked for an error. So `is_wp_error()` after it is never true. Mostly in the tutorial and placeholder content.
  - **13 unknown properties,** nearly all in the updater, and **9 variables that may not exist,** nearly all on the Site Analytics page.
- **E2 to E4:** `class-transfer-importer.php` has the most.
- **E5 to E11:** see the next section.

### TypeScript's strict mode (stages E5 to E11)

**Decided on 1 January 2027.** It raises TypeScript's errors from 758 to 3,315, in 75 files. Mostly, it asks for two things:

- **Values that may be empty (about 840 more errors):** `document.querySelector()` finds nothing if the element isn't there. The code has to say what happens then.
- **Values without a described type (about 1,700 more):** mostly the arguments of functions. These are comments, and don't change what the code does.

**E5** sets `"strict": true` in `tsconfig.checkjs.json`, and in the plugin's `jsconfig.json`, so that editors show the same errors. The baseline is written again and grows once, by 2,557: **the only time a baseline may grow.** Ready-made descriptions of React (the package `@types/react`, only for development) should correct the 89 errors about the blocks' HTML. Look for such packages for Plotly, Leaflet and Tabulator too.

**E6 to E11** correct all errors of a file at once, those of today and those of strict mode, so that each file is changed and tested only once. Split a stage if it gets too large to check: `scene-render.js` alone has 370.

**What can go wrong:** a quick check such as `if ( ! element ) return;` satisfies TypeScript, but a real mistake then stays unnoticed, by us and by the tests. So decide each time:

- **It may be missing,** such as a scene without a tagline: check, and go on.
- **It has to be there:** report it with an error that names what is missing.
- **Never** only claim that it is there, with a comment about its type.

## Group F: files and exceptions

- **F1:** 38 classes are in files with another name, such as `admin-scene.php`, which becomes `class-graphic-data-scene.php`. This comes after group E, because a baseline goes by the name of the file. Also change the names in the tests, such as the list in `tests/e2e/fixtures/golden-site.ts`, and in the documentation. The theme already accepts both names of the plugin's main file from this stage on, as preparation for [G8](#the-plugins-main-file-stage-g8).
- **F2:** most of the 123 exceptions in PHP are about reading and writing files (29), checking that a form is genuine (27), slow searches in the database (22) and escaping output (13). Many concern security, so check each on its own, with the tests in `specs/access`. Split it if it gets too large.
  - **Start with the comments that silence nothing:** run PHPCS with `--ignore-annotations`, which shows what each one really hides. Delete those that hide nothing.
  - **Then the six for names that PHP gives.** Two silence nothing (`getAttribute()` in `class-utility.php`). For the other four, this was tried outside the project, and PHPCS and PHPStan accept it:
    - `childNodes`, twice in `class-utility.php`: `$xpath->query( '*[@id]', $icons_element )` gives the elements that have an ID. It found the same icons in the same order in 29 drawings. Also handle `false`, which `query()` can return.
    - `nodeType` in `class-utility.php`: delete it, as the same line also checks `instanceof DOMElement`.
    - `numFiles` in `class-transfer-tsv.php`: `count( $zip )`.
  - These decide which icons of a scene can be clicked, and whether a zip is a bulk import: run the tests of scenes, of the modal form and of Content Transfer first.
- **F3:** 14 in scripts and CSS. Two of them go away with B8 and G.

## Group G: names of IDs and classes

264 errors, 90 different names.

The rule stays as WordPress defines it, without exceptions. Names are in lowercase, with hyphens. So no name is allowed by a setting, a comment or the baseline.

| Group | Names | Errors | What happens |
|:--|--:|--:|:--|
| Older names, still in use | 31 | 170 | Renamed |
| Names with `__` or `--` | 41 | 73 | Renamed, with a single hyphen instead |
| Made by WordPress from the name of a column | 1 | 2 | The column in `class-admin.php` gets another name |
| No use found outside the CSS | 17 | 19 | The CSS is deleted, after a last check |

**What can go wrong**

- **A place that is missed often fails without an error:** a style is missing, or a button does nothing. `myModal`, for example, is in 6 scripts, in the theme's `single-scene.php`, in the CSS and in the tests. Search for the old name after every rename, also in `tests/`.
- **The plugin and theme are updated separately.** The theme makes `myModal`, and the plugin's scripts look for it. For a few versions, the plugin's scripts also have to look for the old names, so that modals still open with an older theme. A new theme with an older plugin can't be helped that way: the release notes have to say that both must be updated together.
- **Site owners may use the names in CSS or code of their own,** which an update can't change. The release notes have to list all old and new names. Check Sanctuary Watch before the release.
- **Someone who has hidden the ID column** in a list may have to hide it again.

Each stage needs the full test suite and the pictures. In G1, look in the saved content of a real site too, not only in the code. In G2, change one admin page or block at a time; none of the new names is in use yet.

New names start with `graphic-data-`, and have to be free: `graphic-data-page` and `graphic-data-modal-tabs`, for example, are already in use, while `graphic-data-modal` is free.

<details>
<summary>All 90 names</summary>

**Older names, still in use (31)**

- IDs: `myTab`, `entire_thing`, `myModal`, `myTabContent`, `above_entire_thing`, `toggleButton`, `fieldsContainer`
- Classes of public pages: `ViewSceneButton`, `instance_published_button`, `instance_draft_button`, `footer_component`, `coming_soon_italic`, `sceneTitle`, `figureTitle` (also in the admin area)
- Classes of the admin area: `modal_preview`, `support_card`, `support_text_size`, `previewSvg`, `thirdPreviewRow`, `figure_preview`, `imageRow`, `instanceButton`, `sceneHeader`, `modalHeader`, `figureCheckBox`, `radioFormat`, `graphGUI`, `fieldPadding`, `fieldBackgroundColor`, `tab_name_list`, `tab_warning_list`

**Names with `__` or `--` (41)**

- `graphic-data-content-transfer__`: `preview`, `tree`, `tree-group`, `tree-count`, `figure-filters`, `status`, `section`, `format`, `format-notice`, `history`, `role-notice`, `scope`, `instances`, `toggle-all`, `type`, `selected-count`, `actions`, `counts`, `rules`, `render`
- `graphic-data-site-checker__`: `table`, `table--issues`, `section`, `status`, `progress`, `report`, `notice`, `notice--info`, `notice--success`, `notice--warning`, `url-cell`
- `graphic-data-instance-tile__`: `button`, `button--soon`, `image`, `image-link`, `body`, `soon-label`
- `graphic-data-post-picker__`: `results`, `methods`, `filters`, `status`

**Made by WordPress (1):** `column-graphic_data_post_id`

**No use found (17):** `switchRow`, `accordionTitle`, `sceneTagline`, `previewSceneTOC`, `previewAccordionElements`, `modalSecondRow`, `modalThirdRow`, `grayFigureRow`, `grayFigureRowText`, `grayFigureRowIcon`, `grayFigureRowLinks`, `figureImage`, `captionRow`, `captionOptions`, `CopyTabLinkButton`, `copyTabLink`, `tileLabel`

</details>

### The plugin's main file (stage G8)

**Decided on 1 January 2027:** `graphic_data_plugin.php` becomes `graphic-data-plugin.php`, as the rule asks. The plugin's folder keeps its name, which the rule doesn't check.

**The danger:** WordPress remembers an active plugin by its folder and file name. If the old file is simply gone after an update, the plugin is off: scenes, modals and figures disappear from the site until someone activates it again.

**The way around it** (worked out from the code of WordPress 7.2 and the plugin, not tried yet):

1. The old file stays for a while as a small *bridge*. It has no plugin header, so that WordPress doesn't list two plugins. It replaces the old name with the new one in WordPress's list of active plugins, also in a network of sites, and then loads the new file. It has to do that right away, because the page "Plugins" switches off every plugin whose file has no header.
2. If automatic updates are switched on for the plugin, the bridge also changes the name there.
3. The theme accepts both names. It looks for the plugin in two places in `functions.php`: for its warning that the plugin is missing, and **to start its own updates**.
4. An *older* theme only knows the old name. With a new plugin, it would show that warning, and never be offered an update again. So the plugin starts the updates of the theme itself if the theme hasn't. The release notes ask to update both.

**Also to change:** `admin.php` (the updater), `class-deactivation-cleanup.php`, `render.php` of the Insert Scene and Insert Modal blocks, three test files and the test site's blueprint, the PHPStan settings, and `architecture.md`. The `blueprint.json` in the main folder installs an older release, and gets the new name only together with a release that has it.

**A trap:** `admin.php` also asks for a "Settings" link in the list of plugins, but with the name of the wrong file, so it never appears. The function for it, `add_settings_link()`, doesn't exist. Correcting only the name would therefore break the page "Plugins": write the function too, or remove both lines.

**Tests, written first.** They build on [the tests of real updates](#4-real-updates-and-content-of-older-versions):

- Update from the last release with the old name, in each way WordPress offers: the link on "Plugins", an uploaded zip, and automatically. Afterwards the plugin is active, is listed once, and a scene opens.
- The same with the older theme: the theme's update is still offered.
- Deactivating, activating again and deleting still work, with the question about the data.
- A new installation, and a network of sites.

**The bridge has the old name, so it is the one file that still breaks the rule.** It stays in the PHPCS baseline until group H, and goes when all known sites have a version with the new name. A site that updates later, directly from a version with the old name, has to activate the plugin once by hand: say so in the release notes.

## Exceptions

An exception needs an example that shows why two rules can't both be met.

**There are none so far.** Only the bridge file of [G8](#the-plugins-main-file-stage-g8) breaks a rule, and only for a while.

**Checked, and no contradiction:**

- **Descriptions of types:** PHPCS and PHPStan disagree about `@param WP_REST_Request<array<string, mixed>> $request` and about `list<string>`. Both accept `@param WP_REST_Request $request` followed by `@phpstan-param` with the full type, and `string[]`.
- **Names that PHP itself gives,** such as `$zip->numFiles`: PHP offers the same information in other ways. See F2.

## Not included

- **Code by others:** the Exopite framework, Bootstrap and minified files aren't checked, and stay as they are.

## Progress

- [x] Before, 1: tests for chart settings
- [x] Before, 1: the nine bugs they showed, B95 to B103
- [x] Before, 2: messages when something doesn't load, and the four bugs it showed, B104 to B107
- [x] Before, 3: subfolders (B108), and the two notices
- [ ] Before, 4: real updates, and content of older versions
- [ ] Before, 5: tests with MySQL
- [ ] Before, 6: two editors, canceling an import, other browsers and large text
- [ ] Before, 7: remove 17 duplicate tests
- [ ] A: Code Quality turns green
- [ ] B: ESLint
- [ ] C: PHPCS's relaxed rules
- [ ] D: Stylelint, without the names
- [ ] E: types
- [ ] F: files and exceptions
- [ ] G: names of IDs and classes
- [ ] H: baselines and bridge file deleted

At the end, update "Code Quality" in [github-actions.md](docs/developers/github-actions.md), [ESLINT-README.md](ESLINT-README.md), and section 5 of [HANDOFF.md](tests/e2e/HANDOFF.md).

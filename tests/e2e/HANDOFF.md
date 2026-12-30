# Handoff: where the end-to-end test rig stands

Written 24 December 2026, sections 1 and 2 updated 27 December, for a Claude session, perhaps on another computer, that has none of the earlier conversation. Read this first, then:

- [README.md](README.md): how to run the tests, and how the rig works
- [TEST-PLAN.md](TEST-PLAN.md): section 2.2 bugs, section 5 the catalogue of tests, section 7 phases
- [github-actions.md](../../docs/developers/github-actions.md): what GitHub runs, and when
- for figures, the diagram in `CLAUDE.md` in the repo root

**In short:** phases 0 to 4 are built. The runs on GitHub of 24 to 26 December (`dccb9952`) were red, for the causes in section 1. T1 to T8 are corrected since and proven there, by the nightly tests started by hand on 27 December (`f065608c`). Of those, 20 of 22 jobs passed; T9 and T10 were what failed, and are corrected since. What remains is four kinds of work, each with a section below. Ask the owner which to start with; the order here is the suggested one.

1. [Fixes the tests themselves need](#1-fixes-the-tests-need), for the nightly run on GitHub
2. [Parts that have never run on GitHub](#2-not-yet-proven-on-github)
3. [44 open bugs in the plugin and theme](#3-bugs-to-fix)
4. [Phase 5](#4-phase-5-comparing-pictures), comparing pictures, and [smaller things](#5-other-work-if-the-owner-wants-it)

## First, on another computer

1. In the repo root (`wp-content`), `git pull`. Then check that these exist: `tests/e2e/specs/quality/html.spec.ts`, `tests/e2e/fixtures/html-checker.ts`, `lint-baseline.js`, `eslint-baseline.json`, `stylelint-baseline.json`, `phpcs-baseline.json` and `docs/developers/github-actions.md`. If one is missing, the work of 24 December was not pushed completely: stop and tell the owner. Don't write it again.
2. In `tests/e2e`: `npm ci`, then `npm run install:browsers`. Node 24.18 and npm 11.16, or newer. The HTML test needs Java 11 or later, and downloads its own if there is none (that hasn't been tried).
3. `npm run typecheck`, then `npm run test:smoke`. The first run builds the test site, about 5 minutes. Each other pair of PHP and WordPress versions builds its own, once.
4. For the code checks, in the repo root: `npm ci` and `composer install`. For block builds: `npm ci` in `plugins/graphic_data_plugin`.

## State

| What | Result on 24 December |
|---|---|
| Whole suite, one go (phase 4 code) | 649 passed, 60 skipped, 1 failed, 64 minutes with 3 workers. The failure was the test server's, and is worked around |
| The push of phase 4 on GitHub (`1c452cb0`) | Passed, 49 minutes |
| HTML standards (`specs/quality/html.spec.ts`) | 7 passed, on each of the three pairs of PHP and WordPress |
| Touchscreen computer (`GD_TOUCH=1`) | 93 passed, 17 skipped |
| Current iPad (`GD_TOUCH=1 GD_BROWSER=webkit`) | 88 passed, 20 skipped, 2 failed. The cause is corrected and those files passed; not repeated as a whole |
| Safari's engine, three devices (`GD_BROWSER=webkit`) | Everything that failed in the first run passed after adapting the tests; not repeated as a whole |
| Figures and modals with the real internet (`GD_LIVE_NETWORK=1`) | 36 passed, 2 skipped |

"Passed" includes tests of known bugs, which are expected to fail. "Skipped" are tests that don't apply to that device. The whole suite wasn't run in one go after the HTML and touchscreen work; the files that changed were.

## 1. Fixes the tests need

**T1 to T4 are corrected** in the tests (27 December), and pass on GitHub too: the push and the night of 27 December (`0617a3f8`). On PHP 7.4, `access/roles` and `forms/scene`: 32 passed. On PHP 8.4 with the newest WordPress, `forms/shared`, `figures/create` and `frontend/crawl`: 30 passed. They were: another wording of a PHP warning (T1), broken drawings that crash the test server's PHP 7.4 (T2, left out on that version only), "Transition was skipped" of the newest WordPress (T3, allowed in `withPage()`), and a time limit (T4).

**T5 is corrected too** (27 December), was the only failure of the push, and passes on GitHub since. The four corrected tests pass on Linux, with three PHP workers as on GitHub; the rest of `figures/life` hasn't been run since. "Deleting it for good takes them away" said that the folder of a deleted figure was still there. It wasn't: the plugin deletes it. Checked by deleting figures on a copy of the test site and looking at the disk: 0 of 8 folders were left, while `file_exists()` said that 8 of 8 were with three PHP workers, and 7 of 8 with six. One worker had seen the folder before another deleted it. With the plugin's deletion switched off, the folder's list showed all 8, so a test that uses the list still finds a real mistake. Such checks now use `isListed()` in `fixtures/files.ts`, also in `access/roles`, `access/uploads` (these two could have passed though the file was deleted) and `lifecycle/deactivate-uninstall`.

**T6 is corrected too** (27 December), and passes on GitHub. It was `frontend/scene-block.spec.ts` on `phone`: the click on an icon timed out. Visitors don't have that problem. The theme scrolls smoothly, Playwright doesn't notice that the page around an iframe is still moving, and the test aimed at a small word in the drawing of a tile, so on a slow computer it missed again and again. With the processor slowed down six times (`Emulation.setCPUThrottlingRate`), 3 of 6 tests failed in Chromium; in Safari's engine it couldn't be repeated here. The tests now tap the whole tile, with smooth scrolling off (`reducedMotion`), also in `frontend/blocks.spec.ts`. **For a click in an iframe, do the same.** The search brought up a real bug, B68, which is fixed.

**T7 is corrected too** (27 December), and passes on GitHub. It was `quality/html.spec.ts`, "edit screens", on the newest WordPress: a new HTML problem, "File Size: <= 5M". It was B65, which is known, but the B of "5MB" was missing. The validator reads a page in blocks and cuts its quote off where one ends: after 1024 characters, then every 2048. In two figures the text fell on such a place. `fixtures/html-checker.ts` now completes the quote from the page, and has a test of its own.

**T8 is corrected too** (27 December), and passes on GitHub. It was `frontend/figures.spec.ts`, "a video and a code block fit in their modal", with the real internet: codepen.io answers 403 to GitHub's computers. Visitors aren't affected; on the owner's Mac the pen loads in Chromium and in Safari's engine. CodePen is now a blank page with `GD_LIVE_NETWORK=1` too, so no test notices if CodePen itself stops working.

**T9 is corrected** (27 December), not proven on GitHub yet: as it came by chance, it takes some nights. It was `frontend/modals.spec.ts`, "opening many modals in a row", on the current iPad: "Context is stopped", on 25 December and in the run by hand of 27 December. Safari's engine logs it when a page uses the Cache API while it is being closed, even if the page deals with the error. In the video's modal only YouTube's player uses it; the plugin and theme don't. Visitors don't notice it. Embedded YouTube videos are now a blank page in the tests (`fixtures/network.ts`); only the run with the real internet, in Chromium, loads the player. Checked by holding YouTube's own `cache.match()` back until the modal closed: the message came 8 of 8 times with the player, and never with the blank page. The message itself isn't allowed, so the tests still report it if our own code causes it. (The browser that crashed in `frontend/crawl.spec.ts` on the touchscreen computer, on 25 December, hasn't done so again.)

**T10 is corrected** (27 December), not proven on GitHub, as it was chance: a test site got port 10080, which browsers refuse to open (`ERR_UNSAFE_PORT`). `getFreePort()` now skips it. It is the only such port in its range.

**T11 is corrected** (29 December), not proven on GitHub yet. In the night of 28 December one job (PHP 8.3, part 3) stopped with "fetch failed" before its first test: a download for the test site failed. Such downloads are now tried again (`fixtures/downloads.ts`), and GitHub keeps WordPress for a week. That has to be done to `fetch` itself: Playground remembers failed requests, so building the site again doesn't help.

**T12 is corrected** (29 December), not proven on GitHub yet. `forms/effects.spec.ts` left a figure's edit screen while its preview was loading: "Failed to fetch". `settle()` used Playwright's `networkidle`, which comes only once per opened page, so after that it didn't wait at all. It now counts the requests of each page itself (`fixtures/loading.ts`). **To wait for what a click loads, use `settle()`, not `waitForLoadState('networkidle')`.** Some specs in `admin-js`, `access` and `frontend` still call that directly; look there first if one fails by chance.

**T13 is corrected** (29 December), not proven on GitHub, as it is chance. In the night of 29 December one test (PHP 7.4, part 2) failed while signing in: "read ECONNRESET". The test site closed connections that were unused for about six seconds, and Playwright used one just then. Any test could have it. The site now keeps them for an hour (`serve()` in `fixtures/golden-site.ts`). Checked on a test site, with 300 connections used again around that moment: 3 were dropped before, none after.

**T14 is corrected** (29 December), not proven on GitHub, as it is chance. `forms/effects.spec.ts` waited a minute for a post to be saved, on this Mac with PHP 7.4. WordPress ignores a click on Save while it saves a draft by itself, soon after a new title, and that draft began between the test's look at the button and its click. `clickSave()` in `fixtures/edit-form.ts` does both in one go. At 25 moments after a title, the old way lost 2 clicks and the new way none. **To click Save, use `clickSave()` or `EditForm.save()`.**

**T15 is corrected** (29 December), not proven on GitHub yet. `tools/site-analytics.spec.ts` found the notice "GitHub Rate Limit" beside its own (run 52610889214): the site really asked GitHub for updates, and GitHub refuses addresses that ask too often. Test sites now get a made-up answer with an old release (`gd-playground-overrides.php` in `blueprints/blueprint.test.json`). A test that needs another answer gives it with `answerRequests()`, as the updater's do.

**T16 is corrected** (29 December), not proven on GitHub, as it is chance. `frontend/modals.spec.ts`, "Back from a link to a modal", logged "Failed to fetch" (run 52637297121): the request for a picture's alt text, cut off because the test left the page. The message itself couldn't be repeated here, but the cut-off requests could. `settle()` wouldn't have helped: it forgot what was loading whenever the address changed, and closing a modal does that without leaving the page. With a slow server, 12 of 26 requests were cut off after the old `settle()`, and none of 20 after the new one (`fixtures/loading.ts`). **Before a test leaves a page or loads it again, call `settle()`;** `leave()` in `modals.spec.ts` does that and goes back.

**T17 is corrected** (29 December). It only happens on a computer with other servers, such as Local's, so never on GitHub: `forms/pages.spec.ts` failed while signing in, "Parse Error: Expected HTTP/". The test site had port 10024, which Local's MySQL already had on 127.0.0.1; macOS allows that. `getFreePort()` now checks that address too. Checked with four ports of Local: all were free to the old check, and taken to the new one.

**T18 is corrected** (29 December), and passes on GitHub since (`3196f6f5`). `tools/screens.spec.ts`, "the title of a page can be moved", failed in the push and the nightly run of 29 December (52669165026, 52669520875). WordPress's welcome guide opened over the block editor: `openEditor()` switched it off in the open editor, but when the server answers late, WordPress switches it on again. Repeated here with answers 800 ms late. `openEditor()` in `fixtures/page-with.ts` now saves that the guide was seen before it opens the editor; with answers 0.4 to 4 seconds late, the test passed five times out of five.

**Part 1 is split in two** (29 December). It took 70 of the 75 minutes allowed, that same night, on the newest WordPress. Content Transfer and the crawls are now part 1, and the rest is shared by parts 2 to 6. If a part comes near the limit again, look at "Slow and skipped tests" on the page of the run.

GitHub seems to list no more than ten failures of a job. The part with the scene form on PHP 7.4 had ten because of T2, so it may have had others.

To run one the way GitHub does: `GD_PHP=7.4 npx playwright test specs/forms/scene.spec.ts --project=desktop`, or `GD_PHP=8.4 GD_WP=latest ...`.

## 2. Not yet proven on GitHub

The job `nightly` has run on 25, 26 and 27 December, and once by hand on the 27th (Actions, Tests, Run workflow). In that last run everything in it passed but the current iPad: T9. The HTML test, with its Java, and the installation of the tutorial with `GD_FULL=1` ran too; of those, only T7 failed, also corrected since.

The changed **Code Quality** workflow ran there on 27 December (`79cb0a9a`): ESLint, Stylelint and PHPCS, which now fail on errors that aren't in their baselines (`lint-baseline.js`), passed. It doesn't start by itself unless the plugin or theme changes: Actions, Code Quality, Run workflow. Two of its jobs are red anyway, and were before: see section 5.

## 3. Bugs to fix

Open: **B17 to B31, B33, B34, B37 to B41, B43, B44, B47 to B49, and B51 to B67.** TEST-PLAN.md, section 2.2, describes each, with its cause and its test. The owner decides which, and in what order. A suggested order:

| Group | Bugs | Why |
|---|---|---|
| **Work that gets lost or changed when a save is refused** | B17, B18, B19, B24, B26 (also B25: a draft modal can't be saved again) | People lose what they entered. They share their cause, how refused values are kept, so look at them together |
| **No message, or a wrong one** | B58 first, then B30, B48, B40 and B44, B21, B31, B67 (on PHP 7.4) | B58 hides every green message in the whole admin area. B30 can't be seen as fixed before it is. B67 is a few characters |
| **What visitors notice** | B59 (pages get heavier with each modal), B38, B39, B47 (sharing and links of figures), B41, B43 | B38, B39 and B47 are small |
| **Tracking and search engines** | B34, B27, B57 | All small |
| **Accessibility** | B56, B62, B64, and the contrast listed in `KNOWN` in `specs/frontend/accessibility.spec.ts` | B56 is one line |
| **Figure Reports** | B51, B52, B53 | All in `admin-export-figures.js`: fix them together |
| **Smaller admin things** | B20, B22, B23, B28, B29, B33, B37, B49, B54, B55 | Mostly small |
| **HTML mistakes** | B60, B61, B63, B65, B66 | Browsers cope. Most of B65 is in the bundled Exopite framework |

For each bug:

1. Describe it to the owner in plain language: what someone sees, when, and the suggested fix. **Wait for "fix it".** Don't change plugin or theme code unasked.
2. Fix it, and remove its `test.fail(true, 'B..')` line or its `knownBug`. `form-suite.ts` serves five forms, so its lines count for all of them. `form-suite.ts` and `customizer.spec.ts` also accept a PHP message because of B22 and B33; take those out with the fix. Accessibility problems are in `KNOWN` in `specs/frontend/accessibility.spec.ts`, and HTML problems at the top of `specs/quality/html.spec.ts`, which says when one is solved.
3. **After a change to scripts of figures or scenes,** run `npm run build:insert-figure` and `npm run build:insert-scene` in `plugins/graphic_data_plugin`. Both blocks contain copies of them, and the built files belong in the same push.
4. Run the specs that cover it, and those of anything else the changed code affects. Run `npm run lint:js:new`, `lint:css:new` or `lint:php:new` in the repo root.
5. Mark it *Fixed* in section 2.2, and take it out of the lists in this file.

- **B34** (Analytics set up twice) is certain in the page's code. Whether visits are really counted twice can only be seen in Google Analytics, so don't claim that they are.
- **B59:** check each kind of figure by itself. Each has a cause of its own.
- **Content of the plugin's own types is never a WordPress draft.** Instances, scenes, modals, figures and About always have the post status `publish`; "draft" is the plugin's own Status field (`scene_published`, `modal_published`, `figure_published`, and `instance_status` with a capital: `Draft`). Never set another post status for them. This matters for B43.

## 4. Phase 5: comparing pictures

**Not started, and optional.** The other tests check that things are there and work. They would still pass if a colour changed, a font was missing or two elements overlapped. Phase 5 compares pictures of about ten screens with approved ones.

**When:** the advice to the owner was to wait until the nightly run is green (sections 1 and 2) and until bugs that change these screens are fixed, or the pictures have to be made again: B58, B49, B56, B60, B61, B62, B65 and the contrast. Start when the owner says so. It is worth most if the theme's styling will change, or WordPress, Bootstrap or Plotly will be updated.

**Proposed screens.** The owner hasn't chosen yet, so ask; the public ones alone are a good start.

| Screen | Devices |
|---|---|
| Front page | desktop, phone |
| A scene (tutorial scene 7) | desktop, phone |
| A modal with a chart, open | desktop, phone |
| A modal with a table, open | desktop, phone |
| About page | desktop, phone |
| Edit forms of a scene, a modal and a figure | desktop |
| List of instances | desktop |
| The theme's settings in the Customizer | desktop |

**How to build it:**

1. A new spec, `specs/visual/screens.spec.ts`, with Playwright's `toHaveScreenshot()`. Its row in the catalogue of TEST-PLAN.md is there already: QA-05.
2. **Approved pictures come from GitHub, never from a Mac.** Macs and Linux draw text differently. Skip the spec unless `process.platform === 'linux'`, and keep only the Linux pictures in the repo.
3. **Compare with one pair of versions only:** PHP 8.3 with WordPress 6.8, in Chromium. The admin area looks different in each WordPress version, so skip it in the other parts of the nightly run.
4. Freeze or hide what moves or changes: `animations: 'disabled'`, wait for `document.fonts.ready` and for Plotly to finish, stop the pulsing icons, and mask dates, post IDs, addresses with the port of the test site, and videos. Map tiles are blank already, and fonts and libraries come from `.cache/cdn`.
5. Begin with a small tolerance (`maxDiffPixelRatio` of about 0.01), and adjust it to what really varies.
6. A way to approve new pictures: a choice in "Run workflow" that runs with `--update-snapshots` and offers the pictures as a download. The owner looks at them and commits them. Don't let the workflow commit.
7. **Done when** the pictures match three times in a row on GitHub, a colour changed on purpose makes it fail with a clear picture of the difference, README.md says how to approve a new picture, and github-actions.md mentions it.

## 5. Other work, if the owner wants it

- **Playwright was updated** (29 December) from 1.59.1 to 1.66.1, which has Chrome 161 and version 27.2 of Safari's engine. `package.json` now names the exact version, so it only changes on purpose. `BROWSER_NOISE` in `fixtures/playground.ts` allows two new messages that aren't errors of the site. Chrome 159 and later log "Permissions policy violation: unload is not allowed in this document" for the text editor of WordPress 6.8 (TinyMCE); from any other script it still fails a test. And from the admin area of the newest WordPress to a public page, Chrome 161 logs "Transition was aborted because of invalid state. ViewTransition opt-in disabled": WordPress fades between its own admin pages, and the site doesn't. No test had to change for the new browsers. **For the next update:** `npm install --save-dev --save-exact @playwright/test@<version>`, `npm run install:browsers`, then the whole suite and the runs of the job `nightly` in `e2e.yml`.
- **Code Quality is red** in two jobs, and was before the tests existed. TypeScript finds 38 errors that aren't in its baseline (most in `plotly-bar.js` and `plotly-timeseries-line.js`), PHPStan 33 (most in `admin-settings-page.php`, `admin-tutorial-content.php` and `graphic_data_plugin.php`). Nobody has looked into the causes. The owner was offered this twice and hasn't taken it up, so don't press it.
- **Old code style errors:** 5,846 of ESLint, 511 of Stylelint and 37 of PHPCS are in the baselines. 4,637 of ESLint's are about layout, which `npm run lint:js:fix` can correct, but that touches nearly every script. Only in a change of its own, with the whole suite run after it.
- **Firefox was added** (29 December) to the nightly run: the public pages, on a computer. Passed twice as a whole on the owner's Mac, 97 passed and 21 skipped; not yet run on GitHub. No bugs of the site turned up. `FIREFOX_NOISE` in `fixtures/playground.ts` allows one message, about a font that was still loading when the visitor left the page. On that Mac, Firefox only started with a Library folder of its own ("Could not find profile folder"); `playwright.config.ts` gives it one in `.cache/`.
- **Not tested:** the admin area in Safari's engine and in Firefox, and phones and tablets in Firefox, which Playwright can't imitate.
- **[Pull request 571](https://github.com/ioos/sanctuarywatch_graphicdata/pull/571)** has security fixes for the workflows. It is from before they were rewritten, and changes files that don't exist any more. Its ideas may still be worth taking over; nobody has reviewed it.
- **`main` isn't protected,** so a red run doesn't stop a merge. That is a setting on GitHub, for the owner.

## Rules of the rig

- Import `test` and `expect` from `fixtures/playground`. Any JavaScript or PHP error fails a test, unless it is allowed by name.
- Each spec file has its own copy of the site, shared by its tests. Restore what you change.
- **After a failed test, and sometimes after an expected failure, Playwright starts a new worker: the file continues on a new site, and variables of the module start again.** Don't let a test depend on one before it, nor on a fresh site.
- **The plugin's folder is mounted from the working tree. Never delete or update the plugin in a test.**
- PHP runs in several workers that don't always notice files another one deleted: see `fixtures/forget-deleted-files.php`. **To check whether something is deleted, or still there, use `isListed()` of `fixtures/files.ts`, not `file_exists()` or `is_dir()`.** If PHP says "No such file or directory" for a file in a folder that is there, that is the test server, not the plugin.
- Find content with `tutorial(type, tutorial_id)`, never by title.
- Write a test for the correct behaviour. If the plugin is wrong, mark it `test.fail(true, 'B76: ...')`, add it to section 2.2, and tell the owner. The next number is **B76**.
- **Check why an expected failure fails:** `python3 scripts/known-bugs.py <json report>`. In the list reporter, `✘` also marks expected failures.
- For what depends on the window or a keyboard, ask `/phone|tablet/.test(testInfo.project.name)`; for what needs a mouse, `project.name === 'desktop'`. The device `touch` gets the tablet's version of a scene in a wide window.
- No fixed waits and no retries.
- **A test that is skipped on purpose has to be on the list in `fixtures/known-slow-and-skipped.ts`,** or the run on GitHub turns red. Slow files are there too, with the minutes they may take; those of the edit forms are estimates until a nightly run has shown the real ones (README.md, "Slow and skipped tests").
- The older Plotly map is left out on purpose: the owner doesn't want it tested, nor added to the tutorial.

Tutorial content, by `tutorial_id`:

| Type | Numbers |
|---|---|
| Instances | 3, 4, 5 (Example Instance 1 to 3) |
| Scenes | 6 Overview, 7 Default, 8 Table, 9 Space (instance 3); 10 Space Base (instance 4, sectioned list); 11 Space Dome (instance 5, accordion) |
| Modals | 12 to 14 (link to scenes); 16 to 22 and 200 to 203 (scene 7); 37 to 43 and 212 to 215 (scene 10); 44 to 50 and 216 to 219 (scene 11) |
| Pages, About | 100, 101, 102; 1000 |

## Working fast

```bash
sh scripts/run-specs.sh specs/forms/modal.spec.ts specs/forms/scene.spec.ts   # at once, each with its own log, then the failures in short
npx playwright test specs/forms/modal.spec.ts -g "no icon" --project=desktop  # one test
npm test -- specs/content-transfer/ specs/crawl/                              # one of the parts GitHub runs; the others are in e2e.yml
```

- Three or four spec files at once is what a laptop can take. More makes tests time out.
- Run single specs while writing, and everything once at the end.
- Run long commands in the background, and use absolute paths afterwards: the working folder can change.
- macOS has no `timeout` command. In zsh, quote patterns such as `'*.php'`.

## Working with the owner

- Explain things in plain language, without code names where possible. They read the results, and decide per bug.
- They commit and push themselves. Commit or push only if asked.
- Answer questions about time from measured progress, not a guess.
- Keep this file up to date: they switch between computers.

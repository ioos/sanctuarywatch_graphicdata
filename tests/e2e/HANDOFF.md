# Handoff: where the end-to-end test rig stands

Updated 31 December 2026, for a Claude session, perhaps on another computer, that has none of the earlier conversation. Read this first, then:

- [README.md](README.md): how to run the tests, how the rig works, and the rules for writing tests
- [TEST-PLAN.md](TEST-PLAN.md): section 2.2 bugs, section 5 the catalogue of tests, section 7 phases
- [github-actions.md](../../docs/developers/github-actions.md): what GitHub runs, and when
- [playwright-tests.md](../../docs/developers/playwright-tests.md): every test by name, for readers of the documentation

**In short:** phases 0 to 4 are built, every problem that was found in the tests is corrected, and no bug of the plugin or theme on the list is open. The whole nightly run passed on 29 December, and again on the 31st when it was started by hand. The planned one of the same day had one failure, a small bug of the plugin (B89). It is corrected in the push for issue 709. In that run no test failed, but it is red because a skipped test wasn't on the list, which is corrected too. Nothing has to be done; what is left is optional:

1. [Look at the run of the latest push](#state), and at [the next nightly run](#2-what-github-has-shown)
2. [Phase 5](#4-phase-5-comparing-pictures), comparing pictures
3. [Smaller things](#5-other-work-if-the-owner-wants-it)

## First, on another computer

1. In the repo root (`wp-content`), `git pull`.
2. In `tests/e2e`: `npm ci`, then `npm run install:browsers`. Node 24.18 and npm 11.16, or newer. The HTML test needs Java 11 or later, and downloads its own if there is none.
3. `npm run typecheck`, then `npm run test:smoke`. The first run builds the test site, about 5 minutes. Each other pair of PHP and WordPress versions builds its own, once. After a change to the tutorial content or to anything in `includes/figures/` of the plugin it is built again: run one short spec first (`specs/inventory`), then several at once.
4. For the code checks, in the repo root: `npm ci` and `composer install`. For block builds: `npm ci` in `plugins/graphic_data_plugin`.

`CLAUDE.md` and `.claude/`, with notes on how figures and Content Transfer work, are not in the repo: the owner keeps them on one computer.

## State

| What | Result |
|---|---|
| Size | 615 tests in 70 files; 905 by day, as those of the public site also run as a phone and a tablet |
| Nightly run by hand, night of 29 December (`2aa06ca3`, run 52702034488) | Everything passed, in all 24 Playwright jobs: three pairs of PHP and WordPress, Safari's engine, Firefox, the touchscreen computer, the current iPad, and the job that loads Plotly, map tiles and videos live from the internet instead of using saved copies |
| Nightly run of 30 December (`a346b3a1`, run 52788990733) | All 24 Playwright jobs passed. Red through the unit test of the carousel, corrected since |
| Push for issue 705 (`f279de9c`, run 52921387768) | One failure: a test still marked as a known bug (B22), though the bug was solved. Corrected in the next push |
| Push for issue 706 (`45256104`, run 52932521075) | Everything passed. Two files were slower than expected, `blocks/editor` (5.1 minutes) and `frontend/modals` (5.8): they had grown with new tests. For the modals, a comparison with the version before showed that the site itself didn't get slower. Both are on the list of slow files now |
| Issues 707 and 708 (`bf0671b3`): push (run 52950023815), and a nightly run by hand (run 52950044431) | Everything passed. The first nightly run with the changes of issues 698 to 708, and with T20 corrected |
| Nightly run of 31 December (`bf0671b3`, run 52999687086) | 23 of the 24 Playwright jobs passed. One failure, with PHP 8.4 and the newest WordPress but by chance: a chart whose modal closed before it was drawn logged an error (B89) |
| Push for issue [709](https://github.com/ioos/sanctuarywatch_graphicdata/issues/709) (`ed117075`, run 53079704243): B89 corrected, with three tests | No test failed, but the run is red: one of the new tests is skipped on phones and tablets, and wasn't on the list of skipped tests |
| After that push: the test is on the list, and two slow files may take longer | Not pushed yet when this was written. On the owner's Mac, no device or browser of the nightly run reports an unexpected skip in the changed files. Look at the run of this push first |

"Passed" includes tests of known bugs, if there are any, which are expected to fail. "Skipped" are tests that don't apply to that device.

## 1. Problems of the tests, all corrected

If a test fails by chance, look here first: it may be the same cause elsewhere. Those marked *chance* can't be proven by one good run; none of them came back in the nightly runs above, but T19 and T20 were corrected after the first two.

| # | What went wrong | What to do about it |
|---|---|---|
| T1 to T4 | On PHP 7.4 and the newest WordPress: another wording of a PHP warning, broken drawings that crash the test server's PHP 7.4, "Transition was skipped", and a time limit | Allowed or left out on those versions only |
| T5 | PHP said that a deleted folder was still there: one PHP worker doesn't notice what another deleted | Use `isListed()` in `fixtures/files.ts`, not `file_exists()` |
| T6 | A click in an iframe missed on a slow computer, as the page around it was still scrolling | Tap something large, with `reducedMotion` |
| T7 | The HTML validator cuts its quotes off, so a known mistake looked new | `fixtures/html-checker.ts` completes the quote |
| T8 | codepen.io refuses GitHub's computers | Nothing uses CodePen any more: since 31 December the tutorial's Code Block figure draws a planet with code of its own (issue 708). Don't use a CodePen in the tutorial or in a test |
| T9 *(chance)* | "Context is stopped" in Safari's engine: YouTube's player, when its page closes | Embedded YouTube is a blank page, except in the job that loads everything live from the internet (`GD_LIVE_NETWORK=1`). The message itself isn't allowed, so our own code would still be caught |
| T10, T17 | A test site got a port that browsers refuse, or that another program had | `getFreePort()` avoids both |
| T11 *(chance)* | A download for the test site failed | Tried again (`fixtures/downloads.ts`); GitHub keeps WordPress for a week |
| T12, T16 *(chance)* | "Failed to fetch": a test left the page while something was loading | **Call `settle()` before a test leaves or reloads a page,** and to wait for what a click loads. Not `waitForLoadState('networkidle')`, which comes once per page. Some specs in `admin-js`, `access` and `frontend` still use that: look there first |
| T13 *(chance)* | "read ECONNRESET": the test site closed unused connections | It keeps them for an hour (`fixtures/golden-site.ts`) |
| T14 *(chance)* | A click on Save did nothing while WordPress saved a draft by itself | **To click Save, use `clickSave()` or `EditForm.save()`** |
| T15 *(chance)* | "GitHub Rate Limit": test sites really asked GitHub for updates | They get a made-up answer. A test that needs another gives it with `answerRequests()` |
| T18 | WordPress's welcome guide opened over the block editor | Open it with `openEditor()` in `fixtures/page-with.ts` |
| T19 *(chance)* | A table was read before all its rows had arrived | **After a click that opens a page, `allInnerTexts()` and `count()` don't wait for its last rows:** call `waitForLoadState('domcontentloaded')` first |
| T20 *(chance)* | A modal was measured before its table had arrived, which takes longer when files are loaded live | **Call `settle()` before measuring a modal** or what is in it |

The next number is **T21**. More about each is in earlier versions of this file.

- **The admin pages of WordPress 7.2 load slower than those of 6.8:** 0.1 to 0.2 seconds more on the server for each page, and 70 to 90 more files for the browser, also on WordPress's own pages. PHP 8.4 makes little difference, and public pages hardly any. Files that open many admin pages therefore take 15 to 20% longer in those jobs. That made `access/roles` and `tools/figure-reports` slower than the list allowed on 31 December; both may take longer now. It isn't the plugin.
- **Time limits:** a part on GitHub may take 75 minutes. Content Transfer and the crawls are part 1, the rest is shared by parts 2 to 6. In the night of 29 December the longest took 37, and in that of the 31st 48. If one comes near the limit, look at "Slow and skipped tests" on the page of the run.
- GitHub seems to list no more than ten failures of a job, so there may be others.
- To run a spec the way GitHub does: `GD_PHP=7.4 npx playwright test specs/forms/scene.spec.ts --project=desktop`, or `GD_PHP=8.4 GD_WP=latest ...`.

## 2. What GitHub has shown

The suite runs on every push and pull request, and at night with more versions and browsers. The nightly run is planned for 8:17 UTC, but GitHub starts it hours later. To start it by hand: Actions, Tests, Run workflow.

- **Each push stops the run of the push before it.** Wait for a run to finish before pushing again, also for a small change to the plugin.
- **Not yet run at night:** the change of issue 709.
- **Code Quality** runs when the plugin or theme changes. ESLint and Stylelint pass; the jobs for TypeScript and PHPStan are red, and were before the tests existed: see section 5.

## 3. Bugs

Open: **none** (31 December). TEST-PLAN.md, section 2.2, describes all that were found, B1 to B89, with their causes and tests. All are fixed, and since issue 696 the fixes are also in the changelog of the plugin's `README.txt`, under "Next release".

Issue [692](https://github.com/ioos/sanctuarywatch_graphicdata/issues/692) (long modal titles are cut off on phones) is open. It is a choice of design that the owner has to make, not a bug on the list.

For a new bug:

1. Give it a test that is expected to fail, see it fail because of the bug, and an entry in section 2.2. Describe it to the owner in plain language: what someone sees, when, and the suggested fix. **Wait for "fix it".** Don't change plugin or theme code unasked.
2. Fix it, and remove its `test.fail(true, 'B..')` line or its `knownBug`. `form-suite.ts` serves five forms, so its lines count for all of them. The accessibility test has a list of known problems (`KNOWN`), which is empty; the HTML test has none.
3. **After a change to scripts of scenes, figures or modals,** run `npm run build:insert-figure`, `build:insert-scene`, `build:insert-modal` and `build:figure-page` in `plugins/graphic_data_plugin`. The blocks and the figures' own pages contain copies of them, and the built files belong in the same push.
4. Run the specs that cover it, and those of anything else the changed code affects. **Run them again after the last change to the code:** a fix can solve another known bug, whose test then fails with "Expected to fail, but passed" (B22, issue 705). Run `npm run test:unit` (it takes seconds), and `npm run lint:js:new`, `lint:css:new` or `lint:php:new` in the repo root.
5. Mark it *Fixed* in section 2.2. A test that is added, renamed or removed has to be changed in `docs/developers/playwright-tests.md` too, with the numbers there and in section 2 of TEST-PLAN.md. `specs/inventory` checks the names.
6. Offer the owner a GitHub issue for it. They close it with their commit ("closes #...").

- **B34** (Analytics set up twice) is fixed in the page's code. Whether visits were really counted twice can only be seen in Google Analytics, so don't claim that they were.
- **Content of the plugin's own types is never a WordPress draft.** Instances, scenes, modals, figures and About always have the post status `publish`; "draft" is the plugin's own Status field (`scene_published`, `modal_published`, `figure_published`, and `instance_status` with a capital: `Draft`). Never set another post status for them.
- **The plugin and theme belong together.** With the theme of issue 707 and an older plugin, scenes, modals and figures don't load: the old plugin still asks for the module of the Plotly map, which the theme no longer registers. And since issue 706 the plugin leaves the Menus panel out of the Customizer, so a new theme with an old plugin shows it.
- **Figures with a type that no longer exists,** such as the Plotly map, ask for another type in their edit form. A test in `figures/life` checks that.
- **The repo is public.** A weakness in security goes to the owner in the conversation first, not in these files or an issue, until its fix is released.

## 4. Phase 5: comparing pictures

**Not started, and optional.** The other tests check that things are there and work. They would still pass if a colour changed, a font was missing or two elements overlapped. Phase 5 compares pictures of about ten screens with approved ones.

**When:** the owner was advised to wait until the nightly run was green and the bugs that change these screens were fixed. Both are done. Start when the owner says so. It is worth most if the theme's styling will change, or WordPress, Bootstrap or Plotly will be updated.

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

- **Code Quality is red** in two jobs, and was before the tests existed. TypeScript finds 38 errors that aren't in its baseline (most in `plotly-bar.js` and `plotly-timeseries-line.js`), PHPStan about 35 (most in `admin-settings-page.php`, `admin-tutorial-content.php` and `graphic_data_plugin.php`). Nobody has looked into the causes. The owner was offered this twice and hasn't taken it up, so don't press it. New code shouldn't add to them. **PHPStan's messages about `wp_register_script_module` contain the list of modules:** if that list gets longer or shorter, an old message looks new. Correct its entry in `phpstan-baseline.neon`.
- **Old code style errors:** 5,587 of ESLint, 508 of Stylelint and 21 of PHPCS are still found, all in the baselines. Most of ESLint's are about layout, which `npm run lint:js:fix` can correct, but that touches nearly every script. Only in a change of its own, with the whole suite run after it.
- **The next update of Playwright.** It is at 1.66.1, with Chrome 161 and version 27.2 of Safari's engine, and `package.json` names the exact version, so it only changes on purpose: `npm install --save-dev --save-exact @playwright/test@<version>`, `npm run install:browsers`, then the whole suite and the runs of the job `nightly` in `e2e.yml`. `BROWSER_NOISE` and `FIREFOX_NOISE` in `fixtures/playground.ts` allow messages of browsers that aren't errors of the site, with the reasons.
- **Not tested:** the admin area in Safari's engine and in Firefox, and phones and tablets in Firefox, which Playwright can't imitate.
- **`main` isn't protected,** so a red run doesn't stop a merge. That is a setting on GitHub, for the owner.

## Rules of the rig

- Import `test` and `expect` from `fixtures/playground`. Any JavaScript or PHP error fails a test, unless it is allowed by name.
- Each spec file has its own copy of the site, shared by its tests. Restore what you change; a test that can't, such as the deletion of the plugin's data, comes after those that need the site.
- **After a failed test, and sometimes after an expected failure, Playwright starts a new worker: the file continues on a new site, and variables of the module start again.** Don't let a test depend on one before it, nor on a fresh site.
- **The plugin's folder is mounted from the working tree. Never delete or update the plugin in a test.**
- PHP runs in several workers that don't always notice files another one deleted: see `fixtures/forget-deleted-files.php`. **To check whether something is deleted, or still there, use `isListed()` of `fixtures/files.ts`, not `file_exists()` or `is_dir()`.** If PHP says "No such file or directory" for a file in a folder that is there, that is the test server, not the plugin.
- Find content with `tutorial(type, tutorial_id)`, never by title.
- Write a test for the correct behaviour. If the plugin is wrong, mark it `test.fail(true, 'B90: ...')`, add it to section 2.2, and tell the owner. The next number is **B90**.
- **Check why an expected failure fails:** `python3 scripts/known-bugs.py <json report>`. In the list reporter, `✘` also marks expected failures.
- For what depends on the window or a keyboard, ask `/phone|tablet/.test(testInfo.project.name)`; for what needs a mouse, `project.name === 'desktop'`. The device `touch` gets the tablet's version of a scene in a wide window.
- No fixed waits and no retries. If something goes wrong only after a minute, let the time pass on the page's own clock: `page.clock.install()`, then `page.clock.runFor()`, as in `fixtures/close-early.ts`.
- **A test that is skipped on purpose has to be on the list in `fixtures/known-slow-and-skipped.ts`,** or the run on GitHub turns red. Your own run says so at the end, but not with `--reporter=line` or another reporter: that leaves the notes out. Slow files are there too, with the minutes they may take; those of the edit forms, except `forms/effects` and `forms/figure`, are estimates, which no nightly run of 31 December exceeded (README.md, "Slow and skipped tests").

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

- Three or four spec files at once is what a laptop can take. More makes tests time out. Don't edit the plugin, the theme or the tests while they run.
- Run single specs while writing, and everything once at the end.
- Run long commands in the background, and use absolute paths afterwards: the working folder can change.
- macOS has no `timeout` command. In zsh, quote patterns such as `'*.php'`.

## Working with the owner

- Explain things in plain language, without code names where possible. They read the results, and decide per bug.
- They commit and push themselves. Commit or push only if asked. Create GitHub issues only if asked, too.
- Answer questions about time from measured progress, not a guess.
- Keep this file up to date: they switch between computers.

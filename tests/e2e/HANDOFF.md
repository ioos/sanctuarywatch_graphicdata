# Handoff: where the end-to-end test rig stands

Updated 1 January 2027, for a Claude session, perhaps on another computer, that has none of the earlier conversation. Read this first, then:

- [README.md](README.md): how to run the tests, how the rig works, and the rules for writing tests
- [TEST-PLAN.md](TEST-PLAN.md): section 2.2 bugs, section 5 the catalogue of tests, section 7 phases
- [github-actions.md](../../docs/developers/github-actions.md): what GitHub runs, and when
- [playwright-tests.md](../../docs/developers/playwright-tests.md): every test by name, for readers of the documentation

**In short:** phases 0 to 4 are built, and phase 5, pictures of how the screens look, was built on 31 December. All its 61 pictures are approved, and have matched three times in a row on GitHub: it is done. The owner waits for three runs in a row in which everything passes. The nightly run of 1 January had one failure, T23 in "Pictures", so the count started again. One passed after that, but those since are red, because three pictures waited for approval; the nightly run of `5cf0831b` also had T24, corrected since. The three were approved on 2 January, so the count starts anew with the first run after they are pushed. To do, in this order:

1. See three runs in a row pass. None counts yet: the first that can is the one after the push of the approved pictures (number 2).
2. Push the three pictures that were approved on 2 January, from run 53270227630: the screen Content Transfer, which got the option to redraw all charts (issue [715](https://github.com/ioos/sanctuarywatch_graphicdata/issues/715)), and a figure's own page on a phone and the four blocks in the block editor, whose bar chart has round years below it now (issue [722](https://github.com/ioos/sanctuarywatch_graphicdata/issues/722)). Until then "Pictures" is red. B95 to B107 (issues [714](https://github.com/ioos/sanctuarywatch_graphicdata/issues/714) and [716](https://github.com/ioos/sanctuarywatch_graphicdata/issues/716)) are pushed. B108, Graphic Data in a subfolder (issue [717](https://github.com/ioos/sanctuarywatch_graphicdata/issues/717)), and B109 and B110, the container file for Google Tag Manager (issues [718](https://github.com/ioos/sanctuarywatch_graphicdata/issues/718) and [719](https://github.com/ioos/sanctuarywatch_graphicdata/issues/719)), are pushed too. The new job of the nightly run, "Playwright, subfolder", passed the first time.
3. Then go on with `CODE-QUALITY-PLAN.md`, in the repo's main folder. Numbers 1 to 5 "Before the quality plan" are done: tests for chart settings, messages when something doesn't load, Graphic Data in a subfolder, tests of real updates and older content (`specs/updates/`), and tests with MySQL (`GD_DB=mysql`; the new job "Playwright, MySQL" passed the first time, in 37 minutes). The tests of updates found B111 to B113, corrected and pushed since (issues [720](https://github.com/ioos/sanctuarywatch_graphicdata/issues/720), [721](https://github.com/ioos/sanctuarywatch_graphicdata/issues/721) and [722](https://github.com/ioos/sanctuarywatch_graphicdata/issues/722)), and B114 while fixing them (issue [723](https://github.com/ioos/sanctuarywatch_graphicdata/issues/723)). The tests with MySQL found B115 and B116, and fixing those B117: corrected and pushed (`eee74de2`, issues [724](https://github.com/ioos/sanctuarywatch_graphicdata/issues/724), [725](https://github.com/ioos/sanctuarywatch_graphicdata/issues/725) and [726](https://github.com/ioos/sanctuarywatch_graphicdata/issues/726))
4. [Smaller things](#5-other-work-if-the-owner-wants-it), all optional

## First, on another computer

1. In the repo root (`wp-content`), `git pull`.
2. In `tests/e2e`: `npm ci`, then `npm run install:browsers`. Node 24.18 and npm 11.16, or newer. The HTML test needs Java 11 or later, and downloads its own if there is none.
3. `npm run typecheck`, then `npm run test:smoke`. The first run builds the test site, about 5 minutes. Each other pair of PHP and WordPress versions builds its own, once. After a change to the tutorial content or to anything in `includes/figures/` of the plugin it is built again: run one short spec first (`specs/inventory`), then several at once.
4. For the code checks, in the repo root: `npm ci` and `composer install`. For block builds: `npm ci` in `plugins/graphic_data_plugin`.

How figures and Content Transfer work, step by step: [docs/developers/interactive-figures.md](../../docs/developers/interactive-figures.md) and [docs/developers/content-transfer.md](../../docs/developers/content-transfer.md).

## State

| What | Result |
|---|---|
| Size | 725 tests in 79 files, 31 of them only at night (21 in `specs/updates/night/`, 10 in `specs/database/`, which need MySQL); 1,010 by day, as those of the public site also run as a phone and a tablet. Besides, 62 in `pictures/`, in a job of their own |
| Nightly run by hand, night of 29 December (`2aa06ca3`, run 52702034488) | Everything passed, in all 24 Playwright jobs: three pairs of PHP and WordPress, Safari's engine, Firefox, the touchscreen computer, the current iPad, and the job that loads Plotly, map tiles and videos live from the internet instead of using saved copies |
| Nightly run of 30 December (`a346b3a1`, run 52788990733) | All 24 Playwright jobs passed. Red through the unit test of the carousel, corrected since |
| Push for issue 705 (`f279de9c`, run 52921387768) | One failure: a test still marked as a known bug (B22), though the bug was solved. Corrected in the next push |
| Push for issue 706 (`45256104`, run 52932521075) | Everything passed. Two files were slower than expected, `blocks/editor` (5.1 minutes) and `frontend/modals` (5.8): they had grown with new tests. For the modals, a comparison with the version before showed that the site itself didn't get slower. Both are on the list of slow files now |
| Issues 707 and 708 (`bf0671b3`): push (run 52950023815), and a nightly run by hand (run 52950044431) | Everything passed. The first nightly run with the changes of issues 698 to 708, and with T20 corrected |
| Nightly run of 31 December (`bf0671b3`, run 52999687086) | 23 of the 24 Playwright jobs passed. One failure, with PHP 8.4 and the newest WordPress but by chance: a chart whose modal closed before it was drawn logged an error (B89) |
| Push for issue [709](https://github.com/ioos/sanctuarywatch_graphicdata/issues/709) (`ed117075`, run 53079704243): B89 corrected, with three tests | No test failed, but the run is red: one of the new tests is skipped on phones and tablets, and wasn't on the list of skipped tests |
| Next push (`a15f8ba9`, run 53085699070): that test is on the list, and two slow files may take longer | Everything passed |
| Nightly run by hand of the same version (run 53085712455) | 23 of the 24 Playwright jobs passed, among them all with other versions of PHP and WordPress. One failure, in Firefox: T21, corrected since |
| Push for issue [710](https://github.com/ioos/sanctuarywatch_graphicdata/issues/710) (`d748492e`, run 53101216862): phase 5, T21 and B90 corrected, and a section in the documentation on running everything on one's own computer | Everything passed, except "Pictures", as no picture was approved yet: that was the only reason in all 61 |
| Push for issue [711](https://github.com/ioos/sanctuarywatch_graphicdata/issues/711), version 1.13.0 (`a1056f89`, run 53111875785): B91, B92 and some typing errors corrected, the picture of Site Analytics corrected, GitHub's first pictures approved | Everything passed, except "Pictures": 24 pictures were outdated through the corrections and Site Analytics had none, as expected |
| Push of these 25 approved pictures (`e19b3fee`, run 53115156332), and a nightly run by hand (run 53115162600) | Everything passed, for the first time with "Pictures" |
| Another nightly run by hand of the same version (run 53121225916) | 26 of the 27 jobs passed, among them "Pictures". One failure, in Firefox: T22, corrected since |
| Push for issue [712](https://github.com/ioos/sanctuarywatch_graphicdata/issues/712) (`83905660`, run 53128106171): B93 and T22 corrected | Everything passed |
| Nightly run of 1 January (`90bbd0ea`, run 53168087155), which GitHub started at 16:45 UTC | 26 of the 27 jobs passed, among them Firefox with T21 and T22. One failure, in "Pictures": T23, corrected since |
| Push for issue [713](https://github.com/ioos/sanctuarywatch_graphicdata/issues/713) (`a6dc5f0b`, run 53189612850): B94 and T23 corrected | Everything passed |
| Push of the documentation (`2d98c9e9`, run 53215761327), with issues 714 to 716: B95 to B107 corrected | Everything passed, except "Pictures": the screen Content Transfer has a new option, as expected |
| Push for issues [717](https://github.com/ioos/sanctuarywatch_graphicdata/issues/717) to [719](https://github.com/ioos/sanctuarywatch_graphicdata/issues/719) (`5cf0831b`, run 53240186440): B108 to B110 corrected | Everything passed, except "Pictures", as expected |
| Nightly run by hand of 1 January (`5cf0831b`, run 53240296279) | "Pictures" as expected, and T24: one test, with the newest WordPress, as a computer, a phone and a tablet. All others passed, among them the new "Playwright, subfolder" |
| Push for issues [720](https://github.com/ioos/sanctuarywatch_graphicdata/issues/720) to [723](https://github.com/ioos/sanctuarywatch_graphicdata/issues/723) (`0c65e611`, run 53255912188) and the nightly run by hand of the same commit (run 53255933700): B111 to B114 and T24 corrected | Everything passed in both, except the three pictures that wait for approval. The tests in `specs/updates/` passed the first time they ran on GitHub, with every version of PHP and WordPress |
| Push for issues [724](https://github.com/ioos/sanctuarywatch_graphicdata/issues/724) to [726](https://github.com/ioos/sanctuarywatch_graphicdata/issues/726) (`eee74de2`, run 53270227630) and the nightly run by hand of the same commit (run 53270243467): B115 to B117 corrected, tests with MySQL | Everything passed in both, among them the new "Playwright, MySQL", except the same three pictures. They were approved after these runs |

"Passed" includes tests of known bugs, if there are any, which are expected to fail. "Skipped" are tests that don't apply to that device.

## 1. Problems of the tests

If a test fails by chance, look here first: it may be the same cause elsewhere. Those marked *chance* can't be proven by one good run; none of them came back in the nightly runs above, but T19 and T20 were corrected after the first two. All are corrected, except T26, which was seen once.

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
| T21 *(chance)* | In Firefox: "Error fetching or parsing the SVG" in `frontend/blocks.spec.ts`, "the Insert Instance block is a tile that leads to the instance". The test opened the instance and left it at once, while the drawing of its scene was still loading. The same cause as T12 and T16 | `settle()` before it goes on. **`toHaveURL()` only tells that the address has changed,** not that the page has loaded |
| T22 *(chance)* | In Firefox: "Plotly came" in `frontend/modals.spec.ts`, "charts that wait for Plotly stop quietly when their modal closes". The test looked once whether Plotly was there, after `settle()`, which gives up after 8 seconds. On a slow computer that was too early | It waits for Plotly itself, up to a minute. **`settle()` doesn't promise that something has arrived:** wait for that with `expect.poll()` or `toBeVisible()` |
| T23 | "Pictures" failed for the empty forms and the refused form in every run after 12:00 UTC. They show the time they were opened, and `picture()` made it "10:00", but kept "AM" or "PM" | It is always "AM" now, as in the approved pictures. **What a picture shows must not depend on when it is taken,** nor on the day |
| T24 | With the newest WordPress: "the Insert Modal block gives a message … a lost connection" in `frontend/load-errors.spec.ts` stops at the message "Could not get a valid response from the server". The site does what it should: WordPress 7.2 words the error of a lost connection differently, and the test only accepts the older wording | The new wording is in `allowConsoleErrors()` at the top of that file. **Messages of WordPress change with its versions** |
| T25 *(chance)* | After an update that was really installed, a page got "Failed opening required '/wordpress/.maintenance'". The cause of T5: one PHP worker didn't notice that WordPress had deleted the file with which it closes the site | `noticeTheEndOfUpdates()` in `fixtures/golden-site.ts` has WordPress look in the list of the folder, in the copies for `specs/updates/` only |
| T26 *(chance, cause not known)* | In `quality/keyboard`, the focus left the modal once, on the Mac on 2 January: Tab went from the second tab button to the page itself, and not to the content of the tab, 0.1 seconds after the modal had opened | It passed 52 times after that, also under load. If it comes back, look at what the page does at that moment: a visitor who uses the keyboard could notice it too, so it may be a bug of the plugin |

The next number is **T27**. More about each is in earlier versions of this file.

- **The admin pages of WordPress 7.2 load slower than those of 6.8:** 0.1 to 0.2 seconds more on the server for each page, and 70 to 90 more files for the browser, also on WordPress's own pages. PHP 8.4 makes little difference, and public pages hardly any. Files that open many admin pages therefore take 15 to 20% longer in those jobs. That made `access/roles` and `tools/figure-reports` slower than the list allowed on 31 December; both may take longer now. It isn't the plugin.
- **Time limits:** a part on GitHub may take 75 minutes. Content Transfer and the crawls are part 1, the rest is shared by parts 2 to 6. In the night of 29 December the longest took 37, and in that of the 31st 48. If one comes near the limit, look at "Slow and skipped tests" on the page of the run.
- GitHub seems to list no more than ten failures of a job, so there may be others.
- To run a spec the way GitHub does: `GD_PHP=7.4 npx playwright test specs/forms/scene.spec.ts --project=desktop`, or `GD_PHP=8.4 GD_WP=latest ...`.

## 2. What GitHub has shown

The suite runs on every push and pull request, and at night with more versions and browsers. The nightly run is planned for 8:17 UTC, but GitHub starts it hours later. To start it by hand: Actions, Tests, Run workflow.

- **Each push stops the run of the push before it.** Wait for a run to finish before pushing again, also for a small change to the plugin.
- **Code Quality** runs when the plugin or theme changes. ESLint and Stylelint pass; the jobs for TypeScript and PHPStan are red, and were before the tests existed: see section 5.

## 3. Bugs

**None is open.** TEST-PLAN.md, section 2.2, describes all that were found, B1 to B120, with their causes and tests. Since issue 696 the fixes are also in the changelog of the plugin's `README.txt`. Version 1.13.0 has those up to B92. B93 to B120 are under "Next release" (B118 to B120, in the Site Checker: issues [727](https://github.com/ioos/sanctuarywatch_graphicdata/issues/727) to [729](https://github.com/ioos/sanctuarywatch_graphicdata/issues/729), not pushed yet), where the next fixes go too.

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

## 4. Phase 5: how the screens look

**Built on 31 December, and done on 1 January:** all pictures matched in three runs in a row on GitHub (53115156332, 53115162600 and 53121225916). It compares 61 pictures of 50 screens, 39 of them in the admin area, which the owner asked for. README.md, "Pictures", has how it works and how to approve pictures; [playwright-tests.md](../../docs/developers/playwright-tests.md#pictures) has the list of screens.

The owner's coworkers run tests on their own computers, which draw text differently. That is why pictures are never compared between computers: GitHub has approved ones of its own, and `npm run test:pictures` draws both `main` and the working tree on the same computer.

**What was shown on the owner's Mac:** the same screens gave the same pictures three times, also with a test site that was built anew. In a copy of the plugin and theme with small mistakes, the right screens failed: a footer a few pixels lower, a button in a slightly different blue, and text editors in light gray instead of white, which once was a real bug (issue 685).

**If a picture fails although nothing changed,** find out what moves in it. Don't raise the limits. New pictures: copy `new-pictures` over `pictures/approved/`. Downloading them needs the owner's permission.

**Good to know:**

- The pictures take up about 16 MB, and each one that is approved later adds to the history of the repo. So approve only what really changed.
- Playwright's option `updateSnapshots` is left out of `pictures.config.ts` on purpose. With `'missing'`, a screen without an approved picture would pass, and with `'none'` there would be no new picture to approve.
- An update of Playwright, or of the fonts on GitHub's computers, can change all pictures at once.
- To try a change without touching the plugin: put a changed copy of `plugins/` and `themes/` in a folder, and run `GD_PICTURES=after GD_SOURCE=<folder> npx playwright test --config=pictures.config.ts` after `npm run test:pictures`, which leaves its pictures of `main` in `.cache/pictures/before`.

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
- **The plugin's folder is mounted from the working tree. Never delete or update the plugin in a test,** except in `specs/updates/`, whose sites have their own copies (README.md, "Writing new tests").
- PHP runs in several workers that don't always notice files another one deleted: see `fixtures/forget-deleted-files.php`. **To check whether something is deleted, or still there, use `isListed()` of `fixtures/files.ts`, not `file_exists()` or `is_dir()`.** If PHP says "No such file or directory" for a file in a folder that is there, that is the test server, not the plugin.
- Find content with `tutorial(type, tutorial_id)`, never by title.
- Write a test for the correct behaviour. If the plugin is wrong, mark it `test.fail(true, 'B121: ...')`, add it to section 2.2, and tell the owner. The next number is **B121**.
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
npm run test:pictures                                                         # what a change does to the looks of the screens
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

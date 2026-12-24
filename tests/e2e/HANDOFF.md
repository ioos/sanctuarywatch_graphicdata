# Handoff: finishing the end-to-end test rig

Written 23 December 2026 for a Claude session on another computer that has none of the earlier conversation. Delete this file when phase 4 is done.

Read these first, in this order:

1. This file.
2. [README.md](README.md): how to run the tests, how the rig works, the fixtures.
3. [TEST-PLAN.md](TEST-PLAN.md): section 2.2 (bugs), section 5 (the catalogue of tests, by ID) and section 7 (phases).
4. `CLAUDE.md` in the repo root: the diagram of how interactive figures work. Phase 3 depends on it.

## The task

The owner asked for a dramatic improvement of the Playwright and WordPress Playground rig for the Graphic Data plugin (`plugins/graphic_data_plugin`) and theme (`themes/graphic_data_theme`): everything tested, front end and back end, on desktop and mobile. The work is split into phases 0 to 5 in TEST-PLAN.md.

| Phase | State |
|---|---|
| 0. Trustworthy rig | Done |
| 1. Broad safety net | Done, except three rows that moved to phase 4 |
| 2. Forms | Done, except two rows that moved to phase 3 |
| 3. Figures | Done |
| **4. Everything else** | **Not started. This is next** |
| 5. Visual comparison | Optional; to be decided with the owner after phase 3 |

Bugs B1 to B15 are fixed. B16 to B34 were found in phase 2 and B35 onwards in phase 3. **Of these, B16, B32, B35, B36, B42, B45 and B46 are fixed; the others are not.**

Last full run, 23 December at 20:11, with 3 workers: **549 passed, 46 skipped, 0 failed, 50 minutes.** The skipped tests don't apply to the device they were skipped on. "Passed" includes the tests of known bugs, which are expected to fail; each was checked to fail for the bug it names. After that run, the owner had B42, B45 and B46 fixed; the fix of B42 also fixed B35. Then every test that uses the changed code was run (figures, blocks, Content Transfer, uploads): **153 passed, 0 failed, 25 minutes.** Then B16 was fixed, and B36 with it, and every form, figure, access and admin test was run: **277 passed, 0 failed, 31 minutes** (22:38). On 24 December B32 was fixed, and the public site (on all three devices), blocks and smoke tests were run: **281 passed, 46 skipped, 0 failed, 14 minutes.** GitHub runs everything after a push.

One thing to watch: in `specs/forms/figure.spec.ts`, the tests right after "a draft" sometimes logged that `move_uploaded_file()` finds no folder `data/figure_150`, for about 20 seconds. It happened in two long runs, in none of five repeats, and not in the last run, after B16 was fixed. Saving a draft deletes the figure's HTML files, and nothing in the plugin deletes the folder at that point, while PHP says in the same request that the folder is there. That points to the test server rather than the plugin, but it isn't proven. The test of double quotes is a normal test now, so if this comes back, it can fail that test.

## Before you start on the other computer

1. Check that the work of phase 3 arrived. In the repo root (`wp-content`), `git pull`, then check that `tests/e2e/specs/figures/` has three spec files and `tests/e2e/fixtures/figure-form.ts` exists. If not, it was never pushed from the first computer: stop and tell the owner. Don't write it again.
2. In `tests/e2e`: `npm ci`, then `npm run install:browsers`. Node 22.13 or newer.
3. `npm run typecheck`, which should print no errors.
4. `npm run test:smoke`. The first run builds the test site, about 5 minutes, and downloads the CDN files; both are kept in `.cache/`, which git ignores.
5. Look at the last run of the **Tests** workflow on GitHub (`gh run list --workflow Tests`). The push with phase 2 passed in 32 minutes. The one with phase 3 has a third more tests, so check that all five parts pass and that none comes near the limit of 75 minutes.

## What phase 2 added

| File | What it is |
|---|---|
| `fixtures/edit-form.ts` | `EditForm`: opens, fills in, saves and reads an edit screen. Also `storedFields`, `keepPost`, `restorePost`, `trickyText`, `richText`, `failUnreachableLinks` |
| `fixtures/form-suite.ts` | `formSuite({...})`: makes the tests every form shares from a description of the form (`states`, `cases`, `ranges`, `image`, `richText`, `refusal`, `skipped`) |
| `fixtures/files.ts` | `png(w, h)`, `svg(icons)` and `addMedia(php, name, content)` for the Media Library |
| `specs/forms/instance, scene, modal, about` | Use `formSuite`: every field keeps its value, every validation message has a case |
| `specs/forms/settings, customizer, pages` | Written out, since these aren't edit screens of the plugin |
| `specs/forms/shared` | Two tabs, list screens, Quick Edit, media filter, hostile text, View |
| `specs/forms/effects` | From the form to the public site; fields that show and hide; tab order; previews |
| `scripts/run-specs.sh`, `failures.py`, `known-bugs.py` | See "Working fast" |
| `.github/workflows/e2e.yml` | Five parts instead of three |
| `specs/inventory/coverage-map.json` | Nothing says "Phase 2" any more; the figure fields say "Phase 3" |

The built files in `plugins/graphic_data_plugin/blocks/*/build/` belong in the same push as the scripts they are made from. **Changes to scripts of figures or scenes need `npm run build:insert-figure` and `npm run build:insert-scene`** in `plugins/graphic_data_plugin`: both blocks contain copies of them. The only failure of the Tests workflow on 23 December was that these were out of date.

## What remains

### 1. The remaining bugs, B17 to B47

Described in TEST-PLAN.md, section 2.2, with the cause and the test of each. The owner decides whether bugs or phase 4 come first; ask once, at the start.

Suggested order: B17, B18, B19, B24 and B26 together, since all are about how a refused save puts values back, then B25, B27, B34 and the rest.

For each bug:

1. Describe it to the owner in plain language: what someone sees, when, and the suggested fix. Wait for "fix it", unless they have already asked for that fix. Don't change plugin or theme code unasked.
2. Fix it, and remove its `test.fail(true, 'B..')` line or its `knownBug`. `form-suite.ts` serves five forms, so its lines count for all of them. `form-suite.ts` and `customizer.spec.ts` also accept a PHP message because of B22 and B33; take those out with the fix.
3. Run the specs that cover it, and those of anything else the changed code affects.
4. Mark it *Fixed* in section 2.2, as B1 to B15 are.

B34 (Analytics set up twice) is certain in the page's code. Whether visits are really counted twice can only be seen in Google Analytics, so don't claim that they are.

### 2. Phase 3: Figures (done)

The files, all in `tests/e2e/`:

| File | What it covers | State |
|---|---|---|
| `fixtures/figure-form.ts` | `FigureForm`: choose a graph, upload, settings, pictures, Preview; `standalonePages(id)` | |
| `specs/forms/figure.spec.ts` | FIG-01 to FIG-03: every field and message | Done: 20 passed |
| `specs/figures/restore.spec.ts` | FIG-04 to FIG-06: settings and Preview of all 14 kinds of interactive figure | Done; all 14 kinds pass |
| `specs/figures/create.spec.ts` | FIG-10 to FIG-18, FIG-20: each kind from form to visitor and standalone pages | Done; every kind passes |
| `specs/figures/life.spec.ts` | FIG-21 to FIG-29, FRM-05, SET-09, and the figure parts of ACC-05 and ACC-06 | Done |
| `specs/frontend/figures.spec.ts` | FF-01 to FF-09, on desktop, phone and tablet | Passes on all three |
| `specs/blocks/editor.spec.ts` | BLK-02 to BLK-05: previews and settings in the block editor | Done: 4 passed |
| `specs/frontend/blocks.spec.ts` | BLK-02 to BLK-06, on desktop, phone and tablet | Passes, with B38 and B39 as known bugs |

The older Plotly map is left out on purpose: the owner doesn't want it tested, nor added to the tutorial.

What to know about figures:

- Publish saves twice for a new figure: a first save to get an ID, a reload, then the HTML files. Wait for the second.
- Visitors see the saved chart (`figure_interactive_args_rendered`), not one built from the data file. Tables and maps do read their file.
- Files are written to `wp-content/data/figure_<id>/` on the test site. Check them with `php()`.
- `EditForm.save()` waits for both saves of a new figure. For other buttons that save, such as Upload, use `saving(...)`.

### 3. Phase 4: Everything else

Done when nothing in `coverage-map.json` says "Phase". Rows: ITY-01 to ITY-05 (Instance Types), TL-01 to TL-17 (tools; some exist), ROL-01 to ROL-05 (`specs/access/roles.spec.ts` has part), SET-01 to SET-04 (installing and removing the tutorial), QA-01 to QA-03 (accessibility, keyboard, speed), and FE-02 (mobile tile colours), SC-11 (narrow desktop windows) and the listener count of MD-07. Also nightly WebKit, and a nightly run against the real internet (`GD_LIVE_NETWORK=1`).

### 4. Finishing

Update TEST-PLAN.md and README.md, do a full run, delete this file, and give the owner a summary.

### Not part of this work

The separate **Code Quality** workflow has failed on every push since at least 22 December, in PHPStan and in the TypeScript check of the plugin's own JavaScript. The errors seen in its log are about missing or mixed types. Nobody has looked into it. Mention it, but don't fix it unasked.

## Rules of the rig

- Import `test` and `expect` from `fixtures/playground`. Any JavaScript or PHP error fails a test, unless it is allowed by name.
- Each spec file has its own copy of the site, shared by its tests. Restore what you change, or don't depend on it.
- **After a failed test, Playwright starts a new worker: the file continues on a new site, and variables of the module start again. After an expected failure, that happens sometimes.** So don't let a test depend on one before it, nor on a fresh site: lists of posts, for example, remember their filters. `form-suite.ts` puts the known bugs last where that matters.
- Find content with `tutorial(type, tutorial_id)`, never by title.
- Write a test for the correct behaviour. If the plugin is wrong, mark it `test.fail(true, 'B35: ...')`, add it to section 2.2, and tell the owner. The next number is **B48**.
- **Check why an expected failure fails.** One of 30 failed for a reason of its own and proved nothing until it was corrected. `scripts/known-bugs.py` shows the reasons.
- No fixed waits and no retries.
- A new field, setting, action, route or block has to be in `coverage-map.json` or `fixtures/action-list.ts`; `specs/inventory` checks.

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
npm test -- --shard=1/5                                                      # one of the parts GitHub runs
```

- Three or four spec files at once is what a laptop can take. More makes tests time out.
- Run single specs while writing, and everything once at the end. The slowest are `specs/content-transfer/` (13 and 7 minutes) and `specs/forms/modal.spec.ts` (about 7).
- Run long commands in the background, and use absolute paths afterwards: the working folder can change.
- macOS has no `timeout` command. In zsh, quote patterns such as `'*.php'`.

## Working with the owner

- Explain things in plain language, without code names where possible. They read the results, and decide per bug.
- They commit and push themselves. Commit or push only if asked.
- Answer questions about time from measured progress, not a guess.

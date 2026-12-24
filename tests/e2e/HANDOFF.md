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
| **3. Figures** | **Not started. This is next** |
| 4. Everything else | Not started |
| 5. Visual comparison | Optional; to be decided with the owner after phase 3 |

Bugs B1 to B15 are fixed. **B16 to B34 were found in phase 2 and none is fixed.**

Last full run, 23 December, with 3 workers: **417 passed, 46 skipped, 0 failed, 31 minutes.** The skipped tests don't apply to the device they were skipped on. "Passed" includes the tests of known bugs, which are expected to fail.

After that run, two things changed: one test in `specs/forms/modal.spec.ts` (B25, run on its own afterwards), and `scripts/`, which no test uses.

## Before you start on the other computer

1. Check that the work of phase 2 arrived. In the repo root (`wp-content`), `git pull`, then check that `tests/e2e/specs/forms/` has nine spec files and `tests/e2e/fixtures/form-suite.ts` exists. If not, it was never pushed from the first computer: stop and tell the owner. Don't write it again.
2. In `tests/e2e`: `npm ci`, then `npm run install:browsers`. Node 22.13 or newer.
3. `npm run typecheck`, which should print no errors.
4. `npm run test:smoke`. The first run builds the test site, about 5 minutes, and downloads the CDN files; both are kept in `.cache/`, which git ignores.
5. Look at the last run of the **Tests** workflow on GitHub (`gh run list --workflow Tests`). The push with phase 2 is the first to run in five parts instead of three, so check that all five pass and that none comes near the limit of 75 minutes.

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

The four files in `plugins/graphic_data_plugin/blocks/insert-figure/build/` were rebuilt and belong in the same push. The only failure of the Tests workflow on 23 December was that these were out of date.

## What remains

### 1. The bugs, B16 to B34

Described in TEST-PLAN.md, section 2.2, with the cause and the test of each. The owner decides whether bugs or phase 3 come first; ask once, at the start.

Suggested order: B16 (loses text, and is a security problem), B32 (a scene without contents list and modals), then B17, B18, B19, B24 and B26 together, since all are about how a refused save puts values back, then B25, B27, B34 and the rest.

For each bug:

1. Describe it to the owner in plain language: what someone sees, when, and the suggested fix. Wait for "fix it", unless they have already asked for that fix. Don't change plugin or theme code unasked.
2. Fix it, and remove its `test.fail(true, 'B..')` line or its `knownBug`. B16 has several: one in `form-suite.ts` that serves four forms, and one in `shared.spec.ts`. `form-suite.ts` and `customizer.spec.ts` also accept a PHP message because of B22 and B33; take those out with the fix.
3. Run the specs that cover it, and those of anything else the changed code affects.
4. Mark it *Fixed* in section 2.2, as B1 to B15 are.

B34 (Analytics set up twice) is certain in the page's code. Whether visits are really counted twice can only be seen in Google Analytics, so don't claim that they are.

### 2. Phase 3: Figures

Done when every figure type is proven from upload to visitor and standalone page. Catalogue rows: FIG-01 to FIG-29 (section F), BLK-01 to BLK-06 (I), FF-01 to FF-09 (N4), and what other phases left for it: SET-09, FRM-05 (Duplicate, the same as FIG-28), and the phase 3 parts of ACC-05 and ACC-06.

Suggested order:

1. **The figure form.** Add `specs/forms/figure.spec.ts` with `formSuite` for the ordinary fields and the messages of `validate_figure()` in `class-validation.php`. `EditForm` already accepts `'figure'`, but has not been tried with it. This also covers FIG-01 to FIG-03.
2. **Restoring and preview** (FIG-04 to FIG-06): for one tutorial figure of each kind, the settings come back and Preview gives the same chart as the saved one. Compare trace counts, data and layout keys, not the whole JSON.
3. **Creating each kind from start to finish** (FIG-10 to FIG-18): one shared function for the six steps in section F2, and a short description of each kind. Source files are in `plugins/graphic_data_plugin/example_files/tutorial/`.
4. **Life of a figure** (FIG-20 to FIG-29, except FIG-23, which doesn't exist): new post, source deleted, replace, draft, order, trash, duplicate, who may change code, list screen.
5. **What visitors see** (FF-01 to FF-09) on desktop, phone and tablet, in `specs/frontend/`.
6. **Blocks** (BLK-02 to BLK-06). `specs/frontend/scene-block.spec.ts` and `specs/blocks/modal-blocks.spec.ts` cover part of BLK-02 and BLK-03; read them first.
7. FIG-19 (Plotly map) needs an example in the tutorial. That changes the plugin's content, so ask the owner.

What to know about figures:

- Publish saves twice for a new figure: a first save to get an ID, a reload, then the HTML files. Wait for the second.
- Visitors see the saved chart (`figure_interactive_args_rendered`), not one built from the data file. Tables and maps do read their file.
- Files are written to `wp-content/data/figure_<id>/` on the test site. Check them with `php()`.
- `EditForm.save()` waits for one save. Figures may need a variant.

### 3. Phase 4: Everything else

Done when nothing in `coverage-map.json` says "Phase". Rows: ITY-01 to ITY-05 (Instance Types), TL-01 to TL-17 (tools; some exist), ROL-01 to ROL-05 (`specs/access/roles.spec.ts` has part), SET-01 to SET-04 (installing and removing the tutorial), QA-01 to QA-03 (accessibility, keyboard, speed), and FE-02 (mobile tile colours), SC-11 (narrow desktop windows) and the listener count of MD-07. Also nightly WebKit, and a nightly run against the real internet (`GD_LIVE_NETWORK=1`).

### 4. Finishing

Update TEST-PLAN.md and README.md, do a full run, delete this file, and give the owner a summary.

### Not part of this work

The separate **Code Quality** workflow has failed on every push since at least 22 December, in PHPStan and in the TypeScript check of the plugin's own JavaScript. The errors seen in its log are about missing or mixed types. Nobody has looked into it. Mention it, but don't fix it unasked.

## Rules of the rig

- Import `test` and `expect` from `fixtures/playground`. Any JavaScript or PHP error fails a test, unless it is allowed by name.
- Each spec file has its own copy of the site, shared by its tests. Restore what you change, or don't depend on it.
- **After any failed test, an expected failure too, Playwright starts a new worker: the file continues on a new site, and variables of the module start again.** Don't let a test depend on one before it. `form-suite.ts` puts the known bugs last where that matters.
- Find content with `tutorial(type, tutorial_id)`, never by title.
- Write a test for the correct behaviour. If the plugin is wrong, mark it `test.fail(true, 'B35: ...')`, add it to section 2.2, and tell the owner. The next number is **B35**.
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

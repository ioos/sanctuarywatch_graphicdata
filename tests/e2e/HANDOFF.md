# Handoff: where the end-to-end test rig stands

Written 24 December 2026 for a Claude session, perhaps on another computer, that has none of the earlier conversation. Read this, then [README.md](README.md) (how to run the tests, how the rig works) and [TEST-PLAN.md](TEST-PLAN.md) (section 2.2: bugs, section 5: the catalogue of tests, section 7: phases). For figures, also the diagram in `CLAUDE.md` in the repo root.

## State

Phases 0 to 4 are done: everything the plugin and theme offer has a test, and nothing in `coverage-map.json` says "Phase" any more. Phase 5, comparing pictures of about ten screens, is optional and for the owner to decide.

Last full run, 24 December at 04:52, with 3 workers: **649 passed, 60 skipped, 1 failed, 64 minutes.** The skipped tests don't apply to the device they were skipped on. "Passed" includes the tests of known bugs, which are expected to fail. The one failure was the test of double quotes in the figure form, caused by the test server (see "Rules of the rig"). That is worked around now: afterwards the figure form passed five times in a row, and the specs in `figures`, `access` (without drafts), `smoke/activation`, `inventory` and `tools/rebuild` passed too. The whole suite wasn't run again after that.

| Run | Result |
|---|---|
| Public pages in WebKit, the engine of Safari, on three devices | First run: 199 passed, 74 skipped, 54 failed, nearly all for things only WebKit logs. After adapting the tests, those were run again: 76 passed, 11 skipped, 0 failed. Not run in one go since |
| Figures and modals with the real internet | 36 passed, 2 skipped, 0 failed |

**Not checked:** the nightly job in `.github/workflows/e2e.yml` (WebKit and real internet) is new and has never run on GitHub. Start it by hand after the push: Actions, Tests, Run workflow.

## What remains

1. **After the push,** see whether the five parts pass on GitHub, and none comes near the limit of 75 minutes: phase 4 added about a fifth more tests.
2. **The bugs** that aren't marked *Fixed* in TEST-PLAN.md, section 2.2: B17 to B31, B33, B34, B37 to B41, B43, B44 and B47 to B59. The owner decides which, and in what order.
3. Phase 5, if the owner wants it.

For each bug:

1. Describe it to the owner in plain language: what someone sees, when, and the suggested fix. Wait for "fix it". Don't change plugin or theme code unasked.
2. Fix it, and remove its `test.fail(true, 'B..')` line or its `knownBug`. `form-suite.ts` serves five forms, so its lines count for all of them. `form-suite.ts` and `customizer.spec.ts` also accept a PHP message because of B22 and B33; take those out with the fix. Accessibility problems are listed in `KNOWN` in `specs/frontend/accessibility.spec.ts`.
3. Run the specs that cover it, and those of anything else the changed code affects.
4. Mark it *Fixed* in section 2.2.

**Changes to scripts of figures or scenes need `npm run build:insert-figure` and `npm run build:insert-scene`** in `plugins/graphic_data_plugin`: both blocks contain copies of them, and the built files belong in the same push.

B34 (Analytics set up twice) is certain in the page's code. Whether visits are really counted twice can only be seen in Google Analytics, so don't claim that they are. For B59, check each kind of figure by itself: each has a cause of its own.

The separate **Code Quality** workflow failed on every push up to 23 December, in PHPStan and in the TypeScript check of the plugin's own JavaScript. Nobody has looked into it. Mention it, but don't fix it unasked.

## On another computer

1. In the repo root (`wp-content`), `git pull`, and check that `tests/e2e/specs/tools/` and `specs/lifecycle/` exist. If not, the work was never pushed: stop and tell the owner. Don't write it again.
2. In `tests/e2e`: `npm ci`, then `npm run install:browsers`. Node 22.13 or newer.
3. `npm run typecheck`, then `npm run test:smoke`. The first run builds the test site, about 5 minutes.

## Rules of the rig

- Import `test` and `expect` from `fixtures/playground`. Any JavaScript or PHP error fails a test, unless it is allowed by name.
- Each spec file has its own copy of the site, shared by its tests. Restore what you change.
- **After a failed test, and sometimes after an expected failure, Playwright starts a new worker: the file continues on a new site, and variables of the module start again.** Don't let a test depend on one before it, nor on a fresh site.
- **The plugin's folder is mounted from the working tree. Never delete or update the plugin in a test.**
- PHP runs in several workers that don't always notice files another one deleted: see `fixtures/forget-deleted-files.php`. If PHP says "No such file or directory" for a file in a folder that is there, that is the test server, not the plugin.
- Find content with `tutorial(type, tutorial_id)`, never by title.
- Write a test for the correct behaviour. If the plugin is wrong, mark it `test.fail(true, 'B60: ...')`, add it to section 2.2, and tell the owner. The next number is **B60**.
- **Check why an expected failure fails:** `python3 scripts/known-bugs.py <json report>`.
- No fixed waits and no retries.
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
npm test -- --shard=1/5                                                      # one of the parts GitHub runs
```

- Three or four spec files at once is what a laptop can take. More makes tests time out.
- Run single specs while writing, and everything once at the end.
- Run long commands in the background, and use absolute paths afterwards: the working folder can change.
- macOS has no `timeout` command. In zsh, quote patterns such as `'*.php'`.

## Working with the owner

- Explain things in plain language, without code names where possible. They read the results, and decide per bug.
- They commit and push themselves. Commit or push only if asked.
- Answer questions about time from measured progress, not a guess.

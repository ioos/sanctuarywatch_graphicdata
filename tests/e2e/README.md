# Graphic Data E2E Tests

Playwright end-to-end tests for the Graphic Data WordPress plugin and theme, running against [WordPress Playground](https://wordpress.github.io/wordpress-playground/). No Docker, no MySQL, no `wp-env`.

## Why this exists

The JavaScript in `admin/js/` and the theme's `script.js` uses a lot of free-floating functions in the global scope. The refactor target is a class-based architecture per admin screen (`SceneAdmin`, `ModalAdmin`, etc.) plus a shared `GraphicDataUtils` module. That refactor is risky without tests — this harness is the safety net.

There are ten groups:

1. **Smoke** (`specs/smoke/`): the plugin activates, admin screens load and the tutorial content is there.
2. **Admin** (`specs/admin-js/`, `specs/blocks/`): the edit screens' JavaScript, revisions and the block editor's post picker. These pin down behavior that a refactor has to keep.
3. **Frontend** (`specs/frontend/`): what a signed-out visitor sees. These run three times: on a computer, a phone and a tablet. At night they also run in Safari's engine, in Firefox, and as a touchscreen computer and a current iPad.
4. **Content Transfer** (`specs/content-transfer/`): Instances move between two sites as packages and as spreadsheets, including updates, undo and validation. The schema upgrade steps have a separate test that needs no WordPress: `php tests/content-transfer/schema-upgrade.test.php` from the repo root.
5. **Access** (`specs/access/`): drafts stay hidden, and every action of the plugin refuses people who may not use it.
6. **Crawls and inventory** (`specs/crawl/`, `specs/frontend/crawl.spec.ts`, `specs/inventory/`): every public page, admin screen and standalone figure page opens without errors, and everything the plugin offers is listed with the test that covers it.
7. **Forms** (`specs/forms/`): every field of the edit screens, Settings and the Customizer keeps what is entered, every message appears when it should, and the public site shows the result.
8. **Figures** (`specs/figures/`, `specs/frontend/figures.spec.ts`, `specs/frontend/blocks.spec.ts`): each kind of figure from its form to the visitor and its standalone pages; settings and Preview; replacing data, duplicating and deleting; the four blocks, whose editor side is in `specs/blocks/`.
9. **Tools and lifecycle** (`specs/tools/`, `specs/lifecycle/`): Instance Types, Create SVG, Search, Figure Reports, Site Checker, Site Analytics, rebuilding standalone pages and the profile options; installing and removing the tutorial, updates from GitHub, deactivating and deleting the plugin.
10. **Quality** (`specs/quality/`, `specs/frontend/accessibility.spec.ts`): use with the keyboard only, what a page costs to load, problems for people who use a screen reader, and whether the HTML meets WordPress's coding standards.

Any test fails if a page it opened has a JavaScript error, or if any request it caused, AJAX and REST included, has a PHP error in the plugin or theme.

[TEST-PLAN.md](TEST-PLAN.md) describes what the suite will cover as it grows.

## Setup

From the `tests/e2e/` directory:

```bash
npm ci
npm run install:browsers
```

You need Node 24.18 or newer, with npm 11.16 or newer: WordPress Playground asks for them. With an older version, `npm ci` only warns ("Unsupported engine"), but the test server may not work as it should. Use `npm ci` rather than `npm install`, so that you test with the same version of Playground as GitHub does. Run both commands again when `package.json` has a new version of Playwright: each version needs its own browsers.

## Running

```bash
npm test                 # everything, a little over an hour
npm run test:smoke       # one group
npm run test:admin-js
npm run test:frontend
npm run test:transfer
npm run test:tools
npm run test:html        # the HTML against WordPress's coding standards
npm run test:webkit      # the public pages in the engine of Safari
npm run test:firefox     # the public pages in Firefox, on a computer
npm run test:touch       # the public pages on a computer with a touchscreen
npx playwright test specs/blocks
npm run test:ui          # interactive UI mode, best for iterating
npm run test:debug       # step through a test with the inspector
npm run test:report      # open the HTML report from the last run
npx playwright test --project=phone   # one device: desktop, phone or tablet
npm run typecheck        # TypeScript errors in the tests
```

`sh scripts/run-specs.sh <spec> <spec>` runs spec files side by side and shortens their failures. `scripts/known-bugs.py` shows why each test of a known bug fails.

The first run also builds the test site, which takes about 5 minutes. It is kept in `.cache/` for the next runs, and built again when the tutorial content or the code that draws its figures changes.

| Variable | Effect |
|:--|:--|
| `GD_FRESH=1` | Build the test site again. Use it if other plugin code you changed affects what the tutorial content saves |
| `GD_PHP=7.4`, `GD_WP=latest` | Test with other versions (default PHP 8.3 and WordPress 6.8). The plugin can't work on WordPress before 6.7, and supports 6.8 or later. Each combination keeps its own test site |
| `GD_FULL=1` | The crawls, the HTML test and `figures/modals` open all of the tutorial's Figures and edit screens, not one of each kind, and the test of the Tutorial tab waits until all figures are built |
| `PW_WORKERS=1` | Spec files to run at once (default 3) |
| `GD_LIVE_NETWORK=1` | Load CDN files, map tiles, analytics and embedded YouTube videos from the internet. Embedded CodePens stay a blank page: CodePen refuses GitHub's computers |
| `GD_TOUCH=1` | Test the public pages only on a computer with a touchscreen. Current iPads say they are one too; with `GD_BROWSER=webkit` as well, that is what is imitated |
| `GD_BROWSER=webkit` | Test the public pages in WebKit, the engine of Safari and of all browsers on iPhones and iPads |
| `GD_BROWSER=firefox` | Test the public pages in Firefox, on a computer only: Playwright can't imitate a phone in it |

The Node unit tests in `tests/` run from the repo root: `npm ci`, then `npm run test:unit`.

## How it works

1. **Global setup** (`fixtures/golden-site.ts`) runs WordPress in Playground, applies `blueprints/blueprint.test.json`, and opens the Settings page as an administrator so that the tutorial's figures are built. It saves the result, the **golden site**, in `.cache/`. A second one has no Graphic Data content.
2. **Each spec file gets its own copy** on its own port, which takes about 2 seconds. Tests in a file share the copy; nothing they change reaches another file.
3. **The plugin and theme come from your working tree.** They are mounted, not copied, so edits take effect on the next run.
4. **WordPress and SVG Support** are downloaded for the first build. If a download fails, it is tried again three times (`fixtures/downloads.ts`).
5. **Files from CDNs** (Plotly, Leaflet, Bootstrap and others) are downloaded once and then served from `.cache/cdn`. Map tiles are blank images (`fixtures/network.ts`).
6. **PHP errors** are logged by a test-only mu-plugin in the blueprint. The fixtures in `fixtures/playground.ts` read the log after each test.

On GitHub, `.github/workflows/e2e.yml` runs everything on pushes and pull requests to `main`, in six parts at once, and every night with the oldest and newest PHP and WordPress too. The nightly run also tests the public pages in WebKit, in Firefox and on a computer with a touchscreen, and figures and modals with the real internet instead of the saved copies.

## Differences from the production `blueprint.json`

The repo's top-level `blueprint.json` is what users click to launch the public Playground demo. It downloads the plugin and theme from GitHub release zips. That's wrong for testing — you'd be testing the last released version, not your working copy.

`blueprints/blueprint.test.json` is a test-variant that **omits the `installPlugin` / `installTheme` steps** for our plugin and theme. Instead, they're mounted from your working tree. It also adds a user of each role and the PHP error log. The two blueprints should otherwise stay in sync.

## Writing new tests

Import `test` and `expect` from `fixtures/playground`, and use these fixtures:

| Fixture | Gives you |
|:--|:--|
| `visitorPage` | A page, signed out |
| `adminPage`, `editorPage`, `authorPage` | A page, signed in as that role (the user name is the role, and the password is `password`) |
| `scene` | `visitorPage` with a scene and its modal, on any device (`scene.layout` says which version of the site it gets): `scene.open(url)`, `scene.openModal('Image')`, `scene.selectTab(2)` (`fixtures/scene-page.ts`) |
| `tutorial(type, id)` | A piece of tutorial content by its `tutorial_id`: its `id`, `title`, `url` and `editUrl` |
| `php(code)` | Runs PHP on the site and gives you what it `return`s, to check what was saved |
| `allowConsoleErrors(patterns)`, `allowPhpErrors(patterns)` | Accepts errors the test causes on purpose |

```ts
import { test, expect } from '../../fixtures/playground';

test('the Bar Chart modal can be saved', async ({ adminPage, tutorial, php }) => {
    const modal = await tutorial('modal', 25);
    await adminPage.goto(modal.editUrl);
    // ...interact, save...
    expect(await php(`return get_post_meta(${modal.id}, 'modal_tagline', true);`)).toBe('...');
});
```

Look content up with `tutorial()`, not by its title: titles are edited, `tutorial_id`s aren't. They are set in `includes/admin-tutorial-content.php`.

To fill in an edit screen, use `EditForm` (`fixtures/edit-form.ts`):

```ts
const form = await new EditForm(adminPage, 'modal').open(modal.editUrl);
await form.setAll({ modal_tab_number: '2', modal_tab_title2: 'Second' });
expect(await form.save()).toEqual({ errors: [], warnings: [], saved: true });
```

For figures, `FigureForm` (`fixtures/figure-form.ts`) adds `chooseGraph()`, `upload()`, `settings()`, `pickImage()` and `preview()`, and `standalonePages(id)` gives the addresses of a figure's own pages.

`fixtures/form-suite.ts` makes the tests that all forms share. A new field is tested as soon as it shows in one of the form's `states`; if none shows it, a test says so. A new validation message needs a line in `cases`.

A bug that isn't fixed yet has a test with `test.fail(true, 'B..: what goes wrong')`, with the bug's number in TEST-PLAN.md. When the bug is fixed, that test fails until the line is removed.

When the site itself asks another server something, such as GitHub for updates or Google for reports, `answerRequests(php, [...])` (`fixtures/server-requests.ts`) gives the answers, and `takeRequests(php)` tells what was asked.

The plugin's folder is mounted from your working tree, so **a test must never delete or update the plugin** through WordPress: that would change your files. `specs/lifecycle/` shows how to do without.

For tests that need more than one site, call `startPlayground()` once per extra site (pass `{ tutorialContent: false }` for one without content), and close it when done. See `specs/content-transfer/round-trip.spec.ts`.

### New features

`specs/inventory` fails when the plugin gains a form field, setting, action, REST route, block, figure type or admin page that isn't listed:

- An AJAX or `admin_post` action goes in `fixtures/action-list.ts`, with who may use it. That also tests its access rules.
- Anything else goes in `specs/inventory/coverage-map.json`, with the spec that tests it, or `None:` and the reason it has no test.

### The list of tests in the documentation

[Playwright tests](../../docs/developers/playwright-tests.md) in the documentation names every test, and `specs/inventory/test-page.spec.ts` fails if one is missing there, or is there but gone. So when you add, rename or remove a test, change that page. How the page is written is explained at the top of the spec. To check it: `npx playwright test specs/inventory/test-page.spec.ts`.

### Slow and skipped tests

The page of each run on GitHub says which tests were slow or skipped, and why that is fine. The lists are in `fixtures/known-slow-and-skipped.ts`; `fixtures/run-notes.ts` compares each run with them.

- **A skipped test that isn't on the list turns the run red.** If you skip one on purpose, give the reason in `test.skip()`, and add the test to `SKIPPED` with the devices it is skipped on. A test on the list with a new name needs the new name there too.
- **A slow file gives a warning,** if it takes more than 5 minutes and isn't on the list, or more than the list allows. Find out why. If it has to be, add it to `SLOW` or raise its limit.

On your own computer, both are only mentioned at the end of a run.

### Known bugs

A test for a bug that isn't fixed yet is written for the correct behavior and marked with `test.fail(true, 'B..: what goes wrong')`. The suite passes, and once the bug is fixed the test fails with "Expected to fail, but passed": then remove that line. The numbers are in [TEST-PLAN.md](TEST-PLAN.md), section 2.2.

### HTML standards

`specs/quality/html.spec.ts` checks the HTML of public pages, standalone figures, modals and admin screens with the W3C's validator, and for lowercase, quotes and the space before `/>`, which WordPress asks for too. The validator (`vnu-jar`) runs on your computer. It needs Java 11 or later, and downloads its own into `node_modules` if there is none.

- **"new HTML problems"**: the message gives the mistake, the HTML around it, and the pages and lines. Correct the plugin or theme.
- **A name such as `modal-render.js:179 in <div>, text 3`** is HTML that a script writes with `innerHTML` and the like: the file and line that wrote it, and the element it was written to. Browsers repair such text at once, so `fixtures/written-html.ts` records it on its way. Only code that runs during the test is seen, and not what Leaflet or Tabulator write for us, such as the text of a map's popups. In a block, the line is that of its built file.
- **"known HTML problems that are solved"**: you corrected one of the known mistakes. Take it out of the list at the top of the spec.
- `html-problems.json`, attached to each test in the report, has everything that was found, known or not.
- After a wrongly placed element, the validator says nothing about what is inside it ("Suppressing further errors from this subtree"). Correcting one mistake can therefore bring up others.
- `vnu-jar` stays at 26.5.2 on purpose: later versions need Java 17, but don't check for it.

### Selector strategy

- Prefer `data-testid` for elements owned by our plugin/theme.
- For Exopite Simple Options markup, use `[data-depend-id="..."]`.
- For WP core admin markup, CSS selectors like `#wpbody-content` are fine (WP core often lacks ARIA roles, this is the [official guide's recommendation](https://wordpress.github.io/wordpress-playground/guides/e2e-testing-with-playwright/)).
- Avoid selectors that depend on text copy — they break when the tutorial content changes.

### Adding `data-testid` hooks to plugin markup

The starter tests work without this, but adding a few `data-testid` attrs to key UI elements makes tests dramatically more stable. Reasonable targets:

- The root container of each admin settings page
- The orphan-icon color field wrapper
- Frontend modal containers
- Hotspot elements on the SVG

A `data-testid` is invisible to end users, adds no runtime cost, and is a recognized Playwright first-class selector (`page.getByTestId(...)`).

## Refactor workflow

The intended use during your class-based refactor:

1. Before touching `admin-scene.js`: `npm run test:admin-js -- scene.spec.ts`. All green.
2. Refactor into `SceneAdmin` class.
3. Run again. Any red is an unintended behavior change. Either fix the refactor or — if the old behavior was wrong — update the test deliberately and commit the test change with a note in the message.
4. Repeat per JS file.

## Troubleshooting

**"The blueprint did not complete"** or **"PHP errors while building the test site"**: something in the plugin failed while the tutorial content was created. The message names it.

**"PHP logged N error(s)"**: the plugin or theme caused a PHP warning, notice or fatal error during the test. The message gives the file, line and request.

**"The test site has not been built, or its sources changed during the run"**: you edited the tutorial content or figure code while the tests ran. Run them again.

**Tests behave as if an old version of the tutorial content were there**: run once with `GD_FRESH=1`.

**"No such file or directory" for a file in a folder that is there**: Playground runs PHP in several workers, and one can miss that another deleted a file. `fixtures/forget-deleted-files.php` works around it for uploads to a figure. It is a flaw of the test server, not of the plugin.

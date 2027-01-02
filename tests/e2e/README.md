# Graphic Data E2E Tests

Playwright end-to-end tests for the Graphic Data WordPress plugin and theme, running against [WordPress Playground](https://wordpress.github.io/wordpress-playground/). No Docker, no MySQL, no `wp-env`.

## What they are for

They show whether a change to the plugin or theme broke something: whether every edit form works, whether visitors see what was saved, on a computer, a phone and a tablet, and whether everyone sees and does only what they may. Read more in:

- [Playwright tests](../../docs/developers/playwright-tests.md): every test by name, and how to read a failure on GitHub.
- [TEST-PLAN.md](TEST-PLAN.md): the plan behind the tests, what isn't covered, and every bug they found.
- [HANDOFF.md](HANDOFF.md): how things stand, problems of the tests that were solved, and what is left to do.

There are eleven groups:

1. **Smoke** (`specs/smoke/`): the plugin activates, admin screens load and the tutorial content is there.
2. **Admin** (`specs/admin-js/`, `specs/blocks/`): the edit screens' JavaScript, revisions, and the blocks in the editor: their previews, settings and post picker.
3. **Frontend** (`specs/frontend/`): what a signed-out visitor sees. These run three times: on a computer, a phone and a tablet. At night they also run in Safari's engine, in Firefox, and as a touchscreen computer and a current iPad.
4. **Content Transfer** (`specs/content-transfer/`): Instances move between two sites as packages and as spreadsheets, including updates, undo and validation. The schema upgrade steps have a separate test that needs no WordPress: `php tests/content-transfer/schema-upgrade.test.php` from the repo root.
5. **Access** (`specs/access/`, `specs/rest/`): drafts stay hidden, every action of the plugin refuses people who may not use it, and nobody can add scripts or have the server open internal addresses.
6. **Crawls and inventory** (`specs/crawl/`, `specs/frontend/crawl.spec.ts`, `specs/inventory/`): every public page, admin screen and standalone figure page opens without errors, and everything the plugin offers is listed with the test that covers it.
7. **Forms** (`specs/forms/`): every field of the edit screens, Settings and the Customizer keeps what is entered, every message appears when it should, and the public site shows the result.
8. **Figures** (`specs/figures/`, `specs/frontend/figures.spec.ts`, `specs/frontend/blocks.spec.ts`): each kind of figure from its form to the visitor and its standalone pages; settings and Preview; the lines and markers that settings add to a chart; replacing data, duplicating and deleting; the four blocks, whose editor side is in `specs/blocks/`.
9. **Tools and lifecycle** (`specs/tools/`, `specs/lifecycle/`): Instance Types, Create SVG, Search, Figure Reports, Site Checker, Site Analytics, rebuilding standalone pages, redrawing charts and the profile options; installing and removing the tutorial, updates from GitHub, deactivating and deleting the plugin. In `specs/updates/`: updates from older versions that are really installed, and the content of those versions afterwards. Most of these run only at night.
10. **Quality** (`specs/quality/`, `specs/database/`, `specs/frontend/accessibility.spec.ts`): use with the keyboard only, what a page costs to load, problems for people who use a screen reader, and whether the HTML meets WordPress's coding standards. With MySQL only: how much of the database each page reads on a site with thousands of posts.
11. **Set-up of the site** (`specs/setup/`): a site in a subfolder, and the notices for administrators: about settings that Graphic Data doesn't work with, and about a plugin or theme that is older than the other.

A twelfth, [**Pictures**](#pictures) (`pictures/`), isn't part of `npm test`: it compares how the screens look with how they looked before.

Any test fails if a page it opened has a JavaScript error, or if any request it caused, AJAX and REST included, has a PHP error in the plugin or theme.

## Setup

From the `tests/e2e/` directory:

```bash
npm ci
npm run install:browsers
```

You need Node 24.18 or newer, with npm 11.16 or newer: WordPress Playground asks for them. With an older version, `npm ci` only warns ("Unsupported engine"), but the test server may not work as it should. Use `npm ci` rather than `npm install`, so that you test with the same version of Playground as GitHub does. Run both commands again when `package.json` has a new version of Playwright: each version needs its own browsers.

## Running

```bash
npm test                 # everything, about an hour
npm run test:smoke       # one group
npm run test:admin-js
npm run test:frontend
npm run test:transfer
npm run test:tools
npm run test:updates     # updates from older versions, also the tests of the night
npm run test:mysql       # all, on a MySQL server, as a computer
npm run test:html        # the HTML against WordPress's coding standards
npm run test:webkit      # the public pages in the engine of Safari
npm run test:firefox     # the public pages in Firefox, on a computer
npm run test:touch       # the public pages on a computer with a touchscreen
npx playwright test specs/blocks     # any folder or file
npx playwright test specs/forms/modal.spec.ts -g "no icon" --project=desktop   # one test, by a part of its name
npm run test:ui          # interactive UI mode, best for iterating
npm run test:debug       # step through a test with the inspector
npm run test:report      # open the HTML report from the last run
npx playwright test --project=phone   # one device: desktop, phone or tablet
npm run test:pictures    # what your change does to the looks of the screens, see "Pictures"
npm run typecheck        # TypeScript errors in the tests
```

`sh scripts/run-specs.sh <spec> <spec>` runs spec files side by side, as a computer, and shortens their failures. For another device, put `PROJECT=phone` before it. Three or four files at once is what a laptop can take.

Don't edit the plugin, the theme or the tests while tests run.

The first run also builds the test site, which takes about 5 minutes. It is kept in `.cache/` for the next runs, and built again when the tutorial content or anything in `includes/figures/` changes (the whole list is in `fixtures/golden-site.ts`). The one before that is kept too, so going back to another branch doesn't build it again. After such a change, run one short test first, such as `specs/inventory`, before you run several files side by side.

| Variable | Effect |
|:--|:--|
| `GD_FRESH=1` | Build the test site again. Use it if other plugin code you changed affects what the tutorial content saves |
| `GD_PHP=7.4`, `GD_WP=latest` | Test with other versions (default PHP 8.3 and WordPress 6.8). The plugin can't work on WordPress before 6.7, and supports 6.8 or later. Each combination keeps its own test site |
| `GD_FULL=1` | The crawls, the HTML test and `figures/modals` open all of the tutorial's Figures and edit screens, not one of each kind, and the test of the Tutorial tab waits until all figures are built. The tests in `specs/updates/night/` only run with it |
| `GD_DB=mysql` | The test sites use a MySQL server, as real sites do, and not SQLite. The tests in `specs/database/` only run with it. The run starts a server of its own, with the MySQL that comes with [Local](https://localwp.com/) or that is installed, and stops it at the end. The databases of your own sites aren't touched |
| `GD_MYSQL=root:password@127.0.0.1:3306` | With `GD_DB=mysql`: use this server instead. Only databases whose name starts with `gd_e2e_` are made and deleted there |
| `PW_WORKERS=1` | Spec files to run at once (default 3, and 4 for pictures; 2 on GitHub) |
| `GD_SOURCE=<folder>` | Use the `plugins/` and `themes/` of this folder, not those of your working tree. `npm run test:pictures` does this to draw the version on `main` |
| `GD_LIVE_NETWORK=1` | Load CDN files, map tiles, analytics and embedded YouTube videos live from the internet, as visitors do, instead of saved copies and blank stand-ins (step 5 below). Slower, but shows if one of those servers changed something |
| `GD_TOUCH=1` | Test the public pages only on a computer with a touchscreen. Current iPads say they are one too; with `GD_BROWSER=webkit` as well, that is what is imitated |
| `GD_FOLDER=graphicdata` | Test a site in this folder of its domain, such as `example.org/graphicdata`, and not at the top. At night, the specs of scenes, modals and figures run like that. Others may compare addresses without the folder |
| `GD_BROWSER=webkit` | Test the public pages in WebKit, the engine of Safari and of all browsers on iPhones and iPads |
| `GD_BROWSER=firefox` | Test the public pages in Firefox, on a computer only: Playwright can't imitate a phone in it |
| `GD_SHOW_AXE=1` | `frontend/accessibility` prints every problem it finds for people who use a screen reader, known or not |
| `GD_WRITE_INVENTORY=<file>` | `inventory/inventory` writes all that the plugin offers to this file, instead of comparing it with the lists |

The Node unit tests in `tests/` run from the repo root: `npm ci`, then `npm run test:unit`.

## How it works

1. **Global setup** (`fixtures/golden-site.ts`) runs WordPress in Playground, applies `blueprints/blueprint.test.json`, and opens the Settings page as an administrator so that the tutorial's figures are built. It saves the result, the **golden site**, in `.cache/`. A second one has no Graphic Data content.
2. **Each spec file gets its own copy** on its own port, which takes about 2 seconds. Tests in a file share the copy; nothing they change reaches another file.
3. **The plugin and theme come from your working tree.** They are mounted, not copied, so edits take effect on the next run.
4. **WordPress and SVG Support** are downloaded for the first build. If a download fails, it is tried again three times (`fixtures/downloads.ts`).
5. **Files from CDNs** (Plotly, Leaflet, Bootstrap and others) are downloaded once and then served from `.cache/cdn`. Map tiles are blank images, and embedded YouTube videos blank pages (`fixtures/network.ts`). Don't let a test depend on what another site shows: it may change, or refuse GitHub's computers.
6. **The database** is a file, as Playground uses SQLite. With `GD_DB=mysql`, each copy gets a database of its own on a MySQL server, and the golden site is kept with a file of its content (`fixtures/mysql.ts`). It has its own golden site, so the first run builds one.
7. **PHP errors** are logged by a test-only mu-plugin in the blueprint. The fixtures in `fixtures/playground.ts` read the log after each test.

On GitHub, `.github/workflows/e2e.yml` runs everything on pushes and pull requests to `main`, in six parts at once, and every night with the oldest and newest PHP and WordPress too. The nightly run also tests the public pages in WebKit, in Firefox, on a computer with a touchscreen and as a current iPad, and figures and modals with everything loaded live from the internet (`GD_LIVE_NETWORK=1`), and scenes, modals and figures on a site in a subfolder (`GD_FOLDER`), and what depends on our own queries with MySQL (`GD_DB`). [GitHub Actions](../../docs/developers/github-actions.md#tests) explains the page of a run.

## Pictures

The other tests check that things are there and work. These compare how the screens look, which finds a color that changed, a missing font, or two buttons that overlap. There are 61 pictures of 50 screens: 39 in the admin area, and 11 public ones, which are also taken as a phone. [Playwright tests](../../docs/developers/playwright-tests.md#pictures) has the list.

Each kind of computer draws text a little differently, so pictures are only ever compared with others **from the same computer**:

| | Compared with | Tells you |
|:--|:--|:--|
| **Your own computer:** `npm run test:pictures` | The version on `main` that your work started from, drawn on your computer just before | What your change does to the screens |
| **GitHub:** the job "Pictures", on every run | The approved pictures in `pictures/approved/`, which were made there | Whether everything still looks as it was approved |

### On your own computer

```bash
npm run test:pictures                                # all screens, 3 to 4 minutes
npm run test:pictures -- -g "filled form"            # some, by a part of their name
npm run test:pictures -- --base=my-other-branch      # with another version than main
```

If something differs, the report opens with before, after and the difference; Ctrl+C closes it. To open it again: `npx playwright show-report .cache/pictures/report`. If `main` has other figure code or tutorial content than you, a second test site is built first, which takes about 5 minutes.

There is nothing to approve here. Running `pictures.config.ts` by itself is refused, as there would be nothing to compare with.

### Approving pictures

When the job "Pictures" is red and the screens look as they should, [approve the new ones](../../docs/developers/github-actions.md#pictures): delete any older `new-pictures` from your Downloads folder, download `new-pictures` from the page of the run, look at them, and then, from the repo root:

```bash
cp -R ~/Downloads/new-pictures/. tests/e2e/pictures/approved/
```

Commit them with the change they belong to. Don't copy the folders in the Finder of a Mac, where "Replace" deletes what isn't in the new one. Delete the picture of a screen that is gone or has a new name: nothing else does.

### How it works

- `fixtures/picture.ts` has the `test` to import, and `picture(page, name)`. It waits until the page has loaded, and makes what differs from site to site the same: dates, times and the address. With `{ window: true }`, it takes only what the window shows, as for a modal.
- `pictures/picture.css` hides what changes by itself, such as WordPress's news about updates. Add to it if a picture differs without a reason, and say why there. Hide as little as possible: what is hidden isn't tested.
- `pictures.config.ts` says how strict it is: 100 pixels may differ, and a color by very little (`threshold: 0.04`). With Playwright's own 0.2, white could turn into a clearly visible gray. Don't raise these for one picture that isn't steady; find out what moves.
- `scripts/compare-pictures.ts` is `npm run test:pictures`, and `fixtures/new-pictures.ts` collects the new pictures on GitHub.
- A new screen: add a test that opens it and calls `picture()`, and its name to the documentation page. GitHub is red until its first picture is approved. A new page in the plugin's menu has to be in `PAGES` in `pictures/tools.spec.ts`; a test there says so.

## Differences from the production `blueprint.json`

The repo's top-level `blueprint.json` is what users click to launch the public Playground demo. It downloads the plugin and theme from GitHub release zips. That's wrong for testing — you'd be testing the last released version, not your working copy.

`blueprints/blueprint.test.json` is a test-variant that **omits the `installPlugin` / `installTheme` steps** for our plugin and theme. Instead, they're mounted from your working tree. It also adds a user of each role and the PHP error log, and keeps WordPress from updating itself. Both create the same tutorial content; keep that part in sync.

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

When the site itself asks another server something, such as GitHub for updates or Google for reports, `answerRequests(php, [...])` (`fixtures/server-requests.ts`) gives the answers, and `takeRequests(php)` tells what was asked.

The plugin's folder is mounted from your working tree, so **a test must never delete or update the plugin** through WordPress: that would change your files. `specs/lifecycle/` shows how to do without.

Only the tests in `specs/updates/` install updates, on sites that have **their own copies** of the plugin and theme. `startSiteOfVersion('1.9.0')` in `fixtures/golden-site.ts` starts one, with the tutorial content that this version made; `'latest'` is the latest release, and `'this'` the working tree. It stops if an update would overwrite a folder outside `.cache/`. `fixtures/updates.ts` has the rest: `newSiteOf()` and `sharedSiteOf()` give a site to each test, or one to several, `offer()` offers an update as GitHub would, and `updateBoth()` installs it at once. The older versions come from the tags of the repository (`git fetch --tags`), and the sites they make are kept in `.cache/older/`.

For tests that need more than one site, call `startPlayground()` once per extra site (pass `{ tutorialContent: false }` for one without content), and close it when done. See `specs/content-transfer/round-trip.spec.ts`.

For tests on a site in a subfolder, write `test.use({ folder: 'graphicdata' })` at the top of the file. Addresses such as `/about/` in `page.goto()` then get the folder, and any request outside it fails the test (`fixtures/subfolder.ts`). See `specs/setup/subfolder.spec.ts`.

### Rules

- **Tests in a file share a site, so put back what you change.** `keepPost()` and `restorePost()` in `fixtures/edit-form.ts` do that for a post. After a failure, the file continues on a new site: don't let a test depend on one before it.
- **Run one `php()` or `tutorial()` after the other,** not several with `Promise.all`: they use the same file, and overwrite it for each other.
- **No fixed waits and no retries.** Wait for what should appear. `settle(page)` in `fixtures/scene-page.ts` waits until a page has stopped loading; use it before you leave a page, and before you measure something on it.
- **To see what happens after a while, don't wait for it.** Call `page.clock.install()` before you open the page, and `page.clock.runFor(60_000)` lets a minute pass at once. `fixtures/close-early.ts` has an example.
- **Check that the test of a fix fails without the fix.** To try a script as it was, give it to the page with `page.route()`, in a copy of the spec that you delete afterwards. That way the test site isn't built again, and the plugin stays as it is.
- **Save with `form.save()` or `clickSave()`**, not with a click of your own: WordPress ignores the button while it saves a draft by itself.
- **To check whether a file is deleted, use `isListed()`** in `fixtures/files.ts`, not `file_exists()`: PHP runs in several workers, and one can miss what another deleted.
- **After a change, run the tests again before you commit,** also if it is a small one.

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

On your own computer, both are only mentioned at the end of a run, and not at all with `--reporter=...`, which replaces these notes. After adding a test that is skipped somewhere, run its file once without that option, on all devices.

### Known bugs

There are none at the moment. A test for a bug that isn't fixed yet is written for the correct behavior and marked with `test.fail(true, 'B..: what goes wrong')`. The suite passes, and once the bug is fixed the test fails with "Expected to fail, but passed": then remove that line. The numbers are in [TEST-PLAN.md](TEST-PLAN.md), section 2.2. `scripts/known-bugs.py` shows why each of these tests fails, to check that it is because of its bug; how to use it is at the top of the file.

### HTML standards

`specs/quality/html.spec.ts` checks the HTML of public pages, standalone figures, modals and admin screens with the W3C's validator, and for lowercase, quotes and the space before `/>`, which WordPress asks for too. The validator (`vnu-jar`) runs on your computer. It needs Java 11 or later, and downloads its own into `node_modules` if there is none.

- **"HTML problems"**: the message gives the mistake, the HTML around it, and the pages and lines. Correct the plugin or theme.
- **A name such as `modal-render.js:179 in <div>, text 3`** is HTML that a script writes with `innerHTML` and the like: the file and line that wrote it, and the element it was written to. Browsers repair such text at once, so `fixtures/written-html.ts` records it on its way. Only code that runs during the test is seen, and not what Leaflet or Tabulator write for us, such as the text of a map's popups. In a block, the line is that of its built file.
- `html-problems.json`, attached to each test in the report, has everything that was found, known or not.
- After a wrongly placed element, the validator says nothing about what is inside it ("Suppressing further errors from this subtree"). Correcting one mistake can therefore bring up others.
- `vnu-jar` stays at 26.5.2 on purpose: later versions need Java 17, but don't check for it.

### Finding things on a page

- Prefer what people go by: `getByRole()` with the name of the button, link or heading, and `getByLabel()`. Such a test also fails if a screen reader could no longer find it.
- For fields of the edit forms, use `EditForm`. Their HTML comes from Exopite Simple Options, where `[data-depend-id="..."]` finds a field.
- For the rest of WordPress's admin screens, ids such as `#publish` are fine.
- Don't look for texts of the tutorial content, which are edited now and then. Get them with `tutorial()`.

## When you change the plugin or theme

1. Run the tests of what you are going to change, for example `npx playwright test specs/forms/scene.spec.ts specs/admin-js/scene.spec.ts` for `admin-scene.js`. They should pass. [Playwright tests](../../docs/developers/playwright-tests.md) says which file tests what.
2. Make the change. If it is in a script that the blocks or the figures' own pages use, rebuild those (`npm run build:insert-figure` and so on, in the plugin's folder).
3. Run the tests again. If one fails, either the change broke something, or the test describes the old behavior: then correct the test in the same commit.
4. GitHub runs everything after your push.

[When you change Graphic Data on purpose](../../docs/developers/playwright-tests.md#changing) in the documentation has the whole procedure, also for a new look and for changes to the tutorial content.

## Troubleshooting

**"The blueprint did not complete"** or **"PHP errors while building the test site"**: something in the plugin failed while the tutorial content was created. The message names it.

**"PHP logged N error(s)"**: the plugin or theme caused a PHP warning, notice or fatal error during the test. The message gives the file, line and request.

**"The test site has not been built, or its sources changed during the run"**: you edited the tutorial content or figure code while the tests ran. Run them again.

**"Could not copy … File exists"** while the test site is built: two runs are building it at the same time. Run one short test first, then the others.

**A picture differs, but you changed nothing that could do that**: open the report and look at the difference. If it is a date, a number or something that moves, see "Pictures" above. If nearly all pictures differ on GitHub, its fonts or browser have changed: look at a few, and approve them all.

**"The repository on this computer has no tag for version …"**: the tests in `specs/updates/` need the tags of the repository. Run `git fetch --tags`.

**"No MySQL found"** with `GD_DB=mysql`: install [Local](https://localwp.com/) or MySQL 8, or give a server with `GD_MYSQL`. The tests in `specs/database/` need MySQL itself: MariaDB doesn't tell how many rows a query read in the same way.

**A test in `specs/database/` fails**: the message names the five places in the code that read the most rows. If a page really needs more than before, raise its limit in `PAGES`. If the number of queries grows with the content of the site, correct the code instead: it asks again for every post.

**Tests behave as if an old version of the tutorial content were there**: run once with `GD_FRESH=1`.

**"No such file or directory" for a file in a folder that is there**: Playground runs PHP in several workers, and one can miss that another deleted a file. `fixtures/forget-deleted-files.php` works around it for uploads to a figure, and `noticeTheEndOfUpdates()` in `fixtures/golden-site.ts` for the file `.maintenance`, with which WordPress closes a site during an update. It is a flaw of the test server, not of the plugin.

# Graphic Data end-to-end test plan

Status: draft for review · 2026-12-13

## 1. Goal

Build a Playwright suite that answers three questions on every change:

1. **Does every Graphic Data admin form work?** It should load cleanly, show and hide its fields correctly, validate its input, save, and reload with the same values.
2. **Does the theme render every tutorial page correctly on desktop, phone and tablet?** That covers every scene layout, modal, figure type and navigation path.
3. **Does content flow from admin to frontend?** Whatever is saved in admin should appear on the frontend and in the standalone/iframe HTML.

The tutorial content, switched on from **Graphic Data → Settings**, is the test fixture. It already uses almost every feature: all four table-of-contents (TOC) styles, every modal action, and all nine figure kinds. That makes it the natural baseline.

---

## 2. What exists today, and problems found

### 2.1 Current coverage

There are 12 spec files with about 30 tests:

| Area | What is tested |
|---|---|
| Smoke | Blueprint status, dashboard, list screens load, tutorial seeded, settings page loads |
| Scene admin | TOC-style field visibility, orphan-color visibility, red asterisks, no JS errors |
| Modal admin | One full edit flow (Instance → Scene → Icon cascade, save); icon-claimed warning |
| Revisions | Modal field revision/restore; figure data-file revision |
| Utility | Cookie field restore; TinyMCE plain-text paste |
| Blocks | Post-picker search and parent filters (4 blocks) |
| Frontend | Home page loads; one scene renders SVG + TOC; one hotspot opens one modal |
| Content Transfer | Round trip, TSV import, update/undo, validation (thorough) |

Untested: Figure editing (none of the 9 figure kinds), Instance, Instance Type, About, Pages, Settings fields, Customizer, Create SVG, Search, Figure Reports, Site Checker, roles, all blocks beyond the picker, and almost the whole theme. There is no mobile coverage at all.

### 2.2 Problems in the current rig (fix before expanding)

| # | Problem | Evidence | Fix |
|---|---|---|---|
| P1 | **The E2E workflow never runs on GitHub.** | It sits at `tests/e2e/.github/workflows/e2e.yml`. GitHub only reads the repo-root `.github/workflows/`, which contains only `code-quality.yml` and `phpdoc.yml`. | Move it to the root `.github/workflows/`. |
| P2 | **The PHP/WP version matrix has no effect.** | CI rewrites `preferredVersions` in the blueprint, but `fixtures/playground.ts` passes `php: '8.3', wp: '6.8'` to `runCLI`, and the CLI ignores the blueprint's versions. | Read `GD_E2E_PHP` / `GD_E2E_WP` env vars in the fixture and drop the `jq` step. |
| P3 | **The settings-page tutorial path is never tested.** | The blueprint calls `create_playground_tutorial_content()`. The Settings toggle runs a *different* sequence in `admin-settings-page.php` sanitize: pages are created before scenes, and no Mars theme mods are set. | Add a lifecycle test that uses the real toggle (§5.A) and a parity test. Long-term, have both paths call one shared method. |
| P4 | **Specs select content by title, and your working-tree changes will break them.** | Your uncommitted `admin-tutorial-content.php` renames modals `Interactive Bar Chart` → `Bar Chart`. `modal.spec.ts` and `scene-hotspot-modal.spec.ts` look for the old titles. | Address content by `tutorial_id` through a manifest fixture (§4.2). |
| P5 | **Frontend specs have no error listeners.** | `scene-rendering.spec.ts` uses raw `browser` / `serverUrl`, so only `adminPage` fails on `console.error`. | Add a `visitorPage` fixture with the same listeners (§4.1). |
| P6 | **PHP warnings and notices are never caught.** | `WP_DEBUG_DISPLAY` is on, but no test scans the HTML for them. | Add a response hook that fails on `Warning:` / `Notice:` / `Deprecated:` / `Fatal error` (§4.1). |
| P7 | **Tests depend on the network.** | Plotly (`cdn.plot.ly`), Leaflet and Tabulator (`cdn.jsdelivr.net`, `cdnjs`), ArcGIS/USGS tiles, Google Fonts and GTM are all live CDN loads. | Serve vendor libraries from a local cache and stub tiles (§4.4). |
| P8 | **Block builds can go stale.** | `blocks/*/build` is committed and bundles `includes/` JS via webpack aliases. Scene pages load `includes/` directly, but blocks run the old bundle. | CI step: rebuild the blocks and fail on `git diff --exit-code blocks/*/build`. |
| P9 | **Only one desktop project.** | `playwright.config.ts` defines only `Desktop Chrome`. | Add the device matrix (§3). |
| P10 | **The last local run failed** (2 tests, Dec 3), and the README is stale. | `test-results/.last-run.json`; the README says "three tiers" but lists four, and describes the old plugin-repo layout. | Get to green first, then update the README. |

---

## 3. Device and viewport matrix

**Important:** the plugin chooses mobile layout by **user agent**, not by width. `isMobile()` in `scene-shared.js` tests `navigator.userAgent` (or `window.mobileBool`), and `deviceDetector` separates phone, tablet and desktop. Resizing the window alone does **not** produce the mobile scene layout. Mobile projects must use Playwright's device descriptors, which set the user agent, touch support and device pixel ratio. CSS breakpoints (768 / 992 / 600 px) are separate from user-agent detection, so we also need a **narrow desktop** project.

| Project | Descriptor | Why |
|---|---|---|
| `desktop` | Desktop Chrome, 1440×900 | Main desktop; all admin tests run here only |
| `desktop-narrow` | Desktop Chrome user agent, 900×800 | CSS breakpoints with desktop JS. Catches "looks mobile, behaves desktop" bugs |
| `phone` | Pixel 7 (Chromium) | Mobile scene layout, mobile modal, touch |
| `phone-ios` | iPhone 14 user agent; Chromium nightly, WebKit optional | iOS user-agent branch; full-screen code has a webkit path |
| `phone-landscape` | Pixel 7, landscape | `getOrientationKey()` / orientation re-layout in `scene-render.js` |
| `tablet` | iPad Mini | `deviceDetector` returns `tablet`, but `isMobile()` returns **false** for iPad. Pin down whichever behaviour is intended |

Specs are tagged `@admin`, `@frontend` and `@mobile-only`. Each project uses `grep` / `grepInvert`: admin specs run only in `desktop`, frontend specs run in every project, and mobile-only specs skip desktop.

---

## 4. Infrastructure work (Phase 0)

### 4.1 Fixtures

| Fixture | Scope | Purpose |
|---|---|---|
| `site` | worker | Boots Playground and seeds the tutorial (as today) |
| `tutorial` | worker | **Manifest:** queries the site once through `playground.run()` and returns `{ tutorialId → { id, type, title, permalink, parent ids, meta } }` for every tutorial post, term and attachment. Tests write `tutorial.scene(9)`, not `'Example Scene 3 (Space)'` |
| `adminPage` | test | Existing. Add the PHP-notice scan |
| `visitorPage` | test | Logged out, same JS-error listeners, same PHP-notice scan, plus a failed-request check (any same-origin 4xx/5xx fails the test) |
| `editorPage`, `authorPage` | test | Logged in as Editor / Author users created in the blueprint, for role tests |
| `freshSite` | file | A dedicated Playground for destructive specs (see 4.3) |
| `php` | worker | `php(code)` helper: runs PHP against the site and returns JSON. Used to assert post meta, files on disk, options |

**PHP-notice scan.** On every same-origin `text/html` response, fail if the body matches `/<b>(Warning|Notice|Deprecated|Fatal error)<\/b>:/`. A permanent allow-list covers known WordPress core noise.

### 4.2 Content addressing

- Use **`tutorial_id`** as the stable key; it is already stored on every tutorial post. Titles are used only in assertions about titles.
- Read **expected counts from `figure_details.json`** and the tutorial PHP arrays instead of hard-coding them. At present: 2 instance types, 3 instances, 6 scenes, 3 pages, 58 modals (3 + 5 × 11), 75 figures (15 per scene × 5), 1 About.
- Add **`data-testid`** hooks where selectors are fragile, mainly frontend: scene container, TOC container and items, modal root, modal tab buttons, figure container per figure kind, figure info bar, full-screen button, text toggle, mobile icon grid. Also the admin preview panel. These are added in the plugin and theme, with no runtime cost.

### 4.3 Isolating tests that change content

Most frontend tests only read, and can share one seeded site per worker. Admin "edit and save" tests change content and must not affect other tests.

| Spec type | Strategy |
|---|---|
| Read-only (frontend, admin form behaviour without saving) | Shared `site` |
| Creates new content (new figure, scene, block page) | Shared `site`. Each test **creates its own post** with a unique title and deletes it at teardown. Tutorial posts are never edited |
| Edits tutorial content (settings, Customizer, toggles, roles) | Saves the old value with `php()` and restores it at teardown, **or** uses `freshSite` |
| Destructive (tutorial toggle off, deactivation cleanup, Content Transfer) | `freshSite` per file |

**Spike first:** snapshot and restore. After seeding, copy Playground's SQLite file (`wp-content/database/.ht.sqlite`) and `wp-content/data/`, then restore them through `php()` before each destructive file. That takes under 1 second, where a fresh Playground boot takes 30–60 seconds. If it works, `freshSite` becomes `resetSite()`.

### 4.4 No live network

- `tests/e2e/vendor/fetch-vendor.mjs` downloads the exact Plotly, Leaflet and Tabulator versions the plugin requests into `tests/e2e/.vendor-cache/` (gitignored, cached in CI).
- A `context.route()` fixture:
  - serves those CDN URLs from the cache
  - returns a 256×256 PNG for `server.arcgisonline.com` and `basemap.nationalmap.gov` tile requests, and records them so map tests can assert that tiles were requested
  - aborts `fonts.googleapis.com` and `googletagmanager.com`, but records GTM requests for the analytics tests
  - lets external links (Wikipedia, nss.org) through only as navigation targets, never fetched
- A separate **nightly "live network" job** runs the frontend suite with stubs off, to catch CDN or version drift.

### 4.5 Helpers (page objects)

Keep them small and focused on behaviour:

- **`ExopiteForm`**: `select(id, value)`, `range(id, n)`, `color(id, hex)`, `text(id, v)`, `editor(id, html)` (TinyMCE and text mode), `ace(id, code)`, `image(id, attachmentId)` (media modal), `fieldset(id, index)`, `waitReady()` (waits for `window.isPageLoad === false` and Exopite dependency wiring), `publish()` / `update()` → returns the admin notice and validation errors.
- **`ScenePage`**: `icon(id)`, `tocItem(id)`, `hover`, `open`, `isTranslucent`, `textToggle`, `fullScreen`, `mobileGrid`.
- **`ModalDialog`**: `title`, `tagline`, `tabs`, `selectTab(n)`, `figures()`, `close(via: 'x' | 'esc' | 'backdrop')`.
- **`Figure`**: `kind()`, plus per-kind assertions: `plotly.traceCount()`, `tabulator.rowCount()`, `leaflet.featureCount()`, `carousel.next()`, `slider.drag(x)`.

### 4.6 CI

- Move the workflow to the root `.github/workflows/e2e.yml` (P1). Versions come from env (P2).
- **On each PR (target ≤ 12 min):** smoke, the crawl (§5.M), admin forms (desktop), frontend on `desktop` + `phone`. 4 shards.
- **Nightly:** full device matrix, PHP 8.1 / WP 6.5 and PHP 8.3 / WP latest, the WebKit project, the live-network job, the full admin crawl, Content Transfer.
- Block-build freshness check (P8).
- Upload traces, video and HTML report on failure (as today).

---

## 5. Test catalogue

Each row is one test, or one parameterised family. Columns: **M** = changes content (✓ = uses the isolation in §4.3). **Dev** = projects: D = desktop, N = desktop-narrow, P = phone(s), L = landscape, T = tablet, All = all.

### A. Settings page and tutorial lifecycle

| ID | Test | Key assertions | M | Dev |
|---|---|---|---|---|
| SET-01 | Turn tutorial content **on** through the Settings page on a site without it | Counts match §4.2. Every figure has `wp-content/data/figure_<id>/` with its HTML files. Interactive figures have `figure_interactive_args_rendered` that parses as `{data, layout, config}`. Settings intro, footer and code block are filled in | ✓ fresh | D |
| SET-02 | Turn it **off** | All tutorial posts, terms, attachments and `data/figure_*` folders are removed. Settings content is cleared. **A non-tutorial scene created beforehand survives** | ✓ fresh | D |
| SET-03 | Off → on again, and saving "on" twice | No duplicates; counts unchanged | ✓ fresh | D |
| SET-04 | Parity: blueprint seeding vs Settings seeding | Manifests match (titles, meta and relationships keyed by `tutorial_id`). Differences are listed (e.g. theme mods) and either fixed or allowed explicitly | ✓ fresh | D |
| SET-05 | Each Settings field saves and appears on the frontend | `intro_text` → front page; `sitewide_footer_title`/`site_footer` → footer on every template; `front_page_code_block` → `#starfield-container` canvases; `front_page_break_text`; `modal_figure_backgrounds` → figure background colour in an open modal; `link_behavior_checkbox` → `target` on modal links; `graphic_data_show_admin_post_ids` → ID column in list tables | ✓ restore | D |
| SET-06 | Analytics IDs | Measurement ID set → gtag script tag on the frontend, and an event request when a modal opens (recorded by the route stub). Container ID → GTM snippet. Blank → no tags | ✓ restore | D |
| SET-07 | Interactive defaults (`interactive_line_*`, `interactive_bar_*`) | Saved defaults appear in a **new** figure's interactive settings form | ✓ restore | D |
| SET-08 | Invalid input | Invalid hex in `modal_figure_backgrounds` falls back to the default (sanitize path); invalid JSON in the defaults fields is rejected with a notice | ✓ restore | D |

### B. Instance Types (`admin.php?page=manage-instance-types`)

| ID | Test | Key assertions | M | Dev |
|---|---|---|---|---|
| ITY-01 | List shows both tutorial types with order and navbar name | — | | D |
| ITY-02 | Add type; required fields enforced (name, order, navbar name) | New term exists with the right term meta; appears in the Instance form's type select | ✓ | D |
| ITY-03 | Edit inline (the `#edit-form` reveal) | Values pre-filled; save updates the term; navbar label changes on the frontend | ✓ | D |
| ITY-04 | Order controls frontend grouping | Swapping `instance_order` swaps the front page sections and navbar dropdown order | ✓ | D |
| ITY-05 | Delete | Term removed; what happens to instances using it (pin the current behaviour) | ✓ | D |

### C. Instance form

| ID | Test | Key assertions | M | Dev |
|---|---|---|---|---|
| INS-01 | Each tutorial instance loads with saved values | short title, slug, type, overview scene, status, tile preview, colours, 3 footer columns | | D |
| INS-02 | Overview-scene select is limited to the instance's own scenes | Instance 1 offers Overview, Default, Table, Space only | | D |
| INS-03 | Legacy content = yes shows the URL field; = no hides it | | | D |
| INS-04 | Footer columns range 0–3 shows exactly N fieldsets | | | D |
| INS-05 | Validation | One case per message in `validate_instance()`: blank short title; blank slug; tile is SVG; wrong aspect ratio; too small; too big; legacy URL blank or invalid; blank footer column. Each shows the expected error and the post **does not** publish | ✓ | D |
| INS-06 | Create a valid instance end to end | Appears on the front page in its type section with its tile; mobile tile uses the bg/text colours | ✓ | D, P |
| INS-07 | Status Draft hides the instance from the front page and navbar | | ✓ | D |
| INS-08 | Uploaded tile image is linked to the instance (`add_instance_id_to_media`) | Media item has the instance field; the Media Library instance filter (`media-filter.js`) finds it | ✓ | D |

### D. Scene form

| ID | Test | Key assertions | M | Dev |
|---|---|---|---|---|
| SCN-01 | Each of the 6 tutorial scenes loads with saved values | (Covers TOC styles list / sectioned / accordion, text toggle, full-screen and section settings) | | D |
| SCN-02 | *Existing:* TOC style and orphan-colour field visibility | Keep these | | D |
| SCN-03 | Info/photo link ranges show N fieldsets; photo **location** Internal shows the image picker, External shows the URL field | | | D |
| SCN-04 | Section count shows N section fieldsets; "same hover colour for sections" hides the per-section colours | | | D |
| SCN-05 | Desktop **Preview** renders the infographic with icons, hover colour and TOC | Preview panel has the SVG, the right number of TOC items, no errors | | D |
| SCN-06 | **Mobile preview** renders the mobile grid layout | | | D |
| SCN-07 | Slug validation AJAX (`scene_validate_slug`) warns on a duplicate slug in the same instance | | | D |
| SCN-08 | Validation | One case per message in `validate_scene()`, including a malformed SVG (SVG validator: missing `icons` layer) and TOC ≠ list with 0 sections | ✓ | D |
| SCN-09 | Create a scene with the infographic from **Create SVG** (§J) | Publishes; frontend shows its icons as orphans (translucent) until modals exist | ✓ | D, P |
| SCN-10 | Quick-edit validation in the list screen (`scene-quick-edit-validation.js`) and admin columns and filters | | ✓ | D |
| SCN-11 | `scene_published` = draft | Anonymous visitor cannot see it; admin can preview it | ✓ | D |

### E. Modal form

| ID | Test | Key assertions | M | Dev |
|---|---|---|---|---|
| MOD-01 | A sample of tutorial modals loads with saved values: one per `icon_function` (Modal, External URL, Page, Scene) and one per tab count (1, 2, 3) | | | D |
| MOD-02 | Cascade Instance → Scene → Icons; icon list equals the scene SVG's icon IDs | *Existing test rewritten to use the manifest* | | D |
| MOD-03 | *Existing:* icon-claimed warning | Keep | | D |
| MOD-04 | `icon_function` switches fields: External URL → URL; Page → page select; Scene → scene select; Modal → tagline, links and tabs | | | D |
| MOD-05 | TOC-section select appears only when the scene's TOC style is not list (Space Base / Space Dome) | | | D |
| MOD-06 | Tab count range shows N tab-title fields; **tab reorder** (`tab-order.js`) saves `modal_tab_order` and the frontend tab order follows it | | ✓ | D |
| MOD-07 | Desktop and mobile **Preview** show the title, tagline, tabs and figures of the selected tab | | | D |
| MOD-08 | Validation | One case per message in `validate_modal()` | ✓ | D |
| MOD-09 | Create a modal for an orphan icon (from SCN-09) | Icon becomes solid and clickable on the frontend | ✓ | D, P |
| MOD-10 | `modal_published` draft | Icon behaves as an orphan for anonymous visitors | ✓ | D |
| MOD-11 | List columns and filters (`admin-modal-columns.js`) | Filter by instance → scene narrows rows | | D |

### F. Figure form (largest area)

**F1. Form behaviour (read-only)**

| ID | Test | Key assertions | Dev |
|---|---|---|---|
| FIG-01 | Cascade Instance → Scene → Modal (Icon) → Tab | Tab options match the modal's tab titles | D |
| FIG-02 | `figure_path` shows exactly the right fields: Internal image, External image, Code, Interactive | | D |
| FIG-03 | Title alignment, bold, large; internal URL checkbox shows the URL field; science/data link fieldsets | | D |
| FIG-04 | **Each tutorial figure kind** (one per kind, from one scene) loads and restores its interactive settings with `fillFormFieldValues()`. The settings controls appear for the graph type | Bar, line, table, map, slider, carousel all restore with no errors | D |
| FIG-05 | **Preview parity:** for each interactive tutorial figure, click Preview and compare the rendered JSON with the saved `figure_interactive_args_rendered` | Same trace count and data arrays, same layout keys. This is a strong regression test for the Plotly, Tabulator and Leaflet builders and for the PHP builder in `admin-tutorial-figure-preview.php` | D |
| FIG-06 | Desktop and mobile Preview for each figure kind | | D |

**F2. Create each figure kind end to end** (each test creates its own figure on a tutorial modal tab ✓)

The diagram in `CLAUDE.md` describes this flow. Each kind follows the same pattern:

1. New figure → choose instance, scene, modal and tab → choose path/type.
2. Supply the source: upload a file from `example_files/tutorial/`, pick media, or enter a URL or code.
3. Configure the type-specific settings → **Preview** → assert the admin plot.
4. **Publish.** Assert: `figure_interactive_arguments` and `figure_interactive_args_rendered` are saved; `figure_iframe_code` is set; full and figure-only HTML files exist under `data/figure_<id>/`.
5. Frontend: open the modal → select the tab → assert the figure renders.
6. Open the standalone HTML URL → `Plotly.react` (or the equivalent) renders it; the figure-only file has no captions.

| ID | Kind | Source | Type-specific checks |
|---|---|---|---|
| FIG-10 | Internal image | Media Library pick | Frontend `<img>` src/alt; image-viewer expand opens and closes |
| FIG-11 | External image | URL + alt (`proxy_external_image` AJAX) | Missing alt → validation error |
| FIG-12 | Code block | Ace editor HTML/JS | Renders in `.code_display_window`; script runs |
| FIG-13 | Plotly bar | `bar_chart.csv` (tests CSV → JSON in the browser) | Trace count = selected columns; colours and stacking options apply |
| FIG-14 | Plotly line / time series | `line_chart.json` | Date axis; evaluation-period trends overlay and its transparency field; scatter mode |
| FIG-15 | Tabulator table | `table_freighter_fleet.csv` | Column order and titles, decimals, sort/filter/download toggles take effect on the frontend |
| FIG-16 | Leaflet map | `map_ufo_sightings.geojson` | Basemap select, layer style and colour, legend, hover tooltip, extent |
| FIG-17 | Image comparison slider | two media images | Captions; initial handle position |
| FIG-18 | Image carousel | N media images + caption editor | Order, captions, autoplay setting |
| FIG-19 | Plotly map | *Not in the tutorial; needs a fixture* | See §6 |

Additional figure tests:

| ID | Test | Key assertions | M | Dev |
|---|---|---|---|---|
| FIG-20 | **New-post flow:** Publish on a post that has no ID yet does the first save, reloads, then finishes HTML generation (step C3 in the `CLAUDE.md` diagram) | HTML files exist after the single Publish click; no orphaned draft | ✓ | D |
| FIG-21 | **Frontend uses the saved JSON only:** delete the figure's source JSON with `php()` after publishing | The frontend modal and the standalone HTML still render | ✓ | D |
| FIG-22 | Replace the data file (re-upload) and delete it (`custom_file_delete`) | Settings controls rebuild; old file kept for revisions (existing revision test extended) | ✓ | D |
| FIG-23 | Validation | One case per message in `validate_figure()` | ✓ | D |
| FIG-24 | `figure_published` draft is skipped on the frontend (publication gate, step D5 in the diagram) | Tab shows the remaining figures; no errors | ✓ | D |
| FIG-25 | Figure order: two figures on one tab render in `figure_order` | | ✓ | D |
| FIG-26 | Trashing or deleting a figure (`figure-delete-handler.php`) removes its `data/figure_<id>/` folder | | ✓ | D |
| FIG-27 | Figure list columns and filters (`admin-figure-columns.js`) | | | D |

### G. About form

| ID | Test | Key assertions | M | Dev |
|---|---|---|---|---|
| ABT-01 | Tutorial About loads; the box count range shows N boxes | | | D |
| ABT-02 | Validation: blank central main; blank box title or main | | ✓ | D |
| ABT-03 | Edit and add a box → frontend About page shows it | | ✓ | D, P |

### H. WordPress Pages with an instance

| ID | Test | Key assertions | M | Dev |
|---|---|---|---|---|
| PAG-01 | The Instance meta box on a page saves `scene_location`, the navbar flag and the order | | ✓ | D |
| PAG-02 | Page permalink includes the instance slug (`filter_instance_page_link`) and the URL resolves (`resolve_instance_page_request`) | | | D |
| PAG-03 | Page with no instance redirects to home (`graphic_data_page_instance_redirect`) | | ✓ | D |
| PAG-04 | Overview-scene editor notice on the instance's overview page | | | D |

### I. Gutenberg blocks

| ID | Test | Key assertions | M | Dev |
|---|---|---|---|---|
| BLK-01 | *Existing:* post-picker for all 4 blocks | Keep | | D |
| BLK-02 | **Insert Scene** block: pick a tutorial scene → editor preview → publish page → frontend scene works inline; icons open modals through `root-modal` / `modal-bridge`; figure controls apply | | ✓ | D, P |
| BLK-03 | **Insert Modal** block: inline modal with desktop/mobile preview toggle in the editor; frontend shows tabs and figures | | ✓ | D, P |
| BLK-04 | **Insert Figure** block: each figure kind; width/height controls; mobile-only CSS (`@media max-width:768px`); ResizeObserver resizes Plotly on viewport change | | ✓ | D, N, P |
| BLK-05 | **Insert Instance** block: tile renders and links to the overview scene | | ✓ | D, P |
| BLK-06 | Block with a draft figure, or a figure deleted later, shows its empty or error state without JS errors | | ✓ | D |

### J. Tools and admin pages

| ID | Page | Test | M | Dev |
|---|---|---|---|---|
| TL-01 | Tools → **Create SVG** | Fill the form → SVG download. The SVG passes the scene validator and is used by SCN-09 | | D |
| TL-02 | Graphic Data → **Search** | Finds tutorial scenes, modals and figures by title and by post-meta text; result links open the edit screens | | D |
| TL-03 | **Figure Reports** | Report lists the 75 tutorial figures with the right columns; export downloads a valid CSV | | D |
| TL-04 | **Site Checker** | Gather URLs, check URLs in batches (external checks stubbed), alt-text check, structure check. Seed one known defect of each kind and assert it is reported | ✓ | D |
| TL-05 | **Site Analytics** | Page loads; "test connection" with no credentials fails gracefully | | D |
| TL-06 | **Support** | Loads | | D |
| TL-07 | **Content Transfer** | *Existing specs*, kept. Move to nightly. Add the HTML-rebuild queue (`class-figure-html-rebuild.php`) UI | ✓ fresh | D |
| TL-08 | **Revisions** | *Existing.* Extend to scene and figure settings | ✓ | D |
| TL-09 | **Media** | Instance field on attachments; instance filter on grid and list views | ✓ | D |
| TL-10 | **Login** | Custom logo, logo URL, title | | D |
| TL-11 | **Plugin deactivation** | Cleanup dialog: "keep data" keeps everything; "delete data" removes posts, terms, data folder and images | ✓ fresh | D |
| TL-12 | **Frontend edit links** | Admin sees "Edit Scene" / "Edit Modal" / figure edit links (AJAX) on the frontend; anonymous visitors do not | | D |
| TL-13 | **Page title appearance** (`page-title-appearance.js`) | Setting saves and applies on the frontend | ✓ | D |

### K. Roles and permissions

| ID | Test | Key assertions | M | Dev |
|---|---|---|---|---|
| ROL-01 | The profile screen shows the instance picker only when the role is Author; selections save | | ✓ | D |
| ROL-02 | An Author assigned to Instance 2 sees only Instance 2 content in the lists; Pages, Instances and About menus hidden; "New" admin-bar items restricted | | ✓ | D |
| ROL-03 | The Author cannot open an Instance 1 scene's edit URL directly (`restrict_editing`) | | ✓ | D |
| ROL-04 | Editor has full Graphic Data access except admin-only pages (Support, Analytics) | | | D |

### L. Customizer

| ID | Test | Key assertions | M | Dev |
|---|---|---|---|---|
| CUS-01 | Header row enable, background colour, image, alt text, link, breadcrumb name → header and breadcrumb on the frontend | | ✓ | D, P |
| CUS-02 | Site logo and site name row on/off | | ✓ | D, P |
| CUS-03 | **Single Instance View**: front page redirects (302) to that instance's overview scene | | ✓ | D |
| CUS-04 | Theme colours 1–6 appear in the generated CSS and on the expected elements (navbar, modal controls) | | ✓ | D |
| CUS-05 | Header settings validation on save (`validate_header_settings_on_save`) | | ✓ | D |

### M. Crawls (broad and cheap; run on every PR)

| ID | Test | Assertions | Dev |
|---|---|---|---|
| CRL-01 | **Frontend crawl:** visit every published tutorial URL from the manifest: front page, 6 scenes, 3 pages, About, search results, `/f/<id>` and `/m/<id>` shortlinks | HTTP 200 (or the expected 302), no PHP notices, no console errors, no failed same-origin requests, and the main landmark is visible | All |
| CRL-02 | **Admin crawl:** every list screen, every Graphic Data admin page, and the edit screen for **one post per post type per scene** (PR) or **every tutorial post** (nightly, about 145 screens) | Loads with no errors; the form's `waitReady()` resolves | D |
| CRL-03 | **Standalone HTML crawl:** every `data/figure_<id>/` HTML file | Loads; the figure element renders; no errors | D |

### N. Theme frontend (desktop and mobile)

The tutorial scenes cover the scene variants:

| Scene (tutorial_id) | Instance | TOC | Full-screen | Text toggle | Sections |
|---|---|---|---|---|---|
| Overview (6) | 1 | list | yes | toggle_off | — |
| Default (7) | 1 | list | no | none | — |
| Table (8) | 1 | list | no | none | — |
| Space (9) | 1 | list | yes | toggle_off | — |
| Space Base (10) | 2 (single scene) | sectioned_list | yes | toggle_on | 2, separate colours |
| Space Dome (11) | 3 (single scene) | accordion | yes | toggle_on | 2, separate colours |

**N1. Front page, navigation, chrome**

| ID | Test | Dev |
|---|---|---|
| FE-01 | Front page: branding, intro text, code-block starfield, instance-type sections in order, 3 tiles with images, each tile links to its overview scene | All |
| FE-02 | Mobile tiles use the instance's mobile bg/text colours; layout stacks at breakpoints | P, N, T |
| FE-03 | Navbar: instance-type dropdowns list instances; per-instance scene menu follows `scene_order`; pages in the navbar appear at order 8 | D, N |
| FE-04 | Mobile navbar: hamburger opens and closes; dropdowns work by tap; menu closes on navigation | P, T |
| FE-05 | Search dialog: open, cancel, backdrop click closes, submit → results include post-meta matches (`graphic_data_extend_search_to_postmeta`) | All |
| FE-06 | Breadcrumbs on scene, page and About | All |
| FE-07 | Footer: 3 instance footer columns on instance pages, plus the sitewide footer; columns stack on mobile | All |
| FE-08 | About page: central box and 2 boxes | All |
| FE-09 | Example Pages 1–3 render with their instance navbar and image | All |

**N2. Scene page (parameterised over the 6 scenes)**

| ID | Test | Dev |
|---|---|---|
| SC-01 | SVG loads; every icon with a published modal is interactive; orphan icons are translucent (`scene_orphan_icon_action`) and do not respond to clicks (Space scene drone, Space Base helmet figure) | All |
| SC-02 | TOC matches the style: **list** (one item per icon), **sectioned_list** (2 headed groups), **accordion** (2 collapsible panels; expand and collapse) | D, N |
| SC-03 | Hover on an icon or TOC item highlights the pair with the scene/section hover colour; tooltip follows the pointer | D, N |
| SC-04 | Text toggle: `toggle_off` starts hidden, the button shows text; `toggle_on` starts shown; `none` has no button | All |
| SC-05 | Full-screen button present only when set; enter and exit work (webkit path in nightly WebKit) | D, P-ios |
| SC-06 | Scene info and photo accordions: links present; Internal photo opens a site image; External opens in a new tab | All |
| SC-07 | Icon actions: **Modal** opens the modal; **External URL** opens a new tab with the right URL; **Page** navigates to the instance page; **Scene** (Overview) navigates to the target scene | All |
| SC-08 | **Mobile layout:** the icon grid (`mobileHelper`) shows one tile per icon, grouped by section for sectioned and accordion scenes; tap opens the modal; no hover-only UI | P, T |
| SC-09 | Orientation change: portrait → landscape → portrait re-lays out the grid with no errors and no duplicated tiles | L |
| SC-10 | Resize desktop 1440 → 900 → 1440: layout and TOC stay consistent; no duplicated listeners (open a modal afterwards → one modal) | D |
| SC-11 | Width under 512 px on desktop (title container branch in `makeTitle`) | N |

**N3. Modals**

| ID | Test | Dev |
|---|---|---|
| MD-01 | Opens from an icon **and** from a TOC item; shows title, tagline, info and photo links, tab bar | All |
| MD-02 | Tabs: the Image modal (2 tabs) and the Table/Map modals (3 tabs) switch content; only the active tab's figures are visible | All |
| MD-03 | **Deep links:** opening a modal updates the URL to `#<icon>/<tab>`; loading `scene#<icon>/<tab>` directly opens that modal and tab (`handleHashNavigation`); browser Back closes or returns | All |
| MD-04 | Shortlinks `/m/<id>` and `/f/<id>` redirect to the scene with the right hash and open the modal and tab | All |
| MD-05 | Close by X, Escape and backdrop; focus returns to the trigger; page scroll is restored | D, N |
| MD-06 | Mobile modal: full-screen layout; scroll within the modal; close button reachable | P, T |
| MD-07 | Open and close 10 different modals in a row: no errors, no leftover Plotly divs, no growing listener count (a heap or `document.querySelectorAll` count check) | D |
| MD-08 | Logged-in admin sees "Edit Modal" in the modal; anonymous visitors do not (TL-12) | D |

**N4. Figures inside modals (parameterised over the 15 tutorial figures in one scene; the full 75 nightly)**

| ID | Kind | Assertions | Dev |
|---|---|---|---|
| FF-01 | Internal image ×2, External image | `<img>` loaded (`naturalWidth > 0`); alt text; image viewer opens and closes | All |
| FF-02 | Video, Code block | iframe or code window present; size fits the modal | All |
| FF-03 | Plotly bar, Plotly line | `.main-svg` present; **trace count = saved JSON**; hover shows a tooltip (desktop); modebar per config; resizes on tab switch (the hidden-tab sizing bug class) | All |
| FF-04 | Tabulator ×3 (simple / filter-sort / download) | Row count = data rows; header click sorts; filter narrows rows; download button triggers a download with the right file type | All |
| FF-05 | Leaflet ×3 (points / polygons / basemaps) | Feature count = GeoJSON features; legend entries; tiles requested from the right basemap; basemap switch; popup or tooltip on feature click; antimeridian shift for the splashdown data (`shouldShiftLongitudes`) | All |
| FF-06 | Comparison slider | Drag (mouse and touch) moves the clip; captions | All |
| FF-07 | Carousel | Next and previous, dots, keyboard arrows, captions; swipe on touch; reduced-motion disables animation | All |
| FF-08 | Figure info bar | Science and data links (new tab per `link_behavior`); tooltips on hover and focus; index label; short and long captions (expand) | All |
| FF-09 | Figure title alignment, bold and large flags applied | D |

**N5. Quality checks**

| ID | Test | Dev |
|---|---|---|
| QA-01 | Accessibility scan (`@axe-core/playwright`) on the front page, one scene per TOC style, an open modal per figure kind, and About. Fail on *serious* and *critical* only; save the full report | D, P |
| QA-02 | Keyboard only: Tab reaches the TOC items, Enter opens the modal, Tab moves within the modal, Escape closes and focus returns | D |
| QA-03 | Performance budget (smoke level): scene page `load` < X s on Playground; Plotly is not loaded until a Plotly figure is shown | D |

---

## 6. Gaps in the tutorial content

The tutorial content is the fixture, but some features it doesn't use:

| Feature | Recommendation |
|---|---|
| Plotly **map** figure type | Add a tutorial example (simplest), or a test-only fixture created with `php()` |
| Instance with **legacy content = yes** | Test-only fixture (INS-03/INS-07 create it) |
| **Draft** scene, modal or figure | Created in the tests (SCN-11, MOD-10, FIG-24) |
| Orphan action other than `translucent` (e.g. hide) | Test-only: switch one scene and restore |
| Author / Editor users | Created in the test blueprint |
| `figure_internal_url` and title alignment/bold/large set to non-default values | Set on one tutorial figure, or created in FIG-09 |
| Second About page (only one is allowed) | Pin the "only one About" behaviour |

Rule of thumb: **add to the tutorial** what users would benefit from seeing as an example (Plotly map). **Create in tests** what only exists for edge cases (drafts, broken input, roles).

---

## 7. Proposed layout

```
tests/e2e/
  playwright.config.ts          # projects from §3, tag-based grep
  fixtures/
    playground.ts               # site, freshSite/resetSite, php()
    pages.ts                    # adminPage, visitorPage, editorPage, authorPage
    tutorial-manifest.ts        # tutorial_id → post map
    network.ts                  # vendor cache + tile/analytics stubs
    php-notices.ts
  helpers/
    exopite-form.ts  scene-page.ts  modal-dialog.ts  figure.ts  block-editor.ts
  vendor/fetch-vendor.mjs
  specs/
    smoke/            crawl/
    settings/         customizer/      roles/
    admin/instance-type/  admin/instance/  admin/scene/  admin/modal/
    admin/figure/     admin/about/     admin/pages/     admin/tools/
    blocks/
    frontend/home/    frontend/scene/  frontend/modal/  frontend/figures/
    a11y/
    content-transfer/  (existing)
```

---

## 8. Phases

| Phase | Scope | Exit criteria |
|---|---|---|
| **0. Repair and foundations** | P1–P10; fixtures (§4.1); manifest; network stubs; device projects; rewrite the 2 title-based specs; `data-testid` hooks | Existing suite green locally and on GitHub; CRL-01 passes on all device projects |
| **1. Broad safety net** | Crawls (M), settings lifecycle (SET-01–04), read-only form behaviour (INS/SCN/MOD/FIG-01–06, ABT-01), scene and modal frontend (SC, MD) | PR run ≤ 12 min |
| **2. Admin write paths** | Validation (all `validate_*` messages), create flows for every figure kind (F2), instance, scene, modal and about creation, pages, Customizer, settings fields | Every Graphic Data form has at least one create/save test and its validation cases |
| **3. Frontend depth** | Figure-kind interactions (FF), blocks (BLK), mobile, orientation and tablet, deep links and shortlinks | All rows in §5.N pass on all devices |
| **4. Remaining areas** | Roles, Tools, deactivation, a11y, the live-network nightly, WebKit | Nightly matrix green |
| **5. Optional** | Visual regression for a small set (front page, one scene per TOC style, one modal per figure kind, on desktop and phone), with baselines generated on Linux CI only, and the animated starfield and map tiles masked | Decide after Phase 3 |

Rough size: about 230–260 tests after parameterisation. Estimated runtime: PR subset 10–12 min with 4 shards; nightly 35–50 min.

---

## 9. Decisions for you

1. **Seeding path.** Should the suite seed through the **Settings toggle** (the path users take, slower, done once per worker) or keep the blueprint `runPHP` path with a parity test (SET-04)? *Recommendation:* refactor so both paths call one plugin method. Then the blueprint stays fast and the parity test becomes trivial.
2. **Tablet behaviour.** `deviceDetector` calls the iPad a tablet, but `isMobile()` returns false for it, so iPads get the desktop scene layout. Is that intended? The tests will pin whichever behaviour you confirm.
3. **`data-testid` hooks.** OK to add them to plugin and theme markup (frontend mostly)?
4. **Plotly map.** Add it to the tutorial content, or keep it test-only?
5. **WebKit.** Nightly only (recommended), or on every PR?
6. **Visual regression.** In scope now, or after Phase 3?
7. **Accessibility gate.** Should serious/critical axe findings fail the build from the start, or be reported only until the existing backlog is fixed?

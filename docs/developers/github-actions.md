---
title: GitHub Actions
parent: Developers
nav_order: 5
permalink: /developers/github-actions/
---

# GitHub Actions
{: .no_toc }

What GitHub runs by itself when code changes, and every night: what each workflow checks or builds, when it runs, what to do when one fails, and how to run the same checks on your own computer.
{: .fs-5 .fw-300 }

<details open markdown="block">
  <summary>On this page</summary>
  {: .text-delta }
1. TOC
{:toc}
</details>

## At a glance

| Workflow | What it does | Pull request to `main` | Push to `main` | Every night | Usual time |
|:--|:--|:--|:--|:--|:--|
| [Tests](#tests) | Uses the plugin and theme in a real WordPress site, as visitors and editors do | Yes ¹ | Yes ¹ | Yes, a longer version | 30 to 50 minutes |
| [Code Quality](#code-quality) | Reads the code for mistakes and style, without running it | Yes ² | Yes ² | No | 3 minutes |
| [Generate API Documentation](#generate-api-documentation) | Writes the PHP and JavaScript reference on this site | No | Yes ³ | No | 2 minutes |
| [pages-build-deployment](#pages-build-deployment) | Publishes this documentation site | No | Yes, always | No | 1 minute |

¹ Only if the plugin, the theme, `tests/`, the root `package.json` or `package-lock.json`, or the workflow itself changed.<br>
² Only if the plugin or the theme changed.<br>
³ Only if the plugin, the theme or the settings of the documentation tools changed.

The first three are files in [`.github/workflows/`](https://github.com/ioos/sanctuarywatch_graphicdata/tree/main/.github/workflows), and can also be started by hand. GitHub provides the last one.

Results are on the repository's [Actions tab](https://github.com/ioos/sanctuarywatch_graphicdata/actions), and as a green check or red cross next to each commit and pull request.

## Tests

File: `e2e.yml`. This is the workflow that tells you whether something is broken. These are its jobs, with the names that you see in the list on the left of a run's page.

| Job | What it checks | When |
|:--|:--|:--|
| **Unit tests** | Small parts of the code on their own: how charts, carousels and sliders order and draw their data, whether scripts find the address of a site in a subfolder, and whether files exported with an older version of Content Transfer can still be imported | Always |
| **Block builds are up to date** | Builds the four editor blocks again and compares them with the built files in the repository. They have to be the same | Always |
| **Playwright**, in six parts, such as "Playwright (PHP 8.3, WordPress 6.8, part 1 of 6)" | The end-to-end tests: a browser uses a WordPress site that has the tutorial content. They cover the public pages, edit forms, figures, admin tools, permissions, accessibility and HTML standards. [All tests, by subject]({{ '/developers/playwright-tests/' | relative_url }}) | Always |
| **Pictures** | Whether the public pages and the plugin's admin screens still look like their approved pictures. See [Pictures of the screens](#pictures) | Always |
| **Playwright, Safari**, in two parts | The public pages in Safari's engine, as a Mac, an iPhone and an iPad | At night |
| **Playwright, Firefox** | The public pages in Firefox, as a computer | At night |
| **Playwright, touchscreen computer** | The public pages on a computer with a touchscreen | At night |
| **Playwright, current iPad** | The public pages on an iPad that identifies itself as a Mac, as current ones do | At night |
| **Playwright, real internet** | Figures and modals with the real Plotly, maps and other outside files, instead of saved copies | At night |
| **Playwright, subfolder** | Scenes, modals and figures on a site in a folder of its domain, such as `example.org/graphicdata` | At night |
| **Playwright, MySQL** | The tests that depend on the plugin's and theme's own database queries, on a site with a MySQL server: installing and removing, the tutorial content, lists, search, scenes, modals, figures and Content Transfer. Also how much of the database a page reads on a [site with thousands of posts]({{ '/developers/playwright-tests/' | relative_url }}#large-site) | At night |

The end-to-end tests are split into six parts that run at the same time, because one after the other would take too long. The name of each of these jobs says which versions of PHP and WordPress its test site has, and which part it is. A push or pull request has six of them, with PHP 8.3 and WordPress 6.8. The night has eighteen: the same six parts with three pairs of versions.

### By day and by night

Nearly every test runs all the time. The night repeats them in more situations, and adds 21 tests of updates and 10 of a large site:

| | Pull request or push | Night |
|:--|:--|:--|
| **PHP and WordPress** | PHP 8.3 with WordPress 6.8 | Also PHP 7.4 with WordPress 6.8, and PHP 8.4 with the newest WordPress |
| **Tutorial content** | One of each kind of figure and edit form | Every figure and edit form |
| **Public pages** | Chrome's engine, as a computer, a phone and a tablet | Also Safari's engine, as a Mac, an iPhone and an iPad; Firefox, as a computer; and a touchscreen computer and a current iPad |
| **Updates from older versions** | Whether content of version 1.9.0 still opens and can be saved | Also installs updates in each way that WordPress offers, and tests all content of version 1.9.0 and of the latest release. [The tests]({{ '/developers/playwright-tests/' | relative_url }}#updates-night) |
| **Plotly, maps and other outside files** | Saved copies | Saved copies, and one run with the real ones |
| **Database** | SQLite, which the test server brings | Also MySQL, which most real sites have |
| **Address of the site** | At the top of its domain, and a dozen tests in a subfolder | Also the tests of scenes, modals and figures in a subfolder |

The nightly run is scheduled for 08:17 UTC. GitHub often starts scheduled runs hours late. It runs even if nothing has changed, because a new version of WordPress or a change at an outside service can break something too. Starting the workflow by hand also runs the nightly version.

A newer push to the same branch cancels a run that is still going.

### Pictures of the screens
{: #pictures }

The other tests check that things are there and work. They would still pass if a color changed, a font was missing or two buttons overlapped. So the job **Pictures** takes a picture of 50 screens, 39 of them in the admin area, and compares each with a picture that was approved before. The public ones are also taken as a phone sees them. [All screens]({{ '/developers/playwright-tests/' | relative_url }}#pictures)

It is strict: about 100 pixels may differ, which is less than the smallest button. What changes by itself, such as dates and WordPress's news about updates, is made the same or hidden.

**When it is red,** the summary at the bottom of the run's page lists the screens that look different. Download `playwright-report-pictures` there, unpack it and open `index.html`: for each screen it shows the approved picture, the new one, and the difference.

- **The screen shouldn't have changed:** correct the plugin or theme.
- **The screen looks as it should now:** approve the new picture, as follows.

**To approve new pictures:**
{: #approve-pictures }

1. Delete any older `new-pictures` from your Downloads folder, so that you don't copy outdated pictures. Then download `new-pictures` at the bottom of the run's page, under "Artifacts". It only has the pictures that differ, or that are of a new screen.
2. Look at every one of them: from now on, this is how the screen has to look.
3. Copy them over the old ones, from the root of the repository. Don't drag the folders there in the Finder of a Mac: "Replace" would delete all other pictures.

   ```bash
   cp -R ~/Downloads/new-pictures/. tests/e2e/pictures/approved/
   ```

   If your browser didn't unpack the download, this does both:

   ```bash
   unzip -o ~/Downloads/new-pictures.zip -d tests/e2e/pictures/approved
   ```

4. Commit them, together with the change that they belong to if you can. If a screen has a new name or is gone, delete its old picture.

{: .note }
**Only approve pictures that GitHub made.** Each kind of computer draws text a little differently, so one from your own computer would never match. To see what a change does before you push it, [compare the screens on your own computer](#pictures-on-your-own-computer): that needs no approved pictures.

If nearly every picture differs at once and you didn't change much, the fonts or the browser on GitHub's computers have probably changed, for example with an update of Playwright. Check a few, then approve them all.

To keep `main` from turning red when you change a screen on purpose, see [A change in the look and feel]({{ '/developers/playwright-tests/' | relative_url }}#changing-the-look).

### Slow and skipped tests

At the bottom of a run's page, each Playwright job has a summary, "Slow and skipped tests". It names the slow files and the skipped tests, with the reason why that is fine. Many tests are skipped on purpose, because they are about something that a device doesn't have, such as a keyboard on a phone.

| What you see | What it means |
|:--|:--|
| ✅ No unexpected slow or skipped tests | Everything slow or skipped is on the list |
| ⚠️ Slower than expected | A file took over 5 minutes and isn't on the list, or took longer than the list allows. The run stays green, but look into it |
| ❌ Skipped, but not on the list | Something is no longer tested. The run turns red |

The list is `tests/e2e/fixtures/known-slow-and-skipped.ts`. The README of the tests explains how to add to it.

### If it fails

1. Open the run and the job with the red cross. The summary names each test that failed, with the error. If it failed because you changed something on purpose, see [When you change Graphic Data on purpose]({{ '/developers/playwright-tests/' | relative_url }}#changing).
2. For the Playwright jobs, download the report at the bottom of the run's page. Its name starts with `playwright-report-` and ends with the job it belongs to, such as `playwright-report-php8.3-wp6.8-part1`. It has screenshots, videos and a step-by-step recording of each failure, and is kept for 14 days.
3. If **Pictures** failed, see [Pictures of the screens](#pictures). If **Block builds are up to date** failed, run the `build:insert-…` scripts in `plugins/graphic_data_plugin/` and commit the result.
4. Run the test that failed [on your own computer](#on-your-own-computer), correct the cause, and run it again.

{: .note }
A test for a known bug is *expected* to fail, and doesn't turn the run red. It does once the bug is fixed: then the test has to be told so. The README explains how.

## Code Quality

File: `code-quality.yml`. It reads the code without running it. Four jobs run at once, with six checks, and each check turns the run red when it finds a **new** error.

The quality of the HTML is checked too, but in the [Tests](#tests) workflow: PHP and scripts put the HTML together, so it is only complete once the site runs. It is the last row of the table.

| Job | Check | What it looks at | List of known errors |
|:--|:--|:--|:--|
| **ESLint Analysis** | ESLint | JavaScript files: mistakes, WordPress's coding standards and layout | `eslint-baseline.json` |
| | ESLint, inside PHP | JavaScript in `<script>` tags and in attributes such as `onclick`, in PHP files | None: every error counts |
| **TypeScript checkJs Analysis** | TypeScript | Wrong types in JavaScript files, such as a value that may be missing or a misspelled property | `typecheck-js-baseline.json` |
| **Stylelint Analysis** | Stylelint | CSS files, against WordPress's coding standards | `stylelint-baseline.json` |
| **PHPStan & PHPCS Analysis** | PHPStan | Mistakes and wrong types in PHP, at level 9, the strictest | `phpstan-baseline.neon` |
| | PHPCS | PHP against WordPress's coding standards: layout, comments, names and security | `phpcs-baseline.json` |
| **Playwright**, in the [Tests](#tests) workflow | HTML | The HTML of public pages, modals, standalone figures and admin screens. It has to be valid by the [W3C's validator](https://validator.w3.org/nu/), and follow [WordPress's coding standards for HTML](https://developer.wordpress.org/coding-standards/wordpress-coding-standards/html/), except for indentation. See [HTML](#html) | None are allowed |

The six checks of this workflow look only at `plugins/graphic_data_plugin/` and `themes/graphic_data_theme/`. They skip what isn't written by hand here: `node_modules/`, `vendor/`, the `build/` folders, minified files and the bundled `admin/exopite-simple-options/`.

### In short: how to pass
{: #how-to-pass }

1. Install the tools once, from the repository root, with the versions that GitHub uses. You need Node 24, PHP and [Composer](https://getcomposer.org/).

   ```bash
   npm ci
   composer install
   ```

2. Write new code by the rules for [JavaScript](#javascript), [CSS](#css), [PHP](#php) and [HTML](#html) below.
3. Run the checks for the files you changed, from the repository root. Each takes less than half a minute, except the one for HTML: that takes about two minutes, once its test site is built.

   | You changed | Command | It passes if it says |
   |:--|:--|:--|
   | JavaScript | `npm run lint:js:new` | "0 new" |
   | JavaScript | `npm run typecheck:js` | "0 new" |
   | CSS | `npm run lint:css:new` | "0 new" |
   | PHP | `npm run lint:php:new` | "0 new" |
   | PHP | `composer phpstan` | "No errors" |
   | JavaScript inside PHP | `npm run lint:php-js` | "Total: 0 errors" |
   | HTML, in PHP or JavaScript | `npm run test:html`, in `tests/e2e/` ([set it up first](https://github.com/ioos/sanctuarywatch_graphicdata/blob/main/tests/e2e/README.md#setup)) | "passed", and no "failed" |

4. Correct every new error in the code. Don't add it to the list of known errors.

{: .note }
**Is `main` red already?** Then your run is red too, even if your code is right. At the end of December 2026 that is so for TypeScript (38 errors) and PHPStan (35 errors). Compare with the [last run on `main`](https://github.com/ioos/sanctuarywatch_graphicdata/actions/workflows/code-quality.yml?query=branch%3Amain): what counts is that you add none.

### What counts as new

A *baseline* is a list of the errors that were there before the check was added. They are allowed, so that only new ones fail. No baseline keeps line numbers, so moving code around within a file is safe.

- **ESLint, Stylelint and PHPCS** count the errors for each file and rule. If a file had five errors of a rule, five are fine and a sixth fails.
- **TypeScript and PHPStan** count them for each file and message.
- **Warnings never fail,** such as ESLint's for a variable that isn't used.

Three things can surprise you:

- **A file with a new name has no known errors.** If you rename, move or split a file, all its old errors look new. This is the one good reason to update the baseline without having corrected anything; see [below](#updating-a-baseline).
- **The log can't always say which error is new.** For "1 new, 5 known. The new one(s) are among these", look for the lines that you changed.
- **A run can be green with errors in it.** It means that nothing got worse. To see the known errors too, use `npm run lint:js`, `lint:css`, `lint:php` or `typecheck:js:all`.

### JavaScript

This passes ESLint and TypeScript:

```js
/**
 * Shows a message in a field of a form.
 *
 * @param {string} fieldId The ID of the field.
 * @param {string} message The text to show.
 * @param {string} [color] Its color, if not the usual one.
 * @return {boolean} Whether the field is there.
 */
function showMessage(fieldId, message, color) {
	const field = /** @type {HTMLInputElement | null} */ (
		document.getElementById(fieldId)
	);
	if (field === null) {
		return false;
	}
	field.value = message;
	if (color) {
		field.style.color = color;
	}
	return true;
}

showMessage('figure-message', 'Saved');
```

**Layout** is checked by [Prettier](https://prettier.io/), through ESLint, and is the most common error (`prettier/prettier`). Indent with tabs, keep lines within 80 characters, use single quotes, end statements with a semicolon, and put a comma after the last item of a list that has several lines. **Don't put spaces inside parentheses:** `showMessage(id, text)`, not `showMessage( id, text )`. WordPress's own JavaScript has them, and so does PHP in this repository, but Prettier refuses them here.

ESLint can do the layout for you. In a new file, let it correct everything:

```bash
npx eslint --fix plugins/graphic_data_plugin/admin/js/your-new-file.js
```

In an older file, that also changes the layout of code that you didn't touch, and makes your change hard to review. There, correct only your own lines.

**Other rules that often fail:**

| Rule | What to do |
|:--|:--|
| `camelcase` | Name variables and functions `likeThis`, not `like_this`. Properties may have any name, such as `data.figure_title` |
| `prefer-const`, `no-var` | Use `const`, or `let` if the value changes. Never `var` |
| `eqeqeq` | Compare with `===` and `!==` |
| `curly` | Put braces around the body of every `if`, `else` and loop, even if it is one line |
| `dot-notation` | Write `item.name`, not `item['name']` |
| `no-shadow` | Don't give a variable the name of one outside the function |
| `no-nested-ternary`, `no-else-return` | Use `if` instead of `a ? b : c ? d : e`, and leave out `else` after a `return` |
| `no-alert` | Show messages on the page, not with `alert()` or `confirm()` |
| `no-undef` | Declare variables. If WordPress or a `<script>` tag provides it, see below |
| `jsdoc/…` | A function doesn't need a comment. If it has one, list every parameter with its type and right name, and write `@return`, not `@returns` |

**TypeScript** reads the same files, and takes the types from the comments. What its errors mean:

| Error | Usual cause | What to do |
|:--|:--|:--|
| TS2339, "Property 'value' does not exist on type 'HTMLElement'" | `getElementById()` and `querySelector()` can return any kind of element | Say which it is, with `/** @type {HTMLInputElement} */ (…)` as in the example. Or check it with `if (field instanceof HTMLInputElement)` |
| TS2339 or TS2551, "… does not exist on type 'Window & typeof globalThis'" | A new variable on `window` | Add it to `interface Window` in `types/globals.d.ts` |
| TS2304, "Cannot find name" | A misspelled or missing variable, so often a real bug; or one that a `<script>` tag provides | Correct it. If it is provided, add it to `types/globals.d.ts` and to `globals` in `.eslintrc.json` |
| TS2307, "Cannot find module '@graphic-data/…'" | A new script module | Add its name and file to `paths` in `plugins/graphic_data_plugin/jsconfig.json` |
| TS2554, "Expected 1 arguments, but got 2" | A parameter that the comment or the function doesn't have, or that is optional | Correct the call. For an optional one, put brackets around its name: `@param {string} [color]` |
| TS2345, TS2322, TS2740, "is not assignable to" | A value of another type, or an object without all its properties | Correct the value, or the type in the comment. Mark a property that may be missing with a question mark: `{height: number, onError?: Function}` |

**New folder of JavaScript?** If ESLint says "'import' and 'export' may appear only with 'sourceType: "module"'", add the folder to `overrides` in `.eslintrc.json`, next to the others.

**JavaScript inside PHP files** follows the same rules, except those for layout and `no-alert`. A `<script>` with PHP in it isn't checked, because it is only complete once PHP has run. For more than a few lines, make a JavaScript file.

### CSS

This passes Stylelint:

```css
/* The message above a figure. */

.figure-message {
	margin: 0;
	color: #fff;
	font-weight: 700;
}

.figure-message a {
	color: inherit;
}
```

| Rule | What to do |
|:--|:--|
| `selector-class-pattern`, `selector-id-pattern` | Name classes and IDs `like-this`: lowercase, with hyphens. Not `likeThis` or `like_this` |
| `rule-empty-line-before`, `comment-empty-line-before` | Leave an empty line before each rule and each comment |
| `no-descending-specificity` | Put general selectors before specific ones: `a` before `.menu a` |
| `no-duplicate-selectors` | Keep everything for a selector in one place |
| `color-named`, `color-hex-length` | Write colors as `#fff`, not `white` or `#ffffff` |
| `length-zero-no-unit` | Write `0`, not `0px` |
| `font-weight-notation` | Write `700`, not `bold` |
| `selector-pseudo-element-colon-notation` | Write `::before`, not `:before` |

`npx stylelint --fix path/to/file.css` corrects some of these. As with ESLint, use it on new files.

### PHP

This passes PHPCS and PHPStan:

```php
<?php
/**
 * Messages above figures.
 *
 * @package Graphic_Data
 */

/**
 * Shows the messages of a figure.
 *
 * @param int                   $figure_id The ID of the figure.
 * @param array<string, string> $labels    Labels, by the name of their field.
 * @return void
 */
function graphic_data_show_messages( int $figure_id, array $labels ): void {
	foreach ( $labels as $key => $label ) {
		$value = get_post_meta( $figure_id, $key, true );
		if ( ! is_string( $value ) || '' === $value ) {
			continue;
		}
		printf( '<p>%1$s: %2$s</p>', esc_html( $label ), esc_html( $value ) );
	}
}
```

**PHPCS** checks how the code is written:

| Subject | What to do |
|:--|:--|
| Layout | Indent with tabs. Put spaces inside parentheses, `foo( $a )`, and braces around the body of every `if` and loop |
| Comparisons | Put the fixed value first: `'' === $value` |
| Names | Start functions, classes, constants, hooks and global variables with `graphic_data_`, `Graphic_Data_` or `GRAPHIC_DATA_` |
| Comments | Give every function and class a comment, with each `@param`, its type and what it is, and `@return` |
| Output | Escape everything where it is printed: `esc_html()`, `esc_attr()`, `esc_url()` or `wp_kses_post()` |
| Input | Before using `$_POST` or `$_GET`, check the nonce and that the value is there. Then use `wp_unslash()` and a function such as `sanitize_text_field()` or `absint()` |
| Database | Put values in queries with `$wpdb->prepare()` |
| Texts | Use the text domain `graphic-data`, and escape: `esc_html__( 'Save', 'graphic-data' )` |
| Short forms | `$a ?: $b` isn't allowed. `$a ?? $b` and `[ 1, 2 ]` are |

`vendor/bin/phpcbf path/to/file.php` corrects most of the layout.

**PHPStan** checks what the values can be:

| Message | What to do |
|:--|:--|
| "has parameter … with no type specified", "has no return type specified" | Add the type to the function, or to its comment |
| "no value type specified in iterable type array" | Say in the comment what is in the array: `array<string, string>`, `int[]`, or `array<string, mixed>` if it can be anything |
| "Cannot cast mixed to string", "expects string, mixed given", "Cannot access offset … on mixed" | `mixed` means that it could be anything. That is so for `get_post_meta()`, `get_option()`, `$_POST` and decoded JSON. Check the value first, with `is_string()`, `is_array()` or `is_numeric()` |
| "expects string, string\|false given" | The function returns `false` when it fails, as `get_permalink()` does. Deal with that case, or write `(string) get_permalink( $id )` if an empty text is fine |
| "expects string, int given" | Convert it: `esc_attr( (string) $id )` |
| "generic class WP_REST_Request but does not specify its types" | Keep `@param WP_REST_Request $request` for PHPCS, and add `@phpstan-param WP_REST_Request<array<string, mixed>> $request` for PHPStan |
| "Ignored error pattern … is expected to occur 1 time, but occurred 2 times" | You added one more of a known error. Correct the new one |

{: .note }
The plugin supports PHP 7.4, but these checks don't notice newer syntax, such as `match`. The [nightly tests]({{ '/developers/playwright-tests/' | relative_url }}) with PHP 7.4 do.

### HTML

This passes the HTML check:

```html
<section class="figure-message" id="figure-message-7">
	<h2>Water temperature</h2>
	<p>Measured at the surface,<br />every hour.</p>
	<img src="stations.png" alt="Map of the stations" />
</section>
```

| Standard | What to do |
|:--|:--|
| Valid HTML, by the W3C's validator | Close every tag, and in the right order |
| | Put elements only where they are allowed: no `<p>` inside a `<h4>`, and no `<div>` inside a `<span>` |
| | Use an ID only once on a page |
| | Give every `<img>` an `alt` and a `src` |
| | Don't skip a level of heading: after an `<h2>` comes an `<h3>`, not an `<h4>` |
| WordPress's coding standards | Write tags and attributes in lowercase: `<p class="a">`, not `<P CLASS="a">` |
| | Put values in quotes: `class="a"`, not `class=a` |
| | Put a space before the slash of a tag that closes itself: `<br />`, not `<br/>` |

The HTML is checked as the server sends it and as scripts write it, before the browser repairs it. That is why a page can look right and still fail. Indentation isn't checked, and neither are mistakes of WordPress itself.

Unlike in the other checks, there are no known errors that are allowed: any mistake fails the test. [What it opens]({{ '/developers/playwright-tests/#standards' | relative_url }}) is on the page about the Playwright tests.

### If a rule is wrong for your case

Sometimes the code is right and the rule isn't. Then allow that one line, name the rule, and give the reason:

```js
// eslint-disable-next-line no-alert -- Leaving the page can't wait for a message on it.
// @ts-expect-error -- Only on these pages.
```

```css
/* stylelint-disable-next-line selector-id-pattern -- An ID of the infographic. */
```

```php
echo $html; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- Escaped in get_html().
$text = (string) $value; // @phpstan-ignore cast.string (Always a text or a number.)
```

The first two lines go right above the code they are about, and so does the one for CSS. The other checks print the name of the rule with the error. For PHPStan, use `composer phpstan -- -v`. Don't switch a rule off for a whole file.

### Updating a baseline

Do this in two cases: you corrected known errors, so the list can be shorter; or a file has a new name.

| Check | Command |
|:--|:--|
| ESLint | `npm run lint:js:baseline` |
| TypeScript | `npm run typecheck:js:baseline` |
| Stylelint | `npm run lint:css:baseline` |
| PHPCS | `npm run lint:php:baseline` |
| PHPStan | `composer phpstan:baseline` |

These write down **all** errors there are now, new ones included. So look at the changed file before you commit it: numbers should only go down, or move to the new name. Don't use these commands to get rid of a new error.

### If it fails

1. Open the run and the job with the red cross. The failed step lists the new errors, with file and line. On a pull request, most are also shown next to the code.
2. Run the same check on your own computer, with the command from [In short](#how-to-pass), and correct the errors.
3. For more, there are full reports at the bottom of the run's page, for 30 days. They have the known errors too.

A job can also fail before its check starts: `npm ci` stops if `package.json` and `package-lock.json` don't match, and `composer validate` if `composer.json` has a mistake. For the first, run `npm install` and commit the lock file.

## Run everything on your own computer
{: #on-your-own-computer }

You can run every check of the [Tests](#tests) and [Code Quality](#code-quality) workflows yourself, for example before you push. You don't need a WordPress site for it: the tests make their own.

The commands are for the terminal of a Mac or of Linux. On Windows, use them inside [WSL](https://learn.microsoft.com/windows/wsl/install).

### Set up once

You need:

- a clone of the [repository](https://github.com/ioos/sanctuarywatch_graphicdata)
- [Node](https://nodejs.org/) 24.18 or newer, which brings npm
- PHP 8.2, 8.3 or 8.4, and [Composer](https://getcomposer.org/), for the checks of the PHP code
- about 5 GB of free space, mostly for the browsers and the test sites

Then install the tools. Start in the root of the repository:

```bash
npm ci
composer install
(cd plugins/graphic_data_plugin && npm ci)
(cd tests/e2e && npm ci && npm run install:browsers)
```

On Linux, the browsers may also need some system libraries: run `npx playwright install-deps` in `tests/e2e/`. Java, for the check of the HTML, is downloaded if you don't have version 11 or newer.

Do this again after you pull a change to a `package-lock.json` or to `composer.lock`.

### Before every push: the quick checks

These take about half a minute together. Run them in the root of the repository:

```bash
npm run lint:js:new
npm run lint:php-js
npm run typecheck:js
npm run lint:css:new
npm run lint:php:new
composer phpstan
npm run test:unit
php tests/content-transfer/schema-upgrade.test.php
```

The first six are the Code Quality workflow. [How to pass](#how-to-pass) says what each of them should answer. The last two are the job "Unit tests".

If you changed a block, or any JavaScript of the plugin that draws scenes, modals or figures, build the blocks and the script of the figures' own pages again, as the job "Block builds are up to date" does:

```bash
cd plugins/graphic_data_plugin
npm run build:insert-figure
npm run build:insert-modal
npm run build:insert-scene
npm run build:insert-instance
npm run build:figure-page
git status --short blocks includes/figures/page
```

If the last command lists files in a `build/` folder, commit them with your change.

### The Playwright tests, as by day

Run these in `tests/e2e/`:

| To run | Command |
|:--|:--|
| Everything that a push runs | `npm run typecheck`, then `npm test` |
| One file | `npx playwright test specs/forms/scene.spec.ts` |
| One test, by a part of its name | `npx playwright test specs/forms/modal.spec.ts -g "no icon"` |
| Only what failed the last time | `npx playwright test --last-failed` |
| The report of the last run, with pictures and recordings | `npm run test:report` |

`npm test` takes about an hour, as one computer does what GitHub shares among six. While you work, the files that test your change are enough; [Playwright tests]({{ '/developers/playwright-tests/' | relative_url }}) says which those are.

Three things to know:

- **The first run builds a test site,** which takes about 5 minutes. Later runs use it again, until the tutorial content or the code of figures changes. Let one short test build it, such as `npx playwright test specs/smoke`, before you start several runs at once.
- **The tests of updates need the tags of the repository,** as they start from older versions: run `git fetch --tags` once. The first time, they also build a site of each of those versions, which takes about 3 minutes more.
- **Don't change the plugin, the theme or the tests while tests run.** They use the files in your folder, not a copy.
- **Look at the end of the output for "Skipped, but not on the list".** Your own run only mentions it, but on GitHub it turns the run red. See [Slow and skipped tests](#slow-and-skipped-tests).

### How the screens look: before and after your change
{: #pictures-on-your-own-computer }

Also in `tests/e2e/`:

```bash
npm run test:pictures
```

This takes a picture of every screen with the plugin and theme of `main`, then with yours, and compares the two. If something differs, a report opens with the picture before, the one after, and the difference. Press Ctrl+C in the terminal to close it.

Both pictures come from your own computer, so it doesn't matter which fonts it has, or that GitHub and your coworkers see slightly different ones. Nothing has to be approved or committed.

It takes three to four minutes. If the code of figures or the tutorial content differs from `main`, the first run also builds a second test site, which takes about 5 minutes more.

| To compare | Command |
|:--|:--|
| Only some screens, by a part of their [name]({{ '/developers/playwright-tests/' | relative_url }}#pictures) | `npm run test:pictures -- -g "filled form"` |
| With another version than `main` | `npm run test:pictures -- --base=v1.11.0`, or a branch or commit |

"`main`" is the version on GitHub that your work started from. Changes that others have pushed since then don't show up as yours. Neither does a mistake that `main` already has: for that, GitHub compares with the approved pictures.

### The Playwright tests, as at night

Also in `tests/e2e/`. Each line is what one or more jobs of the nightly run do:

| Job on GitHub | Command | Time on GitHub |
|:--|:--|:--|
| PHP 8.3, WordPress 6.8, all six parts | `GD_FULL=1 npm test` | 2 hours |
| PHP 7.4, WordPress 6.8, all six parts | `GD_PHP=7.4 GD_FULL=1 npm test` | 2½ hours |
| PHP 8.4, newest WordPress, all six parts | `GD_PHP=8.4 GD_WP=latest GD_FULL=1 npm test` | 2¾ hours |
| Only the updates, which are also in the three above | `npm run test:updates` | Not known yet; 25 minutes on a Mac, with building its sites |
| Safari, both parts | `npm run test:webkit` | 40 minutes |
| Firefox | `npm run test:firefox` | 15 minutes |
| Touchscreen computer | `npm run test:touch` | 15 minutes |
| Current iPad | `GD_BROWSER=webkit npm run test:touch` | 15 minutes |
| Real internet | `GD_LIVE_NETWORK=1 npx playwright test specs/frontend/modals.spec.ts specs/frontend/figures.spec.ts --project=desktop` | 10 minutes |
| Subfolder | `GD_FOLDER=graphicdata npx playwright test specs/frontend/scenes.spec.ts specs/frontend/modals.spec.ts specs/frontend/figures.spec.ts --project=desktop` | 15 minutes |
| MySQL | `npm run test:mysql`, which runs all tests as a computer. See [the note about MySQL](#mysql) | Not known yet; an hour on a Mac |

The times are those of all parts added together, in December 2026. A recent computer is faster. You don't need PHP 7.4 or another WordPress on your computer for this: the tests download the versions they need, and build a test site for each pair once.

{: #mysql }
**MySQL:** if you have [Local](https://localwp.com/) or MySQL 8 on your computer, the tests start a server of their own and stop it afterwards. They never use the databases of your sites. Another server works too, such as one in Docker: put `GD_MYSQL=root:password@127.0.0.1:3306` before the command, with its own user, password and address. GitHub does that. The tests only make and delete databases whose name starts with `gd_e2e_`. To run the same tests as the job, copy the list from `args` in `e2e.yml`.

To run only some tests in one of these situations, name them at the end, after `--` if the command starts with `npm`:

```bash
GD_PHP=7.4 npx playwright test specs/forms/scene.spec.ts
npm run test:webkit -- specs/frontend/modals.spec.ts
```

To do the whole night, run the commands one after another, not at the same time: they would slow each other down until tests fail. Each run replaces the report of the one before. To keep them all, give each its own folder, for example with `PLAYWRIGHT_HTML_OUTPUT_DIR=.cache/report-firefox` before the command. Git ignores the folder `.cache/`, and `npx playwright show-report .cache/report-firefox` opens the report. On a Mac, `caffeinate -i` right before `npm` or `npx` keeps the computer awake: `GD_FULL=1 caffeinate -i npm test`.

### If your result differs from GitHub's

- **You see errors that you didn't make.** TypeScript and PHPStan already find errors in `main`; see [the note about that](#how-to-pass).
- **It fails on GitHub, but not for you.** Use the versions of the job that failed, as in the table above. If it still passes, it may be a matter of speed: GitHub's computers are slower. Repeat the test with `--repeat-each=10`.
- **It fails for you, but not on GitHub.** Pull, then install the tools again. If that doesn't help, build the test site anew with `GD_FRESH=1` before the command.

The [README of the tests](https://github.com/ioos/sanctuarywatch_graphicdata/blob/main/tests/e2e/README.md) has more: all settings, how to step through a test, and what common messages mean.

The other two workflows test nothing, so there is nothing to run before a push.

## Generate API Documentation

File: `phpdoc.yml`. It reads the comments in the code and writes two parts of this site:

- the [PHP reference]({{ '/function_documentation.html' | relative_url }}), with phpDocumentor, in `docs/function_documentation/`
- the [JavaScript reference]({{ '/js_reference.html' | relative_url }}), with TypeDoc, in `docs/js_documentation/`

If anything changed, it **commits the result to `main` itself**, as `github-actions[bot]`, with the message "docs: Update function documentation [skip ci]". So:

- After pushing to `main`, pull before you push again, or Git may refuse the push.
- Don't edit files in those two folders. The next run replaces them. Change the comments in the code instead.

It is the only workflow that changes the repository.

## pages-build-deployment

GitHub's own workflow for [GitHub Pages](https://docs.github.com/en/pages). It builds this site from the `docs/` folder on `main` and publishes it, after every push and after each commit of the workflow above. It has no file in the repository; its settings are in the repository's **Settings → Pages**.

If it fails, the site stays as it was. The usual cause is a mistake in a page of `docs/`, and the log names the file.

## Good to know

- **To start one by hand:** Actions tab → the workflow's name → **Run workflow**. You need write access to the repository.
- **Nothing blocks a merge.** `main` isn't protected, so a pull request with a red cross can be merged. To change that, add a branch protection rule in **Settings → Branches** and choose the checks that have to pass.
- **Contributors from outside** may need a maintainer to approve their workflow runs. Until then the run says "Action required" and nothing is checked.
- **The nightly run can stop.** In a public repository, GitHub turns scheduled workflows off after 60 days without activity, and says so on the Actions tab.
- **When you add or change a workflow,** update this page.

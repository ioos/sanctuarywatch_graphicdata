---
title: GitHub Actions
parent: Developers
nav_order: 5
permalink: /developers/github-actions/
---

# GitHub Actions
{: .no_toc }

What GitHub runs by itself when code changes, and every night: what each workflow checks or builds, when it runs, and what to do when one fails.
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

File: `e2e.yml`. This is the workflow that tells you whether something is broken. It has four kinds of jobs.

| Job | What it checks | When |
|:--|:--|:--|
| **Unit tests** | Small parts of the code on their own: how charts, carousels and sliders order and draw their data, and upgrades of Content Transfer files | Always |
| **Block builds are up to date** | Builds the four editor blocks again and compares them with the built files in the repository. They have to be the same | Always |
| **Playwright (PHP …, WordPress …, part … of 6)** | The end-to-end tests: a browser uses a WordPress site that has the tutorial content. They cover the public pages, edit forms, figures, admin tools, permissions, accessibility and HTML standards. The tests are split into six parts that run at once | Always |
| **Playwright, …** | The public pages on more kinds of devices, and figures and modals with the real internet | At night |

### By day and by night

| | Pull request or push | Night |
|:--|:--|:--|
| **PHP and WordPress** | PHP 8.3 with WordPress 6.8 | Also PHP 7.4 with WordPress 6.8, and PHP 8.4 with the newest WordPress |
| **Tutorial content** | One of each kind of figure and edit form | Every figure and edit form |
| **Public pages** | Chrome's engine, as a computer, a phone and a tablet | Also Safari's engine, as a Mac, an iPhone and an iPad; Firefox, as a computer; and a touchscreen computer and a current iPad |
| **Plotly, maps and other outside files** | Saved copies | Saved copies, and one run with the real ones |

The nightly run is scheduled for 08:17 UTC. GitHub often starts scheduled runs hours late. It runs even if nothing has changed, because a new version of WordPress or a change at an outside service can break something too. Starting the workflow by hand also runs the nightly version.

A newer push to the same branch cancels a run that is still going.

### Slow and skipped tests

At the bottom of a run's page, each Playwright job has a summary, "Slow and skipped tests". It names the slow files and the skipped tests, with the reason why that is fine. Many tests are skipped on purpose, because they are about something that a device doesn't have, such as a keyboard on a phone.

| What you see | What it means |
|:--|:--|
| ✅ No unexpected slow or skipped tests | Everything slow or skipped is on the list |
| ⚠️ Slower than expected | A file took over 5 minutes and isn't on the list, or took longer than the list allows. The run stays green, but look into it |
| ❌ Skipped, but not on the list | Something is no longer tested. The run turns red |

The list is `tests/e2e/fixtures/known-slow-and-skipped.ts`. The README of the tests explains how to add to it.

### If it fails

1. Open the run and the job with the red cross. The summary names each test that failed, with the error.
2. For the Playwright jobs, download `playwright-report-…` at the bottom of the run's page. It has screenshots, videos and a step-by-step recording of each failure, and is kept for 14 days.
3. If **Block builds are up to date** failed, run the `build:insert-…` scripts in `plugins/graphic_data_plugin/` and commit the result.
4. To run a test on your own computer, see the [README of the tests](https://github.com/ioos/sanctuarywatch_graphicdata/blob/main/tests/e2e/README.md).

{: .note }
A test for a known bug is *expected* to fail, and doesn't turn the run red. It does once the bug is fixed: then the test has to be told so. The README explains how.

## Code Quality

File: `code-quality.yml`. Four jobs run at once. Every check turns the run red when it finds a **new** error.

| Job | What it checks | List of known errors |
|:--|:--|:--|
| **ESLint Analysis** | JavaScript, also where it is inside PHP files | `eslint-baseline.json`; none for JavaScript inside PHP files |
| **TypeScript checkJs Analysis** | Wrong types in JavaScript, such as a missing value or a misspelled property | `typecheck-js-baseline.json` |
| **Stylelint Analysis** | CSS, against WordPress's coding standards | `stylelint-baseline.json` |
| **PHPStan & PHPCS Analysis** | PHPStan looks for mistakes in PHP. PHPCS checks PHP against WordPress's coding standards | `phpstan-baseline.neon` and `phpcs-baseline.json` |

A *baseline* is a list of errors that were there before. They are allowed, so that only new ones fail. For ESLint, Stylelint and PHPCS it holds a number for each file and rule: a file may have as many errors of a rule as it had, but not one more. Warnings never turn the run red.

{: .note }
A green run means that nothing got worse, not that there are no errors. The full reports list the known ones too.

### If it fails

Open the job with the red cross; the failed step lists the errors with file and line. If the file already had errors of the same rule, ESLint, Stylelint and PHPCS can't tell which one is new, and list them together. Full reports are at the bottom of the run's page for 30 days. To check on your own computer, from the repository root:

| Check | Command |
|:--|:--|
| ESLint, new errors only | `npm run lint:js:new` |
| ESLint for JavaScript inside PHP files | `npm run lint:php-js` |
| Stylelint, new errors only | `npm run lint:css:new` |
| TypeScript, new errors only | `npm run typecheck:js` |
| PHPStan | `vendor/bin/phpstan analyse --memory-limit=2048M` |
| PHPCS, new errors only | `npm run lint:php:new` |

These need `npm install`, and the last two `composer install` as well. To see the known errors too, use `npm run lint:js`, `lint:css` or `lint:php`.

After correcting known errors, make the list shorter, so that they can't come back: run `npm run lint:js:baseline`, `lint:css:baseline`, `lint:php:baseline` or `typecheck:js:baseline`, or `composer phpstan:baseline`, and commit the changed file. Don't use these to get rid of a new error.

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

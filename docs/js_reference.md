---
title: JavaScript reference
parent: Developers
nav_order: 4
permalink: /js_reference.html
---

# JavaScript reference

Technical reference for the plugin's JavaScript modules: Scene, Modal and Figure rendering, the interactive figure types and their settings, the standalone figure HTML generator, and the editor blocks. It is generated from the JSDoc comments in the code with [TypeDoc](https://typedoc.org/).

**[Open the JavaScript reference]({{ site.baseurl }}/js_documentation/index.html)**

Each module page lists the functions and values the module exports, with their parameters and return types. Files that export nothing (plain scripts loaded with `wp_enqueue_script()`, the blocks' `index.js` and `view.js`, and most theme scripts) are listed on a generated **Scripts** page instead: for each, the description at the top of the file, the PHP or `block.json` that loads it, and its top-level functions.

## Keeping it up to date

The *Generate API Documentation* GitHub Action rebuilds the reference whenever the plugin changes on `main`, at the same time as the [PHP reference]({{ '/function_documentation.html' | relative_url }}).

To build it locally, run `npm run docs:js` from the repository root and open `docs/js_documentation/index.html`. The build is set up in:

| File | |
|:--|:--|
| `typedoc.config.mjs` | Which files are documented: every plugin and theme JavaScript file with at least one `export`, read through `tsconfig.checkjs.json` like `npm run typecheck:js`. |
| `typedoc-plugin-graphic-data.mjs` | Names modules by their path and uses each file's header comment as the module's description. |
| `typedoc-scripts-page.mjs` | Generates the Scripts page. |
| `docs/_js-reference-home.md` | The reference's home page. |

When you write or change an exported function, give it a JSDoc comment with a description, a `@param` for each parameter and a `@return`. A comment at the top of the file, before or after the imports, becomes the module's description.

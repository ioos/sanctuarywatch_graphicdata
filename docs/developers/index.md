---
title: Developers
nav_order: 7
has_children: true
permalink: /developers/
---

# Developers
{: .no_toc }

Graphic Data is open source. The code is on [GitHub](https://github.com/ioos/sanctuarywatch_graphicdata), where you can report issues and contribute changes.
{: .fs-5 .fw-300 }

## The code

The repository holds the WordPress `wp-content` folder:

| Folder | Contents |
|:--|:--|
| `plugins/graphic_data_plugin/` | The plugin: content types, edit screens, figure rendering, blocks, admin tools. |
| `themes/graphic_data_theme/` | The theme: front page, Scene and Modal display, navigation, footer, Customizer options. |
| `docs/` | This documentation site, built by GitHub Pages with [Just the Docs](https://just-the-docs.com/). |

Figures are drawn with [Plotly](https://plotly.com/javascript/) (charts), [Tabulator](https://tabulator.info/) (tables) and [Leaflet](https://leafletjs.com/) (maps).

## Building and checking

From `plugins/graphic_data_plugin/`, build the editor blocks with `npm run build:insert-figure`, `build:insert-scene`, `build:insert-modal` and `build:insert-instance` (or `start:…` to watch for changes). The Figure and Scene blocks bundle the figure-rendering code, so rebuild them after changing it.

From the repository root, `npm run lint:all` runs the JavaScript, CSS and type checks that are also part of the *Code Quality* GitHub Action, with the errors that were there before. To see only new errors, and for PHP, see [how to pass]({{ '/developers/github-actions/' | relative_url }}#how-to-pass).

## In this section

| Page | |
|:--|:--|
| [How the code works]({{ '/developers/architecture/' | relative_url }}) | Start here: how the plugin and theme fit together, with diagrams of the main classes and flows. |
| [Interactive figures]({{ '/developers/interactive-figures/' | relative_url }}) | Step by step, with function names: how a chart, table or map is set up, drawn, saved and shown, and what to build after a change. |
| [Content Transfer]({{ '/developers/content-transfer/' | relative_url }}) | Step by step, with function names: export, import, spreadsheets, undo and rebuilding figures. Has a checklist for when you add or change a field. |
| [Development setup]({{ '/development/development.html' | relative_url }}) | Set up a local WordPress environment with Local, VS Code and Xdebug. |
| [PHP reference]({{ '/function_documentation.html' | relative_url }}) | Reference for the plugin's and theme's PHP classes and functions. |
| [JavaScript reference]({{ '/js_reference.html' | relative_url }}) | Reference for the plugin's JavaScript modules and their exported functions. |
| [GitHub Actions]({{ '/developers/github-actions/' | relative_url }}) | What GitHub checks and builds on every push, on pull requests and at night, how to pass the checks of the code, how to run everything on your own computer, and what to do when something fails. |
| [Playwright tests]({{ '/developers/playwright-tests/' | relative_url }}) | Every end-to-end test, by subject, and which run on every push and at night. What to do with the tests when you change how Graphic Data works or looks, or its tutorial content. Also the screens whose looks are compared with approved pictures. |

{: .tip }
To try Graphic Data without installing anything, open the [demo in WordPress Playground]({{ '/tutorial/' | relative_url }}). The `blueprint.json` at the repository root defines it.

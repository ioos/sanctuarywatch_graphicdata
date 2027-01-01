# CLAUDE.md

WordPress `wp-content` directory for Graphic Data: a custom plugin (`plugins/graphic_data_plugin`) and theme (`themes/graphic_data_theme`).
`docs/` is the public Jekyll documentation site (GitHub Pages) — don't put internal Claude notes there.

## Architecture docs
- Interactive figure rendering (admin config → Plotly generation → save → frontend / iframe replay): @.claude/docs/interactive-figures-flow.md
- Content Transfer: bulk export/import of packages and TSV spreadsheets, undo, post-import figure HTML rebuild: @.claude/docs/content-transfer-flow.md

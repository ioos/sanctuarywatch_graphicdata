# Playground test build (fork only)

`graphic_data_plugin.zip` and `graphic_data_theme.zip` are zips of this branch's
`plugins/graphic_data_plugin` (without `node_modules`) and `themes/graphic_data_theme`,
for `../blueprint-live-data.json`. Rebuild them after a change:

    cd plugins && zip -qr ../playground/graphic_data_plugin.zip graphic_data_plugin -x 'graphic_data_plugin/node_modules/*'
    cd ../themes && zip -qr ../playground/graphic_data_theme.zip graphic_data_theme

Open: https://playground.wordpress.net/?blueprint-url=https://raw.githubusercontent.com/bbest/sanctuarywatch_graphicdata/refs/heads/live-data-url-playground/blueprint-live-data.json

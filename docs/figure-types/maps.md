---
title: Maps
parent: Figure types
nav_order: 4
permalink: /figure-types/maps/
---

# Maps
{: .no_toc }

Maps show points, lines and areas from a GeoJSON file over a choice of base maps. Readers can pan, zoom, turn layers on and off in the legend, and hover over a feature to see its details. Maps are drawn with [Leaflet](https://leafletjs.com/).
{: .fs-5 .fw-300 }

1. TOC
{:toc}

---

## Examples from the tutorial

The tutorial's **Map** modal has three tabs.

**Points**: *Famous UFO Reports, 1945 to 1975* has two point layers, UFO reports and rocket launch sites, each with its own color and size, on the dark gray base map. Use the checkboxes in the legend to show or hide each layer.

![A map of the United States with green points for UFO reports and orange points for rocket launch sites, and a legend with checkboxes]({{ '/assets/images/fig-map-points.jpg' | relative_url }})

**Polygons**: *The Martian Invasion of New Jersey, 1938* mixes polygons (exclusion and advisory zones), a dashed line (the tripod march route) and a point (the landing site), each styled separately.

![A map of central New Jersey with shaded zones, a dashed route and a landing site]({{ '/assets/images/fig-map-polygons.jpg' | relative_url }})

**Basemaps**: *Apollo Splashdown Sites, 1968 to 1972* uses the ocean base map, and lets readers zoom with the mouse wheel.

![A map of the Pacific Ocean on a bathymetry base map, with splashdown sites for lunar and Earth orbit missions]({{ '/assets/images/fig-map-basemaps.jpg' | relative_url }})

## Prepare the GeoJSON file

Maps use one [GeoJSON](https://geojson.org/) file, with the `.geojson` extension. Coordinates are longitude and latitude (WGS 84), as GeoJSON requires.

**Each FeatureCollection in the file becomes one map layer.** A file can hold:

- a single FeatureCollection (one layer);
- a FeatureCollection whose features are themselves FeatureCollections (one layer each), as in the tutorial files;
- an array of FeatureCollections, or an object whose values are FeatureCollections.

Give each collection a `name`, which becomes the layer's default legend label. Feature `properties` are shown when readers hover over a feature. An optional `metadata` object at the top level is shown above the settings in the editor.

```json
{
  "type": "FeatureCollection",
  "metadata": { "Title": "Famous UFO reports and rocket launch sites, 1945 to 1975" },
  "features": [
    {
      "type": "FeatureCollection",
      "name": "Famous UFO Reports",
      "features": [
        {
          "type": "Feature",
          "properties": { "name": "Roswell", "year": 1947, "location": "Roswell, New Mexico" },
          "geometry": { "type": "Point", "coordinates": [-104.523, 33.3943] }
        }
      ]
    },
    { "type": "FeatureCollection", "name": "Rocket Launch Sites", "features": [ ] }
  ]
}
```

{: .tip }
The upload field's **Help Guide** has an example GeoJSON file to download, and you can open the tutorial's map figures to download theirs.

## Set up the map

1. Create the figure, set **Figure type** to **Interactive** and **save it**. Uploads are only possible once the figure has been saved.
2. Choose **Map** as the **Interactive Type**.
3. Upload the `.geojson` file, then save the figure again so its layers can be configured.
4. Choose the base map and map options, then style each layer.
5. Preview to check the opening view and legend, then save.

### Map options

![Map settings: base map, map height, legend, zoom with mouse wheel, map extent and limit to map extent]({{ '/assets/images/map-settings.png' | relative_url }})

| Setting | Choices | What it does |
|:--|:--|:--|
| **Base map** | USGS National Map (topographic); Esri Ocean (bathymetry); Esri World Imagery (satellite); Esri Light Gray Canvas; Esri Dark Gray Canvas; None (plain background) | The map underneath your layers. |
| **Map height (px)** | | The map's height. It always fills the available width. |
| **Legend** | Legend with show/hide checkboxes; Legend only; No legend | Whether readers can turn layers on and off. |
| **Zoom with mouse wheel** | No; Yes | Off by default, so the map doesn't capture page scrolling. Readers can always use the + and − buttons. |
| **Map extent** | Fit to the visible layers; Custom extent | The opening view. A custom extent lets you set its bounds. |
| **Limit to map extent** | No; Yes | When on, readers can zoom in but can't pan or zoom out beyond the map extent. |

### Layers

![The settings for the Famous UFO Reports layer: show or hide, legend label, fill and outline colors and opacity, line style, point radius and hover options]({{ '/assets/images/map-layers.png' | relative_url }})

Each FeatureCollection is listed as a layer, with its number of features and geometry type (for example *12 features · points*). Use the arrows to set the drawing order: the first layer is drawn on top.

| Setting | What it does |
|:--|:--|
| **Show** / **Hide** | Whether the layer is on the map. |
| **Legend label** | The layer's name in the legend. |
| **Fill color**, **Fill opacity (%)** | The color inside points and polygons. |
| **Outline color**, **Outline width (px)**, **Outline opacity (%)** | The color and thickness of lines and of point and polygon outlines. |
| **Line style** | Solid, Dashed or Dotted. |
| **Point radius (px)** | The size of point markers. |
| **Hover title** | The feature property used as the title of the hover box, or no title. |
| **Hover details** | **All feature properties**, or **Title only**. |

## Tips

- Keep property names readable (`year`, not `yr_obs`), because they appear in the hover boxes.
- Simplify detailed boundaries before uploading; very large files make the map slow to load.
- Choose a base map that contrasts with your layer colors, and check the legend in the mobile preview.

# Reuß j. L. 1870 — Historischer Handatlas

An interactive historical handatlas of the Principality of Reuß younger line (*Fürstenthum Reuß jüngerer Linie*), compiled exclusively from Georg Brückner's *Landes- und Volkskunde des Fürstenthums Reuß j. L.* (Gera, 1870, vols 1–2). Every boundary, village *Flur*, river course, pond, forest district, census figure and quotation represents the principality in 1870, with no modern comparisons or external map tiles. The published atlas is hosted at https://maelkolb.github.io/reuss-handatlas-1870/.

## Cartographic base and resolution

The terrain layer is built from AWS Terrarium DEM tiles at zoom level 12 (roughly 22 m native ground resolution), rendered into 2700 × 3030 px multi-directional Swiss shaded relief (*Schummerung*) as separate light and dark WebP plates (`site/img/hillshade_light.webp` and `site/img/hillshade_dark.webp`). Contour lines are zoom-progressive: 100 m index contours appear at overview zoom, while 25 m and 50 m detail contours appear from zoom 11 upward.

Vector layers are generalised at 15–25 m vertex tolerance (roughly 2.5× finer resolution than standard overview scales) with zero self-intersections and zero overlaps across the 177 organic parish lands (*Fluren*). Administrative boundaries dissolve directly from the *Flur* topology into five territorial divisions (*Landestheile* and exclaves, including the Röpsen enclave hole), eight judicial districts (*Justizämter*) and 70 parishes (*Parochien*) linked by 131 filial connections. Physical layers comprise eight geognostic formations, 26 organic forest districts (*Forstreviere*), 47 rivers and brooks, 220 mapped historical ponds (out of 2,262 documented in 1870), two main watersheds and the railways and turnpike roads (*Chausseen*) open in 1870.

## Layout and map views

The interface keeps most of the viewport open for the map canvas. Six thematic tabs sit in a slim top bar, each offering two or three sub-views as floating pills in the upper-left corner of the map.

| Tab (DE / EN) | Sub-views |
|---|---|
| Land / Territory | Landestheile 1870; 8 Justizämter; 70 Parochien & Filialnetz |
| Natur / Nature | Geologie (8 formations); Höhen & Relief (contours, watersheds, peaks, 9 climate stations) |
| Wald & Wasser / Forest & Water | 26 Forstreviere; Flüsse & Flößerei (timber floating & pearl mussel); Teiche & Fauna |
| Agrar / Agriculture | Landnutzung; Viehzucht 1867; Ackerbau & Güter |
| Volk / People | Bevölkerung 1867; Wachstum 1647–1867; Ortsnamen & Wüstungen |
| Gewerbe & Geschichte / Economy & History | Bergbau & Gewerbe; Mundart & Hausform (3 zones, 4 isoglosses); Geschichte 999–1870 (5 era filters) |

Clicking any *Flur*, river, pond, watershed, forest district, geological formation, parish, judicial district, territory or thematic marker opens a slide-over reader sheet on the right. The sheet opens with four key figures, a single context-dependent micro-chart (a 1647–1867 population sparkline or an 1867 livestock bar), theme-matched facts and one or two verbatim quotations from Brückner. Remaining facts, tributaries, historical events and further quotations stay inside a closed `<details>` disclosure so the initial sheet stays concise without omitting records.

The `Überblick` (Overview) button in the top bar opens a visual overview sheet with three sections: a comparison of the three *Landestheile* using Brückner's printed 1867 census totals (Gera: 38,147; Schleiz: 27,368; Lobenstein-Ebersdorf: 22,359), an interactive 86.7 km north–south elevation profile sampled at `z=12` with geology and dialect bands linked to a live map marker, and three spatial findings that jump directly to the relevant map views alongside GeoJSON download links.

German and English interfaces switch from the top bar, alongside a light/dark appearance toggle and instant search across places, rivers, ponds, forest districts, parishes, judicial districts and geological formations. View state, selection, language, era filter and overview state are synchronised in the URL hash for direct linking.

## Source coverage and open data

All 269 places in the gazetteer (including all 177 *Fluren*) carry verbatim Brückner quotations; zero places lack textual evidence. Across places, rivers, ponds and watersheds, the atlas resolves 7,387 quotations covering 645 of the 856 pages in the companion [Thuringia Digital Edition](https://maelkolb.github.io/Thuringia-digital-edition/), with direct page and block links (`#b<n>`) back to the transcribed text.

Ten cleaned GeoJSON layers are published under `site/data/geojson/` and linked from the `Überblick` sheet: `territories_1870.geojson`, `fluren_1870.geojson`, `justizaemter_1870.geojson`, `parochien_1870.geojson`, `geology_1870.geojson`, `forests_organic_1870.geojson`, `dialect_zones_1870.geojson`, `contours_major.geojson`, `rivers_uhq.geojson` and `ponds_uhq.geojson`.

## Running locally and offline

The site has no runtime dependencies on external servers or CDNs. Leaflet, vendored fonts (`Source Serif 4`, `Source Sans 3`, `IBM Plex Mono`), shaded-relief WebPs and compiled JavaScript data bundles (`site/data/atlas_core.js` and `site/data/atlas_dossiers.js`) are all bundled under `site/`.

To use the atlas offline, open `site/index.html` directly in a modern browser (`file://`). To serve it locally over HTTP and open `http://127.0.0.1:8080/`, run:

```sh
python -m http.server -d site 8080
```

## Validation and verification

Two scripts validate the built site without external test frameworks:

```sh
python scripts/build_site.py
node tools/qa_verify.mjs
```

`scripts/build_site.py` checks JavaScript syntax, verifies that required data and relief assets are present, and guards against external CDN URLs or modern anachronisms. `tools/qa_verify.mjs` (requiring Node.js 22+ and Microsoft Edge or Chromium) drives headless Edge over the Chrome DevTools Protocol against both localhost HTTP and offline `file://`, verifying light and dark `z=12` hillshade loading, 25 m contour reveal on zoom, all six themes and seventeen sub-views, mouse clicks on rivers, ponds, watersheds and *Fluren*, progressive `<details>` disclosure, the `Überblick` sheet, language switching, URL hash deep-linking and horizontal overflow at 1400 px and 390 px.

## Repository layout

- `site/`: static web application ready for direct offline opening or GitHub Pages hosting
- `geo/`: high-resolution GeoJSON layers, hillshade metadata and `z=12` transect data
- `data/validation_report.json`: topology, census parity, citation and file-size check report
- `scripts/`: Python build pipeline (`build_uhq_geo.py`, `compile_handatlas.py`, `build_site.py`)
- `tools/qa_verify.mjs`: zero-dependency headless Edge verification runner

## Licence

Source code is released under the MIT License, while compiled historical datasets, GeoJSON exports and shaded-relief images are licensed under CC BY 4.0. Full licence text and attributions for Georg Brückner (1870), AWS Terrain Tiles, OpenStreetMap contributors, Leaflet and vendored typefaces are in [LICENSE](LICENSE).

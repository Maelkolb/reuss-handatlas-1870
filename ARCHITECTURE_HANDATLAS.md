# Reuß j. L. 1870 — Historischer Handatlas (Clear, High-Resolution Edition)

## Design & Product North Star
Built directly around the owner's core feedback:
- **Clear and organized** — 6 intuitive thematic map views in a slim top bar + 2–3 quiet sub-view pills per theme. No giant 300 px left sidebar, no 15-radio-button layer soup, no complex bivariate matrices, no custom line-drawing GIS tool, no heavy 5-tab bottom dock.
- **Not too much text, not too many functions** — 88%+ of the screen is pure, breathtaking cartography. Place/river/pond inspection sheets open crisp and visual (4 key facts, sparkline/bar, 3–4 theme-relevant highlights, 1–2 short verbatim Brückner quotes, with full edition depth tucked cleanly inside a collapsible `"Alle Angaben & Belege"` disclosure so nothing is lost yet nothing overwhelms).
- **Better geospatial resolution & beautiful mappings** —
  1. **Terrarium DEM `z=12` (~22 m native)** rendered into razor-sharp **`~2800×3000 px` multi-directional Swiss *Schummerung* hillshade** (`site/img/hillshade_light.webp` & `site/img/hillshade_dark.webp`), staying crisp even at zoom 13–14!
  2. **Zoom-progressive contours**: `100 m` index contours at overview zoom, fine `25 m` / `50 m` contours seamlessly revealed when zooming in (`contours_major.geojson` + `contours_detail.geojson`).
  3. **2.5× higher vector vertex resolution** (~15–25 m tolerance) for all 177 organic 1870 *Fluren*, 5 *Landestheile* + exclaves, 8 *Justizämter*, 70 *Parochien*, 8 geognostic formations, 26 organic *Forstreviere* woodlands, 47 rivers & brooks, and 220 ponds — rebuilt from the full raw OSM caches in `C:\Users\totom\Projects\reuss-historischer-atlas-v2\cache\`.
  4. **100% pure 1870 Brückner** (zero modern comparisons), **100% clickable rivers, ponds, watersheds, forests, formations, and villages** (16 px invisible hit-buffers + rank-1 river priority + 14 px click-snap).
- **Clean visual Overviews (`Überblick`)** — One calm, low-text modal/sheet with 3 visual panels: (1) Unterland / Wisentaland / Oberland side-by-side comparison bars, (2) spacious 86.7 km North–South elevation/geology/dialect profile linked to the map, and (3) 3 concise visual key findings from Brückner + edition & GeoJSON links.

## 6 Clear Thematic Map Views & Sub-Views

| Tab ID | Tab DE | Tab EN | Sub-Views (quiet 2–3 pill strip) |
|---|---|---|---|
| `land` | Land | Territory | `territories` (Landestheile 1870) · `justizaemter` (8 Justizämter) · `parochien` (70 Parochien & Filialnetz) |
| `natur` | Natur | Nature | `geology` (8 Geognostische Formationen) · `relief` (Höhen & Relief + Klimastationen) |
| `wald_wasser` | Wald & Wasser | Forest & Water | `forests` (26 Forstreviere) · `waters` (Flüsse, Flößerei & Perlmuschel) · `ponds_fauna` (Teiche, Flora & Fauna) |
| `agrar` | Agrar | Agriculture | `landuse` (Landnutzung & Bodengüte) · `livestock` (Viehzucht 1867) · `crops` (Ackerbau & Güter) |
| `volk` | Volk | People | `pop_1867` (Bevölkerung 1867) · `growth` (Wachstum 1647–1867) · `toponymy` (Ortsnamen & Wüstungen) |
| `kultur_geschichte` | Gewerbe & Geschichte | Economy & History | `economy` (Bergbau, Hämmer & Gewerbe) · `dialect` (Mundart & Hausformen) · `history` (Geschichte 999–1870 w/ 5 era pills) |

*(Note: Never use `·` middots in the UI — separate items cleanly through layout!)*

## Data Contract (`site/data/atlas_core.js` -> `window.REUSS_HANDATLAS` & `site/data/atlas_dossiers.js` -> `window.REUSS_DOSSIERS`)
- `site/data/atlas_core.js` (`window.REUSS_HANDATLAS`):
  - `meta`: title_de/en, edition_base_url (`https://maelkolb.github.io/Thuringia-digital-edition`), bounds, counts.
  - `basemap`: `hillshade` (`light_url`, `dark_url`, `bounds`, `width`, `height`), `contours_major` (100 m), `contours_detail` (25 m / 50 m), `rivers` (47 UHQ rivers), `ponds` (220 UHQ ponds), `watershed` (2), `transport_1870` (3 railways + 10 Chausseen), `dialect_isoglosses` (4), `parish_links` (131), `neighbours`.
  - `polygons`: `fluren_1870` (177 UHQ organic), `territories_1870` (5), `justizaemter_1870` (8), `parochien_1870` (70), `geology_1870` (8), `forests_organic_1870` (26 UHQ real woodlands), `dialect_zones_1870` (3).
  - `points`: curated, clean thematic point sets (`peaks`, `climate`, `flora_fauna`, `crops`, `livestock`, `mining`, `industry`, `monuments`, `wuestungen`, `events`).
  - `places_index`: compact lookup for all 269 places (search + hover + map circles).
  - `overview`: `landestheile` (3, exact Brückner 1867 totals: `38,147 / 27,368 / 22,359`), `transect` (160-pt z=12 86.7 km North–South profile), `findings` (3 concise visual key findings with precomputed chart data + map view links), `by_geology` (8 formations summary).
- `site/data/atlas_dossiers.js` (`window.REUSS_DOSSIERS`):
  - `places` (269 complete dossiers w/ quotes & `#block` edition links), `rivers` (47), `ponds` (220 + `pond_clusters` + `pond_fish_species`), `watersheds` (2), `polygons` (territories, justizaemter, parochien, geology, forests, dialect).

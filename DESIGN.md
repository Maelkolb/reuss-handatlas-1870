# Reuß j. L. 1870 — Historischer Handatlas: Design Brief

## Subject and Audience

A historical handatlas of the Principality of Reuß younger line (*Fürstenthum Reuß jüngerer Linie*) drawn exclusively from Georg Brückner's *Landes- und Volkskunde des Fürstenthums Reuß j. L.* (Gera 1870, Teil 1–2). Every boundary, village *Flur*, river, pond, forest district, dialect boundary, population figure, and quotation belongs to 1870; no modern comparisons appear anywhere.

Audience: historians, regional readers, museum and archive visitors, and curious explorers. The map is the document. Chrome stays thin, quiet, and predictable so the relief, borders, waters, and place names carry the visual weight.

## Aesthetic Direction: 19th-Century Copperplate & Hand-Tinted Handatlas

Inspired by Adolf Stieler's *Hand-Atlas* (Gotha, Justus Perthes) and 19th-century Thuringian administrative maps:

- **Warm archival rag paper** (`#f6f2e8` light; `#161614` dark slate) feathered directly into the multi-directional Swiss shaded relief (*Schummerung*, Terrarium DEM `z=12`, ~22 m native).
- **Engraved figure-ground separation**: outside the five Reuß j. L. territories (Gera main land, Lichtenberg exclave, Schleiz main land, two-part Pflege Reichenfels, Lobenstein-Ebersdorf Oberland — plus the Röpsen enclave hole), a gentle translucent paper veil lets the fragmented principality lift calmly off the sheet.
- **Hand-tinted *Grenzkolorit* double-band borders**: an inner watercolour wash along territorial edges paired with a crisp copperplate hairline stroke.
- **Period typographic convention**:
  - `Source Serif 4` (optical sizes, OFL) for title, map labels, place headings, and verbatim Brückner quotations.
  - `Source Sans 3` (OFL) for quiet navigation controls, map pills, legend labels, and structured facts.
  - `IBM Plex Mono` (OFL) strictly for coordinates, scale bar numerals, edition page numbers, and tabular counts (`font-variant-numeric: tabular-nums`).
  - Water names set in italic serif; territorial and neighbouring state names set in letter-spaced small caps (`font-variant: small-caps`); settlements set upright roman.

## Colour Tokens

| Token | Light | Dark | Role |
|---|---|---|---|
| `--paper` | `#f6f2e8` | `#161614` | Map ground and page canvas |
| `--surface` | `#fbf8f1` | `#1e1d1a` | Floating sheets, top bar, legend |
| `--surface-tint` | `#f1eadc` | `#272521` | Subtle dividers, key-fact cells, hover wash |
| `--ink` | `#24211c` | `#ebe4d6` | Primary text, engraved strokes |
| `--ink-muted` | `#5a5347` | `#b5ab99` | Secondary labels, captions, coordinates |
| `--ink-faint` | `#877e6f` | `#7d7466` | Subtle hairlines, inactive annotations |
| `--rule` | `rgba(36, 33, 28, 0.14)` | `rgba(235, 228, 214, 0.14)` | Hairline borders |
| `--rule-strong` | `rgba(36, 33, 28, 0.28)` | `rgba(235, 228, 214, 0.28)` | Active outlines, engraved frames |
| `--water` | `#23527c` | `#76a7d1` | Rivers, ponds, water hover/selection halos |
| `--water-soft` | `#5b83a6` | `#4c7496` | Secondary brooks and drainage |
| `--carmine` | `#8f2e34` | `#d87279` | Active selection, primary accent, Gera band |
| `--ochre` | `#9c6d24` | `#d4a85a` | Schleiz band, historic accent |
| `--sage` | `#3d6b4c` | `#77ab86` | Oberland band, woodland, relief greens |

Dark mode applies under `@media (prefers-color-scheme: dark)` guarded by `:root:not([data-theme="light"])` and explicitly under `:root[data-theme="dark"]`. Selection highlight, scrollbars, focus rings, and tabular numerals are themed from these tokens.

## Spatial Architecture (88%+ Full-Bleed Map)

1. **Top Bar (`50 px`)**:
   - Left: **Reuß j. L. 1870** (`Source Serif 4`, quiet, clickable to reset view).
   - Centre: **6 Thematic Map Tabs** — `Land`, `Natur`, `Wald & Wasser`, `Agrar`, `Volk`, `Gewerbe & Geschichte` (English: `Territory`, `Nature`, `Forest & Water`, `Agriculture`, `People`, `Economy & History`). Single click switches the entire map plate cleanly.
   - Right: Compact `Suche` toggle expanding an inline instant search field (places, rivers, ponds, forests, parishes), `Überblick` button opening the visual overview sheet, `DE`/`EN` language toggle, and light/dark theme toggle.
2. **Floating Sub-View Pill Strip** (top-left inside the map canvas):
   - Only 2–3 self-explanatory pills per theme — no sidebars, no checkbox walls, no explanatory blurbs under buttons.
   - On `Gewerbe & Geschichte` → `Geschichte 999–1870`, five quiet era filter pills appear along the bottom-centre (`Alle`, `bis 1400`, `1400–1648`, `1648–1800`, `1800–1870`).
3. **Map Chrome**:
   - **Bottom-left**: Engraved dual scale bar (`km` and `geogr. Meilen`) paired with a fine compass rose (`N`).
   - **Bottom-right**: Collapsible compact **Map Legend** showing only the active map's palette and symbols (auto-collapsed on mobile `< 720 px` and whenever the Reader Sheet opens), alongside minimal `+`, `−`, and `Fit` controls.
   - **Copperplate double neatline**: Subtle inset hairline frame around the map stage without overlapping corner controls.
4. **Right Slide-Over Reader Sheet (`380 px`)**:
   - Opens on click of any village *Flur*, river, pond, watershed, forest district, geological formation, parish, Justizamt, territory, or thematic point.
   - Visual first, text second:
     - Clean header with name, short kind and clickable *Landestheil*, and direct link `Brückner 1870, S. <p> ↗`.
     - Compact 4-cell key facts grid (tabular numerals, clickable Justizamt/Parochie cross-links).
     - Single context-appropriate SVG micro-chart (`1647–1867` population sparkline on `Land`/`Volk`/`Geschichte`, or `1867` livestock stacked bar on `Agrar`) — never multiple stacked charts.
     - 3–5 crisp key facts tuned to the active theme.
     - 1–2 curated verbatim Brückner quotations in serif with `#block` edition links.
     - Collapsible `<details>` disclosure (`Weitere Angaben & Belege aus Brückner`) holding all remaining domain facts, tributaries, species, events, and additional verbatim passages.
5. **Visual `Überblick` Sheet**:
   - Clean slide-over / centred editorial sheet with generous whitespace and three visual sections:
     1. **Die drei Landestheile (1870)**: Visual comparison bars for Gera (Unterland), Schleiz (Wisentaland), and Lobenstein-Ebersdorf (Oberland) — elevation, 1867 population, 1647–1867 growth, woodland share, and Slavic place-name share. Clicking a row zooms directly to that territory.
     2. **Nord–Süd-Profil (86,7 km)**: Spacious SVG elevation cross-section (Caaschwitz → Gera → Schleiz → Saalburg → Lobenstein → Frankenwald) with Geognosie and Mundart colour bands below; hovering tracks a live marker along the transect on the map.
     3. **Drei Raumbefunde aus Brückner**: Three concise two-line spatial findings with one-click map triggers, followed by a quiet colophon linking to `Thuringia-digital-edition` and GeoJSON downloads.

## Cartographic Precision & Interaction

- **Zoom-progressive terrain**: `z=12` Swiss hillshade + `100 m` index contours at overview zoom; `25 m` / `50 m` detail contours fade in smoothly at `zoom >= 11`.
- **Zoom-adaptive labels**: At overview zoom (`< 11`), only major towns (*Gera, Schleiz, Lobenstein, Saalburg, Tanna, Wurzbach, Hirschberg, Hohenleuben, Köstritz*), small-caps *Landestheile*, and neighbour states appear. At `zoom >= 11`, village names, fine river meanders, and detailed symbols emerge without label collisions.
- **Effortless clickability**: Wide `16 px` invisible hit-targets and luminous Prussian-blue hover/active halos on all 47 rivers (`rank === 1` main rivers prioritized at confluences), both watersheds, all 1870 Chausseen/railways, and all 4 dialect isoglosses; explicit click + hover halos on all 220 ponds plus `14 px` pixel-space water click-snap.
- **Whisper-quiet hover tooltip**: 1–2 line floating tooltip on feature hover, cleared immediately on click, zoom, or drag and clamped inside the map viewport.

## House Rules & Craft Floor

- Zero middots (`·`), zero uppercase eyebrow kickers, zero hero KPI cards, zero identical rounded card grids, zero explanatory sentences under controls, zero modern comparisons, zero external CDNs.
- Sentence-case labels in German and British English; en dashes (`–`) for ranges; non-breaking spaces before units; `Intl.NumberFormat` for numbers.
- URL hash contract: `#view=<theme>&sub=<subview>&place=<id>` (and `&river=`, `&pond=`, `&watershed=`, `&poly=`, `&era=`, `&overview=1`, `&lang=`).
- Responsive down to `390 px` with `overflowX: 0`, touch-friendly hit targets, keyboard focus visibility, `prefers-reduced-motion`, and full offline `file://` compatibility.

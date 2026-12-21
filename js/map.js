(function () {
  "use strict";

  const MAJOR_TOWNS = new Set([
    "gera",
    "schleiz",
    "lobenstein",
    "saalburg",
    "tanna",
    "wurzbach",
    "hirschberg",
    "hohenleuben",
    "koestritz"
  ]);

  const CAPITAL_TOWNS = new Set(["gera", "schleiz", "lobenstein"]);

  const INITIAL_BOUNDS = [[50.36, 11.42], [50.98, 12.18]];

  function createMapController(options) {
    const onSelect = options.onSelect;
    const onHover = options.onHover;
    const onHoverEnd = options.onHoverEnd;

    let map = null;
    let core = null;
    let currentTheme = "land";
    let currentSub = "territories";
    let currentEra = "all";

    let hillshadeLayer = null;
    let veilLayer = null;
    let contoursMajorLayer = null;
    let contoursDetailLayer = null;
    let thematicLayer = null;
    let flurenLayer = null;
    let bordersLayer = null;
    let riversLayer = null;
    let pondsLayer = null;
    let corridorsLayer = null;
    let hitLayer = null;
    let hoverHaloLayer = null;
    let activeHaloLayer = null;
    let pointsLayer = null;
    let labelsLayer = null;
    let transectMarker = null;

    let riverFeatures = [];
    let pondFeatures = [];
    let activeSelection = null;

    function init(containerId, coreData) {
      core = coreData;
      map = L.map(containerId, {
        zoomControl: false,
        attributionControl: false,
        preferCanvas: false,
        minZoom: 8,
        maxZoom: 15,
        zoomSnap: 0.25,
        zoomDelta: 0.5,
        wheelPxPerZoomLevel: 90,
        maxBounds: [[49.95, 10.85], [51.35, 12.75]],
        maxBoundsViscosity: 0.75
      });

      const paneDefs = [
        ["pane-hillshade", 220],
        ["pane-veil", 240],
        ["pane-contours", 260],
        ["pane-thematic", 300],
        ["pane-fluren", 320],
        ["pane-borders", 340],
        ["pane-hydro", 380],
        ["pane-ponds", 395],
        ["pane-corridors", 415],
        ["pane-corridor-hits", 450],
        ["pane-halo", 470],
        ["pane-points", 495],
        ["pane-labels", 520]
      ];
      paneDefs.forEach(([name, z]) => {
        const p = map.createPane(name);
        p.style.zIndex = String(z);
        if (name === "pane-hillshade" || name === "pane-veil" || name === "pane-contours" || name === "pane-borders" || name === "pane-halo" || name === "pane-labels") {
          p.style.pointerEvents = "none";
        }
      });

      hoverHaloLayer = L.layerGroup().addTo(map);
      activeHaloLayer = L.layerGroup().addTo(map);
      labelsLayer = L.layerGroup().addTo(map);

      const b = (core && core.meta && core.meta.bounds) || INITIAL_BOUNDS;
      map.fitBounds(b, { padding: [26, 26], animate: false });

      if (core) {
        buildBaseLayers();
        renderTheme(currentTheme, currentSub, currentEra);
      }

      map.on("zoomend moveend", () => {
        updateScaleBar();
        updateDetailContours();
        refreshLabels();
      });

      map.on("zoomstart movestart", () => {
        clearHoverHalo();
        if (onHoverEnd) onHoverEnd();
      });

      map.on("click", (e) => {
        const snapped = findNearbyWater(e.latlng, 14);
        if (snapped) {
          selectWaterFeature(snapped.kind, snapped.feature, e.latlng);
        }
      });

      updateScaleBar();
      return map;
    }

    function getBasemap() {
      return (core && core.basemap) || {};
    }

    function getPolygons() {
      return (core && core.polygons) || {};
    }

    function getPoints() {
      return (core && (core.points || core.point_layers)) || {};
    }

    function getPlacesList() {
      if (!core) return [];
      const src = core.places_index || core.places_summary || [];
      return Array.isArray(src) ? src : Object.values(src);
    }

    function buildBaseLayers() {
      updateHillshade();
      buildVeil();
      buildContours();
      buildBorders();
      buildHydrography();
    }

    function updateHillshade() {
      if (!map || !core) return;
      const hs = getBasemap().hillshade;
      if (!hs || !hs.bounds) return;
      const dark = window.AtlasStyles.isDark();
      const url = dark ? (hs.dark_url || hs.light_url) : (hs.light_url || hs.dark_url);
      if (!url) return;
      if (hillshadeLayer) {
        map.removeLayer(hillshadeLayer);
      }
      hillshadeLayer = L.imageOverlay(url, hs.bounds, {
        pane: "pane-hillshade",
        opacity: dark ? 0.96 : 0.86,
        interactive: false
      }).addTo(map);
    }

    function buildVeil() {
      if (veilLayer) map.removeLayer(veilLayer);
      const terr = getPolygons().territories_1870;
      if (!terr || !terr.features || !terr.features.length) return;

      const outer = [
        [10.2, 49.4],
        [13.4, 49.4],
        [13.4, 52.0],
        [10.2, 52.0],
        [10.2, 49.4]
      ];
      const rings = [outer];
      terr.features.forEach((f) => {
        const g = f.geometry;
        if (!g) return;
        if (g.type === "Polygon" && g.coordinates && g.coordinates[0]) {
          rings.push(g.coordinates[0]);
        } else if (g.type === "MultiPolygon" && g.coordinates) {
          g.coordinates.forEach((poly) => {
            if (poly && poly[0]) rings.push(poly[0]);
          });
        }
      });

      const dark = window.AtlasStyles.isDark();
      veilLayer = L.geoJSON(
        { type: "Feature", geometry: { type: "Polygon", coordinates: rings }, properties: {} },
        {
          pane: "pane-veil",
          interactive: false,
          style: {
            fillColor: dark ? "#161614" : "#f6f2e8",
            fillOpacity: dark ? 0.22 : 0.42,
            stroke: false
          }
        }
      ).addTo(map);
    }

    function buildContours() {
      if (contoursMajorLayer) map.removeLayer(contoursMajorLayer);
      if (contoursDetailLayer) map.removeLayer(contoursDetailLayer);
      const bm = getBasemap();
      const majorData = bm.contours_major || bm.contours_50m;
      const detailData = bm.contours_detail;
      const dark = window.AtlasStyles.isDark();
      const isRelief = currentTheme === "natur" && currentSub === "relief";

      if (majorData && majorData.features && majorData.features.length) {
        contoursMajorLayer = L.geoJSON(majorData, {
          pane: "pane-contours",
          interactive: false,
          style: (f) => {
            const elev = Number((f.properties && f.properties.elev_m) || 0);
            const isIdx = elev % 100 === 0;
            return {
              color: dark ? "#b09c7d" : "#786246",
              weight: isIdx ? (isRelief ? 1.15 : 0.85) : 0.5,
              opacity: isIdx ? (isRelief ? 0.52 : 0.28) : (isRelief ? 0.25 : 0.12)
            };
          }
        }).addTo(map);
      }

      if (detailData && detailData.features && detailData.features.length) {
        contoursDetailLayer = L.geoJSON(detailData, {
          pane: "pane-contours",
          interactive: false,
          style: (f) => {
            const elev = Number((f.properties && f.properties.elev_m) || 0);
            const is50 = elev % 50 === 0;
            return {
              color: dark ? "#9c8b71" : "#877258",
              weight: is50 ? 0.7 : 0.45,
              opacity: is50 ? (isRelief ? 0.42 : 0.26) : (isRelief ? 0.28 : 0.17)
            };
          }
        });
        updateDetailContours();
      }
    }

    function updateDetailContours() {
      if (!contoursDetailLayer || !map) return;
      const show = map.getZoom() >= 11;
      if (show && !map.hasLayer(contoursDetailLayer)) {
        contoursDetailLayer.addTo(map);
      } else if (!show && map.hasLayer(contoursDetailLayer)) {
        map.removeLayer(contoursDetailLayer);
      }
    }

    function buildBorders() {
      if (bordersLayer) map.removeLayer(bordersLayer);
      const terr = getPolygons().territories_1870;
      if (!terr || !terr.features) return;
      const dark = window.AtlasStyles.isDark();
      const isTerrView = currentTheme === "land" && currentSub === "territories";

      const group = L.layerGroup();

      // Inner watercolour Grenzkolorit band
      L.geoJSON(terr, {
        pane: "pane-borders",
        interactive: false,
        style: (f) => ({
          color: window.AtlasStyles.territoryColor(f.properties),
          weight: isTerrView ? 7.5 : 4.2,
          opacity: isTerrView ? (dark ? 0.36 : 0.30) : (dark ? 0.18 : 0.14),
          fill: false,
          lineJoin: "round",
          lineCap: "round"
        })
      }).addTo(group);

      // Crisp engraved copperplate border line
      L.geoJSON(terr, {
        pane: "pane-borders",
        interactive: false,
        style: (f) => ({
          color: isTerrView
            ? window.AtlasStyles.territoryColor(f.properties)
            : (dark ? "#c7bca9" : "#3a352e"),
          weight: isTerrView ? 1.65 : 1.15,
          opacity: isTerrView ? 0.88 : 0.62,
          fill: false,
          lineJoin: "round"
        })
      }).addTo(group);

      bordersLayer = group.addTo(map);
    }

    function buildHydrography() {
      if (riversLayer) map.removeLayer(riversLayer);
      if (pondsLayer) map.removeLayer(pondsLayer);
      if (hitLayer) map.removeLayer(hitLayer);

      const bm = getBasemap();
      const dark = window.AtlasStyles.isDark();
      const isWaterView = currentTheme === "wald_wasser" && currentSub === "waters";
      const isPondView = currentTheme === "wald_wasser" && currentSub === "ponds_fauna";

      const rawRivers = (bm.rivers && bm.rivers.features) || [];
      // Sort ascending by priority so rank===1 main rivers draw LAST (on top!)
      riverFeatures = rawRivers.slice().sort((a, b) => {
        const ra = Number((a.properties && a.properties.rank) || 3);
        const rb = Number((b.properties && b.properties.rank) || 3);
        if (ra !== rb) return rb - ra;
        const la = Number((a.properties && a.properties.length_km) || 0);
        const lb = Number((b.properties && b.properties.length_km) || 0);
        return la - lb;
      });

      const visibleGroup = L.layerGroup();
      const hitGroup = L.layerGroup();

      riverFeatures.forEach((feat) => {
        const p = feat.properties || {};
        const rank = Number(p.rank || 3);
        const hasFloesse = Boolean(p.floesse);
        const hasPerl = Boolean(p.perlmuschel);
        let color = dark ? "#78aad4" : "#23527c";
        if (isWaterView && hasFloesse) {
          color = dark ? "#d9a959" : "#9c6d24";
        } else if (isWaterView && hasPerl) {
          color = dark ? "#8fc2a3" : "#2d6b5e";
        } else if (rank > 1) {
          color = dark ? "#5c8cb5" : "#437199";
        }

        const weight = rank === 1
          ? (isWaterView ? 3.2 : 2.3)
          : rank === 2
            ? (isWaterView ? 2.1 : 1.55)
            : (isWaterView ? 1.4 : 1.05);

        const opacity = isWaterView ? 0.96 : (rank === 1 ? 0.90 : 0.72);

        L.geoJSON(feat, {
          pane: "pane-hydro",
          interactive: false,
          style: { color, weight, opacity, lineCap: "round", lineJoin: "round" }
        }).addTo(visibleGroup);

        // Wide 16 px invisible hit-target
        const hit = L.geoJSON(feat, {
          pane: "pane-corridor-hits",
          style: { color: "#000", weight: 16, opacity: 0.001, lineCap: "round", lineJoin: "round" }
        });
        hit.on("mouseover", (e) => {
          showHoverHalo("river", feat);
          if (onHover) onHover(buildHoverInfo("river", p), e.originalEvent);
        });
        hit.on("mousemove", (e) => {
          if (onHover) onHover(buildHoverInfo("river", p), e.originalEvent);
        });
        hit.on("mouseout", () => {
          clearHoverHalo();
          if (onHoverEnd) onHoverEnd();
        });
        hit.on("click", (e) => {
          L.DomEvent.stopPropagation(e);
          selectWaterFeature("river", feat, e.latlng);
        });
        hit.addTo(hitGroup);
      });

      riversLayer = visibleGroup.addTo(map);

      // 220 historical ponds with explicit click + hover halos
      pondFeatures = (bm.ponds && bm.ponds.features) || [];
      if (pondFeatures.length) {
        pondsLayer = L.geoJSON(
          { type: "FeatureCollection", features: pondFeatures },
          {
            pane: "pane-ponds",
            style: () => ({
              fillColor: dark ? "#6ea6d4" : "#2c6b96",
              fillOpacity: isPondView ? 0.78 : 0.62,
              color: dark ? "#9bc6e8" : "#1d4a6e",
              weight: isPondView ? 1.3 : 0.85,
              opacity: isPondView ? 0.95 : 0.78
            }),
            onEachFeature: (feat, layer) => {
              const p = feat.properties || {};
              layer.on("mouseover", (e) => {
                showHoverHalo("pond", feat);
                if (onHover) onHover(buildHoverInfo("pond", p), e.originalEvent);
              });
              layer.on("mousemove", (e) => {
                if (onHover) onHover(buildHoverInfo("pond", p), e.originalEvent);
              });
              layer.on("mouseout", () => {
                clearHoverHalo();
                if (onHoverEnd) onHoverEnd();
              });
              layer.on("click", (e) => {
                L.DomEvent.stopPropagation(e);
                selectWaterFeature("pond", feat, e.latlng);
              });
            }
          }
        ).addTo(map);
      }

      // Add hitGroup for corridors + rivers
      hitLayer = hitGroup.addTo(map);
    }

    function renderTheme(themeId, subId, eraId) {
      currentTheme = themeId || "land";
      currentSub = subId || "territories";
      currentEra = eraId || "all";

      if (!map || !core) return;

      if (thematicLayer) { map.removeLayer(thematicLayer); thematicLayer = null; }
      if (flurenLayer) { map.removeLayer(flurenLayer); flurenLayer = null; }
      if (corridorsLayer) { map.removeLayer(corridorsLayer); corridorsLayer = null; }
      if (pointsLayer) { map.removeLayer(pointsLayer); pointsLayer = null; }

      buildContours();
      buildBorders();
      buildHydrography();

      const polys = getPolygons();
      const bm = getBasemap();
      const pts = getPoints();
      const dark = window.AtlasStyles.isDark();
      const S = window.AtlasStyles;

      // 1. Thematic Polygon Layer + Fluren Layer
      if (currentTheme === "land" && currentSub === "territories") {
        renderFlurenInteractive("transparent");
        addCorridorFeatures(bm.transport_1870, "transport", false);
      } else if (currentTheme === "land" && currentSub === "justizaemter") {
        renderAdminPolygons(polys.justizaemter_1870, "justizaemter_1870", (f, idx) => ({
          fillColor: S.justizamtColor(f.properties, idx),
          fillOpacity: dark ? 0.34 : 0.30,
          color: dark ? "#d1c5b2" : "#3a352e",
          weight: 1.2,
          opacity: 0.72
        }));
        renderFlurenInteractive("hairline");
      } else if (currentTheme === "land" && currentSub === "parochien") {
        renderAdminPolygons(polys.parochien_1870, "parochien_1870", (f) => ({
          fillColor: S.parishColor(f.properties),
          fillOpacity: dark ? 0.30 : 0.25,
          color: dark ? "#c4b8a5" : "#4a4338",
          weight: 0.9,
          opacity: 0.62
        }));
        renderParishLinks(bm.parish_links);
        renderFlurenInteractive("hairline");
      } else if (currentTheme === "natur" && currentSub === "geology") {
        renderAdminPolygons(polys.geology_1870, "geology_1870", (f) => ({
          fillColor: S.geologyColor(f.properties),
          fillOpacity: dark ? 0.42 : 0.40,
          color: dark ? "#322e28" : "#5e5447",
          weight: 0.85,
          opacity: 0.55
        }));
        renderFlurenInteractive("hairline-subtle");
      } else if (currentTheme === "natur" && currentSub === "relief") {
        renderFlurenInteractive("transparent");
        addCorridorFeatures(bm.watershed, "watershed", true);
        renderPointSet(pts.peaks || pts.elevation_peaks, "peak", { maxOverview: 26 });
        renderPointSet(pts.climate || pts.climate_stations, "climate", { always: true });
      } else if (currentTheme === "wald_wasser" && currentSub === "forests") {
        renderAdminPolygons(polys.forests_organic_1870, "forests_organic_1870", (f) => ({
          fillColor: S.forestColor(f.properties),
          fillOpacity: dark ? 0.56 : 0.52,
          color: dark ? "#87b592" : "#2d4c36",
          weight: 0.75,
          opacity: 0.65
        }));
        renderFlurenInteractive("hairline-subtle");
      } else if (currentTheme === "wald_wasser" && currentSub === "waters") {
        renderFlurenInteractive("transparent");
        addCorridorFeatures(bm.watershed, "watershed", true);
      } else if (currentTheme === "wald_wasser" && currentSub === "ponds_fauna") {
        renderFlurenInteractive("transparent");
        renderPointSet(pts.flora_fauna, "flora_fauna", { maxOverview: 45 });
      } else if (currentTheme === "agrar" && currentSub === "landuse") {
        renderFlurenChoropleth((p) => S.landuseColor(p.landuse_class), dark ? 0.48 : 0.46);
      } else if (currentTheme === "agrar" && currentSub === "livestock") {
        renderFlurenChoropleth((p) => S.livestockColor(p.livestock_per_100), dark ? 0.52 : 0.50);
        renderPointSet(pts.livestock || pts.livestock_ponds, "livestock", { maxOverview: 34 });
      } else if (currentTheme === "agrar" && currentSub === "crops") {
        renderFlurenInteractive("hairline");
        renderPointSet(pts.crops || pts.crops_estates, "crops", { maxOverview: 60 });
      } else if (currentTheme === "volk" && currentSub === "pop_1867") {
        renderFlurenChoropleth((p) => S.popColor(p.inhabitants_1867), dark ? 0.54 : 0.52);
      } else if (currentTheme === "volk" && currentSub === "growth") {
        renderFlurenChoropleth((p) => S.growthColor(p.pop_growth_pct), dark ? 0.54 : 0.52);
      } else if (currentTheme === "volk" && currentSub === "toponymy") {
        renderFlurenChoropleth((p) => S.toponymColor(p.toponym_layer), dark ? 0.46 : 0.44);
        renderPointSet(pts.wuestungen || pts.wuestungen_sagen, "wuestungen", { maxOverview: 45 });
      } else if (currentTheme === "kultur_geschichte" && currentSub === "economy") {
        renderFlurenInteractive("hairline");
        addCorridorFeatures(bm.transport_1870, "transport", false);
        renderPointSet(pts.mining || pts.mining_hammers, "mining", { maxOverview: 55 });
        renderPointSet(pts.industry || pts.industry_mills, "industry", { maxOverview: 55 });
      } else if (currentTheme === "kultur_geschichte" && currentSub === "dialect") {
        renderAdminPolygons(polys.dialect_zones_1870, "dialect_zones_1870", (f) => ({
          fillColor: S.dialectColor(f.properties),
          fillOpacity: dark ? 0.34 : 0.30,
          color: dark ? "#c9bda8" : "#4a4237",
          weight: 1.0,
          opacity: 0.62
        }));
        addCorridorFeatures(bm.dialect_isoglosses, "isogloss", true);
        renderFlurenInteractive("hairline-subtle");
      } else if (currentTheme === "kultur_geschichte" && currentSub === "history") {
        renderFlurenInteractive("hairline-subtle");
        renderPointSet(pts.monuments || pts.institutions_monuments, "monument", { maxOverview: 36 });
        renderPointSet(pts.events || pts.historical_events, "event", { era: currentEra, maxOverview: 90 });
      }

      refreshLabels();
    }

    function renderAdminPolygons(geojson, layerKey, styleFn) {
      if (!geojson || !geojson.features) return;
      let idx = 0;
      thematicLayer = L.geoJSON(geojson, {
        pane: "pane-thematic",
        style: (f) => styleFn(f, idx++),
        onEachFeature: (feat, layer) => {
          const p = feat.properties || {};
          layer.on("mouseover", (e) => {
            showHoverHalo("polygon", feat);
            if (onHover) onHover(buildHoverInfo(layerKey, p), e.originalEvent);
          });
          layer.on("mousemove", (e) => {
            if (onHover) onHover(buildHoverInfo(layerKey, p), e.originalEvent);
          });
          layer.on("mouseout", () => {
            clearHoverHalo();
            if (onHoverEnd) onHoverEnd();
          });
          layer.on("click", (e) => {
            L.DomEvent.stopPropagation(e);
            selectPolygonFeature(layerKey, feat);
          });
        }
      }).addTo(map);
    }

    function renderFlurenInteractive(mode) {
      const fluren = getPolygons().fluren_1870;
      if (!fluren || !fluren.features) return;
      const dark = window.AtlasStyles.isDark();
      const clickablePolys = thematicLayer && (
        currentSub === "geology" ||
        currentSub === "forests" ||
        currentSub === "justizaemter" ||
        currentSub === "parochien" ||
        currentSub === "dialect"
      );

      // When a macro polygon theme (geology, forests, justizaemter, parochien, dialect) is active,
      // draw subtle non-interactive Flur hairlines so clicking selects the active thematic polygon,
      // while settlements remain clickable via clean town/village dots!
      const isInteractive = !clickablePolys;

      flurenLayer = L.geoJSON(fluren, {
        pane: "pane-fluren",
        interactive: isInteractive,
        style: () => ({
          fillColor: dark ? "#2a2824" : "#fbf8f1",
          fillOpacity: mode === "transparent" ? 0.01 : 0.001,
          color: dark ? "#a89f8f" : "#5c5347",
          weight: mode === "hairline-subtle" ? 0.45 : 0.65,
          opacity: mode === "transparent" ? 0.24 : (mode === "hairline-subtle" ? 0.20 : 0.34)
        }),
        onEachFeature: isInteractive ? bindFlurEvents : undefined
      }).addTo(map);
    }

    function renderFlurenChoropleth(colorFn, fillOpacity) {
      const fluren = getPolygons().fluren_1870;
      if (!fluren || !fluren.features) return;
      const dark = window.AtlasStyles.isDark();

      flurenLayer = L.geoJSON(fluren, {
        pane: "pane-fluren",
        style: (f) => ({
          fillColor: colorFn(f.properties || {}),
          fillOpacity,
          color: dark ? "#1f1d19" : "#524a3f",
          weight: 0.7,
          opacity: 0.55
        }),
        onEachFeature: bindFlurEvents
      }).addTo(map);
    }

    function bindFlurEvents(feat, layer) {
      const p = feat.properties || {};
      layer.on("mouseover", (e) => {
        showHoverHalo("place", feat);
        if (onHover) onHover(buildHoverInfo("place", p), e.originalEvent);
      });
      layer.on("mousemove", (e) => {
        if (onHover) onHover(buildHoverInfo("place", p), e.originalEvent);
      });
      layer.on("mouseout", () => {
        clearHoverHalo();
        if (onHoverEnd) onHoverEnd();
      });
      layer.on("click", (e) => {
        L.DomEvent.stopPropagation(e);
        // On water views, give nearby rivers/ponds priority within 14 px
        if (currentTheme === "wald_wasser") {
          const snapped = findNearbyWater(e.latlng, 14);
          if (snapped) {
            selectWaterFeature(snapped.kind, snapped.feature, e.latlng);
            return;
          }
        }
        const pid = p.place_id || p.id;
        setActiveHalo("place", feat);
        if (onSelect) onSelect({ kind: "place", id: pid, feature: feat });
      });
    }

    function renderParishLinks(geojson) {
      if (!geojson || !geojson.features) return;
      const group = corridorsLayer || L.layerGroup().addTo(map);
      corridorsLayer = group;
      const dark = window.AtlasStyles.isDark();
      L.geoJSON(geojson, {
        pane: "pane-corridors",
        interactive: false,
        style: (f) => {
          const cross = Boolean(f.properties && f.properties.cross_border);
          return {
            color: cross ? (dark ? "#78aad4" : "#23527c") : (dark ? "#d9767d" : "#8f2e34"),
            weight: cross ? 1.2 : 1.0,
            opacity: 0.55,
            dashArray: cross ? "4 3" : null
          };
        }
      }).addTo(group);
    }

    function addCorridorFeatures(geojson, kind, prominent) {
      if (!geojson || !geojson.features) return;
      const group = corridorsLayer || L.layerGroup().addTo(map);
      corridorsLayer = group;
      const dark = window.AtlasStyles.isDark();

      geojson.features.forEach((feat) => {
        const p = feat.properties || {};
        let style;
        if (kind === "watershed") {
          style = {
            color: dark ? "#e08288" : "#8f2e34",
            weight: prominent ? 2.2 : 1.6,
            opacity: 0.85,
            dashArray: "7 5"
          };
        } else if (kind === "isogloss") {
          style = {
            color: dark ? "#e08288" : "#8f2e34",
            weight: 2.3,
            opacity: 0.88,
            dashArray: "6 4"
          };
        } else {
          const isRail = String(p.mode || "").toLowerCase().includes("rail");
          style = {
            color: isRail ? (dark ? "#e0d4be" : "#2b2722") : (dark ? "#bfa885" : "#6e5d47"),
            weight: isRail ? 2.1 : 1.35,
            opacity: isRail ? 0.82 : 0.62,
            dashArray: isRail ? "6 4" : null
          };
        }

        L.geoJSON(feat, {
          pane: "pane-corridors",
          interactive: false,
          style
        }).addTo(group);

        // 16 px wide invisible hit-target
        const hit = L.geoJSON(feat, {
          pane: "pane-corridor-hits",
          style: { color: "#000", weight: 16, opacity: 0.001 }
        });
        hit.on("mouseover", (e) => {
          showHoverHalo(kind, feat);
          if (onHover) onHover(buildHoverInfo(kind, p), e.originalEvent);
        });
        hit.on("mousemove", (e) => {
          if (onHover) onHover(buildHoverInfo(kind, p), e.originalEvent);
        });
        hit.on("mouseout", () => {
          clearHoverHalo();
          if (onHoverEnd) onHoverEnd();
        });
        hit.on("click", (e) => {
          L.DomEvent.stopPropagation(e);
          setActiveHalo(kind, feat);
          if (onSelect) onSelect({ kind, id: p.id, feature: feat });
        });
        if (hitLayer) hit.addTo(hitLayer);
        else hit.addTo(group);
      });
    }

    function renderPointSet(rawList, kind, opts) {
      if (!rawList) return;
      const items = Array.isArray(rawList)
        ? rawList
        : (rawList.features ? rawList.features.map((f) => Object.assign({}, f.properties, {
          lat: f.geometry && f.geometry.coordinates ? f.geometry.coordinates[1] : f.properties.lat,
          lon: f.geometry && f.geometry.coordinates ? f.geometry.coordinates[0] : f.properties.lon
        })) : []);
      if (!items.length) return;

      const group = pointsLayer || L.layerGroup().addTo(map);
      pointsLayer = group;
      const dark = window.AtlasStyles.isDark();

      let filtered = items.filter((it) => Number.isFinite(Number(it.lat)) && Number.isFinite(Number(it.lon)));

      if (kind === "event" && opts && opts.era && opts.era !== "all") {
        const eraObj = window.AtlasI18n.ERAS.find((e) => e.id === opts.era);
        if (eraObj) {
          filtered = filtered.filter((it) => {
            const y = Number(it.year);
            return Number.isFinite(y) && y >= eraObj.min && y <= eraObj.max;
          });
        }
      }

      // Deduplicate by ~0.003 deg bucket when many items share exact village coords so markers stay airy
      const buckets = new Map();
      filtered.forEach((it) => {
        const key = `${Math.round(Number(it.lat) * 240)}_${Math.round(Number(it.lon) * 240)}`;
        if (!buckets.has(key)) {
          buckets.set(key, { primary: it, count: 1, all: [it] });
        } else {
          const b = buckets.get(key);
          b.count += 1;
          b.all.push(it);
        }
      });

      let list = Array.from(buckets.values());
      if (kind === "peak") {
        list.sort((a, b) => Number(b.primary.metric_value || b.primary.value || 0) - Number(a.primary.metric_value || a.primary.value || 0));
      } else {
        list.sort((a, b) => b.count - a.count);
      }

      const limit = (opts && opts.always) ? list.length : Math.min(list.length, (opts && opts.maxOverview) || 60);

      for (let i = 0; i < limit; i += 1) {
        const entry = list[i];
        const it = entry.primary;
        const style = pointStyle(kind, it, entry.count, dark);
        const marker = L.circleMarker([Number(it.lat), Number(it.lon)], Object.assign({ pane: "pane-points" }, style));

        marker.on("mouseover", (e) => {
          marker.setStyle({ radius: style.radius + 2, weight: 2 });
          if (onHover) onHover(buildHoverInfo("point", it, entry.count), e.originalEvent);
        });
        marker.on("mouseout", () => {
          marker.setStyle({ radius: style.radius, weight: style.weight });
          if (onHoverEnd) onHoverEnd();
        });
        marker.on("click", (e) => {
          L.DomEvent.stopPropagation(e);
          if (it.place_id && kind !== "climate") {
            if (onSelect) onSelect({ kind: "place", id: it.place_id, focusPoint: it });
          } else {
            if (onSelect) onSelect({ kind: "point", id: it.id, item: it, cluster: entry.all });
          }
        });
        marker.addTo(group);
      }
    }

    function pointStyle(kind, item, count, dark) {
      const stroke = dark ? "#161614" : "#fbf8f1";
      const rBoost = count > 6 ? 2.5 : count > 2 ? 1.2 : 0;
      if (kind === "climate") {
        return { radius: 6.2, fillColor: "#8f2e34", fillOpacity: 0.94, color: stroke, weight: 1.8 };
      }
      if (kind === "peak") {
        return { radius: 3.6, fillColor: dark ? "#c9b38c" : "#6b563c", fillOpacity: 0.85, color: stroke, weight: 1.1 };
      }
      if (kind === "flora_fauna") {
        const sub = String(item.subtype || "").toLowerCase();
        const isFlora = sub.includes("flora") || sub.includes("plant") || sub.includes("baum");
        return { radius: 4 + rBoost, fillColor: isFlora ? "#3d6b4c" : "#9c5a2c", fillOpacity: 0.86, color: stroke, weight: 1.2 };
      }
      if (kind === "livestock") {
        return { radius: 4.2 + rBoost, fillColor: "#8f4e32", fillOpacity: 0.86, color: stroke, weight: 1.2 };
      }
      if (kind === "crops") {
        const sub = String(item.subtype || "").toLowerCase();
        const isEstate = sub.includes("gut") || sub.includes("estate") || sub.includes("domaene");
        return { radius: 4.3 + rBoost, fillColor: isEstate ? "#9c7026" : "#4d7a4a", fillOpacity: 0.88, color: stroke, weight: 1.2 };
      }
      if (kind === "wuestungen") {
        return { radius: 4.2 + rBoost, fillColor: "#5a3d31", fillOpacity: 0.85, color: stroke, weight: 1.2 };
      }
      if (kind === "mining") {
        return { radius: 4.8 + rBoost, fillColor: "#8f2e34", fillOpacity: 0.90, color: stroke, weight: 1.3 };
      }
      if (kind === "industry") {
        return { radius: 4.2 + rBoost, fillColor: "#23527c", fillOpacity: 0.86, color: stroke, weight: 1.2 };
      }
      if (kind === "monument") {
        return { radius: 4 + rBoost, fillColor: "#9c7026", fillOpacity: 0.82, color: stroke, weight: 1.1 };
      }
      return { radius: 4.4 + rBoost, fillColor: "#8f2e34", fillOpacity: 0.88, color: stroke, weight: 1.2 };
    }

    function refreshLabels() {
      if (!map || !core || !labelsLayer) return;
      labelsLayer.clearLayers();

      const z = map.getZoom();
      const bounds = map.getBounds().pad(0.08);
      const placedBoxes = [];

      function tryPlace(lat, lon, html, className, estW, estH, offsetY, offsetX) {
        if (!Number.isFinite(lat) || !Number.isFinite(lon)) return false;
        if (!bounds.contains([lat, lon])) return false;
        const pt = map.latLngToContainerPoint([lat, lon]);
        const ox = offsetX || 0;
        const oy = offsetY || 0;
        const cx = pt.x + ox;
        const cy = pt.y + oy;
        const box = { x1: cx - estW / 2 - 4, y1: cy - estH / 2 - 3, x2: cx + estW / 2 + 4, y2: cy + estH / 2 + 3 };
        for (let i = 0; i < placedBoxes.length; i += 1) {
          const b = placedBoxes[i];
          if (!(box.x2 < b.x1 || box.x1 > b.x2 || box.y2 < b.y1 || box.y1 > b.y2)) {
            return false;
          }
        }
        placedBoxes.push(box);
        L.marker([lat, lon], {
          pane: "pane-labels",
          interactive: false,
          icon: L.divIcon({
            className: "map-label " + className,
            html,
            iconSize: [0, 0],
            iconAnchor: [estW / 2 - ox, estH / 2 - oy]
          })
        }).addTo(labelsLayer);
        return true;
      }

      const I = window.AtlasI18n;
      const bm = getBasemap();
      const polys = getPolygons();
      const places = getPlacesList();
      const dark = window.AtlasStyles.isDark();

      // 1. Major towns (always visible with crisp dot + engraved serif label)
      const sortedPlaces = places.slice().sort((a, b) => Number(b.pop_1867 || 0) - Number(a.pop_1867 || 0));
      sortedPlaces.forEach((pl) => {
        const id = pl.id || pl.place_id;
        const isMajor = MAJOR_TOWNS.has(id);
        const isCapital = CAPITAL_TOWNS.has(id);
        if (!isMajor && z < 11) return;
        if (pl.wuestung && z < 12.5) return;

        const lat = Number(pl.lat);
        const lon = Number(pl.lon);
        if (!Number.isFinite(lat) || !Number.isFinite(lon) || !bounds.contains([lat, lon])) return;

        // Clean settlement dot (interactive so towns/villages are always clickable even on geology/forest/parish maps!)
        const dotR = isCapital ? 4.4 : isMajor ? 3.4 : 2.3;
        const dot = L.circleMarker([lat, lon], {
          pane: "pane-points",
          radius: dotR,
          fillColor: isCapital ? "#8f2e34" : (dark ? "#ebe4d6" : "#24211c"),
          fillOpacity: isMajor ? 0.92 : 0.72,
          color: dark ? "#161614" : "#fbf8f1",
          weight: isCapital ? 1.5 : 1.0
        });
        dot.on("mouseover", (e) => {
          if (onHover) onHover(buildHoverInfo("place", pl), e.originalEvent);
        });
        dot.on("mouseout", () => {
          if (onHoverEnd) onHoverEnd();
        });
        dot.on("click", (e) => {
          L.DomEvent.stopPropagation(e);
          if (onSelect) onSelect({ kind: "place", id });
        });
        dot.addTo(labelsLayer);

        const name = pl.name || id;
        const cls = isMajor ? ("map-label-town" + (isCapital ? " is-capital" : "")) : "map-label-village";
        const w = Math.max(42, name.length * (isCapital ? 7.8 : isMajor ? 6.8 : 5.8));
        const h = isCapital ? 16 : 13;
        if (isMajor) {
          const offsets = [
            [0, isCapital ? -12 : -11],
            [-w * 0.55 - 8, -7],
            [-w * 0.55 - 8, 2],
            [0, 12],
            [w * 0.55 + 8, -6],
            [w * 0.55 + 8, 3]
          ];
          for (let oi = 0; oi < offsets.length; oi += 1) {
            if (tryPlace(lat, lon, I.escHtml(name), cls, w, h, offsets[oi][1], offsets[oi][0])) break;
          }
        } else {
          tryPlace(lat, lon, I.escHtml(name), cls, w, h, -10, 0);
        }
      });

      // 2. Small-caps Landestheile labels (at overview zoom < 11.5)
      if (z < 11.5 && polys.territories_1870 && polys.territories_1870.features) {
        const terrLabels = [
          { id: "gera_hauptland", lat: 50.855, lon: 12.01, de: "Unterland Gera", en: "Gera Lowland" },
          { id: "schleiz_hauptland", lat: 50.59, lon: 11.83, de: "Landestheil Schleiz", en: "Schleiz Territory" },
          { id: "lobenstein_ebersdorf_oberland", lat: 50.455, lon: 11.615, de: "Oberland Lobenstein", en: "Lobenstein Highland" }
        ];
        terrLabels.forEach((tl) => {
          const text = I.getLang() === "en" ? tl.en : tl.de;
          tryPlace(tl.lat, tl.lon, I.escHtml(text), "map-label-territory", text.length * 8.2, 16, 0, 0);
        });
      }

      // 3. Neighbour states in subtle small caps (kept comfortably inside the neatline)
      if (z < 11.5 && Array.isArray(bm.neighbours)) {
        bm.neighbours.forEach((nb) => {
          const label = I.pick(nb, "name") || nb.name;
          if (!label) return;
          const lat = Number(nb.lat);
          const lon = Number(nb.lon);
          if (lat > 50.955 || lat < 50.395) return;
          tryPlace(lat, lon, I.escHtml(label), "map-label-neighbour", label.length * 7.2, 14, 0, 0);
        });
      }

      // 4. Italic river labels (Saale & Weiße Elster at overview; tributaries from zoom >= 11)
      riverFeatures.forEach((rf) => {
        const p = rf.properties || {};
        const rank = Number(p.rank || 3);
        if (rank > 1 && z < 11 && !(currentTheme === "wald_wasser" && currentSub === "waters" && rank === 2)) return;
        const name = I.pick(p, "name") || p.name;
        if (!name) return;
        const fracs = rank === 1 ? [0.35, 0.52, 0.68, 0.22, 0.80] : [0.5];
        for (let fi = 0; fi < fracs.length; fi += 1) {
          const pt = pointAlongGeometry(rf.geometry, fracs[fi]);
          if (!pt) continue;
          if (tryPlace(pt[0], pt[1], I.escHtml(name), "map-label-water", name.length * 6.5, 13, 0, 0)) break;
        }
      });
    }

    function pointAlongGeometry(geom, frac) {
      if (!geom) return null;
      let coords = null;
      if (geom.type === "LineString" && geom.coordinates && geom.coordinates.length) {
        coords = geom.coordinates;
      } else if (geom.type === "MultiLineString" && geom.coordinates && geom.coordinates.length) {
        let best = geom.coordinates[0];
        geom.coordinates.forEach((line) => {
          if (line.length > best.length) best = line;
        });
        coords = best;
      }
      if (!coords || !coords.length) return null;
      const idx = Math.max(0, Math.min(coords.length - 1, Math.floor(coords.length * (frac === undefined ? 0.5 : frac))));
      const pt = coords[idx];
      return [pt[1], pt[0]];
    }

    // 14 px pixel-space water click-snap (rank === 1 prioritized by 3.5 px at confluences)
    function findNearbyWater(latlng, maxPx) {
      if (!map) return null;
      const clickPt = map.latLngToContainerPoint(latlng);
      let best = null;
      let bestScore = maxPx;

      // Check ponds first (centroid / ring distance)
      for (let i = 0; i < pondFeatures.length; i += 1) {
        const feat = pondFeatures[i];
        const d = minDistToGeomPx(feat.geometry, clickPt);
        if (d <= maxPx && d < bestScore) {
          bestScore = d;
          best = { kind: "pond", feature: feat, dist: d };
        }
      }

      // Check all 47 rivers (rank===1 gets 3.5 px priority bonus at confluences)
      for (let i = 0; i < riverFeatures.length; i += 1) {
        const feat = riverFeatures[i];
        const d = minDistToGeomPx(feat.geometry, clickPt);
        if (d <= maxPx) {
          const rank = Number((feat.properties && feat.properties.rank) || 3);
          const score = rank === 1 ? Math.max(0, d - 3.5) : d;
          if (score < bestScore) {
            bestScore = score;
            best = { kind: "river", feature: feat, dist: d };
          }
        }
      }
      return best;
    }

    function minDistToGeomPx(geom, pt) {
      if (!geom || !geom.coordinates) return Infinity;
      let minD = Infinity;

      function scanLine(coords) {
        for (let i = 0; i < coords.length - 1; i += 1) {
          const p1 = map.latLngToContainerPoint([coords[i][1], coords[i][0]]);
          const p2 = map.latLngToContainerPoint([coords[i + 1][1], coords[i + 1][0]]);
          const d = distPointToSeg(pt, p1, p2);
          if (d < minD) minD = d;
        }
      }

      if (geom.type === "LineString") {
        scanLine(geom.coordinates);
      } else if (geom.type === "MultiLineString") {
        geom.coordinates.forEach(scanLine);
      } else if (geom.type === "Polygon") {
        if (geom.coordinates[0]) scanLine(geom.coordinates[0]);
      } else if (geom.type === "MultiPolygon") {
        geom.coordinates.forEach((poly) => {
          if (poly && poly[0]) scanLine(poly[0]);
        });
      }
      return minD;
    }

    function distPointToSeg(p, a, b) {
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const lenSq = dx * dx + dy * dy;
      if (lenSq === 0) return Math.hypot(p.x - a.x, p.y - a.y);
      let t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq;
      t = Math.max(0, Math.min(1, t));
      return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
    }

    function selectWaterFeature(kind, feat) {
      setActiveHalo(kind, feat);
      const p = feat.properties || {};
      if (onSelect) onSelect({ kind, id: p.id, feature: feat });
    }

    function selectPolygonFeature(layerKey, feat) {
      setActiveHalo("polygon", feat);
      const p = feat.properties || {};
      if (onSelect) onSelect({ kind: "polygon", layerKey, id: p.id || p.unit_id, feature: feat });
    }

    function showHoverHalo(kind, feat) {
      hoverHaloLayer.clearLayers();
      if (!feat || !feat.geometry) return;
      const dark = window.AtlasStyles.isDark();
      const isWater = kind === "river" || kind === "pond";
      const color = isWater ? (dark ? "#8ec4f0" : "#1d5b8c") : (dark ? "#e88b92" : "#8f2e34");

      L.geoJSON(feat, {
        pane: "pane-halo",
        interactive: false,
        style: isWater
          ? { color, weight: kind === "pond" ? 4.5 : 8, opacity: 0.45, fillColor: color, fillOpacity: kind === "pond" ? 0.35 : 0 }
          : { color, weight: 2.2, opacity: 0.85, fillColor: color, fillOpacity: 0.14 }
      }).addTo(hoverHaloLayer);
    }

    function clearHoverHalo() {
      if (hoverHaloLayer) hoverHaloLayer.clearLayers();
    }

    function setActiveHalo(kind, feat) {
      activeHaloLayer.clearLayers();
      activeSelection = feat ? { kind, feat } : null;
      if (!feat || !feat.geometry) return;
      const dark = window.AtlasStyles.isDark();
      const isWater = kind === "river" || kind === "pond";
      const color = isWater ? (dark ? "#8ec4f0" : "#1d5b8c") : (dark ? "#e88b92" : "#8f2e34");

      if (isWater) {
        L.geoJSON(feat, {
          pane: "pane-halo",
          interactive: false,
          style: { color, weight: kind === "pond" ? 6 : 10, opacity: 0.34, fillColor: color, fillOpacity: kind === "pond" ? 0.32 : 0 }
        }).addTo(activeHaloLayer);
        L.geoJSON(feat, {
          pane: "pane-halo",
          interactive: false,
          style: { color, weight: kind === "pond" ? 2.2 : 3.2, opacity: 0.96, fill: false }
        }).addTo(activeHaloLayer);
      } else {
        L.geoJSON(feat, {
          pane: "pane-halo",
          interactive: false,
          style: { color, weight: 2.5, opacity: 0.95, fillColor: color, fillOpacity: 0.16 }
        }).addTo(activeHaloLayer);
      }
    }

    function clearActiveHalo() {
      activeSelection = null;
      if (activeHaloLayer) activeHaloLayer.clearLayers();
    }

    function highlightById(kind, id, layerKey, shouldZoom) {
      if (!core || !map) return;
      let feat = null;
      let pointLatLon = null;

      if (kind === "place") {
        const fluren = (getPolygons().fluren_1870 && getPolygons().fluren_1870.features) || [];
        feat = fluren.find((f) => (f.properties && (f.properties.place_id === id || f.properties.id === id)));
        const pl = getPlacesList().find((x) => (x.id === id || x.place_id === id));
        if (pl && Number.isFinite(Number(pl.lat)) && Number.isFinite(Number(pl.lon))) {
          pointLatLon = [Number(pl.lat), Number(pl.lon)];
        }
      } else if (kind === "river") {
        feat = riverFeatures.find((f) => f.properties && f.properties.id === id);
      } else if (kind === "pond") {
        feat = pondFeatures.find((f) => f.properties && f.properties.id === id);
      } else if (kind === "watershed") {
        const ws = (getBasemap().watershed && getBasemap().watershed.features) || [];
        feat = ws.find((f) => f.properties && f.properties.id === id);
      } else if (kind === "polygon" && layerKey) {
        const poly = (getPolygons()[layerKey] && getPolygons()[layerKey].features) || [];
        feat = poly.find((f) => f.properties && (f.properties.id === id || f.properties.unit_id === id));
      }

      if (feat) {
        setActiveHalo(kind, feat);
        if (shouldZoom) {
          const b = L.geoJSON(feat).getBounds();
          if (b && b.isValid()) {
            const padRight = isReaderOpenDesktop() ? 404 : 36;
            map.fitBounds(b, {
              paddingTopLeft: [44, 56],
              paddingBottomRight: [padRight, 56],
              maxZoom: kind === "pond" ? 14 : kind === "place" ? 13 : 12,
              animate: true
            });
          }
        }
      } else if (pointLatLon) {
        clearActiveHalo();
        const dark = window.AtlasStyles.isDark();
        L.circleMarker(pointLatLon, {
          pane: "pane-halo",
          radius: 9,
          color: dark ? "#e88b92" : "#8f2e34",
          weight: 2.4,
          fillColor: dark ? "#e88b92" : "#8f2e34",
          fillOpacity: 0.25
        }).addTo(activeHaloLayer);
        if (shouldZoom) {
          map.setView(pointLatLon, Math.max(map.getZoom(), 12.5), { animate: true });
        }
      }
    }

    function isReaderOpenDesktop() {
      const stage = document.getElementById("atlas-stage");
      return stage && stage.classList.contains("is-reader-open") && window.innerWidth > 720;
    }

    function buildHoverInfo(kind, p, count) {
      const I = window.AtlasI18n;
      const de = I.getLang() === "de";
      if (!p) return null;

      if (kind === "place") {
        const parts = [];
        if (p.inhabitants_1867 || p.pop_1867) {
          parts.push(I.fmtNum(p.inhabitants_1867 || p.pop_1867) + "\u00a0" + I.t("unit_inh"));
        }
        if (p.elevation_m) {
          parts.push(I.fmtNum(p.elevation_m) + "\u00a0m");
        }
        if (p.landestheil) parts.push(p.landestheil);
        return { title: p.name || p.place_id, sub: parts.join(", ") };
      }
      if (kind === "river") {
        const parts = [];
        if (p.basin) parts.push(p.basin);
        if (p.length_km) parts.push(I.fmtDec(p.length_km, 1) + "\u00a0km");
        if (p.mills_along) parts.push(I.fmtNum(p.mills_along) + "\u00a0" + I.t("fact_mills"));
        return { title: I.pick(p, "name") || p.name, sub: parts.join(", ") };
      }
      if (kind === "pond") {
        const parts = [];
        if (p.cluster) parts.push(p.cluster);
        if (p.area_ha) parts.push(I.fmtDec(p.area_ha, 1) + "\u00a0ha");
        return { title: p.name || (de ? "Teich" : "Pond"), sub: parts.join(", ") };
      }
      if (kind === "watershed") {
        return { title: I.pick(p, "name") || p.name, sub: I.pick(p, "basins") || I.t("kind_watershed") };
      }
      if (kind === "transport" || kind === "isogloss") {
        return { title: I.pick(p, "name") || p.name, sub: I.pick(p, "phenomenon") || p.status_1870 || "" };
      }
      if (kind === "point") {
        const name = I.pick(p, "name") || p.name_de || p.place_name || "";
        const sub = (count && count > 1)
          ? (p.place_name ? p.place_name + " (" + count + ")" : String(count))
          : (I.pick(p, "subtype") || p.place_name || (p.year ? String(p.year) : ""));
        return { title: name, sub };
      }
      // Polygon layers
      const title = I.pick(p, "short") || I.pick(p, "name") || p.justizamt_1870 || p.parochie_1870 || p.name_de || p.id;
      const parts = [];
      if (p.inhabitants_1867) parts.push(I.fmtNum(p.inhabitants_1867) + "\u00a0" + I.t("unit_inh"));
      if (p.area_km2) parts.push(I.fmtDec(p.area_km2, 1) + "\u00a0km²");
      return { title, sub: parts.join(", ") };
    }

    function updateScaleBar() {
      if (!map) return;
      const center = map.getCenter();
      const y = map.getSize().y / 2;
      const p1 = map.containerPointToLatLng([0, y]);
      const p2 = map.containerPointToLatLng([100, y]);
      const metersPer100px = map.distance(p1, p2);
      if (!metersPer100px || metersPer100px <= 0) return;

      // Clean metric step (km)
      const kmSteps = [0.5, 1, 2, 5, 10, 20, 25];
      const targetKm = (metersPer100px / 1000) * 0.92;
      let chosenKm = kmSteps[0];
      for (let i = 0; i < kmSteps.length; i += 1) {
        if (kmSteps[i] <= targetKm * 1.25) chosenKm = kmSteps[i];
      }
      const kmWidthPx = Math.round((chosenKm * 1000 / metersPer100px) * 100);

      // Clean geographical miles step (1 geogr. Meile = 7420.4 m)
      const mSteps = [0.25, 0.5, 1, 2, 3];
      const targetM = (metersPer100px / 7420.4) * 0.92;
      let chosenM = mSteps[0];
      for (let i = 0; i < mSteps.length; i += 1) {
        if (mSteps[i] <= targetM * 1.25) chosenM = mSteps[i];
      }
      const mWidthPx = Math.round((chosenM * 7420.4 / metersPer100px) * 100);

      const kmTrack = document.getElementById("scale-km-track");
      const kmLabel = document.getElementById("scale-km-label");
      const mTrack = document.getElementById("scale-meilen-track");
      const mLabel = document.getElementById("scale-meilen-label");
      const I = window.AtlasI18n;

      if (kmTrack) kmTrack.style.width = Math.max(36, Math.min(130, kmWidthPx)) + "px";
      if (kmLabel) kmLabel.textContent = (chosenKm < 1 ? I.fmtDec(chosenKm, 1) : I.fmtNum(chosenKm)) + "\u00a0km";
      if (mTrack) mTrack.style.width = Math.max(36, Math.min(130, mWidthPx)) + "px";
      if (mLabel) {
        const mText = chosenM < 1 ? I.fmtDec(chosenM, chosenM === 0.25 ? 2 : 1) : I.fmtNum(chosenM);
        mLabel.textContent = mText + "\u00a0" + (chosenM === 1 ? I.t("meile_sg") : I.t("meile_pl"));
      }
    }

    function fitAll() {
      if (!map) return;
      const b = (core && core.meta && core.meta.bounds) || INITIAL_BOUNDS;
      const padRight = isReaderOpenDesktop() ? 404 : 26;
      map.fitBounds(b, {
        paddingTopLeft: [26, 26],
        paddingBottomRight: [padRight, 26],
        animate: true
      });
    }

    function zoomToTerritory(terrId) {
      if (!core || !map) return;
      const feats = (getPolygons().territories_1870 && getPolygons().territories_1870.features) || [];
      const matches = feats.filter((f) => {
        const p = f.properties || {};
        const lt = String(p.landestheil || "").toLowerCase();
        if (terrId === "gera") return lt.includes("gera");
        if (terrId === "schleiz") return lt.includes("schleiz");
        if (terrId === "lobenstein" || terrId === "lobenstein-ebersdorf") return lt.includes("lobenstein");
        return p.id === terrId;
      });
      if (!matches.length) return;
      const grp = L.geoJSON({ type: "FeatureCollection", features: matches });
      const b = grp.getBounds();
      if (b && b.isValid()) {
        map.fitBounds(b, { padding: [36, 36], maxZoom: 12, animate: true });
      }
    }

    function showTransectPoint(lat, lon) {
      if (!map || !Number.isFinite(lat) || !Number.isFinite(lon)) return;
      if (transectMarker) {
        transectMarker.setLatLng([lat, lon]);
      } else {
        transectMarker = L.circleMarker([lat, lon], {
          pane: "pane-halo",
          radius: 7,
          color: "#8f2e34",
          weight: 2.2,
          fillColor: "#fbf8f1",
          fillOpacity: 0.95
        }).addTo(map);
      }
    }

    function clearTransectPoint() {
      if (transectMarker && map) {
        map.removeLayer(transectMarker);
        transectMarker = null;
      }
    }

    function refreshThemeMode() {
      if (!map || !core) return;
      updateHillshade();
      buildVeil();
      renderTheme(currentTheme, currentSub, currentEra);
      if (activeSelection) {
        setActiveHalo(activeSelection.kind, activeSelection.feat);
      }
    }

    return {
      init,
      renderTheme,
      refreshThemeMode,
      refreshLabels,
      updateScaleBar,
      highlightById,
      clearActiveHalo,
      fitAll,
      zoomToTerritory,
      showTransectPoint,
      clearTransectPoint,
      zoomIn: () => map && map.zoomIn(),
      zoomOut: () => map && map.zoomOut(),
      getMap: () => map
    };
  }

  window.AtlasMap = { createMapController };
})();

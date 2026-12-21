(function () {
  "use strict";

  const GEOJSON_FILES = [
    ["territories_1870.geojson", "Landestheile 1870", "Territories 1870"],
    ["fluren_1870.geojson", "177 Fluren", "177 Parish lands"],
    ["justizaemter_1870.geojson", "8 Justizämter", "8 Judicial districts"],
    ["parochien_1870.geojson", "70 Parochien", "70 Parishes"],
    ["geology_1870.geojson", "Geognosie", "Geology"],
    ["forests_organic_1870.geojson", "26 Forstreviere", "26 Forest districts"],
    ["dialect_zones_1870.geojson", "Mundarten", "Dialects"],
    ["contours_major.geojson", "100-m-Höhenlinien", "100 m Contours"],
    ["rivers_uhq.geojson", "47 Flüsse", "47 Rivers"],
    ["ponds_uhq.geojson", "220 Teiche", "220 Ponds"]
  ];

  const DEFAULT_FINDINGS = [
    {
      title_de: "Höhenstufung der Ortsnamen (282 / 431 / 555 m)",
      title_en: "Elevation gradient of place names (282 / 431 / 555 m)",
      body_de: "Slawische Namen (-itz, -au) liegen im Mittel bei 282 m im fruchtbaren Unterland, deutsche Altnamen bei 431 m auf der Wisentahochfläche und Rodungsnamen (-grün, -reuth) bei 555 m im Frankenwald.",
      body_en: "Slavic names (-itz, -au) average 282 m in the fertile lowland, early German names 431 m on the Wisenta plateau, and clearing names (-grün, -reuth) 555 m in the Franconian Forest.",
      theme: "volk",
      sub: "toponymy"
    },
    {
      title_de: "Schiefergebirge (44 % Wald) gegen Unterland (14 %)",
      title_en: "Slate highland (44 % woodland) versus lowland (14 %)",
      body_de: "Auf den kambrisch-silurischen und Kulm-Schiefern des Oberlandes dominieren geschlossene Fichten- und Tannenforste, während Buntsandstein und Elster-Alluvium offene Acker- und Obstfluren tragen.",
      body_en: "Cambrian-Silurian and Culm slates in the highland sustain dense spruce and fir forests, whereas Buntsandstein and Elster alluvium carry open arable and orchard lands.",
      theme: "wald_wasser",
      sub: "forests"
    },
    {
      title_de: "Wasser als Infrastruktur: 207 Mühlen, 22 Hämmer, 2.262 Teiche",
      title_en: "Water as infrastructure: 207 mills, 22 forges, 2,262 ponds",
      body_de: "Die steilen Oberlandtäler von Saale, Sormitz und Wisenta treiben Eisenhämmer, Schneidemühlen und Holzflößerei; auf dem wasserundurchlässigen Plothener Plateau speisen über zweitausend Teiche die Karpfenzucht.",
      body_en: "Steep highland valleys of the Saale, Sormitz, and Wisenta power iron forges, sawmills, and timber floating; on the impermeable Plothen plateau over two thousand ponds sustain carp fisheries.",
      theme: "wald_wasser",
      sub: "waters"
    }
  ];

  function createOverviewController(options) {
    const onZoomTerritory = options.onZoomTerritory;
    const onOpenView = options.onOpenView;
    const onTransectHover = options.onTransectHover;
    const onTransectLeave = options.onTransectLeave;

    const bodyEl = document.getElementById("overview-body");

    function getLandestheile(core) {
      const ov = core && core.overview;
      if (ov && Array.isArray(ov.landestheile) && ov.landestheile.length) {
        return ov.landestheile;
      }
      const tm = core && core.analytics && core.analytics.territorial_matrix && core.analytics.territorial_matrix.by_landestheil;
      if (Array.isArray(tm) && tm.length) {
        return tm;
      }
      return [
        { id: "gera", name: "Gera", mean_elev_m: 254, pop_1867: 38147, pop_growth_pct: 355, forest_pct: 20.6, slavic_pct: 57 },
        { id: "schleiz", name: "Schleiz", mean_elev_m: 464, pop_1867: 27368, pop_growth_pct: 197, forest_pct: 36.2, slavic_pct: 35 },
        { id: "lobenstein", name: "Lobenstein-Ebersdorf", mean_elev_m: 547, pop_1867: 22359, pop_growth_pct: 245, forest_pct: 44.1, slavic_pct: 12 }
      ];
    }

    function getTransect(core) {
      if (core && core.overview && core.overview.transect) return core.overview.transect;
      if (core && core.analytics && core.analytics.transect) return core.analytics.transect;
      return null;
    }

    function getFindings(core) {
      if (core && core.overview && Array.isArray(core.overview.findings) && core.overview.findings.length) {
        return core.overview.findings;
      }
      return DEFAULT_FINDINGS;
    }

    function render(core) {
      if (!bodyEl) return;
      const I = window.AtlasI18n;
      const de = I.getLang() === "de";

      const terrRows = getLandestheile(core);
      const maxElev = Math.max(600, ...terrRows.map((r) => Number(r.mean_elev_m || 0)));
      const maxPop = Math.max(40000, ...terrRows.map((r) => Number(r.pop_1867 || r.inhabitants_1867 || 0)));
      const maxGrowth = Math.max(360, ...terrRows.map((r) => Number(r.pop_growth_pct || 0)));

      const terrMeta = {
        gera: { color: "#9e3b38", sub: I.t("ov_terr_gera_sub") },
        schleiz: { color: "#9c7026", sub: I.t("ov_terr_schleiz_sub") },
        lobenstein: { color: "#3d6b4c", sub: I.t("ov_terr_lobenstein_sub") },
        "lobenstein-ebersdorf": { color: "#3d6b4c", sub: I.t("ov_terr_lobenstein_sub") }
      };

      const tableRowsHtml = terrRows.map((r) => {
        const key = String(r.id || r.name || "").toLowerCase();
        const meta = terrMeta[key] || (key.includes("gera") ? terrMeta.gera : key.includes("schleiz") ? terrMeta.schleiz : terrMeta.lobenstein);
        const elev = Number(r.mean_elev_m || 0);
        const pop = Number(r.pop_1867 || r.inhabitants_1867 || 0);
        const growth = Number(r.pop_growth_pct || 0);
        const forest = Number(r.forest_pct || 0);
        const slavic = r.slavic_pct !== undefined
          ? Number(r.slavic_pct)
          : (r.slavic_count && (r.villages_count || r.fluren_count))
            ? (Number(r.slavic_count) / Number(r.villages_count || r.fluren_count)) * 100
            : 0;

        return (
          '<tr data-terr-zoom="' + I.escHtml(key) + '" tabindex="0" role="button" aria-label="' + I.escHtml((r.name || key) + " — " + I.t("click_hint_zoom")) + '">' +
            '<td>' +
              '<div class="terr-name-cell">' +
                '<span class="terr-swatch" style="background:' + meta.color + '"></span>' +
                '<div><span class="terr-name-main">' + I.escHtml(r.name || key) + '</span><span class="terr-name-sub">' + I.escHtml(meta.sub) + '</span></div>' +
              '</div>' +
            '</td>' +
            '<td class="bar-cell"><span class="bar-val">' + I.fmtNum(Math.round(elev)) + '\u00a0m</span><div class="bar-track"><div class="bar-fill" style="width:' + Math.min(100, (elev / maxElev) * 100).toFixed(1) + '%;background:' + meta.color + '"></div></div></td>' +
            '<td class="bar-cell"><span class="bar-val">' + I.fmtNum(pop) + '</span><div class="bar-track"><div class="bar-fill" style="width:' + Math.min(100, (pop / maxPop) * 100).toFixed(1) + '%;background:' + meta.color + '"></div></div></td>' +
            '<td class="bar-cell"><span class="bar-val">' + I.fmtPct(growth, true) + '</span><div class="bar-track"><div class="bar-fill" style="width:' + Math.min(100, (growth / maxGrowth) * 100).toFixed(1) + '%;background:' + meta.color + '"></div></div></td>' +
            '<td class="bar-cell"><span class="bar-val">' + I.fmtPct(forest) + '</span><div class="bar-track"><div class="bar-fill" style="width:' + Math.min(100, forest).toFixed(1) + '%;background:#3d6b4c"></div></div></td>' +
            '<td class="bar-cell"><span class="bar-val">' + I.fmtPct(slavic) + '</span><div class="bar-track"><div class="bar-fill" style="width:' + Math.min(100, slavic).toFixed(1) + '%;background:#9e3b38"></div></div></td>' +
          '</tr>'
        );
      }).join("");

      const transect = getTransect(core);
      const profileHtml = renderProfile(transect);

      const findings = getFindings(core);
      const findingsHtml = findings.map((f, idx) => {
        const title = I.pick(f, "title") || f.title_de || "";
        const metric = I.pick(f, "metric") || "";
        const body = I.pick(f, "body") || I.pick(f, "summary") || f.body_de || "";
        const theme = f.theme || f.view || (idx === 0 ? "volk" : idx === 1 ? "wald_wasser" : "wald_wasser");
        const sub = f.sub || (idx === 0 ? "toponymy" : idx === 1 ? "forests" : "waters");
        let barsHtml = "";
        if (Array.isArray(f.chart) && f.chart.length) {
          const maxV = Math.max(1, ...f.chart.map((c) => Number(c.value || 0)));
          barsHtml = '<div class="finding-bars">' + f.chart.map((c) => {
            const lbl = I.pick(c, "label") || c.label_de || "";
            const val = Number(c.value || 0);
            const pct = Math.max(6, (val / maxV) * 100).toFixed(1);
            const valStr = (c.unit === "%" ? I.fmtDec(val, 1) + "\u00a0%" : I.fmtNum(val) + (c.unit ? "\u00a0" + c.unit : ""));
            return (
              '<div class="finding-bar-item">' +
                '<span class="finding-bar-lbl">' + I.escHtml(lbl) + '</span>' +
                '<div class="bar-track"><div class="bar-fill" style="width:' + pct + '%;background:' + I.escHtml(c.color || "#8f2e34") + '"></div></div>' +
                '<span class="finding-bar-val">' + I.escHtml(valStr) + '</span>' +
              '</div>'
            );
          }).join("") + '</div>';
        }
        return (
          '<div class="finding-row">' +
            '<div>' +
              '<h3 class="finding-title">' + I.escHtml(title) + (metric ? ' <span class="finding-metric">' + I.escHtml(metric) + '</span>' : "") + '</h3>' +
              '<p class="finding-text">' + I.escHtml(body) + '</p>' +
              barsHtml +
            '</div>' +
            '<button type="button" class="finding-btn" data-open-theme="' + I.escHtml(theme) + '" data-open-sub="' + I.escHtml(sub) + '">' + I.escHtml(I.t("ov_open_map")) + '</button>' +
          '</div>'
        );
      }).join("");

      const edUrl = (core && core.meta && core.meta.edition_base_url) || "https://maelkolb.github.io/Thuringia-digital-edition";
      const geoLinksHtml = GEOJSON_FILES.map(([fn, lblDe, lblEn]) => (
        '<a href="data/geojson/' + fn + '" download>' + I.escHtml(de ? lblDe : lblEn) + '</a>'
      )).join("");

      bodyEl.innerHTML =
        '<section>' +
          '<h2 class="ov-section-title">' + I.escHtml(I.t("ov_sec_territories")) + '</h2>' +
          '<table class="terr-compare">' +
            '<thead><tr>' +
              '<th>' + I.escHtml(I.t("ov_col_territory")) + '</th>' +
              '<th>' + I.escHtml(I.t("ov_col_elev")) + '</th>' +
              '<th>' + I.escHtml(I.t("ov_col_pop")) + '</th>' +
              '<th>' + I.escHtml(I.t("ov_col_growth")) + '</th>' +
              '<th>' + I.escHtml(I.t("ov_col_forest")) + '</th>' +
              '<th>' + I.escHtml(I.t("ov_col_slavic")) + '</th>' +
            '</tr></thead>' +
            '<tbody>' + tableRowsHtml + '</tbody>' +
          '</table>' +
        '</section>' +
        profileHtml +
        '<section>' +
          '<h2 class="ov-section-title">' + I.escHtml(I.t("ov_sec_findings")) + '</h2>' +
          '<div class="findings-list">' + findingsHtml + '</div>' +
        '</section>' +
        '<footer class="ov-colophon">' +
          '<div>' + I.escHtml(I.t("ov_colophon_source")) + ' <a href="' + I.escHtml(edUrl) + '" target="_blank" rel="noopener noreferrer">' + I.escHtml(I.t("ov_edition_link")) + ' \u2197</a></div>' +
          '<div class="ov-links"><span>' + I.escHtml(I.t("ov_geojson_label")) + '</span>' + geoLinksHtml + '</div>' +
        '</footer>';

      bindOverviewEvents(transect);
    }

    function renderProfile(transect) {
      const I = window.AtlasI18n;
      const S = window.AtlasStyles;
      if (!transect || !Array.isArray(transect.points) || transect.points.length < 2) return "";
      const pts = transect.points;
      const w = 780;
      const h = 158;
      const padL = 38;
      const padR = 14;
      const padT = 18;
      const padB = 26;
      const maxKm = Math.max(1, Number(transect.length_km || pts[pts.length - 1].km || 86.7));
      const minE = 100;
      const maxE = Math.max(760, Math.ceil((transect.max_elev_m || 720) / 100) * 100);

      const xFor = (km) => padL + (km / maxKm) * (w - padL - padR);
      const yFor = (e) => padT + (1 - (e - minE) / (maxE - minE)) * (h - padT - padB);

      const pathPts = pts.map((p) => xFor(p.km).toFixed(1) + " " + yFor(p.elev_m).toFixed(1));
      const lineD = "M" + pathPts.join(" L");
      const areaD = lineD + " L" + xFor(pts[pts.length - 1].km).toFixed(1) + " " + (h - padB) + " L" + xFor(pts[0].km).toFixed(1) + " " + (h - padB) + " Z";

      // Clean gridlines at 200, 400, 600 m
      const gridLines = [200, 400, 600].map((e) => {
        const y = yFor(e).toFixed(1);
        return (
          '<line x1="' + padL + '" y1="' + y + '" x2="' + (w - padR) + '" y2="' + y + '" stroke="var(--rule)" stroke-dasharray="3 3"></line>' +
          '<text x="' + (padL - 6) + '" y="' + (Number(y) + 3) + '" text-anchor="end" font-size="10" font-family="IBM Plex Mono, monospace" fill="var(--ink-muted)">' + e + '\u00a0m</text>'
        );
      }).join("");

      // Key landmarks along the profile
      const targetNames = ["Caaschwitz", "Gera", "Schleiz", "Saalburg", "Lobenstein", "Wurzbach", "Blankenstein"];
      const stops = [];
      const seen = new Set();
      pts.forEach((p) => {
        const lbl = p.label || p.nearest_place_name || "";
        if (targetNames.includes(lbl) && !seen.has(lbl)) {
          seen.add(lbl);
          stops.push({ km: p.km, elev: p.elev_m, label: lbl });
        }
      });

      const stopsSvg = stops.map((st) => {
        const x = xFor(st.km).toFixed(1);
        const y = yFor(st.elev).toFixed(1);
        return (
          '<line x1="' + x + '" y1="' + y + '" x2="' + x + '" y2="' + (h - padB) + '" stroke="var(--rule-strong)" stroke-width="0.8"></line>' +
          '<circle cx="' + x + '" cy="' + y + '" r="2.6" fill="var(--carmine)"></circle>' +
          '<text x="' + x + '" y="' + (h - 7) + '" text-anchor="middle" font-size="10.5" font-family="Source Serif 4, Georgia, serif" fill="var(--ink)">' + I.escHtml(st.label) + '</text>'
        );
      }).join("");

      // Colour strips for Geognosie & Mundart
      const geoStrip = pts.map((p) => {
        const col = S.geologyColor({ id: p.geology_id });
        return '<span style="flex:1;background:' + col + '" title="' + I.escHtml(p.geology || "") + '"></span>';
      }).join("");

      const dialectStrip = pts.map((p) => {
        const col = S.dialectColor({ id: p.dialect_id, name_de: p.dialect });
        return '<span style="flex:1;background:' + col + '" title="' + I.escHtml(p.dialect || "") + '"></span>';
      }).join("");

      return (
        '<section>' +
          '<h2 class="ov-section-title">' + I.escHtml(I.t("ov_sec_profile")) + '</h2>' +
          '<div class="profile-wrap">' +
            '<svg class="profile-svg" id="ov-profile-svg" viewBox="0 0 ' + w + ' ' + h + '" role="img" aria-label="' + I.escHtml(I.t("ov_sec_profile")) + '">' +
              gridLines +
              '<path d="' + areaD + '" fill="var(--ochre)" fill-opacity="0.18"></path>' +
              '<path d="' + lineD + '" fill="none" stroke="var(--ink)" stroke-width="1.75" stroke-linejoin="round"></path>' +
              stopsSvg +
              '<line id="ov-profile-cursor" x1="0" y1="' + padT + '" x2="0" y2="' + (h - padB) + '" stroke="var(--carmine)" stroke-width="1.2" visibility="hidden"></line>' +
            '</svg>' +
            '<div class="profile-strips">' +
              '<div class="profile-strip-row"><span>' + I.escHtml(I.t("ov_strip_geo")) + '</span><div class="profile-strip-bar">' + geoStrip + '</div></div>' +
              '<div class="profile-strip-row"><span>' + I.escHtml(I.t("ov_strip_dialect")) + '</span><div class="profile-strip-bar">' + dialectStrip + '</div></div>' +
            '</div>' +
            '<div class="profile-readout" id="ov-profile-readout">' + I.escHtml(I.t("ov_profile_hint")) + '</div>' +
          '</div>' +
        '</section>'
      );
    }

    function bindOverviewEvents(transect) {
      if (!bodyEl) return;

      bodyEl.querySelectorAll("[data-terr-zoom]").forEach((row) => {
        const trigger = () => {
          const terrKey = row.getAttribute("data-terr-zoom");
          if (onZoomTerritory) onZoomTerritory(terrKey);
        };
        row.addEventListener("click", trigger);
        row.addEventListener("keydown", (e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            trigger();
          }
        });
      });

      bodyEl.querySelectorAll("[data-open-theme]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const theme = btn.getAttribute("data-open-theme");
          const sub = btn.getAttribute("data-open-sub");
          if (onOpenView) onOpenView(theme, sub);
        });
      });

      const svg = document.getElementById("ov-profile-svg");
      const cursor = document.getElementById("ov-profile-cursor");
      const readout = document.getElementById("ov-profile-readout");
      if (svg && transect && transect.points && transect.points.length) {
        const pts = transect.points;
        const I = window.AtlasI18n;
        const padL = 38;
        const padR = 14;
        const w = 780;

        svg.addEventListener("mousemove", (e) => {
          const rect = svg.getBoundingClientRect();
          const svgX = ((e.clientX - rect.left) / rect.width) * w;
          const ratio = Math.max(0, Math.min(1, (svgX - padL) / (w - padL - padR)));
          const idx = Math.round(ratio * (pts.length - 1));
          const p = pts[idx];
          if (!p) return;
          if (cursor) {
            cursor.setAttribute("x1", String(padL + ratio * (w - padL - padR)));
            cursor.setAttribute("x2", String(padL + ratio * (w - padL - padR)));
            cursor.setAttribute("visibility", "visible");
          }
          if (readout) {
            const parts = [
              I.fmtDec(p.km, 1) + "\u00a0km",
              I.fmtNum(Math.round(p.elev_m)) + "\u00a0m",
              p.nearest_place_name || p.label || "",
              p.geology || "",
              p.dialect || ""
            ].filter(Boolean);
            readout.textContent = parts.join("  —  ");
          }
          if (onTransectHover) onTransectHover(Number(p.lat), Number(p.lon));
        });

        svg.addEventListener("mouseleave", () => {
          if (cursor) cursor.setAttribute("visibility", "hidden");
          if (readout) readout.textContent = I.t("ov_profile_hint");
          if (onTransectLeave) onTransectLeave();
        });
      }
    }

    return { render };
  }

  window.AtlasOverview = { createOverviewController };
})();

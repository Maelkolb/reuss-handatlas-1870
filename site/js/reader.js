(function () {
  "use strict";

  const EDITION_BASE = "https://maelkolb.github.io/Thuringia-digital-edition";

  function editionUrl(item, fallbackPage) {
    if (item && item.edition_url) return item.edition_url;
    const p = (item && (item.gazetteer_page || item.page || item.source_page)) || fallbackPage;
    if (!p) return EDITION_BASE + "/";
    const num = String(p).match(/\d+/);
    return num ? EDITION_BASE + "/seite/" + num[0] + ".html" : EDITION_BASE + "/";
  }

  function pageLabel(item) {
    const p = item && (item.gazetteer_page || item.page || item.source_page);
    if (!p) return "";
    return String(p).replace(/^S\.\s*/i, "");
  }

  function renderQuoteHtml(q) {
    const I = window.AtlasI18n;
    const text = (q && (q.text || q.quote || q.snippet)) || "";
    if (!text) return "";
    const url = (q.edition_url || q.url) || editionUrl(q);
    const pg = q.page ? (I.getLang() === "en" ? "p.\u00a0" : "S.\u00a0") + I.escHtml(q.page) : "";
    const dom = q.domain ? I.domainLabel(q.domain) : "";
    return (
      '<blockquote class="quote-block">' +
        '<p class="quote-text">\u201e' + I.escHtml(text) + '\u201c</p>' +
        '<footer class="quote-cite">' +
          '<span>' + I.escHtml(dom) + '</span>' +
          (pg ? '<a href="' + I.escHtml(url) + '" target="_blank" rel="noopener noreferrer">' + pg + ' \u2197</a>' : "") +
        '</footer>' +
      '</blockquote>'
    );
  }

  function renderPopSparkline(popSeries, growthPct) {
    const I = window.AtlasI18n;
    if (!popSeries || typeof popSeries !== "object") return "";
    const pts = Object.entries(popSeries)
      .map(([yr, val]) => ({ y: Number(yr), v: Number(val) }))
      .filter((d) => Number.isFinite(d.y) && Number.isFinite(d.v) && d.v > 0)
      .sort((a, b) => a.y - b.y);
    if (pts.length < 2) return "";

    const w = 328;
    const h = 68;
    const padL = 8;
    const padR = 8;
    const padT = 12;
    const padB = 18;
    const minY = pts[0].y;
    const maxY = pts[pts.length - 1].y;
    const spanY = Math.max(1, maxY - minY);
    const maxV = Math.max(...pts.map((p) => p.v));
    const minV = Math.min(0, ...pts.map((p) => p.v));
    const spanV = Math.max(1, maxV - minV);

    const coords = pts.map((p) => ({
      x: padL + ((p.y - minY) / spanY) * (w - padL - padR),
      y: padT + (1 - (p.v - minV) / spanV) * (h - padT - padB),
      yr: p.y,
      v: p.v
    }));

    const lineD = coords.map((c, i) => (i === 0 ? "M" : "L") + c.x.toFixed(1) + " " + c.y.toFixed(1)).join(" ");
    const areaD = lineD + " L" + coords[coords.length - 1].x.toFixed(1) + " " + (h - padB) + " L" + coords[0].x.toFixed(1) + " " + (h - padB) + " Z";
    const first = coords[0];
    const last = coords[coords.length - 1];
    const growthTxt = (growthPct !== null && growthPct !== undefined && Number.isFinite(Number(growthPct)))
      ? I.fmtPct(growthPct, true)
      : "";

    return (
      '<div class="micro-chart-box">' +
        '<div class="micro-chart-head">' +
          '<strong>' + I.escHtml(I.t("chart_pop_title")) + '</strong>' +
          '<span>' + I.escHtml(growthTxt) + '</span>' +
        '</div>' +
        '<svg class="micro-chart-svg" viewBox="0 0 ' + w + ' ' + h + '" role="img" aria-label="' + I.escHtml(I.t("chart_pop_title")) + '">' +
          '<path d="' + areaD + '" fill="var(--carmine)" fill-opacity="0.12"></path>' +
          '<path d="' + lineD + '" fill="none" stroke="var(--carmine)" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"></path>' +
          coords.map((c) => '<circle cx="' + c.x.toFixed(1) + '" cy="' + c.y.toFixed(1) + '" r="2.6" fill="var(--surface)" stroke="var(--carmine)" stroke-width="1.5"></circle>').join("") +
          '<text x="' + first.x.toFixed(1) + '" y="' + (h - 2) + '" font-size="10" font-family="IBM Plex Mono, monospace" fill="var(--ink-muted)">' + first.yr + ': ' + I.fmtNum(first.v) + '</text>' +
          '<text x="' + last.x.toFixed(1) + '" y="' + (h - 2) + '" text-anchor="end" font-size="10" font-family="IBM Plex Mono, monospace" fill="var(--ink)">' + last.yr + ': ' + I.fmtNum(last.v) + '</text>' +
        '</svg>' +
      '</div>'
    );
  }

  function renderLivestockBar(lb) {
    const I = window.AtlasI18n;
    const colors = window.AtlasStyles.LIVESTOCK_SPECIES_COLORS;
    if (!lb || !lb.total) return "";
    const species = [
      ["cattle", lb.cattle],
      ["sheep", lb.sheep],
      ["pigs", lb.pigs],
      ["goats", lb.goats],
      ["horses", lb.horses],
      ["bees", lb.bees]
    ].filter(([, v]) => Number(v) > 0);
    if (!species.length) return "";

    const sum = species.reduce((acc, [, v]) => acc + Number(v), 0);
    let x = 0;
    const w = 328;
    const h = 16;
    const rects = species.map(([k, v]) => {
      const rw = (Number(v) / sum) * w;
      const out = '<rect x="' + x.toFixed(1) + '" y="0" width="' + Math.max(1.5, rw).toFixed(1) + '" height="' + h + '" fill="' + colors[k] + '"></rect>';
      x += rw;
      return out;
    }).join("");

    const legend = species.map(([k, v]) => (
      '<span class="micro-legend-item">' +
        '<span class="micro-legend-dot" style="background:' + colors[k] + '"></span>' +
        '<span>' + I.escHtml(I.t(k)) + ' ' + I.fmtNum(v) + '</span>' +
      '</span>'
    )).join("");

    return (
      '<div class="micro-chart-box">' +
        '<div class="micro-chart-head">' +
          '<strong>' + I.escHtml(I.t("chart_livestock_title")) + '</strong>' +
          '<span>' + I.fmtNum(lb.total) + '\u00a0' + I.escHtml(I.t("unit_head")) + '</span>' +
        '</div>' +
        '<svg class="micro-chart-svg" viewBox="0 0 ' + w + ' ' + h + '" role="img" aria-label="' + I.escHtml(I.t("chart_livestock_title")) + '">' +
          rects +
        '</svg>' +
        '<div class="micro-legend">' + legend + '</div>' +
      '</div>'
    );
  }

  function factCell(label, value, sub, navAttr) {
    const I = window.AtlasI18n;
    const valHtml = navAttr
      ? '<button type="button" class="inline-link-btn fact-value" ' + navAttr + '>' + I.escHtml(value || "—") + '</button>'
      : '<span class="fact-value">' + I.escHtml(value || "—") + '</span>';
    return (
      '<div class="fact-cell">' +
        '<span class="fact-label">' + I.escHtml(label) + '</span>' +
        valHtml +
        (sub ? '<span class="fact-sub">' + I.escHtml(sub) + '</span>' : "") +
      '</div>'
    );
  }

  function factRow(label, htmlValue) {
    const I = window.AtlasI18n;
    if (!htmlValue) return "";
    return '<div class="fact-row"><dt>' + I.escHtml(label) + '</dt><dd>' + htmlValue + '</dd></div>';
  }

  function pickThemeQuotes(quotes, activeTheme) {
    if (!Array.isArray(quotes) || !quotes.length) return { primary: [], rest: [] };
    const pref = {
      land: ["society", "history", "other"],
      natur: ["nature", "other"],
      wald_wasser: ["nature", "landuse"],
      agrar: ["landuse", "economy"],
      volk: ["society", "history"],
      kultur_geschichte: ["economy", "history", "society"]
    }[activeTheme] || ["other"];

    const scored = quotes
      .filter((q) => q && (q.text || q.quote))
      .map((q, idx) => {
        const len = String(q.text || q.quote || "").length;
        const domRank = pref.indexOf(q.domain);
        const domScore = domRank >= 0 ? (3 - domRank) * 20 : 0;
        const lenScore = (len >= 55 && len <= 280) ? 15 : (len < 360 ? 5 : -5);
        return { q, idx, score: domScore + lenScore };
      })
      .sort((a, b) => b.score - a.score || a.idx - b.idx);

    const primary = scored.slice(0, 2).map((s) => s.q);
    const primarySet = new Set(primary);
    const rest = quotes.filter((q) => q && (q.text || q.quote) && !primarySet.has(q));
    return { primary, rest };
  }

  function findPolygonId(core, layerKey, nameStr) {
    if (!core || !core.polygons || !core.polygons[layerKey] || !nameStr) return null;
    const needle = String(nameStr).toLowerCase().trim();
    const feats = core.polygons[layerKey].features || [];
    const hit = feats.find((f) => {
      const p = f.properties || {};
      return [p.id, p.unit_id, p.name_de, p.justizamt_1870, p.parochie_1870, p.landestheil]
        .some((v) => v && String(v).toLowerCase().includes(needle));
    });
    return hit ? (hit.properties.id || hit.properties.unit_id) : null;
  }

  function createReaderController(options) {
    const onNavigate = options.onNavigate;
    const crumbEl = document.getElementById("reader-crumb");
    const bodyEl = document.getElementById("reader-body");

    function render(selection, activeTheme, core, dossiers) {
      if (!selection || !bodyEl) return;
      if (selection.kind === "place") {
        renderPlace(selection.id, activeTheme, core, dossiers);
      } else if (selection.kind === "river") {
        renderRiver(selection.id, selection.feature, core, dossiers);
      } else if (selection.kind === "pond") {
        renderPond(selection.id, selection.feature, core, dossiers);
      } else if (selection.kind === "watershed") {
        renderWatershed(selection.id, selection.feature, dossiers);
      } else if (selection.kind === "polygon") {
        renderPolygon(selection.layerKey, selection.id, selection.feature, core, dossiers);
      } else if (selection.kind === "transport" || selection.kind === "isogloss") {
        renderCorridor(selection.kind, selection.feature);
      } else if (selection.kind === "point") {
        renderPoint(selection.item, selection.cluster);
      }
      bindInternalLinks();
      bodyEl.scrollTop = 0;
    }

    function setCrumb(items) {
      const I = window.AtlasI18n;
      if (!crumbEl) return;
      crumbEl.innerHTML = items.map((it, idx) => {
        const sep = idx > 0 ? '<span class="crumb-sep" aria-hidden="true">/</span>' : "";
        if (it.nav) {
          return sep + '<button type="button" class="crumb-btn" ' + it.nav + '>' + I.escHtml(it.label) + '</button>';
        }
        return sep + '<span>' + I.escHtml(it.label) + '</span>';
      }).join("");
      crumbEl.querySelectorAll("[data-nav-kind]").forEach((btn) => {
        btn.addEventListener("click", handleNavClick);
      });
    }

    function renderPlace(placeId, activeTheme, core, dossiers) {
      const I = window.AtlasI18n;
      const de = I.getLang() === "de";
      const d = (dossiers && dossiers.places && dossiers.places[placeId]) || null;
      const summaryMap = core && (core.places_index || core.places_summary);
      const s = Array.isArray(summaryMap)
        ? summaryMap.find((x) => x.id === placeId || x.place_id === placeId)
        : (summaryMap && summaryMap[placeId]);
      const p = d || s;
      if (!p) return;

      const terrId = findPolygonId(core, "territories_1870", p.landestheil);
      const jaId = findPolygonId(core, "justizaemter_1870", p.justizamt);
      const parId = findPolygonId(core, "parochien_1870", p.parochie);

      setCrumb([
        p.landestheil
          ? { label: p.landestheil, nav: terrId ? 'data-nav-kind="polygon" data-nav-layer="territories_1870" data-nav-id="' + I.escHtml(terrId) + '"' : "" }
          : { label: I.t("kind_place") },
        { label: p.name }
      ]);

      const kindText = de ? (p.kind || I.t("kind_place")) : (p.kind_en || p.kind || I.t("kind_place"));
      const pg = pageLabel(p);
      const edUrl = editionUrl(p);

      const elevMain = p.elevation_m ? I.fmtNum(p.elevation_m) + "\u00a0m" : "—";
      const elevSub = p.elevation_fuss ? I.fmtNum(p.elevation_fuss) + "\u00a0" + I.t("unit_fuss") : "";
      const pop1867 = (p.pop_series && p.pop_series["1867"]) || p.pop_1867 || p.inhabitants_1867;
      const popMain = pop1867 ? I.fmtNum(pop1867) + "\u00a0" + I.t("unit_inh") : "—";
      const popSub = p.houses_1867 ? I.fmtNum(p.houses_1867) + "\u00a0" + I.t("fact_houses") : "";

      const gridHtml =
        '<div class="facts-grid">' +
          factCell(I.t("fact_elevation"), elevMain, elevSub) +
          factCell(I.t("fact_pop_1867"), popMain, popSub) +
          factCell(I.t("fact_justizamt"), p.justizamt || "—", "", jaId ? 'data-nav-kind="polygon" data-nav-layer="justizaemter_1870" data-nav-id="' + I.escHtml(jaId) + '"' : "") +
          factCell(I.t("fact_parochie"), p.parochie || "—", p.ephorie ? I.t("fact_ephorie") + " " + p.ephorie : "", parId ? 'data-nav-kind="polygon" data-nav-layer="parochien_1870" data-nav-id="' + I.escHtml(parId) + '"' : "") +
        '</div>';

      // Context-sensitive single micro-chart (never stacking multiple charts!)
      let chartHtml = "";
      if (activeTheme === "agrar") {
        chartHtml = renderLivestockBar(p.livestock_breakdown);
      } else if (activeTheme === "land" || activeTheme === "volk" || activeTheme === "kultur_geschichte") {
        chartHtml = renderPopSparkline(p.pop_series, p.pop_growth_pct);
      }

      // 3-5 theme-relevant key facts
      const themeRows = [];
      const extraRows = [];

      const lu = p.landuse || {};
      const ec = p.economy || {};
      const nat = p.nature || {};
      const soc = p.society || {};

      const addRow = (target, label, htmlVal) => {
        if (htmlVal) target.push(factRow(label, htmlVal));
      };

      const forstHtml = p.forstrevier
        ? (p.forstrevier_id
          ? '<button type="button" class="inline-link-btn" data-nav-kind="polygon" data-nav-layer="forests_organic_1870" data-nav-id="' + I.escHtml(p.forstrevier_id) + '">' + I.escHtml(p.forstrevier) + '</button>'
          : I.escHtml(p.forstrevier))
        : "";
      const geoHtml = p.geology_unit
        ? (p.geology_id
          ? '<button type="button" class="inline-link-btn" data-nav-kind="polygon" data-nav-layer="geology_1870" data-nav-id="' + I.escHtml(p.geology_id) + '">' + I.escHtml(p.geology_unit) + '</button>'
          : I.escHtml(p.geology_unit))
        : "";
      const dialHtml = p.dialect_zone
        ? (p.dialect_id
          ? '<button type="button" class="inline-link-btn" data-nav-kind="polygon" data-nav-layer="dialect_zones_1870" data-nav-id="' + I.escHtml(p.dialect_id) + '">' + I.escHtml(p.dialect_zone) + '</button>'
          : I.escHtml(p.dialect_zone))
        : "";

      const riversHtml = (p.rivers_nearby || []).slice(0, 4).map((rid) => {
        const rObj = dossiers && dossiers.rivers && dossiers.rivers[rid];
        const rName = rObj ? (I.pick(rObj, "name") || rObj.name) : rid.replace(/^riv_/, "");
        return '<button type="button" class="inline-link-btn" data-nav-kind="river" data-nav-id="' + I.escHtml(rid) + '">' + I.escHtml(rName) + '</button>';
      }).join(", ");

      const weaverText = ec.weavers_count
        ? I.fmtNum(ec.weavers_count) + " " + (de ? "Weber" : "weavers")
        : ec.weavers_village
          ? (p.kind === "Dorf" ? I.t("weavers_village") : I.t("weavers_yes"))
          : "";

      const flurText = lu.flur_morgen
        ? I.fmtNum(lu.flur_morgen) + "\u00a0" + I.t("unit_morgen") + (lu.flur_ha ? " (" + I.fmtDec(lu.flur_ha, 0) + "\u00a0ha)" : "")
        : "";

      if (activeTheme === "wald_wasser") {
        addRow(themeRows, I.t("fact_forest"), forstHtml + (lu.forest_share_pct ? " (" + I.fmtPct(lu.forest_share_pct) + ")" : ""));
        addRow(themeRows, I.t("fact_rivers"), riversHtml);
        if (lu.ponds_count) addRow(themeRows, I.t("fact_ponds"), I.fmtNum(lu.ponds_count));
        const ff = [...(nat.flora || []).slice(0, 2), ...(nat.fauna || []).slice(0, 2)];
        if (ff.length) addRow(themeRows, I.t("fact_flora_fauna"), I.escHtml(ff.join("; ")));
      } else if (activeTheme === "agrar") {
        addRow(themeRows, I.t("fact_landuse"), I.escHtml(lu.dominant_use || (lu.landuse_class ? I.landuseLabel(lu.landuse_class) : "")));
        addRow(themeRows, I.t("fact_soil"), I.escHtml(lu.soil_quality || ""));
        addRow(themeRows, I.t("fact_flur"), I.escHtml(flurText));
        const cropsEst = [...(lu.arable_crops || []).slice(0, 3), ...(ec.estates || []).slice(0, 2)];
        if (cropsEst.length) addRow(themeRows, I.t("fact_crops"), I.escHtml(cropsEst.join(", ")));
      } else if (activeTheme === "natur") {
        addRow(themeRows, I.t("fact_geology"), geoHtml);
        addRow(themeRows, I.t("fact_soil"), I.escHtml(lu.soil_quality || ""));
        if (nat.climate && nat.climate.length) addRow(themeRows, I.t("fact_climate"), I.escHtml(nat.climate[0]));
        addRow(themeRows, I.t("fact_rivers"), riversHtml);
      } else if (activeTheme === "volk") {
        if (p.first_mention_year) addRow(themeRows, I.t("fact_first_mention"), I.escHtml(String(p.first_mention_year)));
        if (p.toponym_layer) addRow(themeRows, I.t("fact_toponym"), I.escHtml(I.toponymLabel(p.toponym_layer)));
        if (p.settlement_form) addRow(themeRows, I.t("fact_settlement_form"), I.escHtml(p.settlement_form));
        addRow(themeRows, I.t("fact_dialect"), dialHtml);
      } else if (activeTheme === "kultur_geschichte") {
        if (ec.mining && ec.mining.length) addRow(themeRows, I.t("fact_mining"), I.escHtml(ec.mining.slice(0, 3).join("; ")));
        if (ec.industry && ec.industry.length) addRow(themeRows, I.t("fact_industry"), I.escHtml(ec.industry.slice(0, 3).join("; ")));
        if (weaverText) addRow(themeRows, I.t("fact_weavers"), I.escHtml(weaverText));
        addRow(themeRows, I.t("fact_dialect"), dialHtml);
        if (p.first_mention_year) addRow(themeRows, I.t("fact_first_mention"), I.escHtml(String(p.first_mention_year)));
      } else {
        if (p.first_mention_year) addRow(themeRows, I.t("fact_first_mention"), I.escHtml(String(p.first_mention_year)));
        addRow(themeRows, I.t("fact_geology"), geoHtml);
        addRow(themeRows, I.t("fact_forest"), forstHtml);
        addRow(themeRows, I.t("fact_dialect"), dialHtml);
        if (ec.mills) addRow(themeRows, I.t("fact_mills"), I.fmtNum(ec.mills));
      }

      // Secondary details tucked cleanly in <details>
      if (activeTheme !== "natur") addRow(extraRows, I.t("fact_geology"), geoHtml);
      if (activeTheme !== "wald_wasser") addRow(extraRows, I.t("fact_forest"), forstHtml);
      if (activeTheme !== "agrar" && flurText) addRow(extraRows, I.t("fact_flur"), I.escHtml(flurText));
      if (activeTheme !== "kultur_geschichte" && ec.industry && ec.industry.length) {
        addRow(extraRows, I.t("fact_industry"), I.escHtml(ec.industry.join("; ")));
      }
      if (p.facilities && p.facilities.length) {
        addRow(extraRows, I.t("fact_facilities"), I.escHtml(p.facilities.slice(0, 12).join(", ")));
      }
      if (soc.customs_sagen && soc.customs_sagen.length) {
        addRow(extraRows, de ? "Überlieferung" : "Traditions", I.escHtml(soc.customs_sagen.slice(0, 4).join("; ")));
      }

      const { primary: primaryQuotes, rest: restQuotes } = pickThemeQuotes(p.quotes || [], activeTheme);
      const events = (p.events || []).slice(0, 10);
      const moreCount = restQuotes.length + events.length + extraRows.length;

      let moreHtml = "";
      if (moreCount > 0) {
        const eventsHtml = events.length
          ? '<div><h4 class="reader-section-title">' + I.escHtml(I.t("sec_events")) + '</h4><ul class="event-list">' +
              events.map((ev) => (
                '<li class="event-item"><span class="event-year">' + I.escHtml(ev.year || "—") + '</span><span>' + I.escHtml(I.pick(ev, "summary") || ev.summary_de || "") + '</span></li>'
              )).join("") +
            '</ul></div>'
          : "";
        const moreQuotesHtml = restQuotes.length
          ? '<div class="quote-list">' + restQuotes.slice(0, 14).map(renderQuoteHtml).join("") + '</div>'
          : "";

        moreHtml =
          '<details class="more-details">' +
            '<summary class="more-summary">' +
              '<span>' + I.escHtml(I.t("sec_more_prefix")) + ' (' + I.fmtNum(moreCount) + ')</span>' +
              '<svg class="icon more-chevron" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 6 L8 10 L12 6" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>' +
            '</summary>' +
            '<div class="more-body">' +
              (extraRows.length ? '<dl class="fact-list">' + extraRows.join("") + '</dl>' : "") +
              eventsHtml +
              moreQuotesHtml +
            '</div>' +
          '</details>';
      }

      bodyEl.innerHTML =
        '<header class="reader-header">' +
          '<h2 class="reader-title">' + I.escHtml(p.name) + '</h2>' +
          '<p class="reader-subtitle">' +
            '<span>' + I.escHtml(kindText) + '</span>' +
            (p.landestheil && terrId
              ? '<button type="button" class="inline-link-btn" data-nav-kind="polygon" data-nav-layer="territories_1870" data-nav-id="' + I.escHtml(terrId) + '">' + I.escHtml(p.landestheil) + '</button>'
              : (p.landestheil ? '<span>' + I.escHtml(p.landestheil) + '</span>' : "")) +
          '</p>' +
          (pg ? '<a class="edition-link" href="' + I.escHtml(edUrl) + '" target="_blank" rel="noopener noreferrer">' + I.escHtml(I.t("brueckner_ref")) + '\u00a0' + I.escHtml(pg) + ' \u2197</a>' : "") +
        '</header>' +
        gridHtml +
        chartHtml +
        (themeRows.length ? '<section class="reader-section"><dl class="fact-list">' + themeRows.join("") + '</dl></section>' : "") +
        (primaryQuotes.length ? '<section class="reader-section"><h3 class="reader-section-title">' + I.escHtml(I.t("sec_quotes")) + '</h3><div class="quote-list">' + primaryQuotes.map(renderQuoteHtml).join("") + '</div></section>' : "") +
        moreHtml;
    }

    function renderRiver(riverId, feat, core, dossiers) {
      const I = window.AtlasI18n;
      const d = (dossiers && dossiers.rivers && dossiers.rivers[riverId]) || (feat && feat.properties) || {};
      const name = I.pick(d, "name") || d.name || riverId;
      const pg = pageLabel(d);
      const edUrl = editionUrl(d);

      setCrumb([{ label: I.t("kind_river") }, { label: name }]);

      const fallMain = d.fall_m ? I.fmtNum(d.fall_m) + "\u00a0m" : "—";
      const fallSub = d.fall_fuss ? I.fmtNum(d.fall_fuss) + "\u00a0" + I.t("unit_fuss") : "";
      const lenMain = d.length_km ? I.fmtDec(d.length_km, 1) + "\u00a0km" : "—";
      const millsMain = d.mills_along ? I.fmtNum(d.mills_along) : "—";

      const gridHtml =
        '<div class="facts-grid">' +
          factCell(I.t("fact_basin"), d.basin || "—") +
          factCell(I.t("fact_fall"), fallMain, fallSub) +
          factCell(I.t("fact_length"), lenMain) +
          factCell(I.t("fact_mills"), millsMain) +
        '</div>';

      const rows = [];
      if (d.floesse) {
        const flTxt = d.floesse_timber
          || (d.floesse_type ? String(d.floesse_type).replace(/_/g, " ") : "")
          || (I.getLang() === "en" ? "Recorded" : "Belegt");
        rows.push(factRow(I.t("fact_floesse"), I.escHtml(flTxt)));
      }
      if (d.perlmuschel) {
        rows.push(factRow(I.t("fact_perlmuschel"), I.escHtml((d.perlmuschel_facts && d.perlmuschel_facts[0]) || (I.getLang() === "en" ? "Recorded in Brückner" : "Bei Brückner belegt"))));
      }
      if (d.fish_and_species && d.fish_and_species.length) {
        const fishNames = d.fish_and_species.slice(0, 6).map((x) => {
          if (typeof x === "string") return x;
          return I.getLang() === "en" ? (x.label_en || x.name_en || x.label || x.name_de || x.name) : (x.label || x.name_de || x.name);
        }).filter(Boolean);
        if (fishNames.length) rows.push(factRow(I.t("fact_fish"), I.escHtml(fishNames.join(", "))));
      }

      const ripItems = Array.isArray(d.riparian_places) && d.riparian_places.length
        ? d.riparian_places.slice(0, 10).map((rp, idx) => {
          if (rp && typeof rp === "object") {
            return { id: rp.id || (d.riparian_place_ids && d.riparian_place_ids[idx]), name: rp.name || rp.id };
          }
          return { id: d.riparian_place_ids && d.riparian_place_ids[idx], name: String(rp) };
        })
        : (d.riparian_place_ids || []).slice(0, 10).map((pid) => ({ id: pid, name: pid }));

      const ripLinks = ripItems.filter((r) => r.name).map((r) => (
        r.id
          ? '<button type="button" class="inline-link-btn" data-nav-kind="place" data-nav-id="' + I.escHtml(r.id) + '">' + I.escHtml(r.name) + '</button>'
          : '<span>' + I.escHtml(r.name) + '</span>'
      ));
      if (ripLinks.length) {
        rows.push(factRow(I.t("fact_riparian"), '<span class="link-list">' + ripLinks.join("") + '</span>'));
      }

      const { primary: primaryQuotes, rest: restQuotes } = pickThemeQuotes(d.quotes || [], "wald_wasser");
      const tribs = (d.tributaries || []).filter(Boolean);
      const moreCount = restQuotes.length + tribs.length;

      let moreHtml = "";
      if (moreCount > 0) {
        const tribHtml = tribs.length
          ? '<div><h4 class="reader-section-title">' + I.escHtml(I.t("fact_tributaries")) + ' (' + tribs.length + ')</h4><div class="link-list">' +
              tribs.map((tr) => {
                const tid = typeof tr === "string" ? null : tr.id;
                const tname = typeof tr === "string" ? tr : (tr.name || tr.name_de || tr.id);
                return tid
                  ? '<button type="button" class="inline-link-btn" data-nav-kind="river" data-nav-id="' + I.escHtml(tid) + '">' + I.escHtml(tname) + '</button>'
                  : '<span>' + I.escHtml(tname) + '</span>';
              }).join("") +
            '</div></div>'
          : "";
        moreHtml =
          '<details class="more-details">' +
            '<summary class="more-summary">' +
              '<span>' + I.escHtml(I.t("sec_more_prefix")) + ' (' + I.fmtNum(moreCount) + ')</span>' +
              '<svg class="icon more-chevron" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 6 L8 10 L12 6" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>' +
            '</summary>' +
            '<div class="more-body">' +
              tribHtml +
              (restQuotes.length ? '<div class="quote-list">' + restQuotes.slice(0, 14).map(renderQuoteHtml).join("") + '</div>' : "") +
            '</div>' +
          '</details>';
      }

      bodyEl.innerHTML =
        '<header class="reader-header">' +
          '<h2 class="reader-title">' + I.escHtml(name) + '</h2>' +
          '<p class="reader-subtitle"><span>' + I.escHtml(I.t("kind_river")) + '</span>' + (d.basin ? '<span>' + I.escHtml(d.basin) + '</span>' : "") + '</p>' +
          (pg ? '<a class="edition-link" href="' + I.escHtml(edUrl) + '" target="_blank" rel="noopener noreferrer">' + I.escHtml(I.t("brueckner_ref")) + '\u00a0' + I.escHtml(pg) + ' \u2197</a>' : "") +
        '</header>' +
        gridHtml +
        (rows.length ? '<section class="reader-section"><dl class="fact-list">' + rows.join("") + '</dl></section>' : "") +
        (primaryQuotes.length ? '<section class="reader-section"><h3 class="reader-section-title">' + I.escHtml(I.t("sec_quotes")) + '</h3><div class="quote-list">' + primaryQuotes.map(renderQuoteHtml).join("") + '</div></section>' : "") +
        moreHtml;
    }

    function renderPond(pondId, feat, core, dossiers) {
      const I = window.AtlasI18n;
      const d = (dossiers && dossiers.ponds && dossiers.ponds[pondId]) || (feat && feat.properties) || {};
      const name = d.name || I.t("kind_pond");
      const pg = pageLabel(d);
      const edUrl = editionUrl(d);

      setCrumb([{ label: d.cluster || I.t("kind_pond") }, { label: name }]);

      const areaHa = d.area_ha ? I.fmtDec(d.area_ha, 2) + "\u00a0ha" : "—";
      const areaMorgenVal = d.area_morgen || (d.area_ha ? Number(d.area_ha) * 3.916 : null);
      const areaMorgen = areaMorgenVal ? I.fmtDec(areaMorgenVal, 1) + "\u00a0" + I.t("unit_morgen") : "";
      const fishList = (d.fish_and_species && d.fish_and_species.length)
        ? d.fish_and_species
        : (dossiers && dossiers.pond_fish_species) || [];

      const gridHtml =
        '<div class="facts-grid">' +
          factCell(I.t("fact_pond_cluster"), d.cluster || "—") +
          factCell(I.t("fact_area"), areaHa, areaMorgen) +
          factCell(
            I.t("fact_gemarkung"),
            d.parent_place_name || "—",
            "",
            d.parent_place_id ? 'data-nav-kind="place" data-nav-id="' + I.escHtml(d.parent_place_id) + '"' : ""
          ) +
          factCell(I.t("fact_fish"), fishList.length ? I.fmtNum(fishList.length) : "—") +
        '</div>';

      const rows = [];
      if (fishList.length) {
        const names = fishList.slice(0, 8).map((f) => {
          if (typeof f === "string") return f;
          return I.getLang() === "en"
            ? (f.label_en || f.name_en || f.label || f.name_de || f.name)
            : (f.label || f.name_de || f.name);
        }).filter(Boolean);
        if (names.length) rows.push(factRow(I.t("fact_fish"), I.escHtml(names.join(", "))));
      }
      if (d.fishery_facts && d.fishery_facts.length) {
        rows.push(factRow(I.t("fact_fishery"), I.escHtml(d.fishery_facts.slice(0, 2).join("; "))));
      }

      const { primary: primaryQuotes, rest: restQuotes } = pickThemeQuotes(d.quotes || [], "wald_wasser");
      let moreHtml = "";
      if (restQuotes.length) {
        moreHtml =
          '<details class="more-details">' +
            '<summary class="more-summary">' +
              '<span>' + I.escHtml(I.t("sec_more_prefix")) + ' (' + I.fmtNum(restQuotes.length) + ')</span>' +
              '<svg class="icon more-chevron" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 6 L8 10 L12 6" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>' +
            '</summary>' +
            '<div class="more-body"><div class="quote-list">' + restQuotes.slice(0, 12).map(renderQuoteHtml).join("") + '</div></div>' +
          '</details>';
      }

      bodyEl.innerHTML =
        '<header class="reader-header">' +
          '<h2 class="reader-title">' + I.escHtml(name) + '</h2>' +
          '<p class="reader-subtitle"><span>' + I.escHtml(I.t("kind_pond")) + '</span>' + (d.cluster ? '<span>' + I.escHtml(d.cluster) + '</span>' : "") + '</p>' +
          (pg ? '<a class="edition-link" href="' + I.escHtml(edUrl) + '" target="_blank" rel="noopener noreferrer">' + I.escHtml(I.t("brueckner_ref")) + '\u00a0' + I.escHtml(pg) + ' \u2197</a>' : "") +
        '</header>' +
        gridHtml +
        (rows.length ? '<section class="reader-section"><dl class="fact-list">' + rows.join("") + '</dl></section>' : "") +
        (primaryQuotes.length ? '<section class="reader-section"><h3 class="reader-section-title">' + I.escHtml(I.t("sec_quotes")) + '</h3><div class="quote-list">' + primaryQuotes.map(renderQuoteHtml).join("") + '</div></section>' : "") +
        moreHtml;
    }

    function renderWatershed(wsId, feat, dossiers) {
      const I = window.AtlasI18n;
      const d = (dossiers && dossiers.watersheds && dossiers.watersheds[wsId]) || (feat && feat.properties) || {};
      const name = I.pick(d, "name") || d.name || wsId;
      const pg = pageLabel(d);
      const edUrl = editionUrl(d);

      setCrumb([{ label: I.t("kind_watershed") }, { label: name }]);

      const rows = [];
      const basins = I.pick(d, "basins");
      if (basins) rows.push(factRow(I.t("fact_basins"), I.escHtml(basins)));
      const note = I.pick(d, "note");
      if (note) rows.push(factRow(I.t("sec_highlights"), I.escHtml(note)));

      const { primary: primaryQuotes, rest: restQuotes } = pickThemeQuotes(d.quotes || [], "wald_wasser");

      bodyEl.innerHTML =
        '<header class="reader-header">' +
          '<h2 class="reader-title">' + I.escHtml(name) + '</h2>' +
          '<p class="reader-subtitle"><span>' + I.escHtml(I.t("kind_watershed")) + '</span></p>' +
          (pg ? '<a class="edition-link" href="' + I.escHtml(edUrl) + '" target="_blank" rel="noopener noreferrer">' + I.escHtml(I.t("brueckner_ref")) + '\u00a0' + I.escHtml(pg) + ' \u2197</a>' : "") +
        '</header>' +
        (rows.length ? '<section class="reader-section"><dl class="fact-list">' + rows.join("") + '</dl></section>' : "") +
        (primaryQuotes.length ? '<section class="reader-section"><h3 class="reader-section-title">' + I.escHtml(I.t("sec_quotes")) + '</h3><div class="quote-list">' + primaryQuotes.map(renderQuoteHtml).join("") + '</div></section>' : "") +
        (restQuotes.length ? '<details class="more-details"><summary class="more-summary"><span>' + I.escHtml(I.t("sec_more_prefix")) + ' (' + restQuotes.length + ')</span><svg class="icon more-chevron" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 6 L8 10 L12 6" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg></summary><div class="more-body"><div class="quote-list">' + restQuotes.slice(0, 10).map(renderQuoteHtml).join("") + '</div></div></details>' : "");
    }

    function renderPolygon(layerKey, id, feat, core, dossiers) {
      const I = window.AtlasI18n;
      const polyFeat = feat || ((core && core.polygons && core.polygons[layerKey] && core.polygons[layerKey].features || []).find((f) => f.properties && (f.properties.id === id || f.properties.unit_id === id)));
      const p = (polyFeat && polyFeat.properties) || {};
      const d = (dossiers && dossiers.polygons && dossiers.polygons[layerKey] && dossiers.polygons[layerKey][id]) || {};
      const merged = Object.assign({}, p, d);

      const kindMap = {
        territories_1870: "kind_territory",
        justizaemter_1870: "kind_justizamt",
        parochien_1870: "kind_parochie",
        geology_1870: "kind_geology",
        forests_organic_1870: "kind_forest",
        dialect_zones_1870: "kind_dialect"
      };
      const kindLabel = I.t(kindMap[layerKey] || "kind_territory");
      const name = I.pick(merged, "name") || merged.justizamt_1870 || merged.parochie_1870 || merged.name_de || id;
      const pg = pageLabel(merged);
      const edUrl = editionUrl(merged);

      setCrumb([{ label: kindLabel }, { label: name }]);

      const fourthCell = (layerKey === "forests_organic_1870" && merged.kammergut_forest_morgen)
        ? factCell(
            I.t("fact_forest_area"),
            I.fmtNum(Math.round(merged.kammergut_forest_morgen)) + "\u00a0" + I.t("unit_morgen"),
            merged.kammergut_forest_ha ? I.fmtDec(merged.kammergut_forest_ha, 0) + "\u00a0ha" : ""
          )
        : (merged.forest_pct !== undefined
          ? factCell(I.t("fact_forest_share"), I.fmtPct(merged.forest_pct), merged.mills_count ? I.fmtNum(merged.mills_count) + "\u00a0" + I.t("fact_mills") : "")
          : factCell(I.t("fact_mills"), merged.mills_count ? I.fmtNum(merged.mills_count) : "—"));

      const gridHtml =
        '<div class="facts-grid">' +
          factCell(I.t("fact_pop_1867"), merged.inhabitants_1867 ? I.fmtNum(merged.inhabitants_1867) + "\u00a0" + I.t("unit_inh") : "—", merged.pop_density_km2 ? I.fmtDec(merged.pop_density_km2, 0) + "/km²" : "") +
          factCell(I.t("fact_area"), merged.area_km2 ? I.fmtDec(merged.area_km2, 1) + "\u00a0km²" : "—", merged.villages_count || merged.village_count ? I.fmtNum(merged.villages_count || merged.village_count) + "\u00a0" + I.t("fact_villages") : "") +
          factCell(I.t("fact_elevation"), merged.mean_elev_m ? I.fmtNum(merged.mean_elev_m) + "\u00a0m" : "—", (merged.min_elev_m && merged.max_elev_m) ? I.fmtNum(merged.min_elev_m) + "–" + I.fmtNum(merged.max_elev_m) + "\u00a0m" : "") +
          fourthCell +
        '</div>';

      const rows = [];
      if (merged.summary_de || merged.summary_en) {
        rows.push(factRow(I.t("sec_highlights"), I.escHtml(I.pick(merged, "summary") || merged.summary_de)));
      }
      if (merged.rock_types && merged.rock_types.length) {
        rows.push(factRow(I.t("fact_rock_types"), I.escHtml(merged.rock_types.slice(0, 5).join(", "))));
      }
      if (merged.soil_fertility_de || merged.soil_fertility_en) {
        rows.push(factRow(I.t("fact_soil"), I.escHtml(I.pick(merged, "soil_fertility"))));
      }
      if (merged.mineral_resources && merged.mineral_resources.length) {
        const minNames = [];
        const seenMin = new Set();
        merged.mineral_resources.forEach((m) => {
          const label = typeof m === "string"
            ? m
            : (I.pick(m, "resource") || m.resource_de || m.name || "");
          if (label && !seenMin.has(label)) {
            seenMin.add(label);
            minNames.push(label);
          }
        });
        if (minNames.length) rows.push(factRow(I.t("fact_minerals"), I.escHtml(minNames.slice(0, 6).join(", "))));
      }
      const speciesText = I.pick(merged, "dominant_species") || merged.dominant_tree;
      if (speciesText) {
        rows.push(factRow(I.t("fact_tree_class"), I.escHtml(speciesText)));
      }
      if (merged.dominant_geology && layerKey !== "geology_1870") {
        rows.push(factRow(I.t("fact_geology"), I.escHtml(merged.dominant_geology)));
      }

      const members = (merged.member_place_ids || merged.place_ids || []).slice(0, 14);
      const placesLookup = core && (core.places_index || core.places_summary);
      const memberHtml = members.length
        ? '<div><h4 class="reader-section-title">' + I.escHtml(I.t("fact_villages")) + ' (' + (merged.member_place_ids || merged.place_ids || []).length + ')</h4><div class="link-list">' +
            members.map((pid) => {
              const pl = Array.isArray(placesLookup)
                ? placesLookup.find((x) => x.id === pid)
                : (placesLookup && placesLookup[pid]);
              const lbl = (pl && pl.name) || pid;
              return '<button type="button" class="inline-link-btn" data-nav-kind="place" data-nav-id="' + I.escHtml(pid) + '">' + I.escHtml(lbl) + '</button>';
            }).join("") +
          '</div></div>'
        : "";

      const { primary: primaryQuotes, rest: restQuotes } = pickThemeQuotes(merged.quotes || [], "land");
      const moreCount = restQuotes.length + (members.length ? 1 : 0);

      bodyEl.innerHTML =
        '<header class="reader-header">' +
          '<h2 class="reader-title">' + I.escHtml(name) + '</h2>' +
          '<p class="reader-subtitle"><span>' + I.escHtml(kindLabel) + '</span>' + (merged.landestheil ? '<span>' + I.escHtml(merged.landestheil) + '</span>' : "") + '</p>' +
          (pg ? '<a class="edition-link" href="' + I.escHtml(edUrl) + '" target="_blank" rel="noopener noreferrer">' + I.escHtml(I.t("brueckner_ref")) + '\u00a0' + I.escHtml(pg) + ' \u2197</a>' : "") +
        '</header>' +
        gridHtml +
        (rows.length ? '<section class="reader-section"><dl class="fact-list">' + rows.join("") + '</dl></section>' : "") +
        (primaryQuotes.length ? '<section class="reader-section"><h3 class="reader-section-title">' + I.escHtml(I.t("sec_quotes")) + '</h3><div class="quote-list">' + primaryQuotes.map(renderQuoteHtml).join("") + '</div></section>' : "") +
        (moreCount > 0
          ? '<details class="more-details"><summary class="more-summary"><span>' + I.escHtml(I.t("sec_more_prefix")) + ' (' + I.fmtNum(restQuotes.length + members.length) + ')</span><svg class="icon more-chevron" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 6 L8 10 L12 6" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg></summary><div class="more-body">' + memberHtml + (restQuotes.length ? '<div class="quote-list">' + restQuotes.slice(0, 10).map(renderQuoteHtml).join("") + '</div>' : "") + '</div></details>'
          : "");
    }

    function renderCorridor(kind, feat) {
      const I = window.AtlasI18n;
      const p = (feat && feat.properties) || {};
      const name = I.pick(p, "name") || p.name || "";
      const pg = pageLabel(p);
      const edUrl = editionUrl(p);
      const kindLabel = kind === "isogloss" ? I.t("kind_isogloss") : I.t("kind_transport");

      setCrumb([{ label: kindLabel }, { label: name }]);

      const rows = [];
      if (p.opened_year || p.opened_date) rows.push(factRow(I.t("fact_opened"), I.escHtml(p.opened_date || p.opened_year)));
      if (p.status_1870) rows.push(factRow(I.t("status_1870"), I.escHtml(p.status_1870)));
      if (p.phenomenon_de || p.phenomenon_en) rows.push(factRow(I.t("fact_phenomenon"), I.escHtml(I.pick(p, "phenomenon"))));

      bodyEl.innerHTML =
        '<header class="reader-header">' +
          '<h2 class="reader-title">' + I.escHtml(name) + '</h2>' +
          '<p class="reader-subtitle"><span>' + I.escHtml(kindLabel) + '</span></p>' +
          (pg ? '<a class="edition-link" href="' + I.escHtml(edUrl) + '" target="_blank" rel="noopener noreferrer">' + I.escHtml(I.t("brueckner_ref")) + '\u00a0' + I.escHtml(pg) + ' \u2197</a>' : "") +
        '</header>' +
        (rows.length ? '<section class="reader-section"><dl class="fact-list">' + rows.join("") + '</dl></section>' : "") +
        (p.quote ? '<section class="reader-section"><h3 class="reader-section-title">' + I.escHtml(I.t("sec_quotes")) + '</h3><div class="quote-list">' + renderQuoteHtml({ text: p.quote, page: p.page, edition_url: edUrl, domain: kind === "isogloss" ? "society" : "economy" }) + '</div></section>' : "");
    }

    function renderPoint(item, cluster) {
      const I = window.AtlasI18n;
      if (!item) return;
      const name = I.pick(item, "name") || item.name_de || item.place_name || I.t("kind_point");
      const pg = pageLabel(item);
      const edUrl = editionUrl(item);

      setCrumb([{ label: I.pick(item, "subtype") || I.t("kind_point") }, { label: name }]);

      const rows = [];
      if (item.place_name) {
        rows.push(factRow(
          I.t("kind_place"),
          item.place_id
            ? '<button type="button" class="inline-link-btn" data-nav-kind="place" data-nav-id="' + I.escHtml(item.place_id) + '">' + I.escHtml(item.place_name) + '</button>'
            : I.escHtml(item.place_name)
        ));
      }
      if (item.year) rows.push(factRow(I.t("fact_first_mention"), I.escHtml(String(item.year))));
      if (item.metric_value) {
        rows.push(factRow(I.t("sec_highlights"), I.escHtml(I.fmtDec(item.metric_value, 1) + " " + (item.metric_unit || ""))));
      }
      const summary = I.pick(item, "summary");
      if (summary) rows.push(factRow(I.t("sec_highlights"), I.escHtml(summary)));

      const listHtml = (cluster && cluster.length > 1)
        ? '<section class="reader-section"><h3 class="reader-section-title">' + I.escHtml(I.t("sec_events")) + ' (' + cluster.length + ')</h3><ul class="event-list">' +
            cluster.slice(0, 12).map((c) => '<li class="event-item"><span class="event-year">' + I.escHtml(c.year || "—") + '</span><span>' + I.escHtml(I.pick(c, "summary") || I.pick(c, "name") || "") + '</span></li>').join("") +
          '</ul></section>'
        : "";

      bodyEl.innerHTML =
        '<header class="reader-header">' +
          '<h2 class="reader-title">' + I.escHtml(name) + '</h2>' +
          '<p class="reader-subtitle"><span>' + I.escHtml(I.pick(item, "subtype") || I.t("kind_point")) + '</span></p>' +
          (pg ? '<a class="edition-link" href="' + I.escHtml(edUrl) + '" target="_blank" rel="noopener noreferrer">' + I.escHtml(I.t("brueckner_ref")) + '\u00a0' + I.escHtml(pg) + ' \u2197</a>' : "") +
        '</header>' +
        (rows.length ? '<section class="reader-section"><dl class="fact-list">' + rows.join("") + '</dl></section>' : "") +
        (item.quote ? '<section class="reader-section"><h3 class="reader-section-title">' + I.escHtml(I.t("sec_quotes")) + '</h3><div class="quote-list">' + renderQuoteHtml({ text: item.quote, page: item.page, edition_url: edUrl }) + '</div></section>' : "") +
        listHtml;
    }

    function handleNavClick(e) {
      const btn = e.currentTarget;
      const kind = btn.getAttribute("data-nav-kind");
      const id = btn.getAttribute("data-nav-id");
      const layerKey = btn.getAttribute("data-nav-layer") || null;
      if (kind && id && onNavigate) {
        onNavigate({ kind, id, layerKey });
      }
    }

    function bindInternalLinks() {
      if (!bodyEl) return;
      bodyEl.querySelectorAll("[data-nav-kind]").forEach((btn) => {
        btn.addEventListener("click", handleNavClick);
      });
    }

    return { render };
  }

  window.AtlasReader = { createReaderController };
})();

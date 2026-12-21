(function () {
  "use strict";

  const state = {
    theme: "land",
    sub: "territories",
    era: "all",
    lang: "de",
    selection: null,
    overviewOpen: false,
    legendCollapsed: window.innerWidth < 720,
    searchOpen: false,
    searchFocusIdx: -1
  };

  let core = null;
  let dossiers = null;
  let mapCtrl = null;
  let readerCtrl = null;
  let overviewCtrl = null;
  let searchIndex = [];

  const stageEl = document.getElementById("atlas-stage");
  const subviewBar = document.getElementById("subview-bar");
  const eraBar = document.getElementById("era-bar");
  const legendPanel = document.getElementById("legend-panel");
  const legendTitle = document.getElementById("legend-title");
  const legendBody = document.getElementById("legend-body");
  const legendToggleBtn = document.getElementById("btn-legend-toggle");
  const hoverTip = document.getElementById("hover-tip");
  const readerSheet = document.getElementById("reader-sheet");
  const overviewSheet = document.getElementById("overview-sheet");
  const overviewBackdrop = document.getElementById("overview-backdrop");
  const overviewBtn = document.getElementById("btn-overview");
  const searchToggleBtn = document.getElementById("btn-search-toggle");
  const searchBox = document.getElementById("search-box");
  const searchInput = document.getElementById("search-input");
  const searchClearBtn = document.getElementById("btn-search-clear");
  const searchResults = document.getElementById("search-results");
  const langBtn = document.getElementById("btn-lang");
  const themeBtn = document.getElementById("btn-theme");
  const statusNotice = document.getElementById("status-notice");

  function init() {
    core = window.REUSS_HANDATLAS || window.REUSS_ATLAS_CORE || null;
    dossiers = window.REUSS_DOSSIERS || window.REUSS_ATLAS_DOSSIERS || null;

    initSavedTheme();
    readHash();
    window.AtlasI18n.setLang(state.lang);

    mapCtrl = window.AtlasMap.createMapController({
      onSelect: handleMapSelect,
      onHover: showHoverTip,
      onHoverEnd: hideHoverTip
    });

    readerCtrl = window.AtlasReader.createReaderController({
      onNavigate: (nav) => {
        hideHoverTip();
        openSelection(nav, true);
      }
    });

    overviewCtrl = window.AtlasOverview.createOverviewController({
      onZoomTerritory: (terrKey) => {
        closeOverview();
        setTheme("land", "territories");
        mapCtrl.zoomToTerritory(terrKey);
      },
      onOpenView: (themeId, subId) => {
        closeOverview();
        setTheme(themeId, subId);
        mapCtrl.fitAll();
      },
      onTransectHover: (lat, lon) => mapCtrl.showTransectPoint(lat, lon),
      onTransectLeave: () => mapCtrl.clearTransectPoint()
    });

    mapCtrl.init("map", core);
    buildSearchIndex();
    bindTopbarControls();
    applyI18nStatic();
    renderThemeControls();
    renderEraControls();
    renderLegend();
    setLegendCollapsed(state.legendCollapsed);

    if (!core) {
      showNotice(window.AtlasI18n.t("data_pending"));
    } else {
      mapCtrl.renderTheme(state.theme, state.sub, state.era);
      if (state.selection) {
        openSelection(state.selection, true);
      }
      if (state.overviewOpen) {
        openOverview();
      }
    }

    window.addEventListener("hashchange", () => {
      readHash();
      window.AtlasI18n.setLang(state.lang);
      applyI18nStatic();
      renderThemeControls();
      renderEraControls();
      if (core) mapCtrl.renderTheme(state.theme, state.sub, state.era);
      renderLegend();
      if (state.selection) openSelection(state.selection, true);
      else closeReader(true);
      if (state.overviewOpen) openOverview();
      else closeOverview(true);
    });

    window.addEventListener("resize", () => {
      hideHoverTip();
      if (window.innerWidth < 720 && !state.legendCollapsed) {
        setLegendCollapsed(true);
      }
      if (mapCtrl) mapCtrl.updateScaleBar();
    });
  }

  function initSavedTheme() {
    try {
      const saved = localStorage.getItem("reuss_handatlas_theme");
      if (saved === "dark" || saved === "light") {
        document.documentElement.setAttribute("data-theme", saved);
      }
    } catch (_e) {
      // Ignore storage failures under strict file:// policies
    }
    syncThemeMeta();
  }

  function syncThemeMeta() {
    const dark = window.AtlasStyles.isDark();
    if (themeBtn) {
      themeBtn.setAttribute("aria-pressed", dark ? "true" : "false");
      themeBtn.setAttribute("aria-label", window.AtlasI18n.t(dark ? "theme_light" : "theme_dark"));
    }
    const metaTheme = document.getElementById("meta-theme-color") || document.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.setAttribute("content", dark ? "#161614" : "#f6f2e8");
  }

  function toggleDarkMode() {
    const next = window.AtlasStyles.isDark() ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    try {
      localStorage.setItem("reuss_handatlas_theme", next);
    } catch (_e) {
      // Ignore
    }
    syncThemeMeta();
    if (mapCtrl) mapCtrl.refreshThemeMode();
    renderLegend();
  }

  function readHash() {
    const raw = (window.location.hash || "").replace(/^#/, "");
    if (!raw) return;
    const params = new URLSearchParams(raw);
    const v = params.get("view");
    const s = params.get("sub");
    const e = params.get("era");
    const l = params.get("lang");

    if (l === "de" || l === "en") state.lang = l;

    if (v) {
      const th = window.AtlasI18n.THEMES.find((t) => t.id === v);
      if (th) {
        state.theme = th.id;
        const validSub = th.subs.find((x) => x.id === s);
        state.sub = validSub ? validSub.id : th.subs[0].id;
      }
    }
    if (e && window.AtlasI18n.ERAS.some((x) => x.id === e)) {
      state.era = e;
    }

    if (params.get("place")) {
      state.selection = { kind: "place", id: params.get("place") };
    } else if (params.get("river")) {
      state.selection = { kind: "river", id: params.get("river") };
    } else if (params.get("pond")) {
      state.selection = { kind: "pond", id: params.get("pond") };
    } else if (params.get("watershed")) {
      state.selection = { kind: "watershed", id: params.get("watershed") };
    } else if (params.get("poly") && params.get("layer")) {
      state.selection = { kind: "polygon", layerKey: params.get("layer"), id: params.get("poly") };
    } else {
      state.selection = null;
    }

    state.overviewOpen = params.get("overview") === "1";
  }

  function writeHash() {
    const params = new URLSearchParams();
    params.set("view", state.theme);
    params.set("sub", state.sub);
    if (state.theme === "kultur_geschichte" && state.sub === "history" && state.era !== "all") {
      params.set("era", state.era);
    }
    if (state.lang !== "de") {
      params.set("lang", state.lang);
    }
    if (state.selection) {
      if (state.selection.kind === "place") params.set("place", state.selection.id);
      else if (state.selection.kind === "river") params.set("river", state.selection.id);
      else if (state.selection.kind === "pond") params.set("pond", state.selection.id);
      else if (state.selection.kind === "watershed") params.set("watershed", state.selection.id);
      else if (state.selection.kind === "polygon" && state.selection.layerKey) {
        params.set("layer", state.selection.layerKey);
        params.set("poly", state.selection.id);
      }
    }
    if (state.overviewOpen) {
      params.set("overview", "1");
    }
    const nextHash = "#" + params.toString();
    if (window.location.hash !== nextHash) {
      try {
        history.replaceState(null, "", nextHash);
      } catch (_e) {
        window.location.hash = nextHash;
      }
    }
  }

  function setTheme(themeId, subId) {
    const th = window.AtlasI18n.THEMES.find((t) => t.id === themeId) || window.AtlasI18n.THEMES[0];
    state.theme = th.id;
    state.sub = (subId && th.subs.some((x) => x.id === subId)) ? subId : th.subs[0].id;
    hideHoverTip();
    renderThemeControls();
    renderEraControls();
    if (core && mapCtrl) mapCtrl.renderTheme(state.theme, state.sub, state.era);
    renderLegend();
    if (state.selection && state.selection.kind === "place") {
      readerCtrl.render(state.selection, state.theme, core, dossiers);
    }
    writeHash();
  }

  function renderThemeControls() {
    const I = window.AtlasI18n;
    const de = I.getLang() === "de";

    document.querySelectorAll(".theme-tab").forEach((tab) => {
      const id = tab.getAttribute("data-theme-id");
      const active = id === state.theme;
      tab.classList.toggle("is-active", active);
      tab.setAttribute("aria-selected", active ? "true" : "false");
    });

    const th = I.THEMES.find((t) => t.id === state.theme) || I.THEMES[0];
    if (subviewBar) {
      subviewBar.innerHTML = th.subs.map((s) => {
        const active = s.id === state.sub;
        return (
          '<button type="button" class="subview-pill' + (active ? " is-active" : "") + '" data-sub-id="' + s.id + '" aria-pressed="' + (active ? "true" : "false") + '">' +
            I.escHtml(de ? s.label_de : s.label_en) +
          '</button>'
        );
      }).join("");

      subviewBar.querySelectorAll(".subview-pill").forEach((btn) => {
        btn.addEventListener("click", () => {
          setTheme(state.theme, btn.getAttribute("data-sub-id"));
        });
      });
    }
  }

  function renderEraControls() {
    const I = window.AtlasI18n;
    const de = I.getLang() === "de";
    const visible = state.theme === "kultur_geschichte" && state.sub === "history";
    if (!eraBar) return;
    eraBar.hidden = !visible;
    if (!visible) return;

    eraBar.innerHTML = I.ERAS.map((e) => {
      const active = e.id === state.era;
      return (
        '<button type="button" class="era-pill' + (active ? " is-active" : "") + '" data-era-id="' + e.id + '" aria-pressed="' + (active ? "true" : "false") + '">' +
          I.escHtml(de ? e.label_de : e.label_en) +
        '</button>'
      );
    }).join("");

    eraBar.querySelectorAll(".era-pill").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.era = btn.getAttribute("data-era-id");
        renderEraControls();
        if (core && mapCtrl) mapCtrl.renderTheme(state.theme, state.sub, state.era);
        writeHash();
      });
    });
  }

  function renderLegend() {
    if (!legendTitle || !legendBody) return;
    const I = window.AtlasI18n;
    const data = window.AtlasStyles.buildLegend(state.theme, state.sub, core);
    legendTitle.textContent = data.title;

    let html = "";
    if (data.ramp) {
      html +=
        '<div class="legend-ramp">' +
          data.ramp.colors.map((c) => '<span style="background:' + c + '"></span>').join("") +
        '</div>' +
        '<div class="legend-ramp-labels">' +
          '<span>' + I.escHtml(data.ramp.min) + '</span>' +
          '<span>' + I.escHtml(data.ramp.mid) + '</span>' +
          '<span>' + I.escHtml(data.ramp.max) + '</span>' +
        '</div>';
    }

    data.items.forEach((it) => {
      let swatch = "";
      if (it.type === "band") {
        swatch = '<span class="legend-swatch-band" style="--swatch-color:' + it.color + '"></span>';
      } else if (it.type === "line") {
        swatch = '<span class="legend-swatch-line" style="--swatch-color:' + it.color + '"></span>';
      } else if (it.type === "dashed") {
        swatch = '<span class="legend-swatch-dashed" style="--swatch-color:' + it.color + '"></span>';
      } else if (it.type === "dot") {
        swatch = '<span class="legend-swatch-dot" style="background:' + it.color + '"></span>';
      } else {
        swatch = '<span class="legend-swatch" style="background:' + it.color + '"></span>';
      }
      html += '<div class="legend-row">' + swatch + '<span>' + I.escHtml(it.label) + '</span></div>';
    });

    if (data.note) {
      html += '<div class="legend-note">' + I.escHtml(data.note) + '</div>';
    }

    legendBody.innerHTML = html;
  }

  function setLegendCollapsed(collapsed) {
    state.legendCollapsed = Boolean(collapsed);
    if (!legendPanel || !legendToggleBtn) return;
    legendPanel.classList.toggle("is-collapsed", state.legendCollapsed);
    legendToggleBtn.setAttribute("aria-expanded", state.legendCollapsed ? "false" : "true");
    legendToggleBtn.setAttribute("aria-label", window.AtlasI18n.t(state.legendCollapsed ? "legend_expand" : "legend_collapse"));
  }

  function handleMapSelect(sel) {
    hideHoverTip();
    openSelection(sel, false);
  }

  function openSelection(sel, shouldZoom) {
    state.selection = sel;
    if (stageEl) stageEl.classList.add("is-reader-open");
    if (readerSheet) readerSheet.setAttribute("aria-hidden", "false");
    // Auto-collapse legend when Reader Sheet opens so the map stays calm and spacious
    setLegendCollapsed(true);
    readerCtrl.render(sel, state.theme, core, dossiers);
    if (mapCtrl) {
      mapCtrl.highlightById(sel.kind, sel.id, sel.layerKey, shouldZoom);
    }
    writeHash();
  }

  function closeReader(skipHash) {
    state.selection = null;
    if (stageEl) stageEl.classList.remove("is-reader-open");
    if (readerSheet) readerSheet.setAttribute("aria-hidden", "true");
    if (mapCtrl) mapCtrl.clearActiveHalo();
    if (!skipHash) writeHash();
  }

  function openOverview() {
    state.overviewOpen = true;
    hideHoverTip();
    overviewCtrl.render(core);
    if (overviewBackdrop) overviewBackdrop.hidden = false;
    if (overviewSheet) overviewSheet.hidden = false;
    if (overviewBtn) overviewBtn.setAttribute("aria-expanded", "true");
    writeHash();
  }

  function closeOverview(skipHash) {
    state.overviewOpen = false;
    if (overviewBackdrop) overviewBackdrop.hidden = true;
    if (overviewSheet) overviewSheet.hidden = true;
    if (overviewBtn) overviewBtn.setAttribute("aria-expanded", "false");
    if (mapCtrl) mapCtrl.clearTransectPoint();
    if (!skipHash) writeHash();
  }

  function showHoverTip(info, mouseEvent) {
    if (!info || !hoverTip || !mouseEvent) return;
    const I = window.AtlasI18n;
    hoverTip.innerHTML =
      '<div class="hover-tip-title">' + I.escHtml(info.title || "") + '</div>' +
      (info.sub ? '<div class="hover-tip-sub">' + I.escHtml(info.sub) + '</div>' : "");
    hoverTip.hidden = false;

    const readerOpenDesktop = stageEl && stageEl.classList.contains("is-reader-open") && window.innerWidth > 720;
    const maxX = (readerOpenDesktop ? window.innerWidth - 396 : window.innerWidth - 16) - 260;
    const x = Math.max(12, Math.min(mouseEvent.clientX + 14, maxX));
    const y = Math.max(60, Math.min(mouseEvent.clientY - 12, window.innerHeight - 64));
    hoverTip.style.left = x + "px";
    hoverTip.style.top = y + "px";
  }

  function hideHoverTip() {
    if (hoverTip) hoverTip.hidden = true;
  }

  function buildSearchIndex() {
    searchIndex = [];
    if (!core) return;

    const places = core.places_index || core.places_summary || [];
    (Array.isArray(places) ? places : Object.values(places)).forEach((p) => {
      searchIndex.push({
        kind: "place",
        id: p.id || p.place_id,
        name: p.name || p.id,
        meta_de: p.landestheil || "Ort",
        meta_en: p.landestheil || "Place",
        pop: Number(p.pop_1867 || p.inhabitants_1867 || 0)
      });
    });

    const bm = core.basemap || {};
    ((bm.rivers && bm.rivers.features) || []).forEach((f) => {
      const p = f.properties || {};
      searchIndex.push({
        kind: "river",
        id: p.id,
        name: p.name_de || p.name || p.id,
        meta_de: "Gewässer",
        meta_en: "Watercourse",
        pop: p.rank === 1 ? 5000 : 800
      });
    });

    ((bm.ponds && bm.ponds.features) || []).forEach((f) => {
      const p = f.properties || {};
      if (!p.name) return;
      searchIndex.push({
        kind: "pond",
        id: p.id,
        name: p.name,
        meta_de: p.cluster || "Teich",
        meta_en: p.cluster || "Pond",
        pop: 400
      });
    });

    const polys = core.polygons || {};
    [
      ["forests_organic_1870", "Forstrevier", "Forest district"],
      ["parochien_1870", "Parochie", "Parish"],
      ["justizaemter_1870", "Justizamt", "Judicial district"],
      ["geology_1870", "Geognosie", "Geology"]
    ].forEach(([layerKey, mDe, mEn]) => {
      ((polys[layerKey] && polys[layerKey].features) || []).forEach((f) => {
        const p = f.properties || {};
        const name = p.short_de || p.name_de || p.justizamt_1870 || p.parochie_1870 || p.id;
        searchIndex.push({
          kind: "polygon",
          layerKey,
          id: p.id || p.unit_id,
          name,
          meta_de: mDe,
          meta_en: mEn,
          pop: 600
        });
      });
    });
  }

  function normSearch(str) {
    return String(str || "")
      .toLowerCase()
      .replace(/ß/g, "ss")
      .replace(/ä/g, "ae")
      .replace(/ö/g, "oe")
      .replace(/ü/g, "ue");
  }

  function updateSearchResults(query) {
    if (!searchResults) return;
    const I = window.AtlasI18n;
    const q = normSearch(query.trim());
    state.searchFocusIdx = -1;

    if (!q) {
      searchResults.hidden = true;
      searchResults.innerHTML = "";
      return;
    }

    const de = I.getLang() === "de";
    const matches = searchIndex
      .map((item) => {
        const n = normSearch(item.name);
        if (!n.includes(q)) return null;
        const starts = n.startsWith(q) ? 10000 : 0;
        return { item, score: starts + item.pop };
      })
      .filter(Boolean)
      .sort((a, b) => b.score - a.score)
      .slice(0, 12);

    if (!matches.length) {
      searchResults.innerHTML = '<li class="search-empty">' + I.escHtml(I.t("search_empty")) + '</li>';
      searchResults.hidden = false;
      return;
    }

    searchResults.innerHTML = matches.map((m, idx) => (
      '<li role="option">' +
        '<button type="button" class="search-item-btn" data-idx="' + idx + '">' +
          '<span class="search-item-name">' + I.escHtml(m.item.name) + '</span>' +
          '<span class="search-item-meta">' + I.escHtml(de ? m.item.meta_de : m.item.meta_en) + '</span>' +
        '</button>' +
      '</li>'
    )).join("");

    searchResults.hidden = false;
    searchResults.querySelectorAll(".search-item-btn").forEach((btn, idx) => {
      btn.addEventListener("click", () => {
        const item = matches[idx].item;
        closeSearch();
        if (item.kind === "river") setTheme("wald_wasser", "waters");
        else if (item.kind === "pond") setTheme("wald_wasser", "ponds_fauna");
        else if (item.layerKey === "forests_organic_1870") setTheme("wald_wasser", "forests");
        else if (item.layerKey === "geology_1870") setTheme("natur", "geology");
        else if (item.layerKey === "justizaemter_1870") setTheme("land", "justizaemter");
        else if (item.layerKey === "parochien_1870") setTheme("land", "parochien");
        openSelection({ kind: item.kind, id: item.id, layerKey: item.layerKey || null }, true);
      });
    });
  }

  function openSearch() {
    hideHoverTip();
    state.searchOpen = true;
    if (searchBox) searchBox.hidden = false;
    if (searchToggleBtn) searchToggleBtn.setAttribute("aria-expanded", "true");
    if (searchInput) {
      searchInput.value = "";
      searchInput.focus();
    }
  }

  function closeSearch() {
    state.searchOpen = false;
    if (searchBox) searchBox.hidden = true;
    if (searchResults) searchResults.hidden = true;
    if (searchToggleBtn) searchToggleBtn.setAttribute("aria-expanded", "false");
  }

  function applyI18nStatic() {
    const I = window.AtlasI18n;
    document.title = I.t("page_title");
    document.querySelectorAll("[data-i18n]").forEach((el) => {
      el.textContent = I.t(el.getAttribute("data-i18n"));
    });
    if (langBtn) {
      langBtn.textContent = state.lang === "de" ? "EN" : "DE";
      langBtn.setAttribute("aria-label", I.t("lang_switch"));
    }
    if (searchInput) searchInput.placeholder = I.t("search_placeholder");
    if (searchToggleBtn) searchToggleBtn.setAttribute("aria-label", I.t("search_open"));
    if (searchClearBtn) searchClearBtn.setAttribute("aria-label", I.t("search_close"));
    const homeBtn = document.getElementById("btn-home");
    if (homeBtn) homeBtn.setAttribute("aria-label", I.t("home_aria"));
    const closeReaderBtn = document.getElementById("btn-reader-close");
    if (closeReaderBtn) closeReaderBtn.setAttribute("aria-label", I.t("close_sheet"));
    const closeOvBtn = document.getElementById("btn-overview-close");
    if (closeOvBtn) closeOvBtn.setAttribute("aria-label", I.t("overview_close"));
    const zIn = document.getElementById("btn-zoom-in");
    const zOut = document.getElementById("btn-zoom-out");
    const zFit = document.getElementById("btn-zoom-fit");
    if (zIn) zIn.setAttribute("aria-label", I.t("zoom_in"));
    if (zOut) zOut.setAttribute("aria-label", I.t("zoom_out"));
    if (zFit) zFit.setAttribute("aria-label", I.t("zoom_fit"));
    syncThemeMeta();
  }

  function bindTopbarControls() {
    document.querySelectorAll(".theme-tab").forEach((tab) => {
      tab.addEventListener("click", () => {
        setTheme(tab.getAttribute("data-theme-id"));
      });
    });

    const homeBtn = document.getElementById("btn-home");
    if (homeBtn) {
      homeBtn.addEventListener("click", () => {
        closeOverview();
        closeReader();
        setTheme("land", "territories");
        if (mapCtrl) mapCtrl.fitAll();
      });
    }

    if (searchToggleBtn) searchToggleBtn.addEventListener("click", openSearch);
    if (searchClearBtn) searchClearBtn.addEventListener("click", closeSearch);
    if (searchInput) {
      searchInput.addEventListener("input", () => updateSearchResults(searchInput.value));
      searchInput.addEventListener("keydown", (e) => {
        if (e.key === "Escape") {
          closeSearch();
        } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
          const btns = searchResults ? Array.from(searchResults.querySelectorAll(".search-item-btn")) : [];
          if (!btns.length) return;
          e.preventDefault();
          state.searchFocusIdx = e.key === "ArrowDown"
            ? (state.searchFocusIdx + 1) % btns.length
            : (state.searchFocusIdx - 1 + btns.length) % btns.length;
          btns.forEach((b, i) => b.classList.toggle("is-focused", i === state.searchFocusIdx));
          btns[state.searchFocusIdx].scrollIntoView({ block: "nearest" });
        } else if (e.key === "Enter") {
          const btns = searchResults ? Array.from(searchResults.querySelectorAll(".search-item-btn")) : [];
          const pick = btns[Math.max(0, state.searchFocusIdx)];
          if (pick) {
            e.preventDefault();
            pick.click();
          }
        }
      });
    }

    if (overviewBtn) {
      overviewBtn.addEventListener("click", () => {
        if (state.overviewOpen) closeOverview();
        else openOverview();
      });
    }
    const closeOvBtn = document.getElementById("btn-overview-close");
    if (closeOvBtn) closeOvBtn.addEventListener("click", () => closeOverview());
    if (overviewBackdrop) overviewBackdrop.addEventListener("click", () => closeOverview());

    const closeReaderBtn = document.getElementById("btn-reader-close");
    if (closeReaderBtn) closeReaderBtn.addEventListener("click", () => closeReader());

    if (langBtn) {
      langBtn.addEventListener("click", () => {
        hideHoverTip();
        state.lang = state.lang === "de" ? "en" : "de";
        window.AtlasI18n.setLang(state.lang);
        applyI18nStatic();
        renderThemeControls();
        renderEraControls();
        renderLegend();
        if (mapCtrl) {
          mapCtrl.updateScaleBar();
          mapCtrl.refreshLabels();
        }
        if (state.selection) readerCtrl.render(state.selection, state.theme, core, dossiers);
        if (state.overviewOpen) overviewCtrl.render(core);
        writeHash();
      });
    }

    if (themeBtn) themeBtn.addEventListener("click", toggleDarkMode);

    if (legendToggleBtn) {
      legendToggleBtn.addEventListener("click", () => setLegendCollapsed(!state.legendCollapsed));
    }

    const zIn = document.getElementById("btn-zoom-in");
    const zOut = document.getElementById("btn-zoom-out");
    const zFit = document.getElementById("btn-zoom-fit");
    if (zIn) zIn.addEventListener("click", () => mapCtrl && mapCtrl.zoomIn());
    if (zOut) zOut.addEventListener("click", () => mapCtrl && mapCtrl.zoomOut());
    if (zFit) zFit.addEventListener("click", () => { hideHoverTip(); mapCtrl && mapCtrl.fitAll(); });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        if (state.searchOpen) closeSearch();
        else if (state.overviewOpen) closeOverview();
        else if (state.selection) closeReader();
      }
    });

    document.addEventListener("click", (e) => {
      if (state.searchOpen && !e.target.closest("#search-wrap")) {
        closeSearch();
      }
    });
  }

  function showNotice(msg) {
    if (!statusNotice) return;
    statusNotice.textContent = msg;
    statusNotice.hidden = false;
  }

  document.addEventListener("DOMContentLoaded", init);
})();

(function () {
  "use strict";

  const THEMES = [
    {
      id: "land",
      label_de: "Land",
      label_en: "Territory",
      subs: [
        { id: "territories", label_de: "Landestheile", label_en: "Territories" },
        { id: "justizaemter", label_de: "Justizämter", label_en: "Judicial districts" },
        { id: "parochien", label_de: "Parochien", label_en: "Parishes" }
      ]
    },
    {
      id: "natur",
      label_de: "Natur",
      label_en: "Nature",
      subs: [
        { id: "geology", label_de: "Geologie", label_en: "Geology" },
        { id: "relief", label_de: "Höhen & Relief", label_en: "Elevation & relief" }
      ]
    },
    {
      id: "wald_wasser",
      label_de: "Wald & Wasser",
      label_en: "Forest & Water",
      subs: [
        { id: "forests", label_de: "Forstreviere", label_en: "Forest districts" },
        { id: "waters", label_de: "Flüsse & Flößerei", label_en: "Rivers & timber floating" },
        { id: "ponds_fauna", label_de: "Teiche & Fauna", label_en: "Ponds & wildlife" }
      ]
    },
    {
      id: "agrar",
      label_de: "Agrar",
      label_en: "Agriculture",
      subs: [
        { id: "landuse", label_de: "Landnutzung", label_en: "Land use" },
        { id: "livestock", label_de: "Viehzucht 1867", label_en: "Livestock 1867" },
        { id: "crops", label_de: "Ackerbau & Güter", label_en: "Crops & estates" }
      ]
    },
    {
      id: "volk",
      label_de: "Volk",
      label_en: "People",
      subs: [
        { id: "pop_1867", label_de: "Bevölkerung 1867", label_en: "Population 1867" },
        { id: "growth", label_de: "Wachstum 1647–1867", label_en: "Growth 1647–1867" },
        { id: "toponymy", label_de: "Ortsnamen & Wüstungen", label_en: "Place names & deserted sites" }
      ]
    },
    {
      id: "kultur_geschichte",
      label_de: "Gewerbe & Geschichte",
      label_en: "Economy & History",
      subs: [
        { id: "economy", label_de: "Bergbau & Gewerbe", label_en: "Mining & crafts" },
        { id: "dialect", label_de: "Mundart & Hausform", label_en: "Dialect & house types" },
        { id: "history", label_de: "Geschichte 999–1870", label_en: "History 999–1870" }
      ]
    }
  ];

  const ERAS = [
    { id: "all", label_de: "Alle", label_en: "All", min: -9999, max: 9999 },
    { id: "to_1400", label_de: "bis 1400", label_en: "to 1400", min: 0, max: 1400 },
    { id: "1400_1648", label_de: "1400–1648", label_en: "1400–1648", min: 1401, max: 1648 },
    { id: "1648_1800", label_de: "1648–1800", label_en: "1648–1800", min: 1649, max: 1800 },
    { id: "1800_1870", label_de: "1800–1870", label_en: "1800–1870", min: 1801, max: 1875 }
  ];

  const STRINGS = {
    de: {
      page_title: "Reuß j. L. 1870 — Historischer Handatlas",
      skip_to_map: "Zur Karte springen",
      home_aria: "Gesamtansicht wiederherstellen",
      tab_land: "Land",
      tab_natur: "Natur",
      tab_wald_wasser: "Wald & Wasser",
      tab_agrar: "Agrar",
      tab_volk: "Volk",
      tab_kultur_geschichte: "Gewerbe & Geschichte",
      tab_short_land: "Land",
      tab_short_natur: "Natur",
      tab_short_wald_wasser: "Wald & Wasser",
      tab_short_agrar: "Agrar",
      tab_short_volk: "Volk",
      tab_short_kultur_geschichte: "Kultur",
      search_btn: "Suche",
      search_open: "Suche öffnen",
      search_close: "Suche schließen",
      search_label: "Orte, Flüsse, Teiche, Forste oder Parochien suchen",
      search_placeholder: "Schleiz, Saale, Hausteich…",
      search_empty: "Kein Eintrag gefunden",
      overview_btn: "Überblick",
      overview_heading: "Überblick: Fürstenthum Reuß j. L. 1870",
      overview_sub: "Nach Georg Brückner, Landes- und Volkskunde (Gera 1870)",
      overview_close: "Überblick schließen",
      lang_switch: "Zu Englisch wechseln",
      theme_dark: "Dunkles Erscheinungsbild aktivieren",
      theme_light: "Helles Erscheinungsbild aktivieren",
      legend_collapse: "Legende einklappen",
      legend_expand: "Legende ausklappen",
      zoom_in: "Vergrößern",
      zoom_out: "Verkleinern",
      zoom_fit: "Gesamtgebiet einpassen",
      close_sheet: "Ansicht schließen",
      meile_sg: "geogr. Meile",
      meile_pl: "geogr. Meilen",
      brueckner_ref: "Brückner 1870, S.",
      kind_place: "Ort",
      kind_river: "Gewässer",
      kind_pond: "Teich",
      kind_watershed: "Wasserscheide",
      kind_territory: "Landestheil",
      kind_justizamt: "Justizamt",
      kind_parochie: "Parochie",
      kind_geology: "Geognosie",
      kind_forest: "Forstrevier",
      kind_dialect: "Mundartgebiet",
      kind_transport: "Verkehrsweg 1870",
      kind_isogloss: "Sprachgrenze",
      kind_point: "Belegpunkt",
      fact_elevation: "Höhenlage",
      fact_pop_1867: "Einwohner 1867",
      fact_houses: "Häuser",
      fact_justizamt: "Justizamt",
      fact_parochie: "Parochie",
      fact_ephorie: "Ephorie",
      fact_first_mention: "Ersterwähnung",
      fact_toponym: "Ortsname",
      fact_settlement_form: "Ortsform",
      fact_geology: "Geognosie",
      fact_dialect: "Mundart",
      fact_forest: "Forstrevier",
      fact_forest_share: "Waldanteil",
      fact_landuse: "Landnutzung",
      fact_soil: "Boden",
      fact_flur: "Flurgröße",
      fact_crops: "Anbau & Güter",
      fact_livestock: "Viehbestand 1867",
      fact_ponds: "Teiche",
      fact_rivers: "Gewässer",
      fact_flora_fauna: "Flora & Fauna",
      fact_climate: "Klima",
      fact_mining: "Bergbau",
      fact_industry: "Gewerbe & Mühlen",
      fact_weavers: "Weberei",
      fact_mills: "Mühlen",
      fact_facilities: "Einrichtungen",
      fact_basin: "Flusssystem",
      fact_fall: "Gefälle",
      fact_length: "Länge",
      fact_floesse: "Flößerei",
      fact_perlmuschel: "Perlmuschel",
      fact_tributaries: "Zuflüsse",
      fact_riparian: "Anliegende Orte",
      fact_fish: "Fische & Fauna",
      fact_pond_cluster: "Teichgruppe",
      fact_area: "Fläche",
      fact_gemarkung: "Gemarkung",
      fact_fishery: "Teichwirtschaft",
      fact_villages: "Orte",
      fact_density: "Dichte",
      fact_growth: "Wachstum 1647–1867",
      fact_rock_types: "Gesteine",
      fact_minerals: "Bodenschätze",
      fact_fossils: "Versteinerungen",
      fact_tree_class: "Holzart",
      fact_basins: "Flussgebiete",
      fact_route: "Verlauf",
      fact_opened: "Eröffnet",
      fact_phenomenon: "Merkmal",
      chart_pop_title: "Bevölkerung 1647–1867",
      chart_livestock_title: "Viehbestand 1867",
      sec_highlights: "Schwerpunkte",
      sec_quotes: "Nach Brückner 1870",
      sec_events: "Ereignisse",
      sec_more_prefix: "Weitere Angaben & Belege aus Brückner",
      weavers_yes: "Belegt",
      weavers_village: "Weberdorf",
      horses: "Pferde",
      cattle: "Rinder",
      sheep: "Schafe",
      pigs: "Schweine",
      goats: "Ziegen",
      bees: "Bienenstöcke",
      unit_inh: "Einw.",
      unit_fuss: "preuß. Fuß",
      unit_morgen: "Morgen",
      unit_head: "Stück",
      fact_forest_area: "Kammerforst",
      domain_nature: "Natur",
      domain_landuse: "Landnutzung",
      domain_economy: "Wirtschaft",
      domain_society: "Gesellschaft",
      domain_history: "Geschichte",
      domain_other: "Landeskunde",
      ov_sec_territories: "Die drei Landestheile (1870)",
      ov_col_territory: "Landestheil",
      ov_col_elev: "Mittl. Höhe",
      ov_col_pop: "Einwohner 1867",
      ov_col_growth: "Wachstum 1647–1867",
      ov_col_forest: "Waldanteil",
      ov_col_slavic: "Slaw. Ortsnamen",
      ov_terr_gera_sub: "Unterland (mit Lichtenberg)",
      ov_terr_schleiz_sub: "Wisentaland (mit Pflege Reichenfels)",
      ov_terr_lobenstein_sub: "Oberland (Frankenwald)",
      ov_sec_profile: "Nord–Süd-Profil (86,7 km)",
      ov_profile_hint: "Über das Profil fahren, um den Punkt auf der Karte zu sehen",
      ov_strip_geo: "Geognosie",
      ov_strip_dialect: "Mundart",
      ov_sec_findings: "Drei Raumbefunde aus Brückner",
      ov_open_map: "Auf Karte öffnen",
      ov_colophon_source: "Quelle: Georg Brückner, Landes- und Volkskunde des Fürstenthums Reuß j. L., Theil 1–2 (Gera 1870). Digitalisierte Edition und offene Geodaten:",
      ov_edition_link: "Thuringia Digital Edition",
      ov_geojson_label: "GeoJSON-Ebenen:",
      data_pending: "Kartendaten werden geladen oder erstellt…",
      click_hint_zoom: "Auf der Karte anzeigen",
      toponym_slavic: "Slawisch",
      toponym_german_clearing: "Deutscher Rodungsname",
      toponym_german_old: "Deutscher Altname",
      toponym_german_other: "Deutsch",
      toponym_other: "Sonstig",
      landuse_fertile_arable_valley: "Fruchtbares Acker- & Obstthal",
      landuse_mixed_arable_meadow: "Acker- & Wiesenland",
      landuse_upland_pasture_flax: "Oberländisches Acker-, Wiesen- & Flachsland",
      landuse_forest_slate_upland: "Wald- & Schiefergebirgsflur",
      landuse_pond_meadow_plateau: "Teich- & Wiesenplateau",
      status_1870: "Stand 1870"
    },
    en: {
      page_title: "Reuss Younger Line 1870 — Historical Handatlas",
      skip_to_map: "Skip to map",
      home_aria: "Reset map extent",
      tab_land: "Territory",
      tab_natur: "Nature",
      tab_wald_wasser: "Forest & Water",
      tab_agrar: "Agriculture",
      tab_volk: "People",
      tab_kultur_geschichte: "Economy & History",
      tab_short_land: "Land",
      tab_short_natur: "Nature",
      tab_short_wald_wasser: "Waters",
      tab_short_agrar: "Agric.",
      tab_short_volk: "People",
      tab_short_kultur_geschichte: "History",
      search_btn: "Search",
      search_open: "Open search",
      search_close: "Close search",
      search_label: "Search places, rivers, ponds, forests, or parishes",
      search_placeholder: "Schleiz, Saale, Hausteich…",
      search_empty: "No matching entry",
      overview_btn: "Overview",
      overview_heading: "Overview: Principality of Reuss Younger Line 1870",
      overview_sub: "After Georg Brückner, Landes- und Volkskunde (Gera 1870)",
      overview_close: "Close overview",
      lang_switch: "Switch to German",
      theme_dark: "Switch to dark appearance",
      theme_light: "Switch to light appearance",
      legend_collapse: "Collapse legend",
      legend_expand: "Expand legend",
      zoom_in: "Zoom in",
      zoom_out: "Zoom out",
      zoom_fit: "Fit whole principality",
      close_sheet: "Close panel",
      meile_sg: "geogr. mile",
      meile_pl: "geogr. miles",
      brueckner_ref: "Brückner 1870, p.",
      kind_place: "Place",
      kind_river: "Watercourse",
      kind_pond: "Pond",
      kind_watershed: "Watershed",
      kind_territory: "Territory",
      kind_justizamt: "Judicial district",
      kind_parochie: "Parish",
      kind_geology: "Geology",
      kind_forest: "Forest district",
      kind_dialect: "Dialect zone",
      kind_transport: "1870 Route",
      kind_isogloss: "Dialect boundary",
      kind_point: "Record",
      fact_elevation: "Elevation",
      fact_pop_1867: "Population 1867",
      fact_houses: "Houses",
      fact_justizamt: "Judicial district",
      fact_parochie: "Parish",
      fact_ephorie: "Superintendency",
      fact_first_mention: "First recorded",
      fact_toponym: "Place-name layer",
      fact_settlement_form: "Settlement form",
      fact_geology: "Geology",
      fact_dialect: "Dialect",
      fact_forest: "Forest district",
      fact_forest_share: "Woodland share",
      fact_landuse: "Land use",
      fact_soil: "Soil",
      fact_flur: "Flur area",
      fact_crops: "Crops & estates",
      fact_livestock: "Livestock 1867",
      fact_ponds: "Ponds",
      fact_rivers: "Watercourses",
      fact_flora_fauna: "Flora & fauna",
      fact_climate: "Climate",
      fact_mining: "Mining",
      fact_industry: "Crafts & mills",
      fact_weavers: "Weaving",
      fact_mills: "Mills",
      fact_facilities: "Institutions",
      fact_basin: "River basin",
      fact_fall: "Vertical drop",
      fact_length: "Length",
      fact_floesse: "Timber floating",
      fact_perlmuschel: "Pearl mussel",
      fact_tributaries: "Tributaries",
      fact_riparian: "Riparian settlements",
      fact_fish: "Fish & wildlife",
      fact_pond_cluster: "Pond group",
      fact_area: "Area",
      fact_gemarkung: "Parish land",
      fact_fishery: "Pond fishery",
      fact_villages: "Settlements",
      fact_density: "Density",
      fact_growth: "Growth 1647–1867",
      fact_rock_types: "Rock types",
      fact_minerals: "Mineral resources",
      fact_fossils: "Fossils",
      fact_tree_class: "Timber species",
      fact_basins: "River basins",
      fact_route: "Route",
      fact_opened: "Opened",
      fact_phenomenon: "Feature",
      chart_pop_title: "Population 1647–1867",
      chart_livestock_title: "Livestock 1867",
      sec_highlights: "Key facts",
      sec_quotes: "From Brückner 1870",
      sec_events: "Chronology",
      sec_more_prefix: "Further records & passages from Brückner",
      weavers_yes: "Recorded",
      weavers_village: "Weaving village",
      horses: "Horses",
      cattle: "Cattle",
      sheep: "Sheep",
      pigs: "Pigs",
      goats: "Goats",
      bees: "Beehives",
      unit_inh: "inh.",
      unit_fuss: "Pruss. ft",
      unit_morgen: "Morgen",
      unit_head: "head",
      fact_forest_area: "Ducal forest",
      domain_nature: "Nature",
      domain_landuse: "Land use",
      domain_economy: "Economy",
      domain_society: "Society",
      domain_history: "History",
      domain_other: "Topography",
      ov_sec_territories: "The three territories (1870)",
      ov_col_territory: "Territory",
      ov_col_elev: "Mean elevation",
      ov_col_pop: "Population 1867",
      ov_col_growth: "Growth 1647–1867",
      ov_col_forest: "Woodland",
      ov_col_slavic: "Slavic names",
      ov_terr_gera_sub: "Lowland (incl. Lichtenberg)",
      ov_terr_schleiz_sub: "Wisenta plateau (incl. Pflege Reichenfels)",
      ov_terr_lobenstein_sub: "Highland (Franconian Forest)",
      ov_sec_profile: "North–South profile (86.7 km)",
      ov_profile_hint: "Move across the profile to track its position on the map",
      ov_strip_geo: "Geology",
      ov_strip_dialect: "Dialect",
      ov_sec_findings: "Three spatial findings from Brückner",
      ov_open_map: "Open on map",
      ov_colophon_source: "Source: Georg Brückner, Landes- und Volkskunde des Fürstenthums Reuß j. L., vols 1–2 (Gera 1870). Digital edition and open geodata:",
      ov_edition_link: "Thuringia Digital Edition",
      ov_geojson_label: "GeoJSON layers:",
      data_pending: "Atlas data is loading…",
      click_hint_zoom: "Show on map",
      toponym_slavic: "Slavic",
      toponym_german_clearing: "German clearing name",
      toponym_german_old: "Early German name",
      toponym_german_other: "German",
      toponym_other: "Other",
      landuse_fertile_arable_valley: "Fertile arable & orchard valley",
      landuse_mixed_arable_meadow: "Mixed arable & meadow",
      landuse_upland_pasture_flax: "Upland arable, meadow & flax",
      landuse_forest_slate_upland: "Forested slate upland",
      landuse_pond_meadow_plateau: "Pond & meadow plateau",
      status_1870: "1870 status"
    }
  };

  let currentLang = "de";

  function setLang(lang) {
    currentLang = lang === "en" ? "en" : "de";
    document.documentElement.lang = currentLang;
  }

  function getLang() {
    return currentLang;
  }

  function t(key) {
    const dict = STRINGS[currentLang] || STRINGS.de;
    return dict[key] !== undefined ? dict[key] : (STRINGS.de[key] || key);
  }

  function pick(obj, keyBase) {
    if (!obj) return "";
    const k = currentLang === "en" ? keyBase + "_en" : keyBase + "_de";
    const fb = currentLang === "en" ? keyBase + "_de" : keyBase + "_en";
    return obj[k] || obj[fb] || obj[keyBase] || "";
  }

  function fmtNum(val) {
    if (val === null || val === undefined || Number.isNaN(Number(val))) return "—";
    const locale = currentLang === "en" ? "en-GB" : "de-DE";
    return new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(Number(val));
  }

  function fmtDec(val, digits) {
    if (val === null || val === undefined || Number.isNaN(Number(val))) return "—";
    const locale = currentLang === "en" ? "en-GB" : "de-DE";
    const d = digits === undefined ? 1 : digits;
    return new Intl.NumberFormat(locale, { minimumFractionDigits: d, maximumFractionDigits: d }).format(Number(val));
  }

  function fmtPct(val, signed) {
    if (val === null || val === undefined || Number.isNaN(Number(val))) return "—";
    const n = Number(val);
    const sign = signed && n > 0 ? "+" : "";
    return sign + fmtDec(n, 0) + "\u00a0%";
  }

  function escHtml(str) {
    return String(str === null || str === undefined ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function domainLabel(domain) {
    const map = {
      nature: "domain_nature",
      landuse: "domain_landuse",
      economy: "domain_economy",
      society: "domain_society",
      history: "domain_history",
      other: "domain_other"
    };
    return t(map[domain] || "domain_other");
  }

  function toponymLabel(layer) {
    const map = {
      slavic: "toponym_slavic",
      german_clearing: "toponym_german_clearing",
      german_old: "toponym_german_old",
      german_other: "toponym_german_other"
    };
    return t(map[layer] || "toponym_other");
  }

  function landuseLabel(cls) {
    const k = "landuse_" + cls;
    return STRINGS[currentLang][k] ? t(k) : (cls || "—");
  }

  window.AtlasI18n = {
    THEMES,
    ERAS,
    setLang,
    getLang,
    t,
    pick,
    fmtNum,
    fmtDec,
    fmtPct,
    escHtml,
    domainLabel,
    toponymLabel,
    landuseLabel
  };
})();

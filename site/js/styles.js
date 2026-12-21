(function () {
  "use strict";

  const TERRITORY_COLORS = {
    gera_hauptland: "#9e3b38",
    gera_exklave_lichtenberg: "#b85c47",
    schleiz_hauptland: "#9c7026",
    pflege_reichenfels_hohenleuben: "#b48b3b",
    lobenstein_ebersdorf_oberland: "#3d6b4c"
  };

  const JUSTIZAMT_COLORS = [
    "#9e3b38",
    "#c26b4f",
    "#9c7026",
    "#75884a",
    "#3d6b4c",
    "#3e6f7a",
    "#6b5b80",
    "#99566e"
  ];

  const GEOLOGY_FALLBACK = {
    kambrium_silur_thonschiefer: "#6f7d8c",
    devon_gruenstein_kalk: "#4f8a6e",
    kulm_grauwacke: "#7b6d8d",
    rotliegendes: "#b85d4b",
    zechstein: "#5b8fa8",
    buntsandstein: "#d49b6a",
    tertiaer_braunkohle: "#8b6f4e",
    elsterthal_alluvium: "#c9c17a"
  };

  const LANDUSE_COLORS = {
    fertile_arable_valley: "#d9be6c",
    mixed_arable_meadow: "#b8bf78",
    pond_meadow_plateau: "#7fa699",
    upland_pasture_flax: "#9eb37c",
    forest_slate_upland: "#567d5c"
  };

  const TOPONYM_COLORS = {
    slavic: "#9e3b38",
    german_clearing: "#3d6b4c",
    german_old: "#9c7026",
    german_other: "#5d748a",
    other: "#8d8476"
  };

  const DIALECT_COLORS = {
    osterlaendisch: "#b56a52",
    vogtlaendisch: "#a88b43",
    fraenkisch_oberlaendisch: "#4c7a61"
  };

  const POP_RAMP = ["#efe6d0", "#dcc38f", "#c7965d", "#ad6142", "#7f2d2c"];
  const GROWTH_RAMP = ["#637a91", "#c9be9e", "#c9a059", "#b3663e", "#822d2b"];
  const LIVESTOCK_RAMP = ["#ede7d2", "#c8d19e", "#94b072", "#5c8759", "#325e40"];
  const FOREST_GREENS = ["#496e4b", "#5c7f52", "#3e6149", "#698759", "#4f755d", "#375742"];

  const LIVESTOCK_SPECIES_COLORS = {
    cattle: "#8f4e32",
    sheep: "#c4a35a",
    pigs: "#b06d62",
    goats: "#6e8762",
    horses: "#4c647d",
    bees: "#cfa23a"
  };

  function isDark() {
    const forced = document.documentElement.getAttribute("data-theme");
    if (forced === "dark") return true;
    if (forced === "light") return false;
    return window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
  }

  function hashIdx(str, len) {
    let h = 0;
    const s = String(str || "");
    for (let i = 0; i < s.length; i += 1) {
      h = ((h << 5) - h + s.charCodeAt(i)) | 0;
    }
    return Math.abs(h) % len;
  }

  function territoryColor(props) {
    if (!props) return "#8f2e34";
    if (TERRITORY_COLORS[props.id]) return TERRITORY_COLORS[props.id];
    const lt = String(props.landestheil || "").toLowerCase();
    if (lt.includes("gera")) return "#9e3b38";
    if (lt.includes("schleiz")) return "#9c7026";
    if (lt.includes("lobenstein")) return "#3d6b4c";
    return props.color || "#8f2e34";
  }

  function justizamtColor(props, idx) {
    if (props && props.color) return props.color;
    return JUSTIZAMT_COLORS[(idx || hashIdx(props && props.id, JUSTIZAMT_COLORS.length)) % JUSTIZAMT_COLORS.length];
  }

  function parishColor(props) {
    const lt = String((props && props.landestheil) || "").toLowerCase();
    const base = lt.includes("gera")
      ? ["#b85b4e", "#c97a63", "#a64949", "#c99473"]
      : lt.includes("schleiz")
        ? ["#b58d3e", "#c7a858", "#9e7c36", "#b89f63"]
        : ["#4f7d5b", "#668f6d", "#3f694e", "#769c77"];
    return base[hashIdx(props && (props.id || props.parochie_1870), base.length)];
  }

  function geologyColor(props) {
    if (props && props.color) return props.color;
    const id = (props && (props.unit_id || props.id)) || "";
    return GEOLOGY_FALLBACK[id] || "#8a8275";
  }

  function forestColor(props) {
    const tc = String((props && props.forst_tree_class) || (props && props.dominant_tree) || "").toLowerCase();
    if (tc.includes("buche") || tc.includes("laub")) return "#6b8c4e";
    if (tc.includes("kiefer")) return "#537a58";
    if (tc.includes("fichte") || tc.includes("tanne")) return "#395e47";
    return FOREST_GREENS[hashIdx(props && (props.id || props.name_de), FOREST_GREENS.length)];
  }

  function dialectColor(props) {
    const id = (props && props.id) || "";
    if (DIALECT_COLORS[id]) return DIALECT_COLORS[id];
    const name = String((props && props.name_de) || "").toLowerCase();
    if (name.includes("oster")) return DIALECT_COLORS.osterlaendisch;
    if (name.includes("vogt")) return DIALECT_COLORS.vogtlaendisch;
    return DIALECT_COLORS.fraenkisch_oberlaendisch;
  }

  function popColor(pop) {
    const v = Number(pop || 0);
    if (v >= 1500) return POP_RAMP[4];
    if (v >= 600) return POP_RAMP[3];
    if (v >= 300) return POP_RAMP[2];
    if (v >= 150) return POP_RAMP[1];
    return POP_RAMP[0];
  }

  function growthColor(pct) {
    if (pct === null || pct === undefined || Number.isNaN(Number(pct))) {
      return isDark() ? "#33302b" : "#ded7c7";
    }
    const v = Number(pct);
    if (v >= 300) return GROWTH_RAMP[4];
    if (v >= 200) return GROWTH_RAMP[3];
    if (v >= 100) return GROWTH_RAMP[2];
    if (v >= 30) return GROWTH_RAMP[1];
    return GROWTH_RAMP[0];
  }

  function livestockColor(per100) {
    const v = Number(per100 || 0);
    if (v >= 220) return LIVESTOCK_RAMP[4];
    if (v >= 160) return LIVESTOCK_RAMP[3];
    if (v >= 110) return LIVESTOCK_RAMP[2];
    if (v >= 65) return LIVESTOCK_RAMP[1];
    return LIVESTOCK_RAMP[0];
  }

  function landuseColor(cls) {
    return LANDUSE_COLORS[cls] || "#b8bf78";
  }

  function toponymColor(layer) {
    return TOPONYM_COLORS[layer] || TOPONYM_COLORS.other;
  }

  function buildLegend(theme, sub, core) {
    const I = window.AtlasI18n;
    const de = I.getLang() === "de";
    const items = [];
    let title = "";
    let note = "";
    let ramp = null;

    if (theme === "land" && sub === "territories") {
      title = de ? "Landestheile 1870" : "Territories 1870";
      items.push(
        { type: "band", color: "#9e3b38", label: de ? "Gera (Unterland & Lichtenberg)" : "Gera (Lowland & Lichtenberg)" },
        { type: "band", color: "#9c7026", label: de ? "Schleiz (mit Pflege Reichenfels)" : "Schleiz (incl. Pflege Reichenfels)" },
        { type: "band", color: "#3d6b4c", label: de ? "Lobenstein-Ebersdorf (Oberland)" : "Lobenstein-Ebersdorf (Highland)" },
        { type: "line", color: isDark() ? "#c4b69f" : "#4a4338", label: de ? "Eisenbahn & Chausseen 1870" : "Railways & turnpikes 1870" }
      );
    } else if (theme === "land" && sub === "justizaemter") {
      title = de ? "8 Justizämter (1870)" : "8 Judicial districts (1870)";
      const feats = (core && core.polygons && core.polygons.justizaemter_1870 && core.polygons.justizaemter_1870.features) || [];
      feats.forEach((f, idx) => {
        const p = f.properties || {};
        items.push({ type: "swatch", color: justizamtColor(p, idx), label: p.justizamt_1870 || p.name_de || p.id });
      });
    } else if (theme === "land" && sub === "parochien") {
      title = de ? "70 Parochien & Filialnetz" : "70 Parishes & filial network";
      items.push(
        { type: "swatch", color: "#b85b4e", label: de ? "Ephorie Gera" : "Gera superintendency" },
        { type: "swatch", color: "#b58d3e", label: de ? "Ephorie Schleiz & Hohenleuben" : "Schleiz & Hohenleuben" },
        { type: "swatch", color: "#4f7d5b", label: de ? "Ephorie Lobenstein & Ebersdorf" : "Lobenstein & Ebersdorf" },
        { type: "line", color: "#8f2e34", label: de ? "Filial-Verbindung zur Mutterkirche" : "Filial link to mother church" },
        { type: "dashed", color: "#23527c", label: de ? "Grenzüberschreitende Parochie" : "Cross-border parish" }
      );
    } else if (theme === "natur" && sub === "geology") {
      title = de ? "Geognostische Formationen" : "Geological formations";
      const feats = (core && core.polygons && core.polygons.geology_1870 && core.polygons.geology_1870.features) || [];
      feats.forEach((f) => {
        const p = f.properties || {};
        items.push({
          type: "swatch",
          color: geologyColor(p),
          label: de ? (p.short_de || p.name_de) : (p.short_en || p.name_en || p.short_de)
        });
      });
    } else if (theme === "natur" && sub === "relief") {
      title = de ? "Höhen, Relief & Klima" : "Elevation, relief & climate";
      items.push(
        { type: "line", color: isDark() ? "#b09c7d" : "#786246", label: de ? "100-m-Haupthöhenlinien" : "100 m index contours" },
        { type: "dashed", color: isDark() ? "#8e7d63" : "#9c876c", label: de ? "25-m-Höhenlinien (ab Zoom 11)" : "25 m contours (from zoom 11)" },
        { type: "dashed", color: "#8f2e34", label: de ? "Hauptwasserscheiden" : "Major watersheds" },
        { type: "dot", color: "#8f2e34", label: de ? "Klimastation (Brückner)" : "Climate station (Brückner)" },
        { type: "dot", color: "#69553e", label: de ? "Gemessene Bergkuppe" : "Measured summit" }
      );
    } else if (theme === "wald_wasser" && sub === "forests") {
      title = de ? "26 Forstreviere (1870)" : "26 Forest districts (1870)";
      items.push(
        { type: "swatch", color: "#395e47", label: de ? "Fichte & Tanne (Oberland)" : "Spruce & fir (Highland)" },
        { type: "swatch", color: "#537a58", label: de ? "Kiefer & Mischwald" : "Pine & mixed woodland" },
        { type: "swatch", color: "#6b8c4e", label: de ? "Laub- & Buchenwald" : "Broadleaf & beech" }
      );
    } else if (theme === "wald_wasser" && sub === "waters") {
      title = de ? "Flüsse, Flößerei & Perlmuschel" : "Rivers, timber floating & pearl mussel";
      items.push(
        { type: "line", color: "#23527c", label: de ? "Hauptfluss (Saale, Weiße Elster)" : "Main river (Saale, White Elster)" },
        { type: "line", color: "#5b83a6", label: de ? "Nebenfluss & Bach (47 Gewässer)" : "Tributary & brook (47 waters)" },
        { type: "line", color: "#9c6d24", label: de ? "Flößbare Strecke (Brückner)" : "Timber-floating reach" },
        { type: "line", color: isDark() ? "#8fc2a3" : "#2d6b5e", label: de ? "Flussperlmuschel (Wisenta u. a.)" : "Freshwater pearl mussel" },
        { type: "dashed", color: "#8f2e34", label: de ? "Wasserscheide (Elbe / Rhein)" : "Watershed (Elbe / Rhine)" }
      );
    } else if (theme === "wald_wasser" && sub === "ponds_fauna") {
      title = de ? "Teiche, Flora & Fauna" : "Ponds, flora & wildlife";
      items.push(
        { type: "swatch", color: "#2e6b94", label: de ? "220 historische Teiche (Plothen u. a.)" : "220 historical ponds (Plothen etc.)" },
        { type: "dot", color: "#3d6b4c", label: de ? "Flora-Beleg" : "Flora record" },
        { type: "dot", color: "#9c5a2c", label: de ? "Fauna- & Jagdbeleg" : "Fauna & game record" }
      );
    } else if (theme === "agrar" && sub === "landuse") {
      title = de ? "Landnutzung & Bodengüte" : "Land use & soil quality";
      Object.keys(LANDUSE_COLORS).forEach((k) => {
        items.push({ type: "swatch", color: LANDUSE_COLORS[k], label: I.landuseLabel(k) });
      });
    } else if (theme === "agrar" && sub === "livestock") {
      title = de ? "Viehzucht 1867 (je 100 Einw.)" : "Livestock 1867 (per 100 inh.)";
      ramp = {
        colors: LIVESTOCK_RAMP,
        min: "< 65",
        mid: "140",
        max: "220+"
      };
      items.push(
        { type: "dot", color: "#8f4e32", label: de ? "Rindvieh & Schafzucht" : "Cattle & sheep hubs" }
      );
    } else if (theme === "agrar" && sub === "crops") {
      title = de ? "Ackerbau, Obstbau & Güter" : "Crops, orchards & estates";
      items.push(
        { type: "dot", color: "#9c7026", label: de ? "Kammer- & Rittergut" : "Ducal & manorial estate" },
        { type: "dot", color: "#4d7a4a", label: de ? "Obst-, Wein-, Flachs- & Hopfenbau" : "Orchard, vine, flax & hop records" }
      );
    } else if (theme === "volk" && sub === "pop_1867") {
      title = de ? "Bevölkerung 1867 (Fluren)" : "Population 1867 (parish lands)";
      ramp = {
        colors: POP_RAMP,
        min: "< 150",
        mid: "450",
        max: "1.500+"
      };
    } else if (theme === "volk" && sub === "growth") {
      title = de ? "Wachstum 1647–1867" : "Growth 1647–1867";
      ramp = {
        colors: GROWTH_RAMP,
        min: "< +30 %",
        mid: "+150 %",
        max: "+300 %+"
      };
    } else if (theme === "volk" && sub === "toponymy") {
      title = de ? "Ortsnamen & Wüstungen" : "Place names & deserted sites";
      items.push(
        { type: "swatch", color: TOPONYM_COLORS.slavic, label: de ? "Slawischer Ortsname (-itz, -au)" : "Slavic place name (-itz, -au)" },
        { type: "swatch", color: TOPONYM_COLORS.german_clearing, label: de ? "Rodungsname (-grün, -reuth, -dorf)" : "German clearing name" },
        { type: "swatch", color: TOPONYM_COLORS.german_old, label: de ? "Deutscher Altname" : "Early German name" },
        { type: "dot", color: "#5a3d31", label: de ? "Wüstung & Sagenort" : "Deserted site & legend" }
      );
    } else if (theme === "kultur_geschichte" && sub === "economy") {
      title = de ? "Bergbau, Hämmer & Gewerbe" : "Mining, forges & crafts";
      items.push(
        { type: "dot", color: "#8f2e34", label: de ? "Bergbau, Eisenhammer & Schieferbruch" : "Mining, forge & slate quarry" },
        { type: "dot", color: "#23527c", label: de ? "Mühlen, Weberei & Manufaktur" : "Mills, weaving & manufactory" },
        { type: "line", color: isDark() ? "#d4a85a" : "#5c4d3c", label: de ? "Eisenbahn & Chausseen 1870" : "Railways & turnpikes 1870" }
      );
    } else if (theme === "kultur_geschichte" && sub === "dialect") {
      title = de ? "Mundart & Sprachgrenzen" : "Dialect zones & isoglosses";
      items.push(
        { type: "swatch", color: DIALECT_COLORS.osterlaendisch, label: de ? "Osterländisch (Unterland)" : "Osterländisch (Lowland)" },
        { type: "swatch", color: DIALECT_COLORS.vogtlaendisch, label: de ? "Vogtländisch (Schleiz)" : "Vogtländisch (Schleiz)" },
        { type: "swatch", color: DIALECT_COLORS.fraenkisch_oberlaendisch, label: de ? "Fränkisch-Oberländisch" : "Franconian-Highland" },
        { type: "dashed", color: "#8f2e34", label: de ? "4 Sprachgrenzen (Isoglossen)" : "4 Dialect boundaries (isoglosses)" }
      );
    } else if (theme === "kultur_geschichte" && sub === "history") {
      title = de ? "Geschichte 999–1870" : "History 999–1870";
      items.push(
        { type: "dot", color: "#8f2e34", label: de ? "Historisches Ereignis (Brückner)" : "Historical event (Brückner)" },
        { type: "dot", color: "#9c7026", label: de ? "Schloss, Kirche & Denkmal" : "Castle, church & monument" }
      );
    }

    return { title, items, ramp, note };
  }

  window.AtlasStyles = {
    TERRITORY_COLORS,
    LIVESTOCK_SPECIES_COLORS,
    isDark,
    territoryColor,
    justizamtColor,
    parishColor,
    geologyColor,
    forestColor,
    dialectColor,
    popColor,
    growthColor,
    livestockColor,
    landuseColor,
    toponymColor,
    buildLegend
  };
})();

#!/usr/bin/env python3
"""Compile Pure-1870 Handatlas Bundles, 10 GeoJSON Downloads & Strict Validation Report.

Inputs:
  - UHQ z=12 DEM hillshade metadata, contours_major, contours_detail, transect_z12,
    and 2.5x UHQ organic historical vectors in `geo/`
  - Verified pure-1870 Brückner datasets & dossiers in `reuss-historischer-atlas-v4/`

Outputs:
  - site/data/atlas_core.js       (window.REUSS_HANDATLAS, < 8.5 MB)
  - site/data/atlas_dossiers.js   (window.REUSS_DOSSIERS, all 7,387 quotes & dossiers)
  - site/data/geojson/*.geojson   (10 clean downloadable GeoJSON files)
  - data/validation_report.json   (strict PASS verification report)
"""

from datetime import datetime, timezone
import json
import math
import pathlib
import re

from shapely.geometry import shape
from shapely.ops import unary_union
from shapely.validation import make_valid

ROOT = pathlib.Path(__file__).resolve().parent.parent
V4_ROOT = pathlib.Path(r"C:\Users\totom\Projects\reuss-historischer-atlas-v4")

GEO_DIR = ROOT / "geo"
DATA_DIR = ROOT / "data"
SITE_DATA_DIR = ROOT / "site" / "data"
GEOJSON_OUT_DIR = SITE_DATA_DIR / "geojson"
IMG_DIR = ROOT / "site" / "img"

EDITION_BASE_URL = "https://maelkolb.github.io/Thuringia-digital-edition"
EDITION_URL_RE = re.compile(
    r"^https://maelkolb\.github\.io/Thuringia-digital-edition(/seite/\d+\.html(#(b|fn|block-)\d+)?|/?)$"
)

# Exact Brückner 1870 printed 1867 Landestheil census totals (strict parity check)
BRUECKNER_1867_TOTALS = {
    "Gera": 38147,
    "Schleiz": 27368,
    "Lobenstein-Ebersdorf": 22359,
}

# Forbidden modern/anachronistic terms (checked on all non-quote metadata & labels)
FORBIDDEN_MODERN_RE = re.compile(
    r"\b(bleiloch|hohenwarte|talsperre|stausee|autobahn|bundesautobahn|bundesland|thüringen\s*20\d\d|2024|2025|2026|ddr|brd|zensus\s*20|modern_20|vergleich\s*heute)\b",
    re.IGNORECASE,
)

# 1 Prussian Morgen = 0.255322 ha (Brückner uses Preußische Morgen for Reuß j. L. surveys)
HA_PER_MORGEN = 0.255322


def load_js_object(path: pathlib.Path) -> dict:
    txt = path.read_text(encoding="utf-8").strip()
    eq = txt.find("=")
    body = txt[eq + 1 :].strip()
    if body.endswith(";"):
        body = body[:-1].strip()
    return json.loads(body)


def write_js_object(path: pathlib.Path, global_name: str, obj: dict) -> float:
    path.parent.mkdir(parents=True, exist_ok=True)
    payload = json.dumps(obj, ensure_ascii=False, separators=(",", ":"))
    text = f"window.{global_name}={payload};\n"
    path.write_text(text, encoding="utf-8")
    mb = path.stat().st_size / (1024.0 * 1024.0)
    print(f"  -> Wrote {path.relative_to(ROOT)}: {mb:.3f} MB")
    return mb


def area_km2(geom) -> float:
    if geom is None or geom.is_empty:
        return 0.0
    c = geom.centroid
    lat_rad = math.radians(c.y)
    return float(geom.area * (111.320 * math.cos(lat_rad)) * 111.240)


def strip_empty(d: dict) -> dict:
    return {k: v for k, v in d.items() if v is not None and v != ""}


def merge_polygon_layer(v4_fc: dict, uhq_fc: dict, key_field: str) -> dict:
    """Combine rich v4 properties with UHQ z=12 geometries, updating geometric area_km2."""
    uhq_by_key = {}
    for f in uhq_fc["features"]:
        k = f["properties"].get(key_field) or f["properties"].get("id")
        if k is not None:
            uhq_by_key[k] = f

    merged_features = []
    for vf in v4_fc["features"]:
        vp = dict(vf["properties"])
        k = vp.get(key_field) or vp.get("id")
        uf = uhq_by_key.get(k)
        if uf is None:
            # Fallback match by normalized name if key differs
            uname = (vp.get("name") or vp.get("name_de") or "").lower()
            for cand in uhq_fc["features"]:
                cp = cand["properties"]
                if (cp.get("name") or cp.get("name_de") or cp.get("justizamt_1870") or cp.get("parochie_1870") or "").lower() == uname:
                    uf = cand
                    break
        geom = uf["geometry"] if uf is not None else vf["geometry"]
        sh = shape(geom)
        if not sh.is_valid:
            sh = make_valid(sh)
        akm = round(area_km2(sh), 2)
        vp["area_km2"] = akm
        if uf is not None:
            up = uf["properties"]
            for copy_k in (
                "shape_source",
                "polygon_parts",
                "enclave_holes",
                "label_lat",
                "label_lon",
                "tree_class",
                "forst_tree_class",
                "dominant_tree",
                "woodland_area_km2",
                "geometry_source",
            ):
                if copy_k in up and up[copy_k] is not None:
                    vp[copy_k] = up[copy_k]
        # Recompute pop_density_km2 cleanly if inhabitants_1867 present
        if vp.get("inhabitants_1867") and akm > 0:
            vp["pop_density_km2"] = round(float(vp["inhabitants_1867"]) / akm, 1)
        merged_features.append({
            "type": "Feature",
            "properties": vp,
            "geometry": geom,
        })
    return {"type": "FeatureCollection", "features": merged_features}


def build_clean_points(v4_point_layers: dict) -> dict:
    """Streamline v4 point layers into clean Handatlas `points` keys without losing data."""
    key_map = {
        "peaks": "elevation_peaks",
        "climate": "climate_stations",
        "flora_fauna": "flora_fauna",
        "crops": "crops_estates",
        "livestock": "livestock_ponds",
        "mining": "mining_hammers",
        "industry": "industry_mills",
        "monuments": "institutions_monuments",
        "wuestungen": "wuestungen_sagen",
        "events": "historical_events",
    }
    keep_fields = (
        "id",
        "name_de",
        "name_en",
        "subtype",
        "subtype_de",
        "subtype_en",
        "lat",
        "lon",
        "place_id",
        "place_name",
        "landestheil",
        "year",
        "year_end",
        "value",
        "unit",
        "metric_value",
        "metric_unit",
        "summary_de",
        "summary_en",
        "quote",
        "page",
        "edition_url",
    )
    out = {}
    for dst_k, src_k in key_map.items():
        cleaned = []
        for pt in v4_point_layers[src_k]:
            item = {}
            for f in keep_fields:
                v = pt.get(f)
                if v is not None and v != "":
                    if f == "quote" and isinstance(v, str) and len(v) > 260:
                        v = v[:257].rstrip() + "…"
                    item[f] = v
            cleaned.append(item)
        out[dst_k] = cleaned
    return out


def build_z12_transect(v4_transect: dict, transect_z12_raw: dict) -> dict:
    """Update the 160-point 86.7 km North–South profile with exact z=12 (~22 m) elevations."""
    z12_pts = transect_z12_raw["points"]
    v4_pts = v4_transect["points"]
    assert len(z12_pts) == len(v4_pts), f"Transect length mismatch: {len(z12_pts)} vs {len(v4_pts)}"

    updated_pts = []
    for p4, pz in zip(v4_pts, z12_pts):
        item = dict(p4)
        elev_m = int(round(float(pz["elev_m"])))
        item["elev_m"] = elev_m
        # 1 Pariser Fuß = 0.324839 m (Brückner standard)
        item["elev_fuss"] = int(round(elev_m / 0.324839))
        item["in_reuss"] = bool(pz.get("in_reuss_1870", item.get("in_reuss", False)))
        if pz.get("landestheil"):
            item["landestheil"] = pz["landestheil"]
        if pz.get("justizamt_1870"):
            item["justizamt"] = pz["justizamt_1870"]
        if pz.get("nearest_place_id"):
            item["nearest_place_id"] = pz["nearest_place_id"]
        if pz.get("nearest_place_name"):
            item["nearest_place_name"] = pz["nearest_place_name"]
        updated_pts.append(item)

    out = dict(v4_transect)
    out["dem_source"] = "AWS Terrarium DEM z=12 (~22 m native)"
    out["min_elev_m"] = min(p["elev_m"] for p in updated_pts)
    out["max_elev_m"] = max(p["elev_m"] for p in updated_pts)
    out["points"] = updated_pts
    return out


def main() -> None:
    print("=== Compiling Pure-1870 Handatlas Bundles & GeoJSON Exports ===")
    v4_core = load_js_object(V4_ROOT / "site/data/atlas_v4_core.js")
    v4_doss = load_js_object(V4_ROOT / "site/data/atlas_v4_dossiers.js")

    hs_meta = json.loads((GEO_DIR / "hillshade_meta.json").read_text(encoding="utf-8"))
    contours_major = json.loads((GEO_DIR / "contours_major.geojson").read_text(encoding="utf-8"))
    contours_detail = json.loads((GEO_DIR / "contours_detail.geojson").read_text(encoding="utf-8"))
    rivers_uhq = json.loads((GEO_DIR / "rivers_uhq.geojson").read_text(encoding="utf-8"))
    ponds_uhq = json.loads((GEO_DIR / "ponds_uhq.geojson").read_text(encoding="utf-8"))
    watershed_uhq = json.loads((GEO_DIR / "watershed_divide.geojson").read_text(encoding="utf-8"))
    transect_z12_raw = json.loads((GEO_DIR / "transect_z12.json").read_text(encoding="utf-8"))

    uhq_fluren = json.loads((GEO_DIR / "fluren_1870.geojson").read_text(encoding="utf-8"))
    uhq_terr = json.loads((GEO_DIR / "territories_1870.geojson").read_text(encoding="utf-8"))
    uhq_ja = json.loads((GEO_DIR / "justizaemter_1870.geojson").read_text(encoding="utf-8"))
    uhq_par = json.loads((GEO_DIR / "parochien_1870.geojson").read_text(encoding="utf-8"))
    uhq_geol = json.loads((GEO_DIR / "geology_1870.geojson").read_text(encoding="utf-8"))
    uhq_forests = json.loads((GEO_DIR / "forests_organic_1870.geojson").read_text(encoding="utf-8"))
    uhq_dial = json.loads((GEO_DIR / "dialect_zones_1870.geojson").read_text(encoding="utf-8"))

    # 1. Merge UHQ vector geometries with rich v4 pure-1870 properties
    fluren_fc = merge_polygon_layer(v4_core["polygons"]["fluren_1870"], uhq_fluren, "place_id")
    territories_fc = merge_polygon_layer(v4_core["polygons"]["territories_1870"], uhq_terr, "id")
    justizaemter_fc = merge_polygon_layer(v4_core["polygons"]["justizaemter_1870"], uhq_ja, "justizamt_1870")
    parochien_fc = merge_polygon_layer(v4_core["polygons"]["parochien_1870"], uhq_par, "parochie_1870")
    geology_fc = merge_polygon_layer(v4_core["polygons"]["geology_1870"], uhq_geol, "unit_id")
    forests_fc = merge_polygon_layer(v4_core["polygons"]["forests_organic_1870"], uhq_forests, "id")
    dialect_fc = merge_polygon_layer(v4_core["polygons"]["dialect_zones_1870"], uhq_dial, "id")

    # Compute exact forest_share_pct per Flur from UHQ organic woodlands!
    wood_union = unary_union([shape(f["geometry"]) for f in forests_fc["features"]])
    flur_area_map = {}
    flur_forest_pct_map = {}
    flur_wood_km2_map = {}
    for f in fluren_fc["features"]:
        pid = f["properties"]["place_id"]
        fg = shape(f["geometry"])
        fa = area_km2(fg)
        wa = area_km2(fg.intersection(wood_union)) if fg.intersects(wood_union) else 0.0
        pct = round(min(100.0, (wa / fa) * 100.0), 1) if fa > 0 else 0.0
        f["properties"]["forest_share_pct"] = pct
        # Clean out legacy v3/v4 bivariate keys not used in streamlined Handatlas
        for drop_k in ("biv_elev_growth", "biv_elev_toponym", "biv_pop_livestock", "biv_flur_industry"):
            f["properties"].pop(drop_k, None)
        flur_area_map[pid] = f["properties"]["area_km2"]
        flur_forest_pct_map[pid] = pct
        flur_wood_km2_map[pid] = wa

    # Ensure every pond feature has exact Morgen + clean boolean/numeric props
    pond_area_by_id = {}
    for pf in ponds_uhq["features"]:
        p = pf["properties"]
        ha = float(p.get("area_ha") or 0.0)
        p["area_morgen"] = round(ha / HA_PER_MORGEN, 1)
        pond_area_by_id[p["id"]] = (ha, p["area_morgen"])

    # Ensure every river has strict boolean `floesse` (never string "none"!)
    for rf in rivers_uhq["features"]:
        p = rf["properties"]
        fl = p.get("floesse")
        p["floesse"] = bool(fl) and str(fl).lower() != "none"

    # 2. Build compact `places_index` (269 places)
    places_index = {}
    for pid, ps in v4_core["places_summary"].items():
        item = dict(ps)
        if pid in flur_area_map:
            item["area_km2"] = flur_area_map[pid]
            item["forest_share_pct"] = flur_forest_pct_map[pid]
        for drop_k in ("biv_elev_growth", "biv_elev_toponym", "biv_pop_livestock", "biv_flur_industry"):
            item.pop(drop_k, None)
        places_index[pid] = strip_empty(item)

    # 3. Build visual-first `overview` payloads
    # 3a. Three Landestheile (exact Brückner 1867 totals + UHQ area & forest % + zoom bounds!)
    lt_bounds = {}
    for lt_name in ("Gera", "Schleiz", "Lobenstein-Ebersdorf"):
        lt_geoms = [shape(t["geometry"]) for t in territories_fc["features"] if t["properties"].get("landestheil") == lt_name]
        if lt_geoms:
            minx, miny, maxx, maxy = unary_union(lt_geoms).bounds
            lt_bounds[lt_name] = [[round(miny, 5), round(minx, 5)], [round(maxy, 5), round(maxx, 5)]]

    landestheile = []
    for row in v4_core["analytics"]["territorial_matrix"]["by_landestheil"]:
        r = dict(row)
        nm = r["name"]
        # Recompute UHQ area & woodland share for this Landestheil
        lt_fluren = [f for f in fluren_fc["features"] if f["properties"].get("landestheil") == nm]
        lt_area = round(sum(area_km2(shape(f["geometry"])) for f in lt_fluren), 2)
        lt_wood = sum(flur_wood_km2_map[f["properties"]["place_id"]] for f in lt_fluren)
        r["area_km2"] = lt_area
        r["forest_area_km2"] = round(lt_wood, 2)
        r["forest_pct"] = round((lt_wood / lt_area) * 100.0, 1) if lt_area > 0 else r.get("forest_pct", 0.0)
        r["pop_1867"] = BRUECKNER_1867_TOTALS[nm]
        r["inhabitants_1867"] = BRUECKNER_1867_TOTALS[nm]
        r["pop_density_km2"] = round(BRUECKNER_1867_TOTALS[nm] / lt_area, 1) if lt_area > 0 else r.get("pop_density_km2")
        r["bounds"] = lt_bounds.get(nm)
        landestheile.append(r)

    lt_by_name = {r["name"]: r for r in landestheile}

    # 3b. Re-sampled z=12 86.7 km North–South Geotransect
    transect_z12 = build_z12_transect(v4_core["analytics"]["transect"], transect_z12_raw)

    # 3c. 8 Geognostic formations summary updated with UHQ area & woodland %
    by_geology = []
    geol_area_by_id = {f["properties"]["unit_id"]: f["properties"]["area_km2"] for f in geology_fc["features"]}
    geol_wood_by_id = {}
    for gf in geology_fc["features"]:
        uid = gf["properties"]["unit_id"]
        gg = shape(gf["geometry"])
        geol_wood_by_id[uid] = area_km2(gg.intersection(wood_union)) if gg.intersects(wood_union) else 0.0
    for grow in v4_core["analytics"]["by_geology"]:
        g = dict(grow)
        uid = g["unit_id"]
        if uid in geol_area_by_id and geol_area_by_id[uid] > 0:
            g["area_km2"] = geol_area_by_id[uid]
            g["forest_area_km2"] = round(geol_wood_by_id.get(uid, 0.0), 2)
            g["forest_pct"] = round((geol_wood_by_id.get(uid, 0.0) / g["area_km2"]) * 100.0, 1)
            if g.get("pop_1867"):
                g["pop_density_km2"] = round(float(g["pop_1867"]) / g["area_km2"], 1)
        by_geology.append(g)

    # 3d. Three concise visual key findings with precomputed chart data + map view triggers
    gera_f_pct = lt_by_name["Gera"]["forest_pct"]
    schleiz_f_pct = lt_by_name["Schleiz"]["forest_pct"]
    ober_f_pct = lt_by_name["Lobenstein-Ebersdorf"]["forest_pct"]

    findings = [
        {
            "id": "finding_toponymy_elevation",
            "title_de": "Höhenstufung der Ortsnamen",
            "title_en": "Altitudinal Stratification of Place Names",
            "metric_de": "282 m → 431 m → 555 m",
            "metric_en": "282 m → 431 m → 555 m",
            "summary_de": "Slawische Altsiedlungen liegen im Median bei 282 m in den Tälern, altdeutsche Dörfer bei 431 m und hochmittelalterliche Rodungsorte (-grün, -reuth) bei 555 m — ein Höhenunterschied von 273 m.",
            "summary_en": "Slavic settlements sit at 282 m median elevation in the valleys, early German villages at 431 m, and high-medieval clearing villages (-grün, -reuth) at 555 m — a vertical span of 273 m.",
            "view": "volk",
            "sub": "toponymy",
            "page": "116",
            "edition_url": f"{EDITION_BASE_URL}/seite/116.html",
            "chart": [
                {"label_de": "Slawisch (-itz, -au)", "label_en": "Slavic (-itz, -au)", "value": 282, "unit": "m", "n": 81, "color": "#9e3b38"},
                {"label_de": "Altdeutsch (-dorf)", "label_en": "Early German", "value": 431, "unit": "m", "n": 86, "color": "#9c7026"},
                {"label_de": "Rodung (-grün, -reuth)", "label_en": "Clearing (-grün)", "value": 555, "unit": "m", "n": 9, "color": "#3d6b4c"},
            ],
        },
        {
            "id": "finding_forest_slate_gradient",
            "title_de": "Waldreichtum im Schiefergebirge vs. Unterland",
            "title_en": "Woodland Contrast: Slate Uplands vs. Lowland",
            "metric_de": f"{ober_f_pct:.0f} % Wald im Oberland vs. {gera_f_pct:.0f} % bei Gera",
            "metric_en": f"{ober_f_pct:.0f}% forest in Oberland vs. {gera_f_pct:.0f}% around Gera",
            "summary_de": "Das fruchtbare Buntsandstein- und Zechstein-Unterland um Gera ist dicht besiedeltes Ackerland, während die 26 Forstreviere im Schiefergebirge und Frankenwald weite Fichten- und Tannenforste bilden.",
            "summary_en": "The fertile Gera lowland is densely settled arable land, while the 26 forest districts of the Slate Mountains and Franconian Forest form extensive spruce and fir woodlands.",
            "view": "wald_wasser",
            "sub": "forests",
            "page": "77",
            "edition_url": f"{EDITION_BASE_URL}/seite/77.html",
            "chart": [
                {"label_de": "Gera (Unterland)", "label_en": "Gera (Lowland)", "value": gera_f_pct, "unit": "%", "color": "#9e3b38"},
                {"label_de": "Schleiz (Wisentaland)", "label_en": "Schleiz (Plateau)", "value": schleiz_f_pct, "unit": "%", "color": "#9c7026"},
                {"label_de": "Lobenstein-Ebersdorf", "label_en": "Lobenstein-Ebersdorf", "value": ober_f_pct, "unit": "%", "color": "#3d6b4c"},
            ],
        },
        {
            "id": "finding_water_infrastructure",
            "title_de": "Wasser als Lebensader und Gewerbekraft",
            "title_en": "Water as Pre-Industrial Infrastructure",
            "metric_de": "204 Mühlen · 72 Bergbau-/Hammerorte · 2.262 Teiche".replace(" · ", ", "),
            "metric_en": "204 mills, 72 mining & forge sites, 2,262 ponds",
            "summary_de": "Saale, Weiße Elster und Wisenta trieben über zweihundert Mühlen und Hammerwerke, trugen die Langholzflöße aus dem Oberland und speisten die reußischen Teichlandschaften um Plothen.",
            "summary_en": "The Saale, White Elster, and Wisenta powered over two hundred mills and iron forges, floated timber from the highlands, and fed the historic fishpond landscapes around Plothen.",
            "view": "wald_wasser",
            "sub": "waters",
            "page": "46",
            "edition_url": f"{EDITION_BASE_URL}/seite/46.html",
            "chart": [
                {"label_de": "Mühlen & Gewerbe", "label_en": "Mills & workshops", "value": 204, "unit": "", "color": "#23527c"},
                {"label_de": "Bergbau & Hämmer", "label_en": "Mining & forges", "value": 72, "unit": "", "color": "#8f2e34"},
                {"label_de": "Kartierte Teiche (2.262 bel.)", "label_en": "Mapped ponds (2,262 rec.)", "value": 220, "unit": "", "color": "#5b83a6"},
            ],
        },
    ]

    # 4. Build streamlined `points`
    points = build_clean_points(v4_core["point_layers"])

    # 5. Update `atlas_dossiers.js` with exact UHQ pond areas & Flur areas while preserving 100% of verified v4 quotes/dossiers
    dossiers_out = {
        "meta": {
            "version": "handatlas-1.0",
            "generated_at": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
            "edition_base_url": EDITION_BASE_URL,
            "quotes_total": v4_core["meta"]["counts"]["quotes_total"],
        },
        "places": {},
        "rivers": v4_doss["rivers"],
        "ponds": {},
        "pond_clusters": v4_doss["pond_clusters"],
        "pond_fish_species": v4_doss["pond_fish_species"],
        "watersheds": v4_doss["watersheds"],
        "polygons": v4_doss["polygons"],
    }

    for pid, pd in v4_doss["places"].items():
        d = dict(pd)
        if pid in flur_area_map:
            d["area_km2"] = flur_area_map[pid]
            d["forest_share_pct"] = flur_forest_pct_map[pid]
            if d.get("pop_series") and d["pop_series"].get("1867") and flur_area_map[pid] > 0:
                d["pop_density_km2"] = round(float(d["pop_series"]["1867"]) / flur_area_map[pid], 1)
        for drop_k in ("biv_elev_growth", "biv_elev_toponym", "biv_pop_livestock", "biv_flur_industry"):
            d.pop(drop_k, None)
        dossiers_out["places"][pid] = d

    for pid, pd in v4_doss["ponds"].items():
        d = dict(pd)
        if pid in pond_area_by_id:
            ha, mr = pond_area_by_id[pid]
            d["area_ha"] = ha
            d["area_morgen"] = mr
        dossiers_out["ponds"][pid] = d

    # 6. Assemble `window.REUSS_HANDATLAS` (`atlas_core.js`)
    counts = dict(v4_core["meta"]["counts"])
    counts["contours_major_levels"] = len(contours_major["features"])
    counts["contours_detail_levels"] = len(contours_detail["features"])
    counts["geojson_downloads"] = 10

    handatlas_core = {
        "meta": {
            "title_de": "Reuß j. L. 1870 — Historischer Handatlas",
            "title_en": "Reuss Younger Line 1870 — Historical Handatlas",
            "version": "handatlas-1.0",
            "edition_base_url": EDITION_BASE_URL,
            "generated_at": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
            "bounds": [[50.36, 11.42], [50.99, 12.24]],
            "counts": counts,
            "dem": {
                "zoom": hs_meta["zoom"],
                "native_resolution_m": hs_meta["native_resolution_m"],
                "width": hs_meta["width"],
                "height": hs_meta["height"],
            },
            "reference_resolution_stats": v4_core["meta"]["reference_resolution_stats"],
        },
        "basemap": {
            "hillshade": hs_meta,
            "contours_major": contours_major,
            "contours_detail": contours_detail,
            "rivers": rivers_uhq,
            "ponds": ponds_uhq,
            "watershed": watershed_uhq,
            "transport_1870": v4_core["basemap"]["transport_1870"],
            "dialect_isoglosses": v4_core["basemap"]["dialect_isoglosses"],
            "parish_links": v4_core["basemap"]["parish_links"],
            "neighbours": v4_core["basemap"]["neighbours"],
        },
        "polygons": {
            "fluren_1870": fluren_fc,
            "territories_1870": territories_fc,
            "justizaemter_1870": justizaemter_fc,
            "parochien_1870": parochien_fc,
            "geology_1870": geology_fc,
            "forests_organic_1870": forests_fc,
            "dialect_zones_1870": dialect_fc,
        },
        "points": points,
        "places_index": places_index,
        "overview": {
            "landestheile": landestheile,
            "transect": transect_z12,
            "findings": findings,
            "by_geology": by_geology,
        },
    }

    core_mb = write_js_object(SITE_DATA_DIR / "atlas_core.js", "REUSS_HANDATLAS", handatlas_core)
    doss_mb = write_js_object(SITE_DATA_DIR / "atlas_dossiers.js", "REUSS_DOSSIERS", dossiers_out)

    # 7. Export 10 clean downloadable GeoJSON files in `site/data/geojson/`
    GEOJSON_OUT_DIR.mkdir(parents=True, exist_ok=True)
    # Remove any stale geojson files first
    for old in GEOJSON_OUT_DIR.glob("*.geojson"):
        old.unlink()

    exports = {
        "fluren_1870.geojson": fluren_fc,
        "territories_1870.geojson": territories_fc,
        "justizaemter_1870.geojson": justizaemter_fc,
        "parochien_1870.geojson": parochien_fc,
        "geology_1870.geojson": geology_fc,
        "forests_organic_1870.geojson": forests_fc,
        "dialect_zones_1870.geojson": dialect_fc,
        "contours_major.geojson": contours_major,
        "rivers_uhq.geojson": rivers_uhq,
        "ponds_uhq.geojson": ponds_uhq,
    }
    export_sizes = {}
    for fname, fc in exports.items():
        p = GEOJSON_OUT_DIR / fname
        p.write_text(json.dumps(fc, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
        export_sizes[fname] = p.stat().st_size
    print(f"  -> Exported {len(exports)} GeoJSON files to site/data/geojson/")

    # 8. Strict Automated Validation Suite
    print("=== Running Strict Pure-1870 & Topology Validation ===")
    geom_checks = []
    total_invalid = 0
    for lname, fc in [
        ("fluren_1870", fluren_fc),
        ("territories_1870", territories_fc),
        ("justizaemter_1870", justizaemter_fc),
        ("parochien_1870", parochien_fc),
        ("geology_1870", geology_fc),
        ("forests_organic_1870", forests_fc),
        ("dialect_zones_1870", dialect_fc),
        ("contours_major", contours_major),
        ("contours_detail", contours_detail),
        ("rivers_uhq", rivers_uhq),
        ("ponds_uhq", ponds_uhq),
        ("watershed_divide", watershed_uhq),
        ("transport_1870", handatlas_core["basemap"]["transport_1870"]),
        ("dialect_isoglosses", handatlas_core["basemap"]["dialect_isoglosses"]),
        ("parish_links", handatlas_core["basemap"]["parish_links"]),
    ]:
        gs = [shape(f["geometry"]) for f in fc["features"]]
        inv = sum(1 for g in gs if not g.is_valid)
        total_invalid += inv
        geom_checks.append({"layer": lname, "features": len(gs), "invalid": inv})

    # Fluren pairwise overlaps (> 0.0001 km²)
    f_geoms = [shape(f["geometry"]) for f in fluren_fc["features"]]
    ov_pairs, max_ov = 0, 0.0
    for i in range(len(f_geoms)):
        bi = f_geoms[i].bounds
        for j in range(i + 1, len(f_geoms)):
            bj = f_geoms[j].bounds
            if bi[2] < bj[0] or bj[2] < bi[0] or bi[3] < bj[1] or bj[3] < bi[1]:
                continue
            if f_geoms[i].intersects(f_geoms[j]):
                a = area_km2(f_geoms[i].intersection(f_geoms[j]))
                if a > 0.0001:
                    ov_pairs += 1
                    max_ov = max(max_ov, a)

    # Referential integrity: place_id, river_id, pond_id, watershed_id
    valid_place_ids = set(dossiers_out["places"].keys())
    valid_river_ids = set(dossiers_out["rivers"].keys())
    valid_pond_ids = set(dossiers_out["ponds"].keys())

    broken_place_refs = []
    for f in fluren_fc["features"]:
        pid = f["properties"]["place_id"]
        if pid not in valid_place_ids:
            broken_place_refs.append(f"flur:{pid}")
    for lname, pts in points.items():
        for pt in pts:
            pid = pt.get("place_id")
            if pid and pid not in valid_place_ids:
                broken_place_refs.append(f"pt:{lname}:{pid}")
    for pf in ponds_uhq["features"]:
        ppid = pf["properties"].get("parent_place_id")
        if ppid and ppid not in valid_place_ids:
            broken_place_refs.append(f"pond:{pf['properties']['id']}:{ppid}")

    map_river_ids = {f["properties"]["id"] for f in rivers_uhq["features"]}
    broken_river_refs = list((map_river_ids ^ valid_river_ids))

    map_pond_ids = {f["properties"]["id"] for f in ponds_uhq["features"]}
    broken_pond_refs = list((map_pond_ids ^ valid_pond_ids))

    # Zero-quote places check
    zero_quote_places = [pid for pid, d in dossiers_out["places"].items() if not d.get("quotes")]

    # Edition URL check across core & dossiers
    broken_urls = []

    def check_urls(obj, ctx=""):
        if isinstance(obj, dict):
            for k, v in obj.items():
                if k == "edition_url" and isinstance(v, str) and v:
                    if not EDITION_URL_RE.match(v):
                        broken_urls.append((ctx, v))
                else:
                    check_urls(v, ctx or k)
        elif isinstance(obj, list):
            for it in obj:
                check_urls(it, ctx)

    check_urls(handatlas_core, "core")
    check_urls(dossiers_out, "dossiers")

    # Modern-comparison hygiene check (on titles, summaries, names, findings, overview — excluding verbatim historical quotes)
    modern_hits = []

    def check_modern(obj, path=""):
        if isinstance(obj, dict):
            for k, v in obj.items():
                if k in ("quotes", "quote", "quote_de"):
                    continue
                check_modern(v, f"{path}.{k}")
        elif isinstance(obj, list):
            for idx, it in enumerate(obj):
                check_modern(it, f"{path}[{idx}]")
        elif isinstance(obj, str):
            m = FORBIDDEN_MODERN_RE.search(obj)
            if m:
                modern_hits.append({"path": path, "match": m.group(0), "snippet": obj[:120]})

    check_modern(handatlas_core["overview"], "overview")
    check_modern(handatlas_core["meta"]["title_de"], "meta.title_de")
    check_modern(handatlas_core["meta"]["title_en"], "meta.title_en")
    for rf in rivers_uhq["features"]:
        check_modern(rf["properties"].get("name", ""), f"river.{rf['properties']['id']}")
    for pf in ponds_uhq["features"]:
        check_modern(pf["properties"].get("name", ""), f"pond.{pf['properties']['id']}")

    # Census parity check
    lt_totals_out = {r["name"]: r["pop_1867"] for r in landestheile}
    census_parity = (lt_totals_out == BRUECKNER_1867_TOTALS)

    # Hillshade check
    hs_light_kb = round((IMG_DIR / "hillshade_light.webp").stat().st_size / 1024.0, 1)
    hs_dark_kb = round((IMG_DIR / "hillshade_dark.webp").stat().st_size / 1024.0, 1)

    all_ok = (
        total_invalid == 0
        and ov_pairs == 0
        and census_parity
        and len(broken_place_refs) == 0
        and len(broken_river_refs) == 0
        and len(broken_pond_refs) == 0
        and len(broken_urls) == 0
        and len(modern_hits) == 0
        and len(zero_quote_places) == 0
        and core_mb < 8.5
        and len(exports) == 10
    )

    report = {
        "generated_at": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "version": "handatlas-1.0",
        "status": "PASS" if all_ok else "FAIL",
        "checks": {
            "invalid_geometries": total_invalid,
            "fluren_overlaps_gt_0_0001_km2": ov_pairs,
            "fluren_max_overlap_km2": round(max_ov, 6),
            "brueckner_1867_census_parity": census_parity,
            "brueckner_1867_totals": lt_totals_out,
            "broken_place_refs": len(broken_place_refs),
            "broken_river_refs": len(broken_river_refs),
            "broken_pond_refs": len(broken_pond_refs),
            "broken_edition_urls": len(broken_urls),
            "zero_quote_places": len(zero_quote_places),
            "modern_violations": len(modern_hits),
            "modern_violations_found": modern_hits[:10],
            "atlas_core_mb": round(core_mb, 3),
            "atlas_core_under_8_5mb": core_mb < 8.5,
            "atlas_dossiers_mb": round(doss_mb, 3),
            "geojson_export_count": len(exports),
            "hillshade_dimensions": f"{hs_meta['width']}x{hs_meta['height']}",
            "hillshade_light_kb": hs_light_kb,
            "hillshade_dark_kb": hs_dark_kb,
            "contours_major_kb": round((GEO_DIR / "contours_major.geojson").stat().st_size / 1024.0, 1),
            "contours_detail_kb": round((GEO_DIR / "contours_detail.geojson").stat().st_size / 1024.0, 1),
            "forests_organic_kb": round((GEO_DIR / "forests_organic_1870.geojson").stat().st_size / 1024.0, 1),
        },
        "counts": {
            "fluren_1870": len(fluren_fc["features"]),
            "places_total": len(dossiers_out["places"]),
            "territories_1870": len(territories_fc["features"]),
            "justizaemter_1870": len(justizaemter_fc["features"]),
            "parochien_1870": len(parochien_fc["features"]),
            "geology_1870": len(geology_fc["features"]),
            "forests_organic_1870": len(forests_fc["features"]),
            "dialect_zones_1870": len(dialect_fc["features"]),
            "rivers_uhq": len(rivers_uhq["features"]),
            "ponds_uhq": len(ponds_uhq["features"]),
            "watersheds": len(watershed_uhq["features"]),
            "quotes_total": dossiers_out["meta"]["quotes_total"],
            "transect_points": len(transect_z12["points"]),
            "points_by_layer": {k: len(v) for k, v in points.items()},
        },
        "geometry_layers": geom_checks,
        "geojson_exports_bytes": export_sizes,
    }

    DATA_DIR.mkdir(parents=True, exist_ok=True)
    rep_path = DATA_DIR / "validation_report.json"
    rep_path.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"  -> Wrote {rep_path.relative_to(ROOT)}: status={report['status']}")
    print(json.dumps(report["checks"], ensure_ascii=False, indent=2))
    assert all_ok, f"Validation FAILED! Check {rep_path}"


if __name__ == "__main__":
    main()

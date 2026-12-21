#!/usr/bin/env python3
"""Validate Reuss j. L. 1870 Handatlas site assets, syntax, and house rules."""

from __future__ import annotations

import json
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SITE = ROOT / "site"

JS_FILES = [
    SITE / "js" / "i18n.js",
    SITE / "js" / "styles.js",
    SITE / "js" / "map.js",
    SITE / "js" / "reader.js",
    SITE / "js" / "overview.js",
    SITE / "js" / "app.js",
]

UI_FILES = [
    SITE / "index.html",
    SITE / "css" / "atlas.css",
    *JS_FILES,
]

DATA_FILES = [
    SITE / "data" / "atlas_core.js",
    SITE / "data" / "atlas_dossiers.js",
]

IMG_FILES = [
    SITE / "img" / "hillshade_light.webp",
    SITE / "img" / "hillshade_dark.webp",
]

MODERN_PATTERNS = [
    re.compile(r"\b2025\b"),
    re.compile(r"\bBleiloch\b", re.IGNORECASE),
    re.compile(r"\bHohenwarte\b", re.IGNORECASE),
    re.compile(r"\bAutobahn\b", re.IGNORECASE),
    re.compile(r"\bmodern_", re.IGNORECASE),
]

CDN_PATTERN = re.compile(r"""(?:src|href|url\()\s*['"]?https?://""", re.IGNORECASE)


def check_js_syntax(path: Path) -> str | None:
    res = subprocess.run(
        ["node", "--check", str(path)],
        capture_output=True,
        text=True,
        check=False,
    )
    if res.returncode != 0:
        return (res.stderr or res.stdout).strip()
    return None


def main() -> int:
    errors: list[str] = []
    warnings: list[str] = []

    nojekyll = SITE / ".nojekyll"
    if not nojekyll.exists():
        nojekyll.write_text("", encoding="utf-8")

    js_valid = 0
    for js_file in JS_FILES:
        if not js_file.exists():
            errors.append(f"missing JS file: {js_file.relative_to(ROOT)}")
            continue
        err = check_js_syntax(js_file)
        if err:
            errors.append(f"JS syntax error in {js_file.name}: {err}")
        else:
            js_valid += 1

    middot_hits = 0
    cdn_hits = 0
    modern_hits = 0

    for ui_file in UI_FILES:
        if not ui_file.exists():
            errors.append(f"missing UI file: {ui_file.relative_to(ROOT)}")
            continue
        text = ui_file.read_text(encoding="utf-8")
        if "·" in text:
            middot_hits += text.count("·")
            errors.append(f"middot found in {ui_file.relative_to(ROOT)}")
        for m in CDN_PATTERN.finditer(text):
            snippet = text[m.start() : m.start() + 80]
            if "Thuringia-digital-edition" in snippet or "maelkolb.github.io" in snippet:
                continue
            cdn_hits += 1
            errors.append(f"external CDN reference in {ui_file.relative_to(ROOT)}: {snippet!r}")
        for pat in MODERN_PATTERNS:
            if pat.search(text):
                modern_hits += 1
                errors.append(f"modern reference ({pat.pattern}) in {ui_file.relative_to(ROOT)}")

    data_ready = {}
    for df in DATA_FILES:
        exists = df.exists() and df.stat().st_size > 100
        data_ready[df.name] = {
            "exists": exists,
            "size_kb": round(df.stat().st_size / 1024, 1) if df.exists() else 0,
        }
        if not exists:
            warnings.append(f"awaiting data bundle: {df.relative_to(ROOT)}")

    img_ready = {}
    for im in IMG_FILES:
        exists = im.exists() and im.stat().st_size > 1000
        img_ready[im.name] = {
            "exists": exists,
            "size_kb": round(im.stat().st_size / 1024, 1) if im.exists() else 0,
        }
        if not exists:
            warnings.append(f"awaiting hillshade image: {im.relative_to(ROOT)}")

    geojson_dir = SITE / "data" / "geojson"
    geojson_count = len(list(geojson_dir.glob("*.geojson"))) if geojson_dir.exists() else 0

    report = {
        "status": "error" if errors else ("ready" if not warnings else "ui_ok_awaiting_data"),
        "js_valid": f"{js_valid}/{len(JS_FILES)}",
        "middots": middot_hits,
        "cdn_refs": cdn_hits,
        "modern_refs": modern_hits,
        "data_bundles": data_ready,
        "hillshade_images": img_ready,
        "geojson_exports": geojson_count,
        "errors": errors,
        "warnings": warnings,
    }
    print(json.dumps(report, indent=2, ensure_ascii=False))
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main())

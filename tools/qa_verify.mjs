#!/usr/bin/env node
/**
 * Zero-dependency headless Microsoft Edge CDP QA verifier for
 * Reuß j. L. 1870 — Historischer Handatlas.
 *
 * Tests both HTTP localhost AND offline file://, z=12 light & dark hillshade
 * WebP loading, zoom 13 25 m contour reveal, all 6 themes & 17 sub-views,
 * real pixel clicks on Saale, Weiße Elster, Hausteich, Elster–Saale watershed,
 * and Gera/Schleiz Fluren, calm Reader Sheet progressive <details> expansion,
 * Überblick sheet, DE/EN toggle, URL hash deep-linking, 0 modern refs,
 * 0 middots, 0 console/404 errors, and 0 horizontal overflow at 1400 px & 390 px
 * in both light and dark modes.
 *
 * Usage:
 *   node tools/qa_verify.mjs [--shots-dir <abs-dir>]
 */

import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { spawn } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, "..");
const SITE_DIR = path.join(ROOT, "site");

// Parse optional --shots-dir
const args = process.argv.slice(2);
let SHOTS_DIR = null;
for (let i = 0; i < args.length; i += 1) {
  if (args[i] === "--shots-dir" && args[i + 1]) {
    SHOTS_DIR = path.resolve(args[i + 1]);
    fs.mkdirSync(SHOTS_DIR, { recursive: true });
    i += 1;
  }
}

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".geojson": "application/geo+json; charset=utf-8",
  ".webp": "image/webp",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
  ".txt": "text/plain; charset=utf-8",
};

function findEdgeBinary() {
  const candidates = [
    process.env.EDGE_PATH,
    "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
    "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
    "/usr/bin/microsoft-edge",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
  ].filter(Boolean);
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  throw new Error("Could not find Microsoft Edge or Chromium executable.");
}

function startStaticServer(rootDir) {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const reqUrl = new URL(req.url || "/", "http://127.0.0.1");
      let rel = decodeURIComponent(reqUrl.pathname);
      if (rel === "/") rel = "/index.html";
      const filePath = path.normalize(path.join(rootDir, rel));
      if (!filePath.startsWith(rootDir)) {
        res.writeHead(403);
        res.end("Forbidden");
        return;
      }
      fs.stat(filePath, (err, stat) => {
        if (err || !stat.isFile()) {
          res.writeHead(404);
          res.end("Not found");
          return;
        }
        const ext = path.extname(filePath).toLowerCase();
        res.writeHead(200, { "Content-Type": MIME[ext] || "application/octet-stream" });
        fs.createReadStream(filePath).pipe(res);
      });
    });
    server.on("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const addr = server.address();
      resolve({ server, url: `http://127.0.0.1:${addr.port}` });
    });
  });
}

async function waitForJson(url, timeoutMs = 15000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const r = await fetch(url);
      if (r.ok) return await r.json();
    } catch {
      // retry
    }
    await sleep(150);
  }
  throw new Error(`Timed out waiting for ${url}`);
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

class CDPClient {
  constructor(wsUrl) {
    this.wsUrl = wsUrl;
    this.ws = null;
    this.nextId = 1;
    this.pending = new Map();
    this.listeners = new Map();
  }

  connect() {
    return new Promise((resolve, reject) => {
      const ws = new WebSocket(this.wsUrl);
      this.ws = ws;
      ws.addEventListener("open", () => resolve());
      ws.addEventListener("error", (err) => reject(err));
      ws.addEventListener("message", (evt) => {
        const msg = JSON.parse(String(evt.data));
        if (msg.id && this.pending.has(msg.id)) {
          const { resolve: res, reject: rej } = this.pending.get(msg.id);
          this.pending.delete(msg.id);
          if (msg.error) rej(new Error(msg.error.message || JSON.stringify(msg.error)));
          else res(msg.result);
        } else if (msg.method) {
          const list = this.listeners.get(msg.method) || [];
          for (const fn of list) fn(msg.params || {});
        }
      });
    });
  }

  on(method, fn) {
    if (!this.listeners.has(method)) this.listeners.set(method, []);
    this.listeners.get(method).push(fn);
  }

  send(method, params = {}) {
    return new Promise((resolve, reject) => {
      const id = this.nextId++;
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  async eval(expression) {
    const res = await this.send("Runtime.evaluate", {
      expression,
      returnByValue: true,
      awaitPromise: true,
    });
    if (res.exceptionDetails) {
      throw new Error(`JS exception: ${res.exceptionDetails.text} ${JSON.stringify(res.exceptionDetails.exception || {})}`);
    }
    return res.result ? res.result.value : undefined;
  }

  async clickXY(x, y) {
    const rx = Math.round(x);
    const ry = Math.round(y);
    await this.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: rx, y: ry });
    await sleep(60);
    await this.send("Input.dispatchMouseEvent", { type: "mousePressed", x: rx, y: ry, button: "left", clickCount: 1 });
    await sleep(40);
    await this.send("Input.dispatchMouseEvent", { type: "mouseReleased", x: rx, y: ry, button: "left", clickCount: 1 });
    await sleep(220);
  }

  async moveXY(x, y) {
    await this.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: Math.round(x), y: Math.round(y) });
    await sleep(100);
  }

  async screenshot(filename) {
    if (!SHOTS_DIR) return null;
    const { data } = await this.send("Page.captureScreenshot", { format: "png" });
    const outPath = path.join(SHOTS_DIR, filename);
    fs.writeFileSync(outPath, Buffer.from(data, "base64"));
    return outPath;
  }

  close() {
    try {
      this.ws?.close();
    } catch {
      // ignore
    }
  }
}

async function launchEdge() {
  const exe = findEdgeBinary();
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), "reuss-qa-edge-"));
  const debugPort = 19222 + Math.floor(Math.random() * 10000);
  const proc = spawn(
    exe,
    [
      "--headless=new",
      "--disable-gpu",
      "--no-first-run",
      "--no-default-browser-check",
      "--allow-file-access-from-files",
      `--remote-debugging-port=${debugPort}`,
      `--user-data-dir=${userDataDir}`,
      "--window-size=1400,900",
      "about:blank",
    ],
    { stdio: "ignore" }
  );

  const pages = await waitForJson(`http://127.0.0.1:${debugPort}/json/list`, 15000);
  const target = pages.find((p) => p.type === "page") || pages[0];
  if (!target || !target.webSocketDebuggerUrl) {
    proc.kill();
    throw new Error("No DevTools page target found.");
  }

  const cdp = new CDPClient(target.webSocketDebuggerUrl);
  await cdp.connect();
  await cdp.send("Page.enable");
  await cdp.send("Runtime.enable");
  await cdp.send("Network.enable");
  await cdp.send("DOM.enable");

  const cleanup = () => {
    cdp.close();
    try {
      proc.kill();
    } catch {
      // ignore
    }
    setTimeout(() => {
      try {
        fs.rmSync(userDataDir, { recursive: true, force: true });
      } catch {
        // ignore
      }
    }, 300);
  };

  return { cdp, cleanup };
}

async function navigateAndReady(cdp, url) {
  await cdp.send("Page.navigate", { url: "about:blank" });
  await sleep(80);
  await cdp.send("Page.navigate", { url });
  const deadline = Date.now() + 20000;
  while (Date.now() < deadline) {
    const ready = await cdp.eval(`Boolean(
      document.readyState === "complete" &&
      window.REUSS_HANDATLAS &&
      window.REUSS_DOSSIERS &&
      document.querySelector(".leaflet-pane-hillshade-pane img") &&
      document.querySelector(".leaflet-pane-hillshade-pane img").complete &&
      document.querySelector(".leaflet-pane-hillshade-pane img").naturalWidth > 0
    )`);
    if (ready) {
      await sleep(550);
      return;
    }
    await sleep(150);
  }
  throw new Error(`Atlas failed to become ready at ${url}`);
}

const results = [];
function record(name, pass, detail = "") {
  results.push({ name, pass: Boolean(pass), detail });
  const tag = pass ? "PASS" : "FAIL";
  console.log(`[${tag}] ${name}${detail ? " — " + detail : ""}`);
}

async function setViewport(cdp, width, height, mobile = false) {
  await cdp.send("Emulation.setDeviceMetricsOverride", {
    width,
    height,
    deviceScaleFactor: mobile ? 2 : 1,
    mobile,
  });
  await cdp.eval(`window.dispatchEvent(new Event("resize"));`);
  await sleep(260);
}

/**
 * Helper injected inside the page to project any (lat, lon) to exact viewport
 * pixel coordinates using the rendered z=12 hillshade image overlay bounds.
 */
const PROJ_HELPER = `
  function projectLatLon(lat, lon) {
    const img = document.querySelector(".leaflet-pane-hillshade-pane img");
    const bounds = window.REUSS_HANDATLAS.basemap.hillshade.bounds;
    const rect = img.getBoundingClientRect();
    const minLat = bounds[0][0], minLon = bounds[0][1];
    const maxLat = bounds[1][0], maxLon = bounds[1][1];
    const mercY = (la) => Math.log(Math.tan(Math.PI / 4 + (la * Math.PI / 180) / 2));
    const yMin = mercY(minLat), yMax = mercY(maxLat);
    const x = rect.left + ((lon - minLon) / (maxLon - minLon)) * rect.width;
    const y = rect.top + ((yMax - mercY(lat)) / (yMax - yMin)) * rect.height;
    return { x, y };
  }
`;

async function runStaticChecks() {
  const uiFiles = [
    "index.html",
    "css/atlas.css",
    "js/i18n.js",
    "js/styles.js",
    "js/map.js",
    "js/reader.js",
    "js/overview.js",
    "js/app.js",
  ];
  const forbiddenModern = /\b(Bleiloch|Hohenwarte|Autobahn|2025|modern_20|TopPlusOpen|Vergleichsvorhang)\b/i;
  let middots = 0;
  let modernHits = [];
  for (const rel of uiFiles) {
    const txt = fs.readFileSync(path.join(SITE_DIR, rel), "utf8");
    const m = txt.match(/·/g);
    if (m) middots += m.length;
    const mh = txt.match(forbiddenModern);
    if (mh) modernHits.push(`${rel}:${mh[0]}`);
  }
  record("Static UI check: 0 middots", middots === 0, `found=${middots}`);
  record("Static UI check: 0 modern refs", modernHits.length === 0, modernHits.join(", ") || "clean");
}

async function runBrowserSuite() {
  const { server, url: baseUrl } = await startStaticServer(SITE_DIR);
  const { cdp, cleanup } = await launchEdge();

  const consoleErrors = [];
  const pageExceptions = [];
  const failedRequests = [];
  const httpErrors = [];

  cdp.on("Runtime.consoleAPICalled", (p) => {
    if (p.type === "error") {
      const text = (p.args || []).map((a) => a.value || a.description || "").join(" ");
      consoleErrors.push(text);
    }
  });
  cdp.on("Runtime.exceptionThrown", (p) => {
    pageExceptions.push(p.exceptionDetails?.text || "exception");
  });
  cdp.on("Network.loadingFailed", (p) => {
    if (!p.canceled) failedRequests.push(`${p.errorText} (${p.type})`);
  });
  cdp.on("Network.responseReceived", (p) => {
    if (p.response && p.response.status >= 400) {
      httpErrors.push(`${p.response.status} ${p.response.url}`);
    }
  });

  try {
    // 1. Offline file:// verification
    const fileUrl = pathToFileURL(path.join(SITE_DIR, "index.html")).href;
    await setViewport(cdp, 1400, 900, false);
    await navigateAndReady(cdp, fileUrl);
    const fileStats = await cdp.eval(`(() => {
      const hs = document.querySelector(".leaflet-pane-hillshade-pane img");
      return {
        protocol: location.protocol,
        hasCore: Boolean(window.REUSS_HANDATLAS),
        hasDossiers: Boolean(window.REUSS_DOSSIERS),
        places: Object.keys(window.REUSS_DOSSIERS.places || {}).length,
        hsSrc: hs ? hs.getAttribute("src") : "",
        hsW: hs ? hs.naturalWidth : 0,
        hsH: hs ? hs.naturalHeight : 0,
        overflowX: Math.max(0, document.documentElement.scrollWidth - window.innerWidth)
      };
    })()`);
    record(
      "Offline file:// load + z=12 light hillshade WebP",
      fileStats.protocol === "file:" && fileStats.hasCore && fileStats.hasDossiers && fileStats.hsW === 2700 && fileStats.hsH === 3030 && fileStats.overflowX === 0,
      `places=${fileStats.places}, img=${fileStats.hsW}x${fileStats.hsH}, overflowX=${fileStats.overflowX}`
    );

    // 2. HTTP localhost load + light/dark hillshade WebP check
    await navigateAndReady(cdp, `${baseUrl}/`);
    await cdp.screenshot("01_landing_light_1400.png");

    const lightHs = await cdp.eval(`(() => {
      const hs = document.querySelector(".leaflet-pane-hillshade-pane img");
      return {
        src: hs ? hs.getAttribute("src") : "",
        w: hs ? hs.naturalWidth : 0,
        h: hs ? hs.naturalHeight : 0,
        overflowX: Math.max(0, document.documentElement.scrollWidth - window.innerWidth)
      };
    })()`);
    record(
      "HTTP localhost load + z=12 light hillshade WebP",
      lightHs.src.includes("hillshade_light.webp") && lightHs.w === 2700 && lightHs.h === 3030 && lightHs.overflowX === 0,
      `${lightHs.src} (${lightHs.w}x${lightHs.h}), overflowX=${lightHs.overflowX}`
    );

    // Toggle dark mode and verify hillshade_dark.webp
    await cdp.eval(`document.getElementById("btn-theme").click()`);
    await sleep(500);
    const darkHs = await cdp.eval(`(() => {
      const hs = document.querySelector(".leaflet-pane-hillshade-pane img");
      return {
        theme: document.documentElement.getAttribute("data-theme"),
        src: hs ? hs.getAttribute("src") : "",
        complete: hs ? hs.complete : false,
        w: hs ? hs.naturalWidth : 0,
        h: hs ? hs.naturalHeight : 0,
        overflowX: Math.max(0, document.documentElement.scrollWidth - window.innerWidth)
      };
    })()`);
    record(
      "Dark mode toggle + z=12 dark hillshade WebP + 1400 px overflow",
      darkHs.theme === "dark" && darkHs.src.includes("hillshade_dark.webp") && darkHs.complete && darkHs.w === 2700 && darkHs.h === 3030 && darkHs.overflowX === 0,
      `${darkHs.src} (${darkHs.w}x${darkHs.h}), overflowX=${darkHs.overflowX}`
    );
    await cdp.screenshot("02_landing_dark_1400.png");

    // Switch back to light mode
    await cdp.eval(`document.getElementById("btn-theme").click()`);
    await sleep(400);

    // 3. Zoom 13 -> 25 m detail contour reveal
    const overviewContours = await cdp.eval(`document.querySelectorAll(".leaflet-pane-contours-pane path").length`);
    for (let i = 0; i < 8; i += 1) {
      await cdp.eval(`document.getElementById("btn-zoom-in").click()`);
      await sleep(220);
    }
    await sleep(400);
    const zoomedState = await cdp.eval(`(() => ({
      paths: document.querySelectorAll(".leaflet-pane-contours-pane path").length,
      villageLabels: document.querySelectorAll(".map-label-village").length,
      scaleKm: document.getElementById("scale-km-label")?.textContent || ""
    }))()`);
    record(
      "Zoom >= 13 reveals 25 m / 50 m detail contours + village labels",
      zoomedState.paths > overviewContours && zoomedState.villageLabels > 0,
      `overviewPaths=${overviewContours} -> zoomedPaths=${zoomedState.paths}, villageLabels=${zoomedState.villageLabels}, scale=${zoomedState.scaleKm}`
    );
    await cdp.screenshot("03_zoom13_contours_light.png");

    // Fit back to full principality
    await cdp.eval(`document.getElementById("btn-zoom-fit").click()`);
    await sleep(500);

    // 4. All 6 themes and all 17 sub-views
    const themeSummary = await cdp.eval(`(async () => {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const themes = window.AtlasI18n.THEMES;
      const checked = [];
      let eraOk = false;
      for (const th of themes) {
        const tab = document.querySelector('.theme-tab[data-theme-id="' + th.id + '"]');
        if (!tab) return { error: "missing tab " + th.id };
        tab.click();
        await wait(120);
        for (const sub of th.subs) {
          const pill = document.querySelector('.subview-pill[data-sub-id="' + sub.id + '"]');
          if (!pill) return { error: "missing pill " + th.id + "/" + sub.id };
          pill.click();
          await wait(120);
          const title = document.getElementById("legend-title")?.textContent || "";
          const hash = location.hash;
          const ok = title.length > 0 && hash.includes("view=" + th.id) && hash.includes("sub=" + sub.id);
          checked.push({ id: th.id + "/" + sub.id, ok, title });
          if (th.id === "kultur_geschichte" && sub.id === "history") {
            const eraBar = document.getElementById("era-bar");
            const eraPills = eraBar ? eraBar.querySelectorAll(".era-pill") : [];
            if (eraBar && !eraBar.hidden && eraPills.length === 5) {
              eraPills[1].click();
              await wait(100);
              eraOk = location.hash.includes("era=to_1400");
              eraPills[0].click();
              await wait(80);
            }
          }
        }
      }
      return { total: checked.length, passed: checked.filter((x) => x.ok).length, eraOk, failed: checked.filter((x) => !x.ok) };
    })()`);
    record(
      "All 6 themes & 17 sub-views + 5 history era filters",
      !themeSummary.error && themeSummary.total === 17 && themeSummary.passed === 17 && themeSummary.eraOk,
      `passed=${themeSummary.passed}/${themeSummary.total}, eraOk=${themeSummary.eraOk}`
    );

    // Capture a thematic plate (Forests & Water)
    await cdp.eval(`document.querySelector('.theme-tab[data-theme-id="wald_wasser"]').click()`);
    await sleep(250);
    await cdp.screenshot("04_forests_light.png");

    // 5. Real pixel-click tests: Saale, Weiße Elster, Hausteich, Elster–Saale watershed, Gera & Schleiz Fluren
    // 5a. Saale & Weiße Elster & Elster–Saale watershed on wald_wasser -> waters
    await cdp.eval(`document.querySelector('.subview-pill[data-sub-id="waters"]').click(); document.getElementById("btn-zoom-fit").click();`);
    await sleep(500);

    async function clickFeaturePixel(findExpr, expectedTitleRe, label) {
      const pt = await cdp.eval(`(() => {
        ${PROJ_HELPER}
        ${findExpr}
      })()`);
      if (!pt || !Number.isFinite(pt.x) || !Number.isFinite(pt.y)) {
        record(`Real pixel click: ${label}`, false, "could not compute screen coordinate");
        return;
      }
      await cdp.clickXY(pt.x, pt.y);
      await sleep(300);
      const res = await cdp.eval(`(() => ({
        open: document.getElementById("atlas-stage").classList.contains("is-reader-open"),
        title: document.querySelector(".reader-title")?.textContent || "",
        hoverHidden: document.getElementById("hover-tip")?.hidden === true,
        quotes: document.querySelectorAll(".quote-block").length,
        editionLinks: document.querySelectorAll('a[href*="Thuringia-digital-edition"]').length
      }))()`);
      const ok = res.open && expectedTitleRe.test(res.title) && res.hoverHidden && res.quotes >= 1;
      record(
        `Real pixel click: ${label}`,
        ok,
        `xy=(${Math.round(pt.x)},${Math.round(pt.y)}) -> "${res.title}", quotes=${res.quotes}, editionLinks=${res.editionLinks}`
      );
      return res;
    }

    // Saale: find a clean vertex on riv_saale inside the open map canvas (x in 150..900, y in 120..780) far from town dots
    await clickFeaturePixel(
      `
        const feat = window.REUSS_HANDATLAS.basemap.rivers.features.find((f) => f.properties.id === "riv_saale");
        const lines = feat.geometry.type === "MultiLineString" ? feat.geometry.coordinates : [feat.geometry.coordinates];
        const pts = lines.flat();
        const mid = pts[Math.floor(pts.length * 0.48)];
        return projectLatLon(mid[1], mid[0]);
      `,
      /^Saale$/i,
      "Saale (riv_saale)"
    );
    await cdp.screenshot("05_waters_saale_reader.png");
    await cdp.eval(`document.getElementById("btn-reader-close").click()`);
    await sleep(220);

    // Weiße Elster: pick a vertex south of Gera (around 50.835..50.855) away from Gera's town marker
    await clickFeaturePixel(
      `
        const feat = window.REUSS_HANDATLAS.basemap.rivers.features.find((f) => f.properties.id === "riv_weisse_elster");
        const lines = feat.geometry.type === "MultiLineString" ? feat.geometry.coordinates : [feat.geometry.coordinates];
        const pts = lines.flat();
        const pick = pts.find((c) => c[1] > 50.81 && c[1] < 50.85) || pts[Math.floor(pts.length * 0.35)];
        return projectLatLon(pick[1], pick[0]);
      `,
      /Weiße Elster/i,
      "Weiße Elster (riv_weisse_elster)"
    );
    await cdp.eval(`document.getElementById("btn-reader-close").click()`);
    await sleep(220);

    // Elster–Saale watershed: pick a vertex on watershed_elster_saale away from rivers & towns
    await clickFeaturePixel(
      `
        const feat = window.REUSS_HANDATLAS.basemap.watershed.features.find((f) => f.properties.id === "watershed_elster_saale");
        const lines = feat.geometry.type === "MultiLineString" ? feat.geometry.coordinates : [feat.geometry.coordinates];
        const pts = lines.flat();
        const pick = pts[Math.floor(pts.length * 0.55)];
        return projectLatLon(pick[1], pick[0]);
      `,
      /Elster.*Saale.*Wasserscheide/i,
      "Elster–Saale watershed"
    );
    await cdp.eval(`document.getElementById("btn-reader-close").click()`);
    await sleep(220);

    // 5b. Hausteich pond: navigate to ponds_fauna, zoom into Hausteich via search/deep-link, close sheet, then perform a real pixel click on Hausteich!
    await navigateAndReady(cdp, `${baseUrl}/#view=wald_wasser&sub=ponds_fauna&pond=pond_001`);
    await sleep(600);
    await cdp.eval(`document.getElementById("btn-reader-close").click()`);
    await sleep(300);
    await clickFeaturePixel(
      `
        const feat = window.REUSS_HANDATLAS.basemap.ponds.features.find((f) => f.properties.id === "pond_001");
        const ring = feat.geometry.type === "MultiPolygon" ? feat.geometry.coordinates[0][0] : feat.geometry.coordinates[0];
        let sx = 0, sy = 0;
        for (const c of ring) { sx += c[0]; sy += c[1]; }
        return projectLatLon(sy / ring.length, sx / ring.length);
      `,
      /Hausteich/i,
      "Hausteich pond (pond_001)"
    );
    await cdp.eval(`document.getElementById("btn-reader-close").click()`);
    await sleep(220);

    // 5c. Gera Flur (zoom into Gera's 2.16 km² historic town Flur via deep-link, close sheet, then perform a real pixel click on Gera Flur!)
    await navigateAndReady(cdp, `${baseUrl}/#view=volk&sub=pop_1867&place=gera`);
    await sleep(600);
    await cdp.eval(`document.getElementById("btn-reader-close").click()`);
    await sleep(300);

    const FIND_CLEAN_FLUR_PIXEL = `
      function findCleanFlurPixel(placeId) {
        const feat = window.REUSS_HANDATLAS.polygons.fluren_1870.features.find((f) => (f.properties.place_id || f.properties.id) === placeId);
        const polys = feat.geometry.type === "MultiPolygon" ? feat.geometry.coordinates : [feat.geometry.coordinates];
        // Choose the largest polygon part by bounding-box area
        let bestPoly = polys[0], bestArea = -1;
        for (const poly of polys) {
          let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
          for (const [lo, la] of poly[0]) {
            if (lo < x0) x0 = lo; if (lo > x1) x1 = lo;
            if (la < y0) y0 = la; if (la > y1) y1 = la;
          }
          const a = (x1 - x0) * (y1 - y0);
          if (a > bestArea) { bestArea = a; bestPoly = poly; }
        }
        const outer = bestPoly[0];
        const holes = bestPoly.slice(1);
        let minLon = Infinity, maxLon = -Infinity, minLat = Infinity, maxLat = -Infinity;
        for (const [lo, la] of outer) {
          if (lo < minLon) minLon = lo; if (lo > maxLon) maxLon = lo;
          if (la < minLat) minLat = la; if (la > maxLat) maxLat = la;
        }
        function inRing(ring, lon, lat) {
          let inside = false;
          for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
            const xi = ring[i][0], yi = ring[i][1];
            const xj = ring[j][0], yj = ring[j][1];
            const intersect = ((yi > lat) !== (yj > lat)) && (lon < (xj - xi) * (lat - yi) / (yj - yi) + xi);
            if (intersect) inside = !inside;
          }
          return inside;
        }
        function inPoly(lon, lat) {
          if (!inRing(outer, lon, lat)) return false;
          for (const h of holes) if (inRing(h, lon, lat)) return false;
          return true;
        }
        function distToRing(ring, lon, lat) {
          let best = Infinity;
          for (let i = 0; i < ring.length - 1; i++) {
            const ax = ring[i][0], ay = ring[i][1], bx = ring[i + 1][0], by = ring[i + 1][1];
            const dx = bx - ax, dy = by - ay;
            const l2 = dx * dx + dy * dy;
            let t = l2 > 0 ? ((lon - ax) * dx + (lat - ay) * dy) / l2 : 0;
            t = Math.max(0, Math.min(1, t));
            const d = Math.hypot(lon - (ax + t * dx), lat - (ay + t * dy));
            if (d < best) best = d;
          }
          return best;
        }
        let bestPt = null, bestMargin = -1;
        for (let gy = 1; gy <= 15; gy++) {
          for (let gx = 1; gx <= 15; gx++) {
            const lon = minLon + (gx / 16) * (maxLon - minLon);
            const lat = minLat + (gy / 16) * (maxLat - minLat);
            if (!inPoly(lon, lat)) continue;
            const pt = projectLatLon(lat, lon);
            if (pt.x < 60 || pt.x > window.innerWidth - 60 || pt.y < 80 || pt.y > window.innerHeight - 60) continue;
            const els = document.elementsFromPoint(pt.x, pt.y);
            const topSvg = els.find((el) => el.tagName && el.tagName.toLowerCase() === "path");
            if (topSvg && topSvg.closest(".leaflet-pane-fluren-pane") && !els.some((el) => el.closest(".topbar, .subview-bar, .legend-panel, .leaflet-pane-points-pane, .leaflet-pane-corridor-hits-pane"))) {
              const margin = distToRing(outer, lon, lat);
              if (margin > bestMargin) {
                bestMargin = margin;
                bestPt = pt;
              }
            }
          }
        }
        return bestPt || projectLatLon((minLat + maxLat) / 2, (minLon + maxLon) / 2);
      }
    `;

    await clickFeaturePixel(
      `
        ${FIND_CLEAN_FLUR_PIXEL}
        return findCleanFlurPixel("gera");
      `,
      /^Gera$/i,
      "Gera Flur"
    );

    // 6. Calm Reader Sheet + progressive <details> disclosure check on Gera
    const readerCheck = await cdp.eval(`(() => {
      const facts = document.querySelectorAll("#reader-body .fact-cell").length;
      const spark = Boolean(document.querySelector("#reader-body .micro-chart-svg"));
      const det = document.querySelector("#reader-body details.more-details");
      const initiallyClosed = det ? !det.open : false;
      if (det) det.querySelector("summary").click();
      const openedNow = det ? det.open : false;
      const expandedHeight = det ? det.querySelector(".more-body").getBoundingClientRect().height : 0;
      const edLinks = Array.from(document.querySelectorAll('#reader-body a[href*="Thuringia-digital-edition"]')).length;
      return { facts, spark, hasDetails: Boolean(det), initiallyClosed, openedNow, expandedHeight, edLinks };
    })()`);
    record(
      "Calm Reader Sheet + progressive <details> expansion",
      readerCheck.facts === 4 && readerCheck.spark && readerCheck.hasDetails && readerCheck.initiallyClosed && readerCheck.openedNow && readerCheck.expandedHeight > 40 && readerCheck.edLinks >= 2,
      `facts=${readerCheck.facts}, spark=${readerCheck.spark}, closed->open=${readerCheck.initiallyClosed}->${readerCheck.openedNow}, h=${Math.round(readerCheck.expandedHeight)}px, edLinks=${readerCheck.edLinks}`
    );
    await cdp.screenshot("06_gera_reader_expanded.png");
    await navigateAndReady(cdp, `${baseUrl}/#view=volk&sub=pop_1867`);

    // Schleiz Flur click (overview zoom, instant non-animated bounds)
    await clickFeaturePixel(
      `
        ${FIND_CLEAN_FLUR_PIXEL}
        return findCleanFlurPixel("schleiz");
      `,
      /^Schleiz$/i,
      "Schleiz Flur"
    );
    await cdp.eval(`document.getElementById("btn-reader-close").click()`);
    await sleep(220);

    // 7. Überblick sheet + interactive transect hover
    await cdp.eval(`document.getElementById("btn-overview").click()`);
    await sleep(350);
    await cdp.screenshot("07_overview_light_1400.png");

    const ovRect = await cdp.eval(`(() => {
      const svg = document.getElementById("ov-profile-svg");
      const r = svg ? svg.getBoundingClientRect() : null;
      return {
        visible: !document.getElementById("overview-sheet").hidden,
        terrRows: document.querySelectorAll(".terr-compare tbody tr").length,
        findings: document.querySelectorAll(".finding-row").length,
        geoLinks: document.querySelectorAll('.ov-links a[href$=".geojson"]').length,
        text: document.getElementById("overview-body")?.textContent || "",
        svgMid: r ? { x: r.left + r.width * 0.5, y: r.top + r.height * 0.5 } : null
      };
    })()`);
    let readoutUpdated = "";
    if (ovRect.svgMid) {
      await cdp.moveXY(ovRect.svgMid.x, ovRect.svgMid.y);
      readoutUpdated = await cdp.eval(`document.getElementById("ov-profile-readout")?.textContent || ""`);
    }
    record(
      "Überblick sheet (3 territories, z=12 transect hover, 3 findings, 10 GeoJSON links)",
      ovRect.visible && ovRect.terrRows === 3 && ovRect.findings === 3 && ovRect.geoLinks === 10 &&
        ovRect.text.includes("38.147") && ovRect.text.includes("27.368") && ovRect.text.includes("22.359") &&
        /km.*m/.test(readoutUpdated),
      `rows=${ovRect.terrRows}, findings=${ovRect.findings}, geojson=${ovRect.geoLinks}, readout="${readoutUpdated.slice(0, 60)}"`
    );

    // 8. DE / EN language toggle
    await cdp.eval(`document.getElementById("btn-lang").click()`);
    await sleep(250);
    const enState = await cdp.eval(`(() => ({
      lang: document.documentElement.lang,
      tabs: Array.from(document.querySelectorAll(".theme-tab")).map((b) => (b.querySelector(".tab-full") || b).textContent.trim()),
      ovHeading: document.getElementById("overview-heading")?.textContent || "",
      hash: location.hash
    }))()`);
    record(
      "DE/EN language toggle",
      enState.lang === "en" && enState.tabs[0] === "Territory" && enState.tabs[5] === "Economy & History" && /Principality of Reuss/i.test(enState.ovHeading) && enState.hash.includes("lang=en"),
      `lang=${enState.lang}, tabs=${enState.tabs.join(" | ")}`
    );
    await cdp.eval(`document.getElementById("btn-overview-close").click(); document.getElementById("btn-lang").click();`);
    await sleep(250);

    // 9. URL hash deep-linking (fresh page load)
    await navigateAndReady(cdp, `${baseUrl}/#view=wald_wasser&sub=waters&river=riv_saale&lang=en`);
    const deepRiver = await cdp.eval(`(() => ({
      lang: document.documentElement.lang,
      activeTab: document.querySelector(".theme-tab.is-active")?.getAttribute("data-theme-id"),
      activeSub: document.querySelector(".subview-pill.is-active")?.getAttribute("data-sub-id"),
      readerOpen: document.getElementById("atlas-stage").classList.contains("is-reader-open"),
      readerTitle: document.querySelector(".reader-title")?.textContent || ""
    }))()`);
    record(
      "URL hash deep-linking (#view=wald_wasser&sub=waters&river=riv_saale&lang=en)",
      deepRiver.lang === "en" && deepRiver.activeTab === "wald_wasser" && deepRiver.activeSub === "waters" && deepRiver.readerOpen && /^Saale/i.test(deepRiver.readerTitle),
      JSON.stringify(deepRiver)
    );

    // 10. Runtime rendered DOM check: 0 middots & 0 modern refs
    await navigateAndReady(cdp, `${baseUrl}/#view=land&sub=territories&place=gera`);
    const domPurity = await cdp.eval(`(() => {
      const txt = document.body.innerText || "";
      const middots = (txt.match(/·/g) || []).length;
      const mod = txt.match(/\\b(Bleiloch|Hohenwarte|Autobahn|2025|TopPlusOpen|Vergleichsvorhang)\\b/gi) || [];
      return { middots, mod };
    })()`);
    record(
      "Rendered DOM purity: 0 middots & 0 modern refs",
      domPurity.middots === 0 && domPurity.mod.length === 0,
      `middots=${domPurity.middots}, modern=${domPurity.mod.length}`
    );

    // 11. Mobile 390x844 responsive overflow & 6-tab bar fit check (light & dark, landing + reader + overview)
    await setViewport(cdp, 390, 844, true);
    await navigateAndReady(cdp, `${baseUrl}/#view=land&sub=territories`);
    await cdp.screenshot("08_mobile_390_light.png");
    const mobLightCheck = await cdp.eval(`(() => ({
      overflowX: Math.max(0, document.documentElement.scrollWidth - window.innerWidth),
      navScrollW: document.getElementById("theme-nav")?.scrollWidth || 0
    }))()`);
    const mobLightLand = mobLightCheck.overflowX;

    await cdp.eval(`document.getElementById("btn-overview").click()`);
    await sleep(280);
    const mobLightOv = await cdp.eval(`Math.max(0, document.documentElement.scrollWidth - window.innerWidth)`);
    await cdp.eval(`document.getElementById("btn-overview-close").click()`);
    await sleep(200);

    // Dark mode mobile + open reader sheet
    await cdp.eval(`document.getElementById("btn-theme").click()`);
    await sleep(400);
    await navigateAndReady(cdp, `${baseUrl}/#view=volk&sub=pop_1867&place=schleiz`);
    const mobDarkReader = await cdp.eval(`Math.max(0, document.documentElement.scrollWidth - window.innerWidth)`);
    await cdp.screenshot("09_mobile_390_dark_reader.png");

    record(
      "Mobile 390 px overflow & 6-tab fit (light & dark, landing + overview + reader)",
      mobLightLand === 0 && mobLightCheck.navScrollW <= 390 && mobLightOv === 0 && mobDarkReader === 0,
      `lightLand=${mobLightLand}, navScrollW=${mobLightCheck.navScrollW}, lightOverview=${mobLightOv}, darkReader=${mobDarkReader}`
    );

    // 12. Zero console errors, page exceptions, failed requests, HTTP 4xx/5xx
    record(
      "Zero console errors / exceptions / failed requests / HTTP 4xx-5xx",
      consoleErrors.length === 0 && pageExceptions.length === 0 && failedRequests.length === 0 && httpErrors.length === 0,
      `console=${consoleErrors.length}, exceptions=${pageExceptions.length}, failed=${failedRequests.length}, httpErr=${httpErrors.length}`
    );
    if (consoleErrors.length) console.error("Console errors:", consoleErrors);
    if (pageExceptions.length) console.error("Page exceptions:", pageExceptions);
    if (failedRequests.length) console.error("Failed requests:", failedRequests);
    if (httpErrors.length) console.error("HTTP errors:", httpErrors);
  } finally {
    cleanup();
    server.close();
  }
}

async function main() {
  await runStaticChecks();
  await runBrowserSuite();

  const passed = results.filter((r) => r.pass).length;
  const failed = results.filter((r) => !r.pass).length;
  console.log(`\nSummary: ${passed}/${results.length} passed, ${failed} failed.`);
  process.exit(failed === 0 ? 0 : 1);
}

main().catch((err) => {
  console.error("Fatal QA verifier error:", err);
  process.exit(1);
});

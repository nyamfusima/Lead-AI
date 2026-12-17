// UI audit screenshot harness — no dependencies.
// Drives a locally installed Edge/Chrome over the DevTools protocol.
//
//   node scripts/ui-audit/shoot.mjs <outDir> <baseUrl> [shotFilter]
//
// Authenticated shots use a LOCAL FIXTURE only: a fake Supabase session is put
// in localStorage and every request to *.supabase.co is answered in-browser,
// so nothing ever reaches the real Supabase project. /search is answered with
// clearly fictional sample businesses so the real Google Places API (and its
// billing) is never hit. These screenshots are for visual QA only.
import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync, existsSync, rmSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { SHOTS, FIXTURE_SEARCH, fixtureSession, seedLocalStorage } from "./shots.mjs";

const [, , outDir = "artifacts/ui-ux-audit/after", baseUrl = "http://localhost:8080", filter] = process.argv;

const BROWSERS = [
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
];
const exe = BROWSERS.find(existsSync);
if (!exe) throw new Error("No Edge/Chrome found");

const port = 9300 + Math.floor(Math.random() * 500);
const profile = path.join(os.tmpdir(), `ui-audit-${port}`);
const browser = spawn(exe, [
  "--headless=new", `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`,
  "--no-first-run", "--no-default-browser-check", "--disable-extensions", "--hide-scrollbars",
  "--force-color-profile=srgb", "about:blank",
], { stdio: "ignore" });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function getWsUrl() {
  for (let i = 0; i < 50; i++) {
    try {
      const r = await fetch(`http://127.0.0.1:${port}/json/version`);
      return (await r.json()).webSocketDebuggerUrl;
    } catch { await sleep(200); }
  }
  throw new Error("browser did not start");
}

class CDP {
  constructor(ws) {
    this.ws = ws; this.id = 0; this.pending = new Map(); this.handlers = [];
    ws.onmessage = (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        msg.error ? reject(new Error(msg.error.message)) : resolve(msg.result);
      } else if (msg.method) {
        this.handlers.forEach((h) => h(msg));
      }
    };
  }
  send(method, params = {}, sessionId) {
    const id = ++this.id;
    this.ws.send(JSON.stringify({ id, method, params, sessionId }));
    return new Promise((resolve, reject) => {
      const t = setTimeout(() => { this.pending.delete(id); reject(new Error(`CDP timeout: ${method}`)); }, 30000);
      this.pending.set(id, { resolve: (v) => { clearTimeout(t); resolve(v); }, reject: (e) => { clearTimeout(t); reject(e); } });
    });
  }
  on(h) { this.handlers.push(h); }
}

const b64 = (s) => Buffer.from(s).toString("base64");

async function run() {
  const ws = new WebSocket(await getWsUrl());
  await new Promise((r) => (ws.onopen = r));
  const cdp = new CDP(ws);
  mkdirSync(outDir, { recursive: true });
  const consoleLog = [];

  for (const shot of SHOTS.filter((s) => !filter || s.name.includes(filter))) {
    const { targetId } = await cdp.send("Target.createTarget", { url: "about:blank" });
    const { sessionId } = await cdp.send("Target.attachToTarget", { targetId, flatten: true });
    const S = (m, p) => cdp.send(m, p, sessionId);

    await S("Page.enable"); await S("Runtime.enable");
    await S("Emulation.setDeviceMetricsOverride", {
      width: shot.width, height: shot.height, deviceScaleFactor: 1, mobile: shot.width < 768,
    });
    if (shot.reducedMotion) {
      await S("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] });
    }

    // Intercept: supabase (always) + /search (fixture) so nothing reaches prod services.
    await S("Fetch.enable", { patterns: [{ urlPattern: "*supabase.co*" }, { urlPattern: "*/search\\?*", resourceType: "Fetch" }, { urlPattern: "*/search\\?*", resourceType: "XHR" }] });
    cdp.on(async (msg) => {
      if (msg.sessionId !== sessionId || msg.method !== "Fetch.requestPaused") return;
      const { requestId, request } = msg.params;
      const cors = [
        { name: "Access-Control-Allow-Origin", value: "*" },
        { name: "Access-Control-Allow-Headers", value: "*" },
        { name: "Content-Type", value: "application/json" },
      ];
      let status = 200, body = "[]";
      if (request.method === "OPTIONS") {
        S("Fetch.fulfillRequest", { requestId, responseCode: 204, responseHeaders: [...cors, { name: "Access-Control-Allow-Methods", value: "*" }], body: "" }).catch(() => {});
        return;
      }
      if (/\/search\?/.test(request.url) && !/\.tsx?(\?|$)/.test(new URL(request.url).pathname)) {
        if (shot.searchMode === "fail") { status = 502; body = JSON.stringify({ detail: "Google Places request was denied (REQUEST_DENIED)." }); }
        else body = JSON.stringify(FIXTURE_SEARCH);
        await sleep(shot.searchDelay ?? 600);
      } else if (request.url.includes("/auth/v1/user")) {
        body = JSON.stringify(fixtureSession().user);
      } else if (request.url.includes("/rpc/")) {
        body = "null";
      }
      S("Fetch.fulfillRequest", { requestId, responseCode: status, responseHeaders: cors, body: b64(body) }).catch(() => {});
    });

    cdp.on((msg) => {
      if (msg.sessionId !== sessionId) return;
      if (msg.method === "Runtime.exceptionThrown") consoleLog.push(`[${shot.name}] EXCEPTION ${msg.params.exceptionDetails.exception?.description ?? msg.params.exceptionDetails.text}`);
      if (msg.method === "Runtime.consoleAPICalled" && (process.env.SHOOT_DEBUG || ["error", "warning"].includes(msg.params.type))) {
        consoleLog.push(`[${shot.name}] ${msg.params.type}: ${msg.params.args.map((a) => a.value ?? a.description ?? "").join(" ").slice(0, 300)}`);
      }
    });

    // Seed storage on the app origin before the app boots.
    await S("Page.navigate", { url: `${baseUrl}/robots.txt` });
    await sleep(800);
    const seed = { ...(shot.auth ? seedLocalStorage() : {}), ...(shot.storage ?? {}) };
    await S("Runtime.evaluate", {
      expression: `localStorage.clear(); ${Object.entries(seed).map(([k, v]) => `localStorage.setItem(${JSON.stringify(k)}, ${JSON.stringify(v)});`).join("")}`,
    });

    await S("Page.navigate", { url: baseUrl + shot.path });
    await sleep(shot.wait ?? 2200);
    for (const step of shot.steps ?? []) {
      if (typeof step === "number") { await sleep(step); continue; }
      const r = await S("Runtime.evaluate", { expression: step, awaitPromise: true }).catch((e) => ({ exceptionDetails: { exception: { description: e.message } } }));
      if (r.exceptionDetails) consoleLog.push(`[${shot.name}] step failed: ${step.slice(0, 80)} -> ${r.exceptionDetails.exception?.description}`);
      await sleep(500);
    }

    // Horizontal overflow check (a common responsive bug).
    const { result } = await S("Runtime.evaluate", {
      expression: "JSON.stringify({sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, h: document.documentElement.scrollHeight, root: (document.getElementById('root')?.innerHTML.length ?? -1), text: document.body.innerText.slice(0, 160), url: location.href})",
      returnByValue: true,
    });
    const dims = JSON.parse(result.value);
    if (dims.root < 50) consoleLog.push(`[${shot.name}] BLANK RENDER (root html ${dims.root} chars) at ${dims.url}: ${JSON.stringify(dims.text)}`);
    if (process.env.SHOOT_DEBUG) console.log(shot.name, dims);
    if (dims.sw > dims.cw + 1) consoleLog.push(`[${shot.name}] HORIZONTAL OVERFLOW: scrollWidth ${dims.sw} > ${dims.cw}`);

    const shotParams = { format: "png", captureBeyondViewport: !!shot.fullPage };
    if (shot.fullPage) {
      const h = Math.min(dims.h, 9000);
      await S("Emulation.setDeviceMetricsOverride", { width: shot.width, height: h, deviceScaleFactor: 1, mobile: shot.width < 768 });
      await sleep(700);
    }
    const { data } = await S("Page.captureScreenshot", shotParams);
    const file = path.join(outDir, `${shot.name}.png`);
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, Buffer.from(data, "base64"));
    console.log("captured", file);
    await cdp.send("Target.closeTarget", { targetId });
  }
  writeFileSync(path.join(outDir, "console-log.txt"), consoleLog.join("\n") || "(no console errors, warnings or overflow detected)");
  console.log(consoleLog.join("\n"));
  ws.close();
}

run().catch((e) => { console.error(e); process.exitCode = 1; }).finally(() => {
  browser.kill();
  setTimeout(() => { try { rmSync(profile, { recursive: true, force: true }); } catch { /* locked */ } }, 1500);
});

// Builds brand assets from the master AutoReach logo PNG using a headless
// browser canvas (no image libraries needed).
//   node scripts/ui-audit/logo-assets.mjs <master.png> <outDir>
import { spawn } from "node:child_process";
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import path from "node:path";
import os from "node:os";

const [, , master, outDir] = process.argv;
const exe = ["C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Google/Chrome/Application/chrome.exe"].find(existsSync);
const port = 9850 + Math.floor(Math.random() * 100);
const browser = spawn(exe, ["--headless=new", `--remote-debugging-port=${port}`, `--user-data-dir=${path.join(os.tmpdir(), "logo-" + port)}`, "about:blank"], { stdio: "ignore" });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const pageScript = (dataUrl) => `(async () => {
  const img = new Image(); img.src = ${JSON.stringify(dataUrl)}; await img.decode();
  const W = img.width, H = img.height;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d'); g.drawImage(img, 0, 0);
  const px = g.getImageData(0, 0, W, H).data;
  // "ink" = visible and not near-white
  const ink = (x, y) => { const i = (y * W + x) * 4; return px[i+3] > 40 && !(px[i] > 235 && px[i+1] > 235 && px[i+2] > 235); };
  let x0 = W, x1 = 0, y0 = H, y1 = 0; const colHas = new Array(W).fill(false);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (ink(x, y)) { colHas[x] = true; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  // widest empty column run inside the logo = gap between mark and wordmark
  let best = [0, 0], run = null;
  for (let x = x0; x <= x1; x++) { if (!colHas[x]) { run ??= x; } else if (run !== null) { if (x - run > best[1] - best[0]) best = [run, x]; run = null; } }
  const markEnd = best[0], wordStart = best[1];
  const bounds = (xa, xb) => { let a = H, b = 0; for (let y = 0; y < H; y++) for (let x = xa; x <= xb; x++) if (ink(x, y)) { if (y < a) a = y; if (y > b) b = y; break; } return [a, b]; };
  const [my0, my1] = bounds(x0, markEnd);
  const sample = (x, y) => { const i = (y * W + x) * 4; return [px[i], px[i+1], px[i+2], px[i+3]]; };

  const crop = (sx, sy, sw, sh, pad, opts = {}) => {
    const o = document.createElement('canvas'); o.width = sw + pad * 2; o.height = sh + pad * 2;
    const og = o.getContext('2d'); og.drawImage(c, sx, sy, sw, sh, pad, pad, sw, sh);
    const d = og.getImageData(0, 0, o.width, o.height); const p = d.data;
    for (let i = 0; i < p.length; i += 4) {
      const r = p[i], gg = p[i+1], b = p[i+2];
      // white background -> transparent (soft edge keeps anti-aliasing)
      const minc = Math.min(r, gg, b);
      if (minc > 200 && Math.max(r,gg,b) - minc < 18) { p[i+3] = Math.round(p[i+3] * Math.max(0, (255 - minc) / 55)); }
      // dark variant: charcoal ink -> near-white, keep blues
      if (opts.dark && b - r < 60 && Math.max(r, gg, b) < 120) { p[i] = 248; p[i+1] = 250; p[i+2] = 252; }
    }
    og.putImageData(d, 0, 0); return o;
  };
  const square = (src, size, bg, padRatio) => {
    const o = document.createElement('canvas'); o.width = o.height = size; const og = o.getContext('2d');
    if (bg) { og.fillStyle = bg; og.fillRect(0, 0, size, size); }
    const inner = size * (1 - padRatio * 2); const s = Math.min(inner / src.width, inner / src.height);
    og.imageSmoothingQuality = 'high';
    og.drawImage(src, (size - src.width * s) / 2, (size - src.height * s) / 2, src.width * s, src.height * s);
    return o.toDataURL('image/png');
  };
  const scaleH = (src, h) => { const o = document.createElement('canvas'); const k = h / src.height; o.width = Math.round(src.width * k); o.height = h; const og = o.getContext('2d'); og.imageSmoothingQuality = 'high'; og.drawImage(src, 0, 0, o.width, o.height); return o; };
  const full = crop(x0, y0, x1 - x0 + 1, y1 - y0 + 1, 4);
  const fullDark = crop(x0, y0, x1 - x0 + 1, y1 - y0 + 1, 4, { dark: true });
  const mark = crop(x0, my0, markEnd - x0, my1 - my0 + 1, 4);
  return JSON.stringify({
    info: { W, H, box: [x0, y0, x1, y1], markEnd, wordStart, markBox: [x0, my0, markEnd, my1],
      samples: { markTop: sample(x0 + 120, my0 + 20), markBottomRight: sample(markEnd - 60, my1 - 8), auto: sample(wordStart + 60, y1 - 30), reach: sample(x1 - 40, y1 - 40), corner: sample(2, 2) } },
    files: {
      'autoreach-logo.png': scaleH(full, 128).toDataURL('image/png'),
      'autoreach-logo-dark.png': scaleH(fullDark, 128).toDataURL('image/png'),
      'autoreach-mark.png': scaleH(mark, 160).toDataURL('image/png'),
      'favicon-32.png': square(mark, 32, null, 0.02),
      'favicon-192.png': square(mark, 192, '#FFFFFF', 0.14),
      'icon-512.png': square(mark, 512, '#FFFFFF', 0.14),
      'apple-touch-icon.png': square(mark, 180, '#FFFFFF', 0.14),
    },
  });
})()`;

(async () => {
  let ws;
  for (let i = 0; i < 50 && !ws; i++) { try { ws = (await (await fetch(`http://127.0.0.1:${port}/json/version`)).json()).webSocketDebuggerUrl; } catch { await sleep(200); } }
  const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  const sock = new WebSocket(targets.find((t) => t.type === "page").webSocketDebuggerUrl);
  await new Promise((r) => (sock.onopen = r));
  const dataUrl = "data:image/png;base64," + readFileSync(master).toString("base64");
  sock.send(JSON.stringify({ id: 1, method: "Runtime.evaluate", params: { expression: pageScript(dataUrl), awaitPromise: true, returnByValue: true } }));
  const msg = await new Promise((r) => (sock.onmessage = (e) => r(JSON.parse(e.data))));
  if (msg.result.exceptionDetails) throw new Error(JSON.stringify(msg.result.exceptionDetails));
  const out = JSON.parse(msg.result.result.value);
  mkdirSync(outDir, { recursive: true });
  for (const [name, url] of Object.entries(out.files)) writeFileSync(path.join(outDir, name), Buffer.from(url.split(",")[1], "base64"));
  console.log(JSON.stringify(out.info, null, 1));
  sock.close(); browser.kill();
})().catch((e) => { console.error(e); browser.kill(); process.exitCode = 1; });

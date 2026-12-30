// TankField mobile cost probe: serves dist/, opens a phone-sized page (mobile tier),
// starts a solo battle and reports frame rate, draw calls, triangles and canvas/scene
// resolution over a fixed window, plus a screenshot.
//   node tools/tf-mobile-perf.mjs [--seconds 10] [--out /tmp/tf] [--query "lite=0"] [--map verdant]
import { preview } from 'vite';
import puppeteer from 'puppeteer';
import { mkdirSync, writeFileSync } from 'node:fs';

const arg = (n, d) => { const i = process.argv.indexOf(`--${n}`); return i >= 0 ? process.argv[i + 1] : d; };
const seconds = Number(arg('seconds', '10'));
const out = arg('out', '/tmp/tf');
const query = arg('query', '');
const mapId = arg('map', 'verdant');
const specId = arg('tank', 'm1a2');
mkdirSync(out, { recursive: true });

const server = await preview({ preview: { port: 4179, strictPort: true }, logLevel: 'error' });
const browser = await puppeteer.launch({
  executablePath: '/usr/bin/google-chrome',
  headless: true,
  protocolTimeout: 900000,
  args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'],
});
try {
  const page = await browser.newPage();
  await page.emulate({
    userAgent: 'Mozilla/5.0 (Linux; Android 13; Mobile) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36',
    viewport: { width: 800, height: 360, deviceScaleFactor: 3, isMobile: true, hasTouch: true, isLandscape: true },
  });
  const logs = [];
  page.on('console', (m) => { const t = m.text(); if (/error|quality|warn/i.test(t)) logs.push(t.slice(0, 300)); });
  page.on('pageerror', (e) => logs.push('PAGEERROR ' + String(e).slice(0, 300)));
  const outside = new Set();
  page.on('request', (rq) => { const u = rq.url(); if (!/^(http:\/\/localhost|data:|blob:)/.test(u)) outside.add(u.slice(0, 120)); });
  page.on('requestfailed', (rq) => { if (/localhost/.test(rq.url())) logs.push('FAILED ' + rq.url().slice(0, 160)); });
  page.on('response', (rs) => { if (rs.status() >= 400) logs.push(`HTTP ${rs.status()} ${rs.url().slice(0, 160)}`); });
  await page.goto(`http://localhost:4179/?tier=mobile${query ? '&' + query : ''}`, { waitUntil: 'load', timeout: 180000 });
  await page.waitForFunction('window.__DEBUG && window.__DEBUG.beginSoloBattle', { timeout: 180000 });
  await new Promise((r) => setTimeout(r, 3000));
  if (process.argv.includes('--shots')) {
    await page.screenshot({ path: `${out}/boot.png` });
    await page.waitForFunction('document.querySelector("#cot-boot-gate.on") || !document.getElementById("cot-boot")', { timeout: 600000, polling: 2000 }).catch(() => {});
    await page.screenshot({ path: `${out}/gate.png` });
    await page.touchscreen.tap(400, 300);
    await new Promise((r) => setTimeout(r, 8000));
    await page.screenshot({ path: `${out}/garage.png` });
  }
  const t0 = Date.now();
  await page.evaluate((s, m) => { window.__tfEntry = window.__DEBUG.beginSoloBattle({ specId: s, mapId: m }); }, specId, mapId);
  await page.waitForFunction('window.__DEBUG.game.phase === "battle" && window.__DEBUG.game.preBattleS <= 0', { timeout: 600000, polling: 2000 });
  const entryS = (Date.now() - t0) / 1000;
  await new Promise((r) => setTimeout(r, 2000));
  const stats = await page.evaluate((sec) => new Promise((resolve) => {
    const r = window.__DEBUG.renderer;
    const calls = [], tris = [], gaps = [];
    let last = performance.now();
    const t0 = last;
    const origRender = r.render.bind(r);
    let frameCalls = 0, frameTris = 0, passes = 0;
    r.info.autoReset = false;
    function frame(now) {
      gaps.push(now - last); last = now;
      calls.push(r.info.render.calls); tris.push(r.info.render.triangles);
      r.info.reset();
      if (now - t0 < sec * 1000) requestAnimationFrame(frame);
      else {
        r.info.autoReset = true;
        const med = (a) => { const s = a.slice().sort((x, y) => x - y); return s[Math.floor(s.length / 2)] || 0; };
        const canvas = r.domElement;
        resolve({
          frames: gaps.length, fps: +(gaps.length / sec).toFixed(1), gapMedMs: +med(gaps).toFixed(1),
          callsMed: med(calls), trisMed: med(tris),
          canvas: `${canvas.width}x${canvas.height}`, pixelRatio: r.getPixelRatio(),
          preset: window.__DEBUG.quality.resolvePresetName(),
          shadows: r.shadowMap.enabled,
        });
      }
    }
    requestAnimationFrame(frame);
  }), seconds);
  stats.entryS = entryS;
  await page.screenshot({ path: `${out}/battle.png` });
  stats.outside = [...outside];
  console.log(JSON.stringify(stats));
  writeFileSync(`${out}/stats.json`, JSON.stringify({ stats, logs }, null, 1));
  if (logs.length) console.log(logs.slice(0, 15).join('\n'));
} finally {
  await browser.close();
  server.httpServer.close();
}

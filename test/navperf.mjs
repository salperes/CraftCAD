// Navigation smoothness: replays wheel zoom and middle-button pan with real mouse events on a
// drawing, reports frame intervals, slow calls (render, hover pick, GL rebuild) and CPU self time.
// Usage: node test/navperf.mjs <playwright module path> <drawing> [profile.json]
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
const require = createRequire(import.meta.url);
const [, , pw, file, outJson] = process.argv;
const { chromium } = require(pw);
const browser = await chromium.launch({ args: ['--enable-gpu-rasterization', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
page.on('pageerror', (e) => console.log('pageerror:', e.message));
await page.goto('http://127.0.0.1:5173/');
await page.waitForSelector('.ribbon');
await page.evaluate(() => { const i = document.createElement('input'); i.type = 'file'; i.id = 'tf'; document.body.append(i); });
await page.setInputFiles('#tf', file);
await page.evaluate(() => { const f = document.getElementById('tf').files[0]; const dt = new DataTransfer(); dt.items.add(f); document.querySelector('.canvas-wrap').dispatchEvent(new DragEvent('drop', { dataTransfer: dt, bubbles: true })); });
await page.waitForFunction(() => window.craftcad.doc.entities.size > 0, null, { timeout: 120000 });
await page.waitForTimeout(1500);

// Instrument hot paths and record frames.
await page.evaluate(() => {
  const ed = window.craftcad;
  const slow = [];
  window.__slow = slow;
  const wrap = (obj, name, label) => {
    const orig = obj[name].bind(obj);
    obj[name] = (...a) => { const t0 = performance.now(); const r = orig(...a); const dt = performance.now() - t0; if (dt > 8) slow.push({ fn: label, ms: +dt.toFixed(1), t: +t0.toFixed(0) }); return r; };
  };
  wrap(ed.renderer, 'render', 'render');
  wrap(ed.renderer, 'renderOverlay', 'overlay');
  wrap(ed, 'updateCursor', 'updateCursor');
  wrap(ed, 'pickAt', 'pickAt');
  const gl = ed.renderer.gl;
  if (gl) wrap(gl, 'build', 'glBuild');
  const frames = [];
  window.__frames = frames;
  let last = performance.now();
  const tick = (t) => { frames.push(+(t - last).toFixed(1)); last = t; if (!window.__stop) requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
});

const cdp = await page.context().newCDPSession(page);
await cdp.send('Profiler.enable');
await cdp.send('Profiler.setSamplingInterval', { interval: 200 });
await cdp.send('Profiler.start');

const box = await (await page.$('.overlay-canvas')).boundingBox();
const cx = box.x + box.width / 2, cy = box.y + box.height / 2;
await page.mouse.move(cx, cy);
// Zoom in toward several spots, pan around, zoom out — like normal navigation.
for (const [dx, dy] of [[0, 0], [200, -120], [-300, 100]]) {
  await page.mouse.move(cx + dx, cy + dy, { steps: 5 });
  for (let i = 0; i < 14; i++) { await page.mouse.wheel(0, -120); await page.waitForTimeout(25); }
  await page.mouse.down({ button: 'middle' });
  for (let i = 0; i < 40; i++) { await page.mouse.move(cx + dx + i * 9, cy + dy + Math.sin(i / 5) * 60); await page.waitForTimeout(16); }
  await page.mouse.up({ button: 'middle' });
  for (let i = 0; i < 14; i++) { await page.mouse.wheel(0, 120); await page.waitForTimeout(25); }
}
// Plain cursor moves (hover) while zoomed out.
for (let i = 0; i < 60; i++) { await page.mouse.move(cx - 400 + i * 12, cy + Math.cos(i / 6) * 150); await page.waitForTimeout(16); }
await page.waitForTimeout(300);

const { profile } = await cdp.send('Profiler.stop');
const res = await page.evaluate(() => { window.__stop = true; return { frames: window.__frames, slow: window.__slow, n: window.craftcad.doc.entities.size }; });

// Self time per function.
const byId = new Map(profile.nodes.map((n) => [n.id, n]));
const self = new Map();
const dts = profile.timeDeltas;
profile.samples.forEach((id, i) => {
  const n = byId.get(id);
  const cf = n.callFrame;
  const key = `${cf.functionName || '(anon)'} ${cf.url.split('/').pop()}:${cf.lineNumber + 1}`;
  self.set(key, (self.get(key) ?? 0) + (dts[i] ?? 0) / 1000);
});
const top = [...self].sort((a, b) => b[1] - a[1]).slice(0, 25).map(([k, v]) => `${v.toFixed(0).padStart(6)} ms  ${k}`);
const f = res.frames.slice(2);
const sorted = [...f].sort((a, b) => a - b);
const summary = {
  entities: res.n, frames: f.length, median: sorted[Math.floor(sorted.length / 2)], p95: sorted[Math.floor(sorted.length * 0.95)], max: sorted.at(-1),
  over50: f.filter((x) => x > 50).length, over100: f.filter((x) => x > 100).length,
  slowByFn: Object.entries(res.slow.reduce((a, s) => { (a[s.fn] ??= []).push(s.ms); return a; }, {})).map(([k, v]) => `${k}: n=${v.length} max=${Math.max(...v)} sum=${v.reduce((x, y) => x + y, 0).toFixed(0)}`),
  worst: [...res.slow].sort((a, b) => b.ms - a.ms).slice(0, 12),
};
console.log(JSON.stringify(summary, null, 1));
console.log(top.join('\n'));
if (outJson) writeFileSync(outJson, JSON.stringify(profile));
await browser.close();

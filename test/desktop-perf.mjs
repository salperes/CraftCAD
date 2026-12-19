// npm run build, then node_modules/.bin/electron test/desktop-perf.mjs
// Synthetic workloads, no user drawings. Render timings measure CPU submission, not GPU completion.
import { app, BrowserWindow } from 'electron';
import { startServer } from '../server/serve.mjs';

async function measure() {
  const { doc, view, renderer, selection } = window.craftcad;
  const line = (i) => {
    const x = (i % 500) * 4, y = Math.floor(i / 500) * 4;
    return { type: 'line', p1: { x, y }, p2: { x: x + 3, y: y + 2 } };
  };
  const results = { webgl: !!renderer.gl, dpr: renderer.dpr };
  const frame = () => new Promise(resolve => requestAnimationFrame(resolve));
  const stats = (samples) => {
    samples.sort((a, b) => a - b);
    const rank = p => +samples[Math.floor(samples.length * p)].toFixed(2);
    return { median: rank(0.5), p95: rank(0.95) };
  };
  for (let i = 0; i < 300000; i++) doc.loadEntity(line(i));
  doc.emit('all');
  view.fit(doc.extents());
  await frame();
  const pan = async () => {
    const renderMs = [], intervalMs = [];
    let prev = await frame();
    for (let i = 0; i < 65; i++) {
      view.panPixels(i % 2 ? 4 : -4, 0);
      const t = performance.now();
      renderer.render(doc, view, selection);
      const ms = performance.now() - t;
      const now = await frame();
      if (i >= 5) { renderMs.push(ms); intervalMs.push(now - prev); }
      prev = now;
    }
    return { renderMs: stats(renderMs), intervalMs: stats(intervalMs) };
  };
  results.pan300k = await pan();
  const center = { x: view.w / 2, y: view.h / 2 };
  if (renderer.gl) {
    const gl = renderer.gl, build = gl.build.bind(gl);
    let rebuilds = 0;
    gl.build = (...args) => { rebuilds++; return build(...args); };
    const zoom = [];
    for (let i = 0; i < 40; i++) {
      const t = performance.now();
      window.craftcad.onWheel(center, i < 20 ? -120 : 120);
      renderer.render(doc, view, selection);
      zoom.push(performance.now() - t);
    }
    results.zoomMaxMs = +Math.max(...zoom).toFixed(2);
    results.zoomRebuilds = rebuilds;
    gl.build = build;
  }
  view.zoomAt(center, 16);
  results.panZoom16 = await pan();
  if (renderer.gl) {
    const box = doc.box.bind(doc);
    let checks = 0;
    doc.box = e => { checks++; return box(e); };
    renderer.render(doc, view, selection);
    doc.box = box;
    results.recheckedBounds = checks;
  }
  const edits = [];
  for (let run = 0; run < 5; run++) {
    const t = performance.now();
    doc.begin('paste');
    for (let i = 0; i < 20000; i++) doc.add(line(i));
    doc.commit();
    edits.push(performance.now() - t);
    doc.undo();
  }
  results.add20kMs = stats(edits);
  if (renderer.gl) {
    doc.reset();
    const child = { ...line(0), id: 9000, color: 256, layer: '0', ltype: 'ByLayer' };
    doc.blocks.set('B', { name: 'B', base: { x: 0, y: 0 }, entities: [child] });
    const block = doc.loadEntity({ type: 'insert', name: 'B', p: { x: 0, y: 0 }, sx: 1, sy: 1, rot: 0, attribs: [] });
    const dashed = doc.loadEntity({ ...line(2), ltype: 'DASHED' });
    doc.loadEntity({ type: 'circle', c: { x: 4, y: 3 }, r: 1 });
    doc.emit('all');
    view.fit(doc.extents());
    const render = () => renderer.render(doc, view, selection);
    render();
    const segments = renderer.gl.segments;
    if (segments < 4 || !renderer.gl.canvasEntities.includes(dashed)) throw new Error('Missing mixed geometry');
    const get = doc.blocks.get.bind(doc.blocks);
    let visits = 0;
    doc.blocks.get = name => { visits++; return get(name); };
    view.panPixels(1, 0);
    render();
    doc.blocks.get = get;
    results.blockRevisits = visits;
    renderer.navAt = -Infinity;
    view.zoomAt(center, 16);
    render();
    if (renderer.gl.segments <= segments) throw new Error('Circle failed to refine after zoom');
    doc.update({ ...block, layer: 'hidden' });
    doc.addLayerQuiet('hidden').on = false;
    doc.update({ ...dashed, ltype: 'Continuous' });
    doc.commit();
    render();
    if (renderer.gl.canvasEntities.length) throw new Error('Stale Canvas entries after edit');
    doc.undo();
    render();
    if (!renderer.gl.canvasEntities.includes(dashed)) throw new Error('Missing dashed line after undo');
    const text = { ...child, type: 'text', text: 'CAD', p: { x: 1, y: 1 }, h: 0.5, rot: 0, halign: 0, valign: 0, wf: 1 };
    doc.blocks.get('B').entities.push(text, { ...child, ltype: 'DASHED' });
    doc.invalidateBoxes();
    doc.emit('all');
    view.fit(doc.extents());
    const draw = renderer.drawEntity.bind(renderer);
    const members = [];
    renderer.drawEntity = (ctx, e, ...rest) => {
      if (e.id === child.id) members.push(e.type);
      return draw(ctx, e, ...rest);
    };
    render();
    renderer.drawEntity = draw;
    if (members.join() !== 'text,line') throw new Error('Incorrect Canvas pass for mixed block: ' + members);
  }
  return results;
}

app.whenReady().then(async () => {
  setTimeout(() => { console.error('Benchmark timed out'); app.exit(1); }, 30000);
  const { port } = await startServer({ port: 0 });
  const win = new BrowserWindow({ width: 1600, height: 900, show: false,
    webPreferences: { offscreen: true, backgroundThrottling: false, partition: 'benchmark' } });
  win.webContents.on('paint', () => {});
  await win.loadURL('http://127.0.0.1:' + port);
  console.log('Electron', process.versions.electron, app.getGPUFeatureStatus().webgl);
  const results = await win.webContents.executeJavaScript('(' + measure.toString() + ')()');
  console.log(JSON.stringify(results, null, 2));
  if (results.recheckedBounds || results.zoomRebuilds) throw new Error('Pan/zoom reprocessed static lines');
  if (results.blockRevisits) throw new Error('Pan retraversed a GL-only block');
  app.exit(0);
}).catch(error => {
  console.error(error);
  app.exit(1);
});

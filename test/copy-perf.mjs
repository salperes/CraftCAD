// npm run build && npx electron test/copy-perf.mjs
// Measure the actual editor loop in an isolated session. Never touch the user's clipboard.
import { app, BrowserWindow } from 'electron';
import { startServer } from '../server/serve.mjs';

async function measure(count) {
  const ed = window.craftcad;
  const { doc, view, renderer } = ed;
  const frame = () => new Promise(resolve => requestAnimationFrame(resolve));
  const check = (value, message) => { if (!value) throw new Error(message); };
  const samples = async move => {
    const intervals = [];
    let prev = await frame();
    for (let i = 0; i < 33; i++) {
      move(i);
      const now = await frame();
      if (i >= 3) intervals.push(now - prev);
      prev = now;
    }
    intervals.sort((a, b) => a - b);
    return { medianMs: +intervals[15].toFixed(1), p95Ms: +intervals[28].toFixed(1) };
  };
  for (let i = 0; i < count; i++) {
    const x = (i % 400) * 2, y = Math.floor(i / 400) * (250 / Math.ceil(count / 400));
    doc.loadEntity({ type: 'line', p1: { x, y }, p2: { x: x + 1, y: y + 1 } });
  }
  // A marker beyond the old 2,000-object preview limit, well away from the cursor.
  const marker = doc.loadEntity({ type: 'circle', c: { x: 820, y: 280 }, r: 12 });
  const n = doc.entities.size;
  doc.emit('all');
  view.fit({ minX: -200, minY: -100, maxX: 1200, maxY: 600 });
  await frame();
  await frame();
  await frame();
  const out = { count: n };
  const get = doc.get.bind(doc);
  let reads = 0;
  doc.get = id => { reads++; return get(id); };
  const t = performance.now();
  await ed.runCommand('SELECTALL');
  out.selectCommandMs = +(performance.now() - t).toFixed(1);
  out.selectionReads = reads;
  doc.get = get;
  await frame();
  out.selectMs = +(performance.now() - t).toFixed(1);
  out.panSelected = await samples(i => {
    view.panPixels(i % 2 ? -2 : 2, 0);
    ed.redraw();
  });
  const drag = i => ed.onMouseMove(view.toScreen({ x: i * 2, y: 35 }), 0);
  const markerVisible = () => {
    const p = view.toScreen({ x: 832 + ed.cursorPt.x, y: 280 + ed.cursorPt.y });
    const pixels = renderer.octx.getImageData(Math.round(p.x * renderer.dpr) - 4, Math.round(p.y * renderer.dpr) - 4, 9, 9).data;
    return pixels.some((v, i) => i % 4 === 3 && v > 0);
  };
  const copy = ed.runCommand('COPY');
  await frame();
  ed.submit('0,0');
  await frame();
  out.copy = await samples(drag);
  out.copyMarker = markerVisible();
  ed.submit('51,74');
  await frame();
  ed.submit('');
  await copy;
  const verify = () => {
    const last = [...doc.entities.values()].at(-1);
    check(doc.entities.size === n * 2 && last.c.x === 871 && last.c.y === 354, 'Incomplete or misplaced copy');
    doc.undo();
    check(doc.entities.size === n && doc.get(marker.id) === marker, 'Incorrect undo');
  };
  verify();
  await ed.runCommand('SELECTALL');
  const start = performance.now();
  await ed.runCommand('COPYCLIP');
  out.clipMs = +(performance.now() - start).toFixed(1);
  const paste = ed.runCommand('PASTECLIP');
  await frame();
  out.paste = await samples(drag);
  out.pasteMarker = markerVisible();
  out.temporaryEntities = ed.preview.length;
  const reposition = (x, y) => ed.onMouseMove(view.toScreen({ x, y }), 0);
  reposition(-550, 90);
  await frame();
  check(markerVisible(), 'Missing geometry after leaving the cached area');
  ed.onWheel(view.toScreen({ x: 270, y: 370 }), -120);
  reposition(-550, 90);
  await frame();
  check(markerVisible(), 'Missing geometry after zoom');
  ed.submit('51,74');
  await paste;
  verify();
  const cancel = ed.runCommand('PASTECLIP');
  await frame();
  await ed.cancel();
  await cancel;
  await frame();
  check(doc.entities.size === n && !markerVisible(), 'Cancel left a preview or changed the drawing');
  doc.reset();
  doc.emit('all');
  view.fit({ minX: -200, minY: -100, maxX: 1200, maxY: 600 });
  const block = ed.runCommand('PASTEBLOCK');
  await frame();
  reposition(50, 50);
  await frame();
  check(markerVisible(), 'Missing block preview');
  ed.submit('51,74');
  await block;
  const insert = [...doc.entities.values()][0];
  check(insert.type === 'insert' && doc.blocks.get(insert.name).entities.length === n, 'Incomplete pasted block');
  ed.selectIds([insert.id]);
  const move = ed.runCommand('MOVE');
  await frame();
  ed.submit('51,74');
  await frame();
  const blockDrag = () => {
    let ms = 0;
    return samples(i => {
      const start = performance.now();
      reposition(110 + i * 2, 140);
      ms += performance.now() - start;
    }).then(t => ({ ...t, cursorMs: +(ms / 33).toFixed(2) }));
  };
  out.blockMove = await blockDrag();
  ed.settings.osnap = false;
  out.blockNoSnap = await blockDrag();
  ed.settings.osnap = true;
  ed.submit('100,120');
  await move;
  check(doc.get(insert.id).p.x === 100 && doc.get(insert.id).p.y === 120, 'Incorrect block translation');
  return out;
}

app.whenReady().then(async () => {
  setTimeout(() => app.exit(1), 60000);
  const { port } = await startServer({ port: 0 });
  const win = new BrowserWindow({ width: 1600, height: 900, show: false,
    webPreferences: { offscreen: true, backgroundThrottling: false, partition: 'copy-test' } });
  await win.loadURL('http://127.0.0.1:' + port);
  const count = Number(process.argv[2] || 50000);
  const result = await win.webContents.executeJavaScript('(' + measure.toString() + ')(' + count + ')');
  console.log(JSON.stringify(result, null, 2));
  if (result.selectionReads > 2 * result.count) throw new Error('Selection repeatedly scanned for UI');
  if (!result.copyMarker || !result.pasteMarker || result.temporaryEntities) throw new Error('Preview incomplete or recreated per move');
  app.exit(0);
}).catch(error => { console.error(error); app.exit(1); });

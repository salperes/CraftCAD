// Copy/paste between two open drawings: Ctrl+C in one tab, Ctrl+V in another tab of the same browser.
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require(process.argv[2]);
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1600, height: 900 } });
const open = async () => {
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('pageerror:', e.message));
  await page.goto('http://localhost:5173/');
  await page.waitForSelector('.ribbon');
  return page;
};
const a = await open();
await a.evaluate(() => localStorage.removeItem('craftcad.clipboard.v1'));
const b = await open();

// Drawing A: a block with a nested block on its own layer and linetype.
await a.evaluate(() => {
  const ed = window.craftcad, doc = ed.doc;
  doc.fileName = 'A.dxf';
  doc.addLayerQuiet('Çerçeve', 3, 'HIDDEN');
  doc.blocks.set('INNER', { name: 'INNER', base: { x: 0, y: 0 }, entities: [{ id: 900, type: 'circle', c: { x: 0, y: 0 }, r: 10, layer: '0', color: 256, ltype: 'ByLayer' }] });
  doc.blocks.set('TITLE', { name: 'TITLE', base: { x: 0, y: 0 }, entities: [{ id: 901, type: 'insert', name: 'INNER', p: { x: 50, y: 50 }, sx: 1, sy: 1, rot: 0, attribs: [], layer: 'Çerçeve', color: 256, ltype: 'ByLayer' }] });
  const ins = doc.add({ type: 'insert', name: 'TITLE', p: { x: 0, y: 0 }, sx: 1, sy: 1, rot: 0, attribs: [], layer: 'Çerçeve' });
  doc.add({ type: 'line', p1: { x: 0, y: 0 }, p2: { x: 100, y: 0 }, layer: 'Çerçeve' });
  doc.commit();
  ed.view.fit({ minX: -50, minY: -50, maxX: 200, maxY: 150 });
  ed.selectIds([...doc.entities.keys()]);
  void ins;
});
await a.bringToFront();
await a.keyboard.press('Control+C');
await a.waitForTimeout(200);

await b.bringToFront();
const before = await b.evaluate(() => ({ clip: window.craftcad.clipboard?.ents.length ?? 0, ents: window.craftcad.doc.entities.size }));
await b.evaluate(() => window.craftcad.view.fit({ minX: -50, minY: -50, maxX: 400, maxY: 300 }));
await b.keyboard.press('Control+V');
await b.waitForTimeout(150);
await b.keyboard.type('200,100', { delay: 10 });
await b.keyboard.press('Enter');
await b.waitForTimeout(200);
const after = await b.evaluate(() => {
  const doc = window.craftcad.doc;
  const ents = [...doc.entities.values()];
  const ins = ents.find((e) => e.type === 'insert');
  const box = ins ? doc.box(ins) : null;
  return {
    types: ents.map((e) => e.type).sort().join(','),
    layer: doc.layers.get('Çerçeve')?.color ?? null,
    blocks: [...doc.blocks.keys()].filter((n) => !n.startsWith('*')).sort().join(','),
    insAt: ins ? `${ins.p.x},${ins.p.y}` : null,
    box: box ? [box.minX, box.minY, box.maxX, box.maxY].map((v) => Math.round(v)).join(',') : null,
  };
});
await b.screenshot({ path: 'test/out/clipboard-paste.png' });

// Undo in B removes the pasted objects together with the imported layer and blocks.
await b.keyboard.press('Control+Z');
await b.waitForTimeout(150);
const undone = await b.evaluate(() => ({ ents: window.craftcad.doc.entities.size, layer: window.craftcad.doc.layers.has('Çerçeve'), title: window.craftcad.doc.blocks.has('TITLE') }));

const checks = [
  [before.clip === 2 && before.ents === 0, `tab B sees the clipboard of tab A (${before.clip} objects)`],
  [after.types === 'insert,line', `pasted objects (${after.types})`],
  [after.layer === 3, `layer imported with its color (${after.layer})`],
  [after.blocks === 'INNER,TITLE', `nested blocks imported (${after.blocks})`],
  [after.insAt === '200,100', `insertion point (${after.insAt})`],
  [after.box === '240,140,260,160', `insert geometry from the imported block (${after.box})`],
  [undone.ents === 0 && !undone.layer && !undone.title, 'undo removes objects, layer and blocks'],
];
let failed = 0;
for (const [okay, msg] of checks) { console.log(okay ? '  ok  ' : '  FAIL', msg); if (!okay) failed++; }
await browser.close();
process.exit(failed ? 1 : 0);

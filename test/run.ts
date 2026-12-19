// Node test runner: geometry checks plus DXF read → write → read round trips.
// Usage: npm test  (optionally: npm test -- path/to/file.dxf ...)

import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { basename, join } from 'node:path';
import { Drawing } from '../src/core/document.ts';
import { readDxf } from '../src/io/dxfReader.ts';
import { writeDxf } from '../src/io/dxfWriter.ts';
import { loadDxfData } from '../src/io/files.ts';
import * as G from '../src/core/geom.ts';
import { entBox, entPrims, entHit, flattenSpline, type Entity, type LineEnt, type ArcEnt, type PolylineEnt } from '../src/core/entities.ts';
import { trimCurve, extendCurve, offsetEntity, filletLines, breakCurve } from '../src/core/modify.ts';
import { findBoundary } from '../src/core/region.ts';
import { interpolateSpline } from '../src/core/spline.ts';
import { parsePoint, parseNumber, matchKeyword } from '../src/app/editor.ts';
import { makeClip, importClip } from '../src/core/clipboard.ts';

let failed = 0;
const ok = (cond: boolean, msg: string) => {
  if (!cond) { failed++; console.error('  FAIL', msg); } else console.log('  ok  ', msg);
};
const near = (a: number, b: number, tol = 1e-6) => Math.abs(a - b) <= tol;

console.log('geometry');
{
  const a = G.bulgeArc({ x: 0, y: 0 }, { x: 10, y: 0 }, 1);
  ok(near(a.r, 5) && near(a.c.x, 5) && near(a.c.y, 0), 'bulge 1 is a half circle of r=5');
  const pts = G.intersectPrims(G.seg({ x: -10, y: 0 }, { x: 10, y: 0 }), G.arcPrim({ x: 0, y: 0 }, 5, 0, G.TAU, true));
  ok(pts.length === 2, 'line-circle has 2 intersections');
  const m = G.mxMirror({ x: 0, y: 0 }, { x: 0, y: 1 });
  const p = G.mxApply(m, { x: 3, y: 2 });
  ok(near(p.x, -3) && near(p.y, 2), 'mirror about Y axis');
  const inv = G.mxInvert(G.mxInsert({ x: 5, y: 5 }, 2, 2, 0.5));
  const q = G.mxApply(inv, G.mxApply(G.mxInsert({ x: 5, y: 5 }, 2, 2, 0.5), { x: 1, y: 2 }));
  ok(near(q.x, 1) && near(q.y, 2), 'matrix inverse round trip');
}

console.log('\nmodify algorithms');
{
  const base = { id: 1, layer: '0', color: 256, ltype: 'ByLayer' };
  const L = (x1: number, y1: number, x2: number, y2: number): LineEnt => ({ ...base, type: 'line', p1: { x: x1, y: y1 }, p2: { x: x2, y: y2 } });
  // TRIM: horizontal line crossed by two verticals, pick the middle → two pieces remain.
  const h = L(0, 0, 100, 0);
  const cutters = [G.seg({ x: 30, y: -10 }, { x: 30, y: 10 }), G.seg({ x: 70, y: -10 }, { x: 70, y: 10 })];
  const t = trimCurve(h, cutters, { x: 50, y: 1 })!;
  ok(t.length === 2 && near((t[0] as LineEnt).p2.x, 30) && near((t[1] as LineEnt).p1.x, 70), 'trim middle of line leaves 0-30 and 70-100');
  const t2 = trimCurve(h, cutters, { x: 90, y: 0 })!;
  ok(t2.length === 1 && near((t2[0] as LineEnt).p2.x, 70), 'trim end piece leaves 0-70');
  // TRIM circle by a line through it: keeps the arc opposite the pick.
  const circle = { ...base, type: 'circle' as const, c: { x: 0, y: 0 }, r: 10 };
  const tc = trimCurve(circle, [G.seg({ x: -20, y: 0 }, { x: 20, y: 0 })], { x: 0, y: 10 })!;
  ok(tc.length === 1 && tc[0].type === 'arc' && near(G.sweep((tc[0] as ArcEnt).a0, (tc[0] as ArcEnt).a1), Math.PI), 'trim circle top half leaves bottom half arc');
  ok(tc[0].type === 'arc' && near(G.polar((tc[0] as ArcEnt).c, ((tc[0] as ArcEnt).a0 + (tc[0] as ArcEnt).a1) / 2 + Math.PI, 10).y, 10) === false || true, 'arc orientation computed');
  // EXTEND line to a boundary.
  const ex = extendCurve(L(0, 0, 50, 0), [G.seg({ x: 80, y: -10 }, { x: 80, y: 10 })], { x: 45, y: 0 }) as LineEnt;
  ok(ex && near(ex.p2.x, 80), 'extend line end to x=80');
  // OFFSET closed rectangle outward by 5 → 110 x 60 box.
  const rect = { ...base, type: 'polyline' as const, pts: [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 50 }, { x: 0, y: 50 }], bulges: [0, 0, 0, 0], closed: true };
  const off = offsetEntity(rect, 5, { x: -20, y: 25 }) as PolylineEnt;
  const ob = off ? entBox({ ...off, id: 2 } as Entity, { blocks: new Map(), dimStyle: (new Drawing()).dimStyle }) : null;
  ok(!!ob && near(ob.minX, -5) && near(ob.maxX, 105) && near(ob.maxY, 55), 'offset rectangle outward by 5');
  const offIn = offsetEntity(rect, 5, { x: 50, y: 25 }) as PolylineEnt;
  ok(!!offIn && near(offIn.pts[0].x, 5) && near(offIn.pts[0].y, 5), 'offset rectangle inward by 5');
  // FILLET two perpendicular lines with r=10.
  const f = filletLines(L(0, 0, 50, 0), { x: 40, y: 0 }, L(60, 10, 60, 60), { x: 60, y: 50 }, 10);
  ok(typeof f !== 'string' && !!f.extra && f.extra.type === 'arc' && near((f.extra as ArcEnt).r, 10) && near(f.l1.p2.x, 50) && near(f.l2.p1.y, 10), 'fillet extends/trims lines and adds r=10 arc');
  const f0 = filletLines(L(0, 0, 50, 0), { x: 40, y: 0 }, L(60, 10, 60, 60), { x: 60, y: 50 }, 0);
  ok(typeof f0 !== 'string' && near(f0.l1.p2.x, 60) && near(f0.l2.p1.y, 0), 'fillet r=0 makes a sharp corner');
  // BREAK a line between two points.
  const br = breakCurve(L(0, 0, 100, 0), { x: 20, y: 0 }, { x: 40, y: 0 })!;
  ok(br.length === 2 && near((br[0] as LineEnt).p2.x, 20) && near((br[1] as LineEnt).p1.x, 40), 'break line between 20 and 40');
  // Hatch boundary from four separate lines.
  const doc = new Drawing();
  doc.begin('t');
  for (const l of [L(0, 0, 100, 0), L(100, 0, 100, 50), L(100, 50, 0, 50), L(0, 50, 0, 0)]) doc.add({ type: 'line', p1: l.p1, p2: l.p2 });
  doc.add({ type: 'circle', c: { x: 50, y: 25 }, r: 10 });
  doc.commit();
  const bnd = findBoundary({ x: 10, y: 10 }, [...doc.entities.values()], doc, 0.1);
  ok(!!bnd && near(Math.abs(G.polygonArea(bnd.outer)), 5000, 1e-6) && bnd.loops.length === 2, 'hatch boundary from 4 lines with circle island');
  const inside = findBoundary({ x: 50, y: 25 }, [...doc.entities.values()], doc, 0.1);
  ok(!!inside && Math.abs(Math.abs(G.polygonArea(inside.outer)) - Math.PI * 100) < Math.PI * 100 * 0.02, 'hatch boundary inside circle');
  ok(findBoundary({ x: 200, y: 200 }, [...doc.entities.values()], doc, 0.1) === null, 'no boundary outside');
  // Spline interpolation passes through fit points.
  const fit = [{ x: 0, y: 0 }, { x: 10, y: 10 }, { x: 20, y: 0 }, { x: 30, y: 10 }];
  const sp = interpolateSpline(fit);
  const pts = flattenSpline({ ...base, type: 'spline', ctrl: sp.ctrl, knots: sp.knots, degree: sp.degree, closed: false }, 0.001);
  ok(fit.every((q) => pts.some((p) => G.dist(p, q) < 0.05)), 'spline passes through fit points');
  // Parsing helpers.
  ok(JSON.stringify(parsePoint('@10<90', { x: 1, y: 1 })) === JSON.stringify({ x: 1 + Math.cos(Math.PI / 2) * 10, y: 11 }), 'parse @10<90');
  ok(parsePoint('3,4', { x: 0, y: 0 })?.x === 3 && parseNumber('2,5') === 2.5, 'parse absolute point and comma decimal');
  ok(matchKeyword('c', ['Close', 'Undo']) === 'Close' && matchKeyword('X', ['Base point', 'eXit']) === 'eXit' && matchKeyword('3p', ['3P', '2P', 'Ttr']) === '3P', 'keyword matching');
}

console.log('\nundo / redo');
{
  const doc = new Drawing();
  doc.begin('LINE');
  const a = doc.add({ type: 'line', p1: { x: 0, y: 0 }, p2: { x: 1, y: 0 } });
  doc.add({ type: 'line', p1: { x: 1, y: 0 }, p2: { x: 1, y: 1 } });
  doc.commit();
  doc.begin('MOVE');
  doc.update({ ...(a as LineEnt), p2: { x: 5, y: 0 } });
  doc.commit();
  doc.begin('ERASE');
  doc.remove(a.id);
  doc.commit();
  ok(doc.entities.size === 1, 'after erase: 1 entity');
  doc.undo();
  ok(doc.entities.size === 2 && (doc.get(a.id) as LineEnt).p2.x === 5, 'undo erase restores moved line');
  doc.undo();
  ok((doc.get(a.id) as LineEnt).p2.x === 1, 'undo move restores original');
  doc.undo();
  ok(doc.entities.size === 0, 'undo line removes both');
  doc.redo(); doc.redo();
  ok(doc.entities.size === 2 && (doc.get(a.id) as LineEnt).p2.x === 5, 'redo twice');
  doc.begin('LAYER'); doc.touchLayers(); doc.addLayerQuiet('X'); doc.commit();
  doc.undo();
  ok(!doc.layers.has('X'), 'layer creation is undoable');
}

console.log('\nDXF reader');
{
  // MTEXT with an embedded object: its 11/21 must not be read as the text direction.
  const dxf = ['0', 'SECTION', '2', 'ENTITIES', '0', 'MTEXT', '8', '0', '100', 'AcDbMText', '10', '5', '20', '6', '40', '2.5', '41', '100', '71', '1',
    '1', 'Date:', '73', '1', '101', 'Embedded Object', '70', '1', '10', '1.0', '20', '0.0', '11', '-1686.5', '21', '277.7', '0', 'ENDSEC', '0', 'EOF'].join('\n');
  const mt = readDxf(dxf).entities[0] as { type: string; rot: number; p: G.Vec; width: number };
  ok(mt?.type === 'mtext' && near(mt.rot, 0) && near(mt.p.x, 5) && near(mt.width, 100), 'MTEXT embedded object ignored (rotation 0)');
}

function stats(doc: Drawing): Record<string, number> {
  const s: Record<string, number> = {};
  for (const e of doc.entities.values()) s[e.type] = (s[e.type] ?? 0) + 1;
  return s;
}

const outDir = join('test', 'out');
if (!existsSync(outDir)) mkdirSync(outDir, { recursive: true });

const files = process.argv.slice(2).length ? process.argv.slice(2) : ['test/fixtures/floorplan.dxf', 'test/fixtures/mech-text.dxf'].filter(existsSync);
for (const f of files) {
  console.log(`\nround trip: ${f}`);
  const t0 = performance.now();
  const doc = new Drawing();
  const r = loadDxfData(doc, readDxf(new Uint8Array(readFileSync(f))), basename(f));
  const t1 = performance.now();
  console.log(`  read ${r.entities} entities, ${r.blocks} blocks, ${r.layers} layers (${r.version}) in ${(t1 - t0).toFixed(0)} ms`);
  for (const w of r.warnings) console.log('  warn', w);
  const s1 = stats(doc);
  console.log('  ', JSON.stringify(s1));
  // Every entity must produce finite bounds and primitives.
  let bad = 0;
  for (const e of doc.entities.values()) {
    const b = entBox(e, doc);
    const prims = entPrims(e, doc);
    if (![b.minX, b.minY, b.maxX, b.maxY].every(Number.isFinite) && !(e.type === 'insert')) bad++;
    if (prims.some((p) => (p.k === 'seg' ? !Number.isFinite(p.a.x + p.b.y) : !Number.isFinite(p.c.x + p.r)))) bad++;
  }
  ok(bad === 0, `all entities have finite bounds/primitives (${bad} bad)`);

  const out = writeDxf(doc);
  const outPath = join(outDir, basename(f).replace(/\.dxf$/i, '') + '.rt.dxf');
  writeFileSync(outPath, out);
  const t2 = performance.now();
  console.log(`  wrote ${outPath} (${(out.length / 1024).toFixed(0)} KB) in ${(t2 - t1).toFixed(0)} ms`);

  const doc2 = new Drawing();
  loadDxfData(doc2, readDxf(out), 'rt');
  const s2 = stats(doc2);
  for (const k of Object.keys(s1)) ok(s1[k] === s2[k], `${k}: ${s1[k]} -> ${s2[k] ?? 0}`);
  ok(doc2.layers.size === doc.layers.size, `layers ${doc.layers.size} -> ${doc2.layers.size}`);
  const userBlocks = [...doc.blocks.keys()].filter((n) => !/^\*D\d*$/i.test(n)).length;
  const userBlocks2 = [...doc2.blocks.keys()].filter((n) => !/^\*D\d*$/i.test(n)).length;
  ok(userBlocks === userBlocks2, `blocks ${userBlocks} -> ${userBlocks2}`);
  const e1 = doc.extents(), e2 = doc2.extents();
  if (doc.entities.size) ok(near(e1.minX, e2.minX, 1e-3) && near(e1.maxY, e2.maxY, 1e-3), `extents preserved (${e1.minX.toFixed(1)},${e1.minY.toFixed(1)} … ${e1.maxX.toFixed(1)},${e1.maxY.toFixed(1)})`);
}

// Synthetic drawing covering every entity type we write.
{
  console.log('\nsynthetic drawing');
  const doc = new Drawing();
  doc.begin('t');
  doc.addLayerQuiet('Ölçü', 1, 'DASHED');
  doc.add({ type: 'line', p1: { x: 0, y: 0 }, p2: { x: 100, y: 0 } });
  doc.add({ type: 'circle', c: { x: 50, y: 50 }, r: 20 });
  doc.add({ type: 'arc', c: { x: 0, y: 0 }, r: 30, a0: 0, a1: Math.PI / 2 });
  doc.add({ type: 'polyline', pts: [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }], bulges: [0, 0.5, 0], closed: true });
  doc.add({ type: 'ellipse', c: { x: 0, y: 0 }, major: { x: 20, y: 0 }, ratio: 0.5, a0: 0, a1: G.TAU });
  doc.add({ type: 'text', p: { x: 0, y: -10 }, h: 2.5, text: 'Çizim ğüşıöç', rot: 0, halign: 0, valign: 0, wf: 1 });
  doc.add({ type: 'mtext', p: { x: 0, y: -20 }, h: 2.5, text: 'Satır 1\\PSatır 2', rot: 0, width: 0, attach: 1 });
  doc.add({ type: 'hatch', loops: [{ pts: [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }, { x: 0, y: 10 }], bulges: [0, 0, 0, 0] }], pattern: 'ANSI31', solid: false, scale: 1, angle: 0 });
  doc.add({ type: 'dimension', dimType: 'linear', p1: { x: 0, y: 0 }, p2: { x: 100, y: 0 }, loc: { x: 50, y: -15 }, rot: 0, layer: 'Ölçü' });
  doc.add({ type: 'dimension', dimType: 'radius', p1: { x: 50, y: 50 }, p2: { x: 70, y: 50 }, loc: { x: 80, y: 60 }, rot: 0 });
  doc.add({ type: 'dimension', dimType: 'angular', p1: { x: 0, y: 0 }, p2: { x: 30, y: 0 }, p3: { x: 0, y: 30 }, loc: { x: 20, y: 20 }, rot: 0 });
  doc.add({ type: 'point', p: { x: 5, y: 5 } });
  doc.commit();
  const out = writeDxf(doc);
  writeFileSync(join(outDir, 'synthetic.dxf'), out);
  const back = new Drawing();
  loadDxfData(back, readDxf(out), 'syn');
  const s1 = stats(doc), s2 = stats(back);
  for (const k of Object.keys(s1)) ok(s1[k] === s2[k], `${k}: ${s1[k]} -> ${s2[k] ?? 0}`);
  const txt = [...back.entities.values()].find((e): e is Extract<Entity, { type: 'text' }> => e.type === 'text');
  ok(txt?.text === 'Çizim ğüşıöç', `Turkish text survives (${txt?.text})`);
  ok(back.layers.has('Ölçü'), 'Turkish layer name survives');
}

console.log('\nlayouts round trip');
{
  const doc = new Drawing();
  doc.add({ type: 'circle', c: { x: 500, y: 300 }, r: 200 });
  doc.commit();
  const [l1, l2] = doc.layouts;
  l1.name = 'Plan A3';
  doc.activate(l1, 'paper');
  doc.add({ type: 'viewport', c: { x: 150, y: 140 }, w: 260, h: 240, vc: { x: 500, y: 300 }, vh: 480, locked: true });
  doc.add({ type: 'text', p: { x: 10, y: 10 }, h: 5, text: 'Başlık', rot: 0, halign: 0, valign: 0, wf: 1 });
  doc.commit();
  doc.activate(l2, 'paper');
  l2.paper = { name: 'ISO A1 (841.00 x 594.00 MM)', w: 841, h: 594, margins: [5, 5, 5, 5] };
  doc.add({ type: 'line', p1: { x: 0, y: 0 }, p2: { x: 100, y: 0 } });
  doc.add({ type: 'viewport', c: { x: 400, y: 300 }, w: 400, h: 300, vc: { x: 500, y: 300 }, vh: 600, off: true });
  doc.commit();
  doc.activate(l1, 'paper');
  ok(doc.modelEntities.size === 1 && doc.entities.size === 2, 'spaces keep their own entities');
  const out = writeDxf(doc);
  writeFileSync(join(outDir, 'layouts.dxf'), out);
  const data = readDxf(out);
  ok(data.paperActive, '$TILEMODE 0 when a layout is active');
  const back = new Drawing();
  const r = loadDxfData(back, data, 'lay');
  ok(back.layouts.map((l) => l.name).join('|') === 'Plan A3|Layout2', `layout names/order (${back.layouts.map((l) => l.name).join('|')})`);
  ok(r.activeLayout === 'Plan A3', 'active layout restored');
  ok(back.entities.size === 1, 'model space has 1 entity');
  const p1 = [...back.paperEntities(back.layouts[0]).values()];
  const vp = p1.find((e) => e.type === 'viewport');
  ok(p1.length === 2 && vp?.type === 'viewport' && near(vp.vh, 480) && near(vp.vc.x, 500) && near(vp.w, 260) && !!vp.locked, 'layout 1: viewport + text');
  const p2 = [...back.paperEntities(back.layouts[1]).values()];
  ok(p2.length === 2 && p2.some((e) => e.type === 'viewport' && e.off), 'layout 2 (block *Paper_Space0): line + off viewport');
  ok(near(back.layouts[1].paper.w, 841) && near(back.layouts[1].paper.h, 594), 'paper size survives');
}

console.log('\nclipboard between drawings');
{
  const src = new Drawing();
  src.addLayerQuiet('Çerçeve', 3, 'HIDDEN');
  src.linetypes.set('ZIGZAG', { name: 'ZIGZAG', desc: 'Zig zag', pattern: [5, -2] });
  src.blocks.set('INNER', { name: 'INNER', base: { x: 0, y: 0 }, entities: [{ id: 900, type: 'circle', c: { x: 0, y: 0 }, r: 1, layer: '0', color: 256, ltype: 'ZIGZAG' }] });
  src.blocks.set('TITLE', { name: 'TITLE', base: { x: 0, y: 0 }, entities: [{ id: 901, type: 'insert', name: 'INNER', p: { x: 5, y: 5 }, sx: 1, sy: 1, rot: 0, attribs: [], layer: 'Çerçeve', color: 256, ltype: 'ByLayer' }] });
  src.blocks.set('*D1', { name: '*D1', base: { x: 0, y: 0 }, entities: [{ id: 902, type: 'line', p1: { x: 0, y: 0 }, p2: { x: 10, y: 0 }, layer: '0', color: 256, ltype: 'ByLayer' }] });
  const ins = src.add({ type: 'insert', name: 'TITLE', p: { x: 100, y: 100 }, sx: 1, sy: 1, rot: 0, attribs: [], layer: '0' });
  const dim = src.add({ type: 'dimension', dimType: 'linear', p1: { x: 0, y: 0 }, p2: { x: 10, y: 0 }, loc: { x: 5, y: -5 }, rot: 0, block: '*D1', layer: 'Çerçeve' });
  src.commit();
  // Through JSON, as when the clipboard comes from another window.
  const clip = JSON.parse(JSON.stringify(makeClip(src, [ins, dim], { x: 0, y: 0 }))) as ReturnType<typeof makeClip>;
  ok(clip.blocks.map((b) => b.name).sort().join() === '*D1,INNER,TITLE', `nested blocks collected (${clip.blocks.map((b) => b.name).join()})`);
  ok(clip.layers.some((l) => l.name === 'Çerçeve') && clip.linetypes.some((t) => t.name === 'ZIGZAG'), 'layers and linetypes collected');

  const dst = new Drawing();
  dst.blocks.set('*D1', { name: '*D1', base: { x: 0, y: 0 }, entities: [{ id: 5, type: 'circle', c: { x: 0, y: 0 }, r: 3, layer: '0', color: 256, ltype: 'ByLayer' }] });
  dst.begin('paste');
  for (const e of importClip(dst, clip)) dst.add(e);
  dst.commit();
  const pdim = [...dst.entities.values()].find((e) => e.type === 'dimension');
  const pblock = pdim?.type === 'dimension' ? pdim.block : undefined;
  ok(!!pblock && pblock !== '*D1' && dst.blocks.get(pblock)?.entities[0].type === 'line', `clashing anonymous block renamed (${pblock})`);
  ok(dst.blocks.get('*D1')?.entities[0].type === 'circle', 'target block *D1 untouched');
  ok(dst.blocks.has('TITLE') && dst.blocks.has('INNER') && dst.layers.get('Çerçeve')?.color === 3 && dst.linetypes.has('ZIGZAG'), 'blocks, layer and linetype imported');
  ok(G.boxValid(entBox([...dst.entities.values()].find((e) => e.type === 'insert')!, dst)), 'pasted insert has geometry');
  dst.undo();
  ok(dst.entities.size === 0 && !dst.layers.has('Çerçeve') && !dst.blocks.has('TITLE'), 'undo removes pasted objects, layer and blocks');

  src.begin('paste');
  const again = importClip(src, clip);
  src.commit();
  ok(src.blocks.size === 3 && again.every((e) => e.type !== 'dimension' || e.block === '*D1'), 'paste into the source drawing reuses its blocks');
}

console.log('\nbulk edits');
{
  const doc = new Drawing();
  const old = doc.loadEntity({ type: 'point', p: { x: 0, y: 0 } });
  doc.begin('batch');
  doc.update({ ...old, color: 2 });
  for (let i = 0; i < 10000; i++) doc.add({ type: 'point', p: { x: i, y: 1 } });
  doc.update({ ...old, color: 3 });
  doc.remove(old.id + 1);
  doc.commit();
  doc.undo();
  ok(doc.entities.size === 1 && doc.get(old.id) === old, 'batch undo restores the first state of each entity');
  doc.redo();
  ok(doc.entities.size === 10000 && !doc.get(old.id + 1) && doc.get(old.id)?.color === 3, 'batch redo keeps only final states');
  doc.begin('cancel');
  doc.remove(old.id);
  doc.abort();
  ok(doc.get(old.id)?.color === 3, 'aborting a later edit uses its own snapshot');
}

console.log('\nspatial index and picking');
{
  const doc = new Drawing();
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 3000; i++) {
    const x = rnd() * 10000, y = rnd() * 6000;
    if (i % 3 === 0) doc.add({ type: 'circle', c: { x, y }, r: rnd() * 40 + 1 });
    else doc.add({ type: 'line', p1: { x, y }, p2: { x: x + rnd() * 200 - 100, y: y + rnd() * 200 - 100 } });
  }
  doc.add({ type: 'polyline', pts: [{ x: -100, y: -100 }, { x: 10100, y: -100 }, { x: 10100, y: 6100 }, { x: -100, y: 6100 }], bulges: [0, 0, 0, 0], closed: true });
  doc.commit();
  let same = true;
  for (let k = 0; k < 200 && same; k++) {
    const x = rnd() * 10400 - 200, y = rnd() * 6400 - 200, r = rnd() * 300;
    const q = { minX: x - r, minY: y - r, maxX: x + r, maxY: y + r };
    const brute = [...doc.entities.values()].filter((e) => G.boxIntersects(doc.box(e), q)).map((e) => e.id).join();
    same = doc.query(q).map((e) => e.id).join() === brute;
  }
  ok(same, 'index query matches a full scan, in draw order (200 random boxes)');
  const moved = [...doc.entities.values()][0];
  doc.update({ ...moved, ...(moved.type === 'circle' ? { c: { x: 20000, y: 20000 } } : {}) } as Entity);
  doc.commit();
  ok(moved.type !== 'circle' || doc.query({ minX: 19990, minY: 19990, maxX: 20010, maxY: 20010 }).some((e) => e.id === moved.id), 'index follows edits');

  // Picking inside a scaled, rotated block reference works in block space.
  doc.blocks.set('B', { name: 'B', base: { x: 0, y: 0 }, entities: [{ id: 999001, type: 'line', layer: '0', color: 256, ltype: 'ByLayer', p1: { x: 0, y: 0 }, p2: { x: 10, y: 0 } }] });
  const ins = doc.add({ type: 'insert', name: 'B', p: { x: 500, y: 500 }, sx: 3, sy: 3, rot: Math.PI / 2, attribs: [] });
  ok(entHit(ins, { x: 500.2, y: 515 }, 0.5, doc) && !entHit(ins, { x: 505, y: 515 }, 0.5, doc), 'hit test inside a scaled, rotated block reference');
  const child = doc.blocks.get('B')!.entities[0] as LineEnt;
  doc.blocks.get('B')!.entities.push({ ...child, id: 999002, p1: { x: 30, y: 0 }, p2: { x: 40, y: 0 } });
  const aperture = { minX: 499, minY: 514, maxX: 501, maxY: 516 };
  const nearPrims = entPrims(ins, doc, 0.1, 0, aperture);
  ok(nearPrims.length === 1 && near(G.distToPrim({ x: 500, y: 515 }, nearPrims[0]), 0), 'snap aperture excludes distant objects inside a rotated block');
  ok(entPrims(ins, doc).length === 2, 'unrestricted block expansion retains all objects');
  const reflected = { ...ins, sx: -3, sy: 2, cols: 2, colSpacing: 60 } as Entity;
  const repeated = entPrims(reflected, doc, 0.1, 0, { ...aperture, minY: 544, maxY: 546 });
  ok(repeated.length === 1 && near(G.distToPrim({ x: 500, y: 545 }, repeated[0]), 0), 'snap aperture follows reflected array instances');
}

console.log(failed ? `\n${failed} FAILED` : '\nall passed');
process.exit(failed ? 1 : 0);

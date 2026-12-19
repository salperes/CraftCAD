// Run after npm run build:dwg. Does not use installed converters.
import assert from 'node:assert/strict';
import { Drawing } from '../src/core/document.ts';
import { saveDxfString, openDxf } from '../src/io/files.ts';
import { convert, converterInfo } from '../server/convert.mjs';

assert.equal(converterInfo().kind, 'native');
const drawing = new Drawing();
drawing.loadEntity({ type: 'line', layer: 'Çizim', p1: { x: 1, y: 2 }, p2: { x: 39, y: -45 } });
drawing.loadEntity({ type: 'circle', c: { x: -1, y: 4 }, r: 2.5 });
const input = Buffer.from(saveDxfString(drawing));
for (const [year, magic] of Object.entries({ 2000: 'AC1015', 2004: 'AC1018', 2007: 'AC1021', 2010: 'AC1024', 2013: 'AC1027', 2018: 'AC1032' })) {
  const bytes = await convert(input, 'dxf', 'dwg', 'ACAD' + year);
  assert.equal(bytes.subarray(0, 6).toString(), magic);
  const dxf = await convert(bytes, 'dwg', 'dxf');
  const back = new Drawing();
  openDxf(back, dxf, 'test.dxf');
  const ents = [...back.entities.values()];
  assert.equal(ents.length, 2);
  const line = ents.find(e => e.type === 'line');
  assert.deepEqual(line.p2, { x: 39, y: -45 });
  assert.equal(line.layer, 'Çizim');
  assert.equal(ents.find(e => e.type === 'circle').r, 2.5);
  console.log(year, 'OK');
}
await assert.rejects(convert(Buffer.from('AC1032bad'), 'dwg', 'dxf'));

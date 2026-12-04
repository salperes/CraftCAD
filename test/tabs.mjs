// Document tabs: several drawings open at once. Real file handles from the origin private
// file system stand in for the open/save pickers.
// Usage: node test/tabs.mjs <playwright module path>
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require(process.argv[2]);
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1400, height: 850 } });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
await page.addInitScript(() => {
  const file = async (name) => (await navigator.storage.getDirectory()).getFileHandle(name, { create: true });
  window.__next = { save: [], open: [] };
  window.showSaveFilePicker = async () => file(window.__next.save.shift());
  window.showOpenFilePicker = async () => [await file(window.__next.open.shift())];
});
await page.goto('http://127.0.0.1:5173/');
await page.waitForSelector('.ribbon');
await page.evaluate(async () => {
  indexedDB.deleteDatabase('craftcad');
  const d = await navigator.storage.getDirectory();
  for await (const k of d.keys()) await d.removeEntry(k);
});
const type = async (s) => { await page.keyboard.type(s, { delay: 5 }); await page.keyboard.press('Enter'); await page.waitForTimeout(80); };
const tabs = () => page.$$eval('.filetabs .ftab.doc', (els) => els.map((e) => (e.classList.contains('active') ? '>' : '') + e.querySelector('.ftab-name').textContent));
const state = () => page.evaluate(() => { const ed = window.craftcad; return { name: ed.doc.fileName, ents: ed.doc.entities.size, types: [...ed.doc.entities.values()].map((e) => e.type).join(','), layout: ed.doc.layout?.name ?? 'Model', scale: +ed.view.scale.toFixed(3) }; });
const clickTab = async (name) => { await page.locator('.filetabs .ftab.doc', { hasText: name }).click(); await page.waitForTimeout(100); };
const out = {};

// Make a.dxf on disk: draw, save, then start over with tabs.
await type('REC'); await type('0,0'); await type('300,200');
await page.evaluate(() => window.__next.save.push('a.dxf'));
await type('SAVEAS');
await page.selectOption('.saveas-dlg select', 'dxf2000');
await page.click('.saveas-dlg .btn.primary');
await page.waitForFunction(() => window.craftcad.doc.fileName === 'a.dxf');
await type('CLOSE');
out.afterClose = await tabs();

// 1) Drawing in the empty tab, then NEW opens a second tab.
await type('C'); await type('0,0'); await type('50');
await type('ZOOM'); await type('E');
const scale1 = (await state()).scale;
await type('NEW');
await type('L'); await type('0,0'); await type('100,100'); await type('');
out.twoTabs = await tabs();
out.tab2 = await state();
// 2) Back to tab 1: its drawing and view come back.
await clickTab('Drawing2');
out.tab1 = await state();
out.viewKept = out.tab1.scale === scale1;
// 3) Layout tab state is per drawing.
await page.click('.layout-tabs .ltab:nth-child(2)');
await clickTab('Drawing3');
out.tab2Layout = (await state()).layout;
await clickTab('Drawing2');
out.tab1Layout = (await state()).layout;
await page.click('.layout-tabs .ltab:nth-child(1)');
// 4) Opening a file while the current tab has changes: a new tab.
await page.evaluate(() => window.__next.open.push('a.dxf'));
await type('OPEN');
await page.waitForFunction(() => window.craftcad.doc.fileName === 'a.dxf');
out.opened = await tabs();
// 5) Opening it again just switches to its tab.
await clickTab('Drawing2');
await page.evaluate(() => window.__next.open.push('a.dxf'));
await type('OPEN');
await page.waitForFunction(() => window.craftcad.doc.fileName === 'a.dxf');
out.reopen = await tabs();
// 6) A pristine new tab is reused by Open.
await type('NEW');
await page.evaluate(() => window.__next.open.push('a.dxf'));
await page.evaluate(async () => { const d = await navigator.storage.getDirectory(); const s = await (await (await d.getFileHandle('a.dxf')).getFile()).arrayBuffer(); const w = await (await d.getFileHandle('b.dxf', { create: true })).createWritable(); await w.write(s); await w.close(); });
await page.evaluate(() => { window.__next.open = ['b.dxf']; });
await type('OPEN');
await page.waitForFunction(() => window.craftcad.doc.fileName === 'b.dxf', null, { timeout: 8000 }).catch(async (e) => { console.log('DEBUG', await tabs(), JSON.stringify(await page.evaluate(() => (window.__cmdlog ?? []).slice(-12))), errors); throw e; });
out.reused = await tabs();
// 7) Copy from one drawing, paste into another; undo stays per drawing.
await clickTab('Drawing2');
await type('SELECTALL');
await page.keyboard.press('Control+c'); await page.waitForTimeout(100);
await clickTab('Drawing3');
await type('PASTEORIG');
const pasted = await state();
await type('U');
out.paste = { after: pasted.types, afterUndo: (await state()).types };
await clickTab('Drawing2');
out.tab1Untouched = (await state()).types;
// 8) Switching tabs cancels a command waiting for input.
await type('L'); await type('0,0');
await clickTab('Drawing3');
out.cancelled = await page.evaluate(() => ({ busy: window.craftcad.busy, name: window.craftcad.doc.fileName }));
// 9) Ctrl+Tab cycles.
await page.keyboard.press('Control+Tab'); await page.waitForTimeout(100);
out.ctrlTab = (await state()).name;
// 10) Closing a modified drawing asks; "No" discards and closes the tab.
await clickTab('Drawing2');
await type('CLOSE');
await page.waitForSelector('.modal-back');
out.closePrompt = await page.$eval('.modal-back .confirm-msg', (e) => e.textContent);
await page.locator('.modal-back .btn', { hasText: 'No' }).click();
await page.waitForTimeout(150);
out.afterCloseModified = await tabs();
await page.screenshot({ path: 'test/out/tabs.png', clip: { x: 0, y: 0, width: 900, height: 200 } });
console.log(JSON.stringify(out, null, 1));
if (errors.length) console.log('page errors:', errors);
await browser.close();

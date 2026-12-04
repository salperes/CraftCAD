// Recent documents in the browser: real FileSystemFileHandles from the origin private file
// system stand in for the open/save pickers. Checks the list after Save As and Open, no
// duplicates for the same file, persistence across a reload, and reopening from Start.
// Usage: node test/recent.mjs <playwright module path>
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
const saveAs = async (name) => {
  await page.evaluate((n) => window.__next.save.push(n), name);
  await type('SAVEAS');
  await page.click('.saveas-dlg .btn.primary');
  await page.waitForFunction((n) => window.craftcad.doc.fileName === n, name);
};
const startMenu = async () => {
  await page.click('.ftab.start');
  await page.waitForSelector('.recent-menu');
  const items = await page.$$eval('.recent-menu .rd-name', (els) => els.map((e) => e.textContent.trim()));
  return items;
};
const out = {};

// Two drawings saved with Save As; the format is DXF (no converter needed in the check).
await type('C'); await type('0,0'); await type('10');
await saveAs('b.dxf');
await type('NEW');
await type('C'); await type('0,0'); await type('20'); await type('C'); await type('50,0'); await type('5');
await saveAs('c.dxf');
out.afterSaves = await startMenu();
await page.keyboard.press('Escape');

// Opening b.dxf again moves it to the top without a duplicate.
await type('NEW');
await page.evaluate(() => window.__next.open.push('b.dxf'));
await type('OPEN');
await page.waitForFunction(() => window.craftcad.doc.fileName === 'b.dxf');
out.afterOpen = await startMenu();
await page.keyboard.press('Escape');

// The list survives a reload; picking c.dxf from Start opens it.
await page.reload();
await page.waitForSelector('.ribbon');
out.afterReload = await startMenu();
await page.screenshot({ path: 'test/out/recent-start.png', clip: { x: 0, y: 0, width: 700, height: 300 } });
await page.locator('.recent-menu .menu-item', { hasText: 'c.dxf' }).click();
await page.waitForFunction(() => window.craftcad.doc.fileName === 'c.dxf');
out.opened = await page.evaluate(() => ({ name: window.craftcad.doc.fileName, circles: [...window.craftcad.doc.entities.values()].filter((e) => e.type === 'circle').length }));

// Application menu: Recent Documents submenu, then Clear.
await page.click('.app-btn, .titlebar > :first-child');
await page.locator('.app-menu .menu-item', { hasText: 'Recent Documents' }).hover();
await page.waitForTimeout(150);
out.appMenu = await page.$$eval('.app-menu .rd-name', (els) => els.map((e) => e.textContent.trim()));
await page.locator('.app-menu .menu-item', { hasText: 'Clear Recent Documents' }).click();
await page.waitForTimeout(150);
out.afterClear = await startMenu();
out.emptyText = await page.$$eval('.recent-menu .menu-item.disabled', (els) => els.map((e) => e.textContent.trim()));
await page.screenshot({ path: 'test/out/recent-empty.png' });

console.log(JSON.stringify(out, null, 1));
if (errors.length) console.log('page errors:', errors);
await browser.close();

// Desktop Save As flow against the dev server with a fake Electron bridge: one native dialog
// (name, folder and DWG/DXF type), -SAVEAS version choice, then QSAVE in place.
// Usage: node test/saveas.mjs <playwright module path>
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require(process.argv[2]);
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1400, height: 850 } });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
// The bridge answers the Save dialog with queued paths and records what was written.
await page.addInitScript(() => {
  const log = { dialogs: [], writes: [] };
  window.__desktopLog = log;
  window.__nextPaths = [];
  window.craftcadDesktop = {
    openDialog: async () => null,
    saveDialog: async (name, filters) => { log.dialogs.push({ name, filters: filters.map((f) => `${f.name}|${f.extensions.join(',')}`) }); return window.__nextPaths.shift() ?? null; },
    writeFile: async (path, bytes) => { log.writes.push({ path, size: bytes.length, head: new TextDecoder('latin1').decode(bytes.slice(0, 12)) }); return true; },
    odaBundled: async () => ({ installer: false, available: true }),
    installOda: async () => ({ ok: false, message: '' }),
    onOpenFile: () => {},
  };
});
await page.goto('http://127.0.0.1:5173/');
await page.waitForSelector('.ribbon');
const type = async (s) => { await page.keyboard.type(s, { delay: 5 }); await page.keyboard.press('Enter'); await page.waitForTimeout(80); };
const waitLog = (pred) => page.waitForFunction(pred, null, { timeout: 60000 });
await type('C'); await type('0,0'); await type('50');

// 1) SAVEAS: no CraftCAD dialog, the native one gets DWG first; the user picks DXF.
await page.evaluate(() => { window.__nextPaths.push('C:\\Projeler\\plan.dxf'); });
await type('SAVEAS');
await waitLog(() => window.__desktopLog.writes.length === 1);
const s1 = await page.evaluate(() => ({ log: structuredClone(window.__desktopLog), modal: !!document.querySelector('.saveas-dlg'), name: window.craftcad.doc.fileName }));

// 2) -SAVEAS 2013: DWG 2013 listed first, saved through the converter.
await page.evaluate(() => { window.__nextPaths.push('C:\\Projeler\\plan.dwg'); });
await type('-SAVEAS'); await type('2013');
await waitLog(() => window.__desktopLog.writes.length === 2);
const s2 = await page.evaluate(() => ({ dialog: window.__desktopLog.dialogs[1], write: window.__desktopLog.writes[1], name: window.craftcadDesktop && window.craftcad.doc.fileName }));

// 3) QSAVE after an edit: writes the same DWG 2013 file without a dialog.
await type('C'); await type('100,0'); await type('20');
await type('QSAVE');
await waitLog(() => window.__desktopLog.writes.length === 3);
const s3 = await page.evaluate(() => ({ dialogs: window.__desktopLog.dialogs.length, write: window.__desktopLog.writes[2] }));

// 4) Cancel in the native dialog leaves the drawing as it was.
await type('SAVEAS');
await waitLog(() => window.__desktopLog.dialogs.length === 3);
await page.waitForTimeout(200);
const s4 = await page.evaluate(() => ({ writes: window.__desktopLog.writes.length, dialog: window.__desktopLog.dialogs[2], name: window.craftcad.doc.fileName }));

console.log(JSON.stringify({ s1, s2, s3, s4 }, null, 1));
if (errors.length) console.log('page errors:', errors);
await browser.close();

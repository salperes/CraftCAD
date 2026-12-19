// After npm test, build:dwg and build, run with Electron. Optional second DWG contains unsupported entities.
// File handles are in memory. No input file is ever opened for writing.
import { app, BrowserWindow } from 'electron';
import { readFileSync } from 'node:fs';
import { startServer } from '../server/serve.mjs';
import { convert } from '../server/convert.mjs';

async function check(bytes, partial) {
  const ed = window.craftcad;
  const file = new File([new Uint8Array(bytes)], 'sample.dwg');
  let saved = null;
  const handle = {
    name: file.name, getFile: async () => file,
    createWritable: async () => ({ write: async blob => { saved = blob; }, close: async () => {} }),
  };
  window.showOpenFilePicker = async () => [handle];
  await ed.ui.openFile();
  if (!window.__cmdlog.some(l => l.includes('via CraftCAD DWG (Rust)'))) throw new Error('Native load failed');
  ed.doc.add({ type: 'point', p: { x: 7, y: 4 } });
  ed.doc.commit();
  const save = ed.ui.saveFile(false);
  if (partial) {
    await new Promise(resolve => setTimeout(resolve, 150));
    const dialog = document.querySelector('.saveas-dlg');
    if (saved || dialog?.querySelector('input')?.value !== 'sample-copy') throw new Error('Partial DWG needs Save As');
    dialog.querySelector('.modal-x').click();
  }
  await save;
  if (partial) {
    if (saved || !ed.doc.modified) throw new Error('Cancel changed the original');
    return 'partial import offered a copy';
  }
  if (!saved || ed.doc.modified || await saved.slice(0, 6).text() !== 'AC1032') throw new Error('DWG save failed');
  return 'saved 2018 DWG';
}

app.on('window-all-closed', () => {});
app.whenReady().then(async () => {
  setTimeout(() => app.exit(1), 30000);
  const { port } = await startServer({ port: 0 });
  const regular = await convert(readFileSync('test/out/synthetic.dxf'), 'dxf', 'dwg');
  for (const input of [regular, ...(process.argv[2] ? [readFileSync(process.argv[2])] : [])]) {
    const win = new BrowserWindow({ show: false, webPreferences: { offscreen: true, partition: 'dwg-test' } });
    await win.loadURL('http://127.0.0.1:' + port);
    console.log(await win.webContents.executeJavaScript('(' + check.toString() + ')(' + JSON.stringify([...input]) + ',' + (input !== regular) + ')'));
    win.destroy();
  }
  app.exit(0);
}).catch(error => { console.error(error); app.exit(1); });

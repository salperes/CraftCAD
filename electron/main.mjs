// Electron main process: runs the CraftCAD server (dist + DWG conversion API) on a random
// localhost port, opens it in a window, and bridges native file dialogs and the ODA installer.

import { app, BrowserWindow, Menu, dialog, ipcMain, shell } from 'electron';
import { readFile, writeFile, readdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { basename, join, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { startServer } from '../server/serve.mjs';
import { converterInfo } from '../server/convert.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const isMac = process.platform === 'darwin';
let win = null;
let pageLoaded = false;
let pendingFiles = [];
let serverPort = null;

const drawingArg = (argv) => argv.slice(1).find((a) => /\.(dwg|dxf)$/i.test(a) && existsSync(a)) ?? null;

if (!app.requestSingleInstanceLock()) app.quit();
app.on('second-instance', (_e, argv) => {
  if (!win) return;
  if (win.isMinimized()) win.restore();
  win.focus();
  const f = drawingArg(argv);
  if (f) void openOrQueue(f);
});

// macOS: Finder double-click, "Open With", and dropping on the Dock icon send open-file
// (often before the app is ready) instead of passing the path on the command line.
app.on('open-file', (e, path) => {
  e.preventDefault();
  if (!/\.(dwg|dxf)$/i.test(path)) return;
  void openOrQueue(path);
});

async function openOrQueue(path) {
  if (win && pageLoaded) {
    if (win.isMinimized()) win.restore();
    win.focus();
    return sendFile(path);
  }
  pendingFiles.push(path);
  if (!win && app.isReady()) await createWindow();
}

async function sendFile(path) {
  const bytes = await readFile(path);
  win?.webContents.send('open-file', { path, name: basename(path), bytes });
}

/** macOS needs an application menu: without one Cmd+Q/H and Cmd+C/V/X/A in text fields do nothing.
 *  Accelerators only reach the menu when the page leaves the key unhandled, so the drawing's
 *  own Cmd+Z/C/V (UNDO, COPYCLIP, PASTECLIP) still win on the canvas. Cmd+W is left to the page. */
function macMenu() {
  return Menu.buildFromTemplate([
    { role: 'appMenu' },
    {
      label: 'Edit',
      submenu: [
        { role: 'undo' }, { role: 'redo' }, { type: 'separator' },
        { role: 'cut' }, { role: 'copy' }, { role: 'paste' }, { role: 'selectAll' },
      ],
    },
    { label: 'View', submenu: [{ role: 'togglefullscreen' }, ...(app.isPackaged ? [] : [{ role: 'toggleDevTools' }])] },
    { label: 'Window', submenu: [{ role: 'minimize' }, { role: 'zoom' }, { type: 'separator' }, { role: 'front' }] },
  ]);
}

/** Folder with the bundled ODA File Converter installer (packaged: resources/oda, dev: vendor/oda). */
function odaInstallerDir() {
  return app.isPackaged ? join(process.resourcesPath, 'oda') : join(here, '..', 'vendor', 'oda');
}

async function bundledOdaInstaller() {
  const dir = odaInstallerDir();
  if (!existsSync(dir)) return null;
  const ext = process.platform === 'win32' ? '.msi' : process.platform === 'darwin' ? '.dmg' : null;
  if (!ext) return null;
  const f = (await readdir(dir)).find((n) => n.toLowerCase().endsWith(ext));
  return f ? join(dir, f) : null;
}

ipcMain.handle('open-dialog', async () => {
  const r = await dialog.showOpenDialog(win, {
    title: 'Select File',
    properties: ['openFile'],
    filters: [{ name: 'Drawings (*.dwg, *.dxf)', extensions: ['dwg', 'dxf'] }, { name: 'All files', extensions: ['*'] }],
  });
  if (r.canceled || !r.filePaths[0]) return null;
  const path = r.filePaths[0];
  return { path, name: basename(path), bytes: await readFile(path) };
});

// Recent documents (application menu / Start): kept in userData, since the page's storage
// is per origin and the server port can change between runs. Also fed to the Windows jump list.
const RECENT_MAX = 20;
const recentPath = () => join(app.getPath('userData'), 'recent.json');
async function readRecent() {
  try {
    const l = JSON.parse(await readFile(recentPath(), 'utf8'));
    return Array.isArray(l) ? l.filter((x) => x && typeof x.path === 'string') : [];
  } catch { return []; }
}
async function writeRecent(l) {
  await writeFile(recentPath(), JSON.stringify(l.slice(0, RECENT_MAX), null, 1));
  return l.slice(0, RECENT_MAX);
}
const samePath = (a, b) => (process.platform === 'win32' ? a.toLowerCase() === b.toLowerCase() : a === b);

ipcMain.handle('recent-list', async () => (await readRecent()).map((x) => ({ ...x, exists: existsSync(x.path) })));
ipcMain.handle('recent-add', async (_e, path) => {
  app.addRecentDocument(path);
  return writeRecent([{ path, time: Date.now() }, ...(await readRecent()).filter((x) => !samePath(x.path, path))]);
});
ipcMain.handle('recent-remove', async (_e, path) => writeRecent((await readRecent()).filter((x) => !samePath(x.path, path))));
ipcMain.handle('recent-clear', async () => { app.clearRecentDocuments(); return writeRecent([]); });
ipcMain.handle('open-path', async (_e, path) => {
  try { return { path, name: basename(path), bytes: await readFile(path) }; } catch { return null; }
});

// Single AutoCAD-style Save As: folder, name and file type in the Windows dialog.
// filters: [{ name, extensions }], the first one preselected.
ipcMain.handle('save-dialog', async (_e, { name, filters }) => {
  const r = await dialog.showSaveDialog(win, { title: 'Save Drawing As', defaultPath: name, filters });
  if (r.canceled || !r.filePath) return null;
  const known = filters.flatMap((f) => f.extensions.map((x) => '.' + x.toLowerCase()));
  return known.includes(extname(r.filePath).toLowerCase()) ? r.filePath : `${r.filePath}.${filters[0].extensions[0]}`;
});

ipcMain.handle('write-file', async (_e, path, bytes) => {
  await writeFile(path, Buffer.from(bytes));
  return true;
});

ipcMain.handle('oda-bundled', async () => ({ installer: (await bundledOdaInstaller()) !== null, available: converterInfo(true).available }));

ipcMain.handle('install-oda', async () => {
  const msi = await bundledOdaInstaller();
  if (!msi) return { ok: false, message: 'No bundled ODA File Converter installer found.' };
  if (process.platform === 'darwin') {
    await shell.openPath(msi);
    return { ok: false, message: 'The ODA File Converter disk image was opened; drag the app to Applications, then try again.' };
  }
  // Interactive MSI install (shows the installer and the UAC prompt).
  const code = await new Promise((ok) => {
    const p = spawn('msiexec', ['/i', msi], { windowsHide: false });
    p.on('close', ok);
    p.on('error', () => ok(-1));
  });
  const info = converterInfo(true);
  return info.available
    ? { ok: true, message: `${info.engine} installed.` }
    : { ok: false, message: `ODA File Converter setup did not complete (exit code ${code}).` };
});

let creating = null;
function createWindow() {
  creating ??= openWindow().finally(() => { creating = null; });
  return creating;
}

async function openWindow() {
  // A fixed port keeps the page origin (and so its saved settings) the same between runs;
  // fall back to any free port when it is taken. Started once: on macOS the window can be
  // closed and reopened while the app keeps running.
  if (serverPort === null) {
    const root = join(app.getAppPath(), 'dist');
    ({ port: serverPort } = await startServer({ root, port: 47613 }).catch(() => startServer({ root, port: 0 })));
  }
  Menu.setApplicationMenu(isMac ? macMenu() : null);
  pageLoaded = false;
  win = new BrowserWindow({
    width: 1600,
    height: 1000,
    minWidth: 900,
    minHeight: 600,
    show: false,
    backgroundColor: '#212830',
    title: 'CraftCAD',
    icon: join(here, '..', 'build', 'icon.png'),
    webPreferences: {
      preload: join(here, 'preload.cjs'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
    },
  });
  // Unsaved changes: the page blocks unload; ask here instead of closing silently.
  win.webContents.on('will-prevent-unload', (e) => {
    const choice = dialog.showMessageBoxSync(win, {
      type: 'question', buttons: ['Close without saving', 'Cancel'], defaultId: 1, cancelId: 1,
      title: 'CraftCAD', message: 'The drawing has unsaved changes.', detail: isMac ? 'Close the window and discard them?' : 'Close CraftCAD and discard them?',
    });
    if (choice === 0) e.preventDefault();
  });
  // External links open in the system browser.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/.test(url)) void shell.openExternal(url);
    return { action: 'deny' };
  });
  win.once('ready-to-show', () => { win.maximize(); win.show(); });
  win.webContents.on('did-finish-load', () => {
    pageLoaded = true;
    const files = pendingFiles;
    pendingFiles = [];
    for (const f of files) void sendFile(f);
  });
  win.on('closed', () => { win = null; pageLoaded = false; });
  await win.loadURL(`http://127.0.0.1:${serverPort}/`);
}

const argFile = drawingArg(process.argv);
if (argFile) pendingFiles.push(argFile);
app.whenReady().then(createWindow);
// macOS convention: the app stays in the Dock after its window closes; clicking it reopens one.
app.on('window-all-closed', () => { if (!isMac) app.quit(); });
app.on('activate', () => { if (!win) void createWindow(); });

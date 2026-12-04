// Preload bridge: exposes native file dialogs and the bundled ODA installer to the page.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('craftcadDesktop', {
  openDialog: () => ipcRenderer.invoke('open-dialog'),
  saveDialog: (name, filters) => ipcRenderer.invoke('save-dialog', { name, filters }),
  writeFile: (path, bytes) => ipcRenderer.invoke('write-file', path, bytes),
  odaBundled: () => ipcRenderer.invoke('oda-bundled'),
  installOda: () => ipcRenderer.invoke('install-oda'),
  onOpenFile: (cb) => ipcRenderer.on('open-file', (_e, f) => cb(f)),
  openPath: (path) => ipcRenderer.invoke('open-path', path),
  recentList: () => ipcRenderer.invoke('recent-list'),
  recentAdd: (path) => ipcRenderer.invoke('recent-add', path),
  recentRemove: (path) => ipcRenderer.invoke('recent-remove', path),
  recentClear: () => ipcRenderer.invoke('recent-clear'),
});

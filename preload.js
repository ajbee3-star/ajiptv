const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('ajDesktop', {
  isElectron: true,
  toggleMiniPip: (opts) => ipcRenderer.invoke('toggle-mini-pip', opts),
  updatePipPrefs: (prefs) => ipcRenderer.invoke('update-pip-prefs', prefs),
  openInVlc: (url, title, subUrl, audioTrackIdx) => ipcRenderer.invoke('open-in-vlc', { url, title, subUrl, audioTrackIdx }),
  setAlwaysOnTop: (flag) => ipcRenderer.invoke('set-always-on-top', flag),
  setFullscreen: (flag) => ipcRenderer.invoke('set-fullscreen', flag),
  updateDesktopPrefs: (prefs) => ipcRenderer.invoke('update-desktop-prefs', prefs),
  clearAppCache: () => ipcRenderer.invoke('clear-app-cache'),
  setUserAgent: (ua) => ipcRenderer.invoke('set-user-agent', ua),
  openExternal: (url) => ipcRenderer.invoke('open-external', url),
  pickSyncFolder: () => ipcRenderer.invoke('pick-sync-folder'),
  writeFolderSync: (folderPath, payloadStr) => ipcRenderer.invoke('write-folder-sync', { folderPath, payloadStr }),
  readFolderSync: (folderPath) => ipcRenderer.invoke('read-folder-sync', { folderPath }),
  // Windows Native In-App GitHub Auto-Updater
  getWinAppInfo: () => ipcRenderer.invoke('get-win-app-info'),
  downloadAndInstallWinUpdate: (opts) => ipcRenderer.invoke('download-and-install-win-update', opts),
  onWinUpdateProgress: (cb) => {
    ipcRenderer.removeAllListeners('win-update-progress');
    ipcRenderer.on('win-update-progress', (_ev, payload) => cb(payload));
  }
});

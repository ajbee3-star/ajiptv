const { app, BrowserWindow, ipcMain, session, shell, screen, dialog } = require('electron');
const path = require('path');
const fs = require('fs');
const { spawn } = require('child_process');
const https = require('https');
const http = require('http');

const bootCfgPath = path.join(app.getPath('userData'), 'ajiptv-boot.json');
let bootCfg = {
  hwAccel: true,
  startFullscreen: false,
  alwaysOnTop: false,
  pipSize: 'medium',     // small (420x236) | medium (540x304) | large (680x382)
  pipCorner: 'bottom-right' // bottom-right | bottom-left | top-right | top-left
};
try {
  if (fs.existsSync(bootCfgPath)) {
    bootCfg = { ...bootCfg, ...JSON.parse(fs.readFileSync(bootCfgPath, 'utf8')) };
  }
} catch (_) {}

if (!bootCfg.hwAccel) {
  app.disableHardwareAcceleration();
} else {
  app.commandLine.appendSwitch(
    'enable-features',
    'PlatformHEVCDecoderSupport,HardwareMediaKeyHandling,DocumentPictureInPictureAPI'
  );
}
app.commandLine.appendSwitch('enable-blink-features', 'DocumentPictureInPictureAPI,AudioVideoTracks');
app.commandLine.appendSwitch('ignore-certificate-errors');
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');

const DEFAULT_UA = 'AJIPTV/1.0.14-beta (Windows NT 10.0; Win64; x64) VLC/3.0.20 ExoPlayerLib/2.19.1';
let customUserAgent = DEFAULT_UA;
let mainWindow = null;
let savedNormalBounds = null;
let isMiniPipActive = false;

function saveBootCfg() {
  try {
    fs.writeFileSync(bootCfgPath, JSON.stringify(bootCfg, null, 2), 'utf8');
  } catch (_) {}
}

function getPipDimensions(sizePreset) {
  if (sizePreset === 'small') return { w: 420, h: 236 };
  if (sizePreset === 'large') return { w: 680, h: 382 };
  return { w: 540, h: 304 };
}

function computePipBounds(refBounds, sizePreset, cornerPreset) {
  const display = screen.getDisplayMatching(refBounds || { x: 100, y: 100, width: 800, height: 600 });
  const wa = display.workArea;
  const { w, h } = getPipDimensions(sizePreset || bootCfg.pipSize);
  const pad = 22;

  let x = wa.x + wa.width - w - pad;
  let y = wa.y + wa.height - h - pad;
  const corner = cornerPreset || bootCfg.pipCorner;

  if (corner === 'bottom-left') {
    x = wa.x + pad;
    y = wa.y + wa.height - h - pad;
  } else if (corner === 'top-right') {
    x = wa.x + wa.width - w - pad;
    y = wa.y + pad;
  } else if (corner === 'top-left') {
    x = wa.x + pad;
    y = wa.y + pad;
  }
  return { x: Math.max(wa.x, x), y: Math.max(wa.y, y), width: w, height: h };
}

function createWindow() {
  session.defaultSession.webRequest.onBeforeSendHeaders((details, callback) => {
    const headers = { ...details.requestHeaders };
    const url = details.url || '';
    const isPublicWebApi =
      url.includes('cdn.tailwindcss.com') ||
      url.includes('cdn.jsdelivr.net') ||
      url.includes('media-imdb.com') ||
      url.includes('strem.io') ||
      url.includes('opensubtitles.org') ||
      url.includes('wyzie.io') ||
      url.includes('espn.com') ||
      url.includes('espncdn.com') ||
      url.includes('introdb.app') ||
      url.includes('theintrodb.org') ||
      url.includes('tvmaze.com') ||
      url.includes('ntfy.sh') ||
      url.includes('api.github.com') ||
      url.includes('githubusercontent.com') ||
      url.includes('metahub.space') ||
      url.includes('tmdb.org');

    if (!isPublicWebApi) {
      headers['User-Agent'] = customUserAgent;
      delete headers['Origin'];
      delete headers['Referer'];
    } else {
      headers['User-Agent'] = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36';
    }
    callback({ requestHeaders: headers });
  });

  session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
    const responseHeaders = { ...(details.responseHeaders || {}) };
    responseHeaders['Access-Control-Allow-Origin'] = ['*'];
    responseHeaders['Access-Control-Expose-Headers'] = ['Content-Length, Content-Range, Accept-Ranges'];
    callback({ responseHeaders });
  });

  mainWindow = new BrowserWindow({
    width: 1540,
    height: 920,
    minWidth: 320,
    minHeight: 180,
    fullscreen: !!bootCfg.startFullscreen,
    alwaysOnTop: !!bootCfg.alwaysOnTop,
    title: 'AJIPTV Beta v1.0.14',
    backgroundColor: '#000000',
    icon: path.join(__dirname, 'assets', 'icon.ico'),
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      webSecurity: false,
      allowRunningInsecureContent: true,
      experimentalFeatures: true,
      nodeIntegration: false,
      contextIsolation: true
    }
  });

  // Make any spawned floating PiP window 100% FRAMELESS (no Windows title bar / top bar!)
  mainWindow.webContents.setWindowOpenHandler(({ features }) => {
    const refB = mainWindow ? mainWindow.getBounds() : null;
    const pipB = computePipBounds(refB, bootCfg.pipSize, bootCfg.pipCorner);
    return {
      action: 'allow',
      overrideBrowserWindowOptions: {
        x: pipB.x,
        y: pipB.y,
        width: pipB.width,
        height: pipB.height,
        minWidth: 300,
        minHeight: 169,
        frame: false,              // ZERO top title bar! Clean borderless floating window!
        titleBarStyle: 'hidden',
        roundedCorners: true,
        alwaysOnTop: true,
        skipTaskbar: false,
        resizable: true,
        movable: true,
        autoHideMenuBar: true,
        backgroundColor: '#000000',
        icon: path.join(__dirname, 'assets', 'icon.ico'),
        webPreferences: {
          webSecurity: false,
          allowRunningInsecureContent: true,
          experimentalFeatures: true
        }
      }
    };
  });

  mainWindow.webContents.setUserAgent(customUserAgent);
  mainWindow.loadFile(path.join(__dirname, 'www', 'index.html'));
}

ipcMain.handle('toggle-mini-pip', (_event, opts) => {
  if (!mainWindow) return false;
  const forceState = (typeof opts === 'object' && opts !== null) ? opts.active : opts;
  if (typeof opts === 'object' && opts !== null) {
    if (opts.pipSize) bootCfg.pipSize = opts.pipSize;
    if (opts.pipCorner) bootCfg.pipCorner = opts.pipCorner;
    saveBootCfg();
  }
  const next = typeof forceState === 'boolean' ? forceState : !isMiniPipActive;

  if (next && !isMiniPipActive) {
    if (mainWindow.isFullScreen()) mainWindow.setFullScreen(false);
    if (mainWindow.isMaximized()) mainWindow.unmaximize();
    savedNormalBounds = mainWindow.getBounds();

    const pipBounds = computePipBounds(savedNormalBounds, bootCfg.pipSize, bootCfg.pipCorner);
    mainWindow.setMenuBarVisibility(false);
    mainWindow.setAlwaysOnTop(true, 'screen-saver');
    mainWindow.setBounds(pipBounds, true);
    isMiniPipActive = true;
  } else if (!next && isMiniPipActive) {
    mainWindow.setAlwaysOnTop(!!bootCfg.alwaysOnTop);
    if (savedNormalBounds) {
      mainWindow.setBounds(savedNormalBounds, true);
    } else {
      mainWindow.setSize(1540, 920, true);
      mainWindow.center();
    }
    isMiniPipActive = false;
  }
  return isMiniPipActive;
});

ipcMain.handle('update-pip-prefs', (_event, { pipSize, pipCorner }) => {
  if (pipSize) bootCfg.pipSize = pipSize;
  if (pipCorner) bootCfg.pipCorner = pipCorner;
  saveBootCfg();
  return bootCfg;
});

ipcMain.handle('open-in-vlc', async (_event, { url, title, subUrl, audioTrackIdx }) => {
  if (!url) return { ok: false, error: 'No stream URL provided.' };
  const candidates = [
    'C:\\Program Files\\VideoLAN\\VLC\\vlc.exe',
    'C:\\Program Files (x86)\\VideoLAN\\VLC\\vlc.exe',
    path.join(process.env.LOCALAPPDATA || '', 'Programs', 'VideoLAN\\VLC\\vlc.exe')
  ];
  const vlcPath = candidates.find(p => fs.existsSync(p));
  const args = [
    url,
    `--meta-title=${title || 'AJIPTV Beta v1.0.14'}`,
    `--http-user-agent=${customUserAgent}`,
    '--audio-language=eng,en'
  ];
  if (typeof audioTrackIdx === 'number' && audioTrackIdx >= 0) {
    args.push(`--audio-track=${audioTrackIdx}`);
  }
  if (subUrl && fs.existsSync(subUrl)) {
    args.push(`--sub-file=${subUrl}`);
  }
  try {
    const child = spawn(vlcPath || 'vlc', args, { detached: true, stdio: 'ignore' });
    child.on('error', () => {});
    child.unref();
    return { ok: true, path: vlcPath || 'vlc' };
  } catch (err) {
    return { ok: false, error: 'VLC Media Player not found. Install VLC from videolan.org.' };
  }
});

ipcMain.handle('set-always-on-top', (_event, flag) => {
  if (!mainWindow) return false;
  const next = typeof flag === 'boolean' ? flag : !mainWindow.isAlwaysOnTop();
  mainWindow.setAlwaysOnTop(next);
  bootCfg.alwaysOnTop = next;
  saveBootCfg();
  return next;
});

ipcMain.handle('set-fullscreen', (_event, flag) => {
  if (!mainWindow) return false;
  const next = typeof flag === 'boolean' ? flag : !mainWindow.isFullScreen();
  mainWindow.setFullScreen(next);
  return next;
});

ipcMain.handle('update-desktop-prefs', (_event, prefs) => {
  if (typeof prefs.hwAccel === 'boolean') bootCfg.hwAccel = prefs.hwAccel;
  if (typeof prefs.startFullscreen === 'boolean') bootCfg.startFullscreen = prefs.startFullscreen;
  if (prefs.pipSize) bootCfg.pipSize = prefs.pipSize;
  if (prefs.pipCorner) bootCfg.pipCorner = prefs.pipCorner;
  saveBootCfg();
  if (typeof prefs.launchAtLogin === 'boolean') {
    try { app.setLoginItemSettings({ openAtLogin: prefs.launchAtLogin }); } catch (_) {}
  }
  return bootCfg;
});

ipcMain.handle('clear-app-cache', async () => {
  if (session.defaultSession) await session.defaultSession.clearCache();
  return true;
});

ipcMain.handle('set-user-agent', (_event, ua) => {
  customUserAgent = (ua && ua.trim()) ? ua.trim() : DEFAULT_UA;
  return customUserAgent;
});

ipcMain.handle('open-external', (_event, url) => {
  if (url) shell.openExternal(url);
});

ipcMain.handle('pick-sync-folder', async () => {
  if (!mainWindow) return null;
  const res = await dialog.showOpenDialog(mainWindow, {
    title: 'Select Cloud Folder (OneDrive / Google Drive / Dropbox / Network Share) for AJIPTV Sync',
    properties: ['openDirectory', 'createDirectory']
  });
  if (res.canceled || !res.filePaths || !res.filePaths[0]) return null;
  return res.filePaths[0];
});

ipcMain.handle('write-folder-sync', async (_event, { folderPath, payloadStr }) => {
  try {
    if (!folderPath || !fs.existsSync(folderPath)) return { ok: false, error: 'Sync folder not accessible.' };
    const targetFile = path.join(folderPath, 'ajiptv-cloud-sync.json');
    fs.writeFileSync(targetFile, payloadStr, 'utf8');
    return { ok: true, path: targetFile };
  } catch (err) {
    return { ok: false, error: err.message };
  }
});

ipcMain.handle('read-folder-sync', async (_event, { folderPath }) => {
  try {
    if (!folderPath) return { ok: false, error: 'No folder configured.' };
    const targetFile = path.join(folderPath, 'ajiptv-cloud-sync.json');
    if (!fs.existsSync(targetFile)) return { ok: true, empty: true };
    const raw = fs.readFileSync(targetFile, 'utf8');
    return { ok: true, data: raw };
  } catch (err) {
    return { ok: false, error: err.message };
  }
});


// IPC: Get Installed Windows App Version & Pre-Configured Default GitHub Repo (if stamped by uploader script)
ipcMain.handle('get-win-app-info', () => {
  let defaultRepo = '';
  try {
    const repoCfgPath = path.join(__dirname, 'www', 'github-repo.json');
    if (fs.existsSync(repoCfgPath)) {
      defaultRepo = JSON.parse(fs.readFileSync(repoCfgPath, 'utf8')).repoSlug || '';
    }
  } catch (_) {}
  return {
    version: app.getVersion() || '1.0.14',
    isPackaged: app.isPackaged,
    execPath: process.execPath,
    defaultRepo
  };
});

// Helper: Stream download following HTTP 301/302/307/308 redirects (GitHub Releases -> AWS S3)
function downloadFileWithProgress(targetUrl, destPath, authToken, onProgress) {
  return new Promise((resolve, reject) => {
    const visit = (currentUrl, redirectCount, includeAuth) => {
      if (redirectCount > 7) return reject(new Error('Too many redirects while downloading update.'));
      const parsed = new URL(currentUrl);
      const client = parsed.protocol === 'https:' ? https : http;
      const headers = {
        'User-Agent': 'AJIPTV-Windows-Updater/1.0.14',
        'Accept': 'application/octet-stream'
      };
      if (includeAuth && authToken && authToken.trim()) {
        headers['Authorization'] = `Bearer ${authToken.trim()}`;
      }

      const req = client.get(currentUrl, { headers }, (res) => {
        if ([301, 302, 303, 307, 308].includes(res.statusCode) && res.headers.location) {
          res.resume();
          const nextUrl = new URL(res.headers.location, currentUrl).toString();
          // Strip GitHub Authorization header once redirected to AWS S3 asset storage
          const keepAuth = nextUrl.includes('api.github.com') || nextUrl.includes('github.com');
          return visit(nextUrl, redirectCount + 1, keepAuth);
        }
        if (res.statusCode !== 200) {
          res.resume();
          return reject(new Error(`Download failed with HTTP ${res.statusCode}`));
        }

        const totalBytes = parseInt(res.headers['content-length'] || '0', 10) || 0;
        let downloaded = 0;
        let lastPct = -1;
        const fileOut = fs.createWriteStream(destPath);

        res.on('data', (chunk) => {
          downloaded += chunk.length;
          const pct = totalBytes > 0 ? Math.round((downloaded * 100) / totalBytes) : 50;
          if (pct !== lastPct) {
            lastPct = pct;
            onProgress(pct, downloaded, totalBytes);
          }
        });

        res.pipe(fileOut);
        fileOut.on('finish', () => {
          fileOut.close(() => resolve(destPath));
        });
        fileOut.on('error', (err) => {
          fs.unlink(destPath, () => {});
          reject(err);
        });
      });

      req.on('error', (err) => reject(err));
    };

    visit(targetUrl, 0, true);
  });
}

// IPC: Download & Install Windows `.exe` Update from GitHub Releases!
ipcMain.handle('download-and-install-win-update', async (_event, { downloadUrl, fileName, authToken }) => {
  if (!downloadUrl) return { ok: false, error: 'Missing update download URL.' };

  const sendProg = (stateStr, pct, msg) => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('win-update-progress', { state: stateStr, percent: pct, message: msg });
    }
  };

  try {
    sendProg('downloading', 2, 'Connecting to GitHub Release server...');
    const updatesDir = path.join(app.getPath('temp'), 'AJIPTV_Updates');
    fs.mkdirSync(updatesDir, { recursive: true });
    const safeName = (fileName && fileName.endsWith('.exe')) ? fileName.replace(/[^a-zA-Z0-9._-]/g, '_') : 'AJIPTV-Windows-Update-Setup.exe';
    const destExe = path.join(updatesDir, safeName);
    if (fs.existsSync(destExe)) {
      try { fs.unlinkSync(destExe); } catch (_) {}
    }

    await downloadFileWithProgress(downloadUrl, destExe, authToken, (pct, done, total) => {
      const mbDone = (done / (1024 * 1024)).toFixed(1);
      const mbTot = total > 0 ? (total / (1024 * 1024)).toFixed(1) : '?';
      const msg = total > 0
        ? `Downloading Windows Installer... ${mbDone} / ${mbTot} MB (${pct}%)`
        : `Downloading Windows Installer... ${mbDone} MB`;
      sendProg('downloading', pct, msg);
    });

    // Verify Windows MZ PE header (0x4D 0x5A)
    const fd = fs.openSync(destExe, 'r');
    const hdr = Buffer.alloc(2);
    fs.readSync(fd, hdr, 0, 2, 0);
    fs.closeSync(fd);
    if (hdr[0] !== 0x4D || hdr[1] !== 0x5A) {
      return { ok: false, error: 'Downloaded file is not a valid Windows .exe executable.' };
    }

    sendProg('installing', 100, 'Download verified! Launching Windows Update Installer & restarting AJIPTV...');

    // If it's an NSIS Setup installer (`*Setup*.exe`), spawn it detached and quit current instance cleanly so files unlock for upgrade!
    const isSetupWizard = /setup/i.test(safeName);
    const args = isSetupWizard ? ['--updated'] : [];
    const child = spawn(destExe, args, {
      detached: true,
      stdio: 'ignore'
    });
    child.unref();

    setTimeout(() => {
      app.quit();
    }, 950);

    return { ok: true, path: destExe };
  } catch (err) {
    sendProg('error', 0, `Update failed: ${err.message}`);
    return { ok: false, error: err.message };
  }
});

app.whenReady().then(createWindow);
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

const { app, BrowserWindow, ipcMain, nativeTheme, screen, shell } = require('electron');
const path = require('path');
const fs = require('fs');

const COMPACT_HEIGHT = 142;
const DEFAULT_WIDTH = 460;
const DEFAULT_HEIGHT = 740;
const MIN_EXPANDED_HEIGHT = 520;

function getDataDir() {
  const dir = path.join(app.getPath('userData'), 'AjandaData');
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  return dir;
}

function logError(label, err) {
  try {
    const logPath = path.join(getDataDir(), 'startup.log');
    const line = `[${new Date().toISOString()}] ${label}: ${err && err.stack ? err.stack : String(err)}\n`;
    fs.appendFileSync(logPath, line, 'utf-8');
  } catch {
    // ignore
  }
}

process.on('uncaughtException', (err) => logError('uncaughtException', err));
process.on('unhandledRejection', (err) => logError('unhandledRejection', err));

const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
  app.quit();
}

let mainWindow = null;
let isCompactMode = false;
let savedExpandedHeight = DEFAULT_HEIGHT;
let resizeAnimTimer = null;

function getDataFilePath() {
  return path.join(getDataDir(), 'agenda-data.json');
}

function getWindowStatePath() {
  return path.join(getDataDir(), 'window-state.json');
}

function isPositionVisible(x, y, width, height) {
  if (typeof x !== 'number' || typeof y !== 'number') return false;
  try {
    const displays = screen.getAllDisplays();
    return displays.some((d) => {
      const b = d.workArea;
      return x + width > b.x + 40 && x < b.x + b.width - 40 && y + height > b.y + 40 && y < b.y + b.height - 40;
    });
  } catch {
    return false;
  }
}

function loadWindowState() {
  try {
    const raw = fs.readFileSync(getWindowStatePath(), 'utf-8');
    const parsed = JSON.parse(raw);
    const width = typeof parsed.width === 'number' ? Math.max(360, parsed.width) : DEFAULT_WIDTH;
    const expandedHeight =
      typeof parsed.height === 'number' ? Math.max(MIN_EXPANDED_HEIGHT, parsed.height) : DEFAULT_HEIGHT;
    const compact = Boolean(parsed.isCompact);
    const activeHeight = compact ? COMPACT_HEIGHT : expandedHeight;
    const hasValidPos = isPositionVisible(parsed.x, parsed.y, width, activeHeight);
    return {
      width,
      expandedHeight,
      activeHeight,
      x: hasValidPos ? parsed.x : undefined,
      y: hasValidPos ? parsed.y : undefined,
      alwaysOnTop: Boolean(parsed.alwaysOnTop),
      isCompact: compact,
    };
  } catch {
    return {
      width: DEFAULT_WIDTH,
      expandedHeight: DEFAULT_HEIGHT,
      activeHeight: DEFAULT_HEIGHT,
      alwaysOnTop: false,
      isCompact: false,
    };
  }
}

function saveWindowState(win) {
  if (!win || win.isDestroyed()) return;
  try {
    const bounds = win.getBounds();
    if (!isCompactMode && bounds.height >= MIN_EXPANDED_HEIGHT) {
      savedExpandedHeight = bounds.height;
    }
    const state = {
      width: bounds.width,
      height: savedExpandedHeight,
      x: bounds.x,
      y: bounds.y,
      alwaysOnTop: win.isAlwaysOnTop(),
      isCompact: isCompactMode,
    };
    fs.writeFileSync(getWindowStatePath(), JSON.stringify(state, null, 2), 'utf-8');
  } catch {
    // Ignore non-critical window state errors
  }
}

function animateWindowHeight(win, targetHeight, onComplete) {
  if (!win || win.isDestroyed()) return;
  if (resizeAnimTimer) {
    clearInterval(resizeAnimTimer);
    resizeAnimTimer = null;
  }

  const startBounds = win.getBounds();
  const startHeight = startBounds.height;
  const delta = targetHeight - startHeight;

  if (Math.abs(delta) <= 2) {
    win.setBounds({
      x: startBounds.x,
      y: startBounds.y,
      width: startBounds.width,
      height: targetHeight,
    });
    if (onComplete) onComplete();
    return;
  }

  const durationMs = 240;
  const startTime = Date.now();

  resizeAnimTimer = setInterval(() => {
    if (!win || win.isDestroyed()) {
      clearInterval(resizeAnimTimer);
      resizeAnimTimer = null;
      return;
    }
    const elapsed = Date.now() - startTime;
    const t = Math.min(1, elapsed / durationMs);
    // Apple-like ease-out cubic
    const eased = 1 - Math.pow(1 - t, 3);
    const nextHeight = Math.round(startHeight + delta * eased);
    const cur = win.getBounds();

    win.setBounds({
      x: cur.x,
      y: cur.y,
      width: cur.width,
      height: nextHeight,
    });

    if (t >= 1) {
      clearInterval(resizeAnimTimer);
      resizeAnimTimer = null;
      if (onComplete) onComplete();
    }
  }, 14);
}

function createWindow() {
  const state = loadWindowState();
  isCompactMode = state.isCompact;
  savedExpandedHeight = state.expandedHeight;

  mainWindow = new BrowserWindow({
    width: state.width,
    height: state.activeHeight,
    x: state.x,
    y: state.y,
    minWidth: 360,
    minHeight: isCompactMode ? COMPACT_HEIGHT : MIN_EXPANDED_HEIGHT,
    icon: path.join(__dirname, '..', 'build', 'icon.ico'),
    frame: false,
    titleBarStyle: 'hidden',
    backgroundColor: nativeTheme.shouldUseDarkColors ? '#1c1c1e' : '#f5f5f7',
    alwaysOnTop: state.alwaysOnTop,
    show: false,
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  const revealWindow = () => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    if (!mainWindow.isVisible()) {
      mainWindow.show();
    }
    mainWindow.focus();
  };

  mainWindow.once('ready-to-show', revealWindow);
  setTimeout(revealWindow, 1500);

  mainWindow.webContents.on('did-fail-load', (_event, code, desc, url) => {
    logError('did-fail-load', `${code} ${desc} (${url})`);
    revealWindow();
  });

  let saveTimer = null;
  const scheduleSaveState = () => {
    if (resizeAnimTimer) return;
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(() => saveWindowState(mainWindow), 300);
  };

  mainWindow.on('resize', scheduleSaveState);
  mainWindow.on('move', scheduleSaveState);
  mainWindow.on('close', () => saveWindowState(mainWindow));
  mainWindow.on('closed', () => {
    if (resizeAnimTimer) clearInterval(resizeAnimTimer);
    mainWindow = null;
  });

  const isDev = process.argv.includes('--dev') || Boolean(process.env.VITE_DEV_SERVER_URL);
  const devUrl = process.env.VITE_DEV_SERVER_URL || 'http://localhost:5173';
  if (isDev) {
    mainWindow.loadURL(devUrl);
  } else {
    mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  }
}

if (gotSingleInstanceLock) {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.show();
      mainWindow.focus();
    }
  });

  app.whenReady().then(() => {
    createWindow();

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        createWindow();
      }
    });
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
      app.quit();
    }
  });
}

// IPC: Data Persistence (Atomic JSON write)
ipcMain.handle('agenda:load', async () => {
  try {
    const filePath = getDataFilePath();
    if (!fs.existsSync(filePath)) return null;
    const raw = fs.readFileSync(filePath, 'utf-8');
    return JSON.parse(raw);
  } catch (err) {
    logError('agenda:load', err);
    return null;
  }
});

ipcMain.handle('agenda:save', async (_event, payload) => {
  try {
    const filePath = getDataFilePath();
    const tmpPath = filePath + '.tmp';
    fs.writeFileSync(tmpPath, JSON.stringify(payload, null, 2), 'utf-8');
    fs.renameSync(tmpPath, filePath);
    return { ok: true };
  } catch (err) {
    logError('agenda:save', err);
    return { ok: false, error: String(err) };
  }
});

ipcMain.handle('agenda:openDataFolder', async () => {
  await shell.openPath(getDataDir());
  return true;
});

// IPC: Window Controls
ipcMain.handle('window:minimize', () => {
  if (mainWindow) mainWindow.minimize();
});

ipcMain.handle('window:toggleMaximize', () => {
  if (!mainWindow) return false;
  if (isCompactMode) return false;
  if (mainWindow.isMaximized()) {
    mainWindow.unmaximize();
    return false;
  } else {
    mainWindow.maximize();
    return true;
  }
});

ipcMain.handle('window:close', () => {
  if (mainWindow) mainWindow.close();
});

ipcMain.handle('window:getAlwaysOnTop', () => {
  return mainWindow ? mainWindow.isAlwaysOnTop() : false;
});

ipcMain.handle('window:setAlwaysOnTop', (_event, value) => {
  if (!mainWindow) return false;
  mainWindow.setAlwaysOnTop(Boolean(value));
  saveWindowState(mainWindow);
  return mainWindow.isAlwaysOnTop();
});

ipcMain.handle('window:getCompactMode', () => {
  return isCompactMode;
});

ipcMain.handle('window:setCompactMode', (_event, compact) => {
  if (!mainWindow || mainWindow.isDestroyed()) return false;
  const next = Boolean(compact);
  if (next === isCompactMode) return isCompactMode;

  if (next) {
    if (mainWindow.isMaximized()) {
      mainWindow.unmaximize();
    }
    const curBounds = mainWindow.getBounds();
    if (curBounds.height >= MIN_EXPANDED_HEIGHT) {
      savedExpandedHeight = curBounds.height;
    }
    isCompactMode = true;
    mainWindow.setMinimumSize(360, COMPACT_HEIGHT);
    animateWindowHeight(mainWindow, COMPACT_HEIGHT, () => {
      saveWindowState(mainWindow);
    });
  } else {
    isCompactMode = false;
    const targetH = Math.max(MIN_EXPANDED_HEIGHT, savedExpandedHeight || DEFAULT_HEIGHT);
    animateWindowHeight(mainWindow, targetH, () => {
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.setMinimumSize(360, MIN_EXPANDED_HEIGHT);
        saveWindowState(mainWindow);
      }
    });
  }

  return isCompactMode;
});

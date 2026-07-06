// Electron main process entry point
'use strict';

const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const path = require('path');
const fs = require('fs');

// Logging setup
const LOG = 'C:\\Windows\\Temp\\hospital_main.log';

function log(msg) {
  const entry = new Date().toISOString() + ' ' + msg + '\n';
  try { fs.appendFileSync(LOG, entry); } catch (e) {}
  try { console.log('[MAIN] ' + msg); } catch (e) {}
}

// Global exception handlers
process.on('uncaughtException', (err) => {
  log('UNCAUGHT_EXCEPTION: ' + err.stack);
  dialog.showErrorBox('Unexpected Error', err.message);
  process.exit(1);
});

process.on('unhandledRejection', (reason) => {
  log('UNHANDLED_REJECTION: ' + String(reason));
});

log('=== app started ===');
log('appPath=' + app.getAppPath());
log('resourcesPath=' + process.resourcesPath);
log('cwd=' + process.cwd());

// Determine if we're in development or production
const isDev = !app.isPackaged;

let mainWindow = null;

function createWindow() {
  log('Creating main window...');

  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1200,
    minHeight: 700,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
    show: false,
    backgroundColor: '#f5f5f5',
  });

  // Show window when ready to prevent visual flash
  mainWindow.once('ready-to-show', () => {
    log('Window ready to show');
    mainWindow.show();
  });

  // Load the app
  if (isDev) {
    const devPort = 3001;
    log('Loading dev server at http://localhost:' + devPort);
    mainWindow.loadURL('http://localhost:' + devPort);
    mainWindow.webContents.openDevTools();
  } else {
    // Use app.getAppPath() which resolves to the asar root in production
    // dist/ is a sibling of electron/ at the asar root
    const distPath = path.join(app.getAppPath(), 'dist', 'index.html');
    log('Loading production file: ' + distPath);
    mainWindow.loadFile(distPath);
  }

  mainWindow.webContents.on('did-fail-load', (event, errorCode, errorDescription) => {
    log('FAILED_LOAD: ' + errorCode + ' ' + errorDescription);
  });

  mainWindow.webContents.on('did-finish-load', () => {
    log('Window finished loading');
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

// App lifecycle
app.whenReady().then(() => {
  log('App ready');
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  log('All windows closed');
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('before-quit', () => {
  log('App quitting');
});

// IPC handlers for renderer communication
ipcMain.handle('get-app-path', () => app.getAppPath());
ipcMain.handle('get-resources-path', () => process.resourcesPath);

ipcMain.handle('show-message-box', async (event, options) => {
  return dialog.showMessageBox(mainWindow, options);
});

ipcMain.handle('show-open-dialog', async (event, options) => {
  return dialog.showOpenDialog(mainWindow, options);
});

ipcMain.handle('show-save-dialog', async (event, options) => {
  return dialog.showSaveDialog(mainWindow, options);
});

log('Main process initialization complete');

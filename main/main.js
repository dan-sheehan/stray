'use strict';

const { app, BrowserWindow, globalShortcut, ipcMain, shell, screen } = require('electron');
const path = require('node:path');
const fs = require('node:fs');
const feedbackFile = require('./feedback-file');

const FILE = path.join(__dirname, '..', 'feedback.md');
const HOTKEY = 'CommandOrControl+Shift+Space';
const BG = '#0e1014';

let mainWin = null;
let captureWin = null;
let hotkeyOk = false;
let returnToMain = false;

app.setName('Stray');

function readFile() {
  try {
    return fs.readFileSync(FILE, 'utf8');
  } catch (err) {
    if (err.code === 'ENOENT') return null;
    throw err;
  }
}

function webPreferences() {
  return { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true };
}

function createMainWindow() {
  mainWin = new BrowserWindow({
    width: 980,
    height: 760,
    minWidth: 520,
    minHeight: 360,
    title: 'Stray',
    backgroundColor: BG,
    titleBarStyle: 'hiddenInset',
    webPreferences: webPreferences(),
  });
  mainWin.loadFile(path.join(__dirname, '..', 'window', 'main.html'));
  mainWin.on('closed', () => (mainWin = null));
}

function createCaptureWindow() {
  captureWin = new BrowserWindow({
    width: 600,
    height: 206,
    show: false,
    frame: false,
    resizable: false,
    movable: true,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    backgroundColor: BG,
    webPreferences: webPreferences(),
  });
  captureWin.setAlwaysOnTop(true, 'floating');
  captureWin.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  captureWin.loadFile(path.join(__dirname, '..', 'window', 'capture.html'));
  captureWin.on('blur', () => captureWin.hide());
  captureWin.on('closed', () => (captureWin = null));
}

function showCapture() {
  if (!captureWin) createCaptureWindow();
  returnToMain = !!mainWin && BrowserWindow.getFocusedWindow() === mainWin;

  const { workArea } = screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
  const [w] = captureWin.getSize();
  captureWin.setPosition(Math.round(workArea.x + (workArea.width - w) / 2), Math.round(workArea.y + workArea.height * 0.22));

  captureWin.show();
  captureWin.focus();
  captureWin.webContents.send('capture:shown');
}

// Hide the capture window and hand focus back to whatever you were doing.
function hideCapture() {
  if (!captureWin || !captureWin.isVisible()) return;
  captureWin.hide();
  if (returnToMain && mainWin) mainWin.focus();
  else if (process.platform === 'darwin') app.hide();
}

function toggleCapture() {
  if (captureWin && captureWin.isVisible() && captureWin.isFocused()) hideCapture();
  else showCapture();
}

function broadcast(channel) {
  for (const win of BrowserWindow.getAllWindows()) win.webContents.send(channel);
}

function watchFile() {
  // Watch the folder, not the file: editors (and our own save) replace the file on write.
  let timer = null;
  fs.watch(path.dirname(FILE), (_event, name) => {
    if (name !== path.basename(FILE)) return;
    clearTimeout(timer);
    timer = setTimeout(() => broadcast('feedback:changed'), 80);
  });
}

ipcMain.handle('feedback:load', () => {
  const text = readFile();
  return {
    path: FILE,
    exists: text !== null,
    hotkey: HOTKEY,
    hotkeyOk,
    ...feedbackFile.view(text ?? ''),
  };
});

ipcMain.handle('capture:save', (_event, input) => {
  const result = feedbackFile.addItem(readFile() ?? '', input);
  if (!result.ok) return result;
  const tmp = `${FILE}.saving`;
  fs.writeFileSync(tmp, result.text);
  fs.renameSync(tmp, FILE);
  hideCapture();
  return { ok: true };
});

ipcMain.on('capture:hide', () => hideCapture());
ipcMain.handle('feedback:open', () => shell.openPath(FILE));

app.whenReady().then(() => {
  hotkeyOk = globalShortcut.register(HOTKEY, toggleCapture);
  if (!hotkeyOk) console.error(`Could not register global hotkey ${HOTKEY}. Another app may be using it.`);

  createMainWindow();
  createCaptureWindow();
  watchFile();

  app.on('activate', () => {
    if (!mainWin) createMainWindow();
    else mainWin.show();
  });
});

// Keep running with no windows open so the hotkey keeps working. Quit with Cmd+Q.
app.on('window-all-closed', () => {});
app.on('will-quit', () => globalShortcut.unregisterAll());

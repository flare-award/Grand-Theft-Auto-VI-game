const { app, BrowserWindow, shell, ipcMain } = require('electron');
const path = require('node:path');
const {registerLanIpc} = require('./lan-ipc.cjs');
let mainWindow;
const lan = registerLanIpc(sender => !!mainWindow && sender === mainWindow.webContents);

function createWindow() {
  const window = new BrowserWindow({
    width: 1440, height: 900, minWidth: 800, minHeight: 600,
    backgroundColor: '#10101b', title: 'Neon Coast', autoHideMenuBar: true,
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true, preload: path.join(__dirname, 'preload.cjs') }
  });
  mainWindow = window;
  window.on('closed', () => { if (mainWindow === window) { mainWindow = null; void lan.stop(); } });
  window.loadFile(path.join(__dirname, '../dist/index.html'));
  window.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://')) shell.openExternal(url);
    return { action: 'deny' };
  });
}
ipcMain.on('quit-app', (event) => { if (BrowserWindow.fromWebContents(event.sender)) app.quit(); });
app.whenReady().then(() => {
  createWindow();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });

const { app, BrowserWindow, ipcMain, nativeTheme } = require('electron');
const path = require('path');

let win = null;

// On Windows Chromium draws through Direct3D, and its compiler needs about a minute for the shader that lights the room in
// Live mode. Then it compiles the shader once more, everything freezes, and Chromium kills the graphics process. OpenGL
// takes seconds. This means "try OpenGL first": where there is none, Chromium stays with Direct3D, and Live is off (see live.js)
if (process.platform === 'win32') app.commandLine.appendSwitch('enable-features', 'DefaultANGLEOpenGL');

// a dark window frame to match the picture, even if the system uses a light theme
nativeTheme.themeSource = 'dark';

function createWindow() {
  win = new BrowserWindow({
    width: 1400,
    height: 900,
    backgroundColor: '#000000',
    autoHideMenuBar: true,
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false
    }
  });
  win.loadFile(path.join(__dirname, 'index.html'));
}

ipcMain.on('toggle-fullscreen', () => {
  if (!win) return;
  win.setFullScreen(!win.isFullScreen());
});

app.whenReady().then(() => {
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

// Считает картинки заранее и кладёт их в assets/. Запуск: npm run bake -- <что>
//
//   npm run bake -- yard      двор за окном, четыре времени года
//
// Нужно только после правок в комнатах, дворе или огне. Окно не открывается: страница
// tools/bake.html работает невидимо и присылает сюда готовые файлы.

const { app, BrowserWindow, ipcMain } = require('electron');
const fs = require('fs'), path = require('path');

const root = path.join(__dirname, '..'), jobs = process.argv.slice(2).filter((a) => !a.startsWith('-'));
if (app.dock) app.dock.hide();

ipcMain.handle('save', (event, name, data) => {
  const file = path.join(root, 'assets', name);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, Buffer.from(data));
  console.log(`  ${name}  ${(data.byteLength / 1024).toFixed(0)} КБ`);
});
ipcMain.on('done', () => app.exit(0));

app.whenReady().then(() => {
  const win = new BrowserWindow({ width: 400, height: 300, show: false, webPreferences: { offscreen: true, nodeIntegration: true, contextIsolation: false, backgroundThrottling: false } });
  win.webContents.on('console-message', (event, level, text) => { if (!/Security Warning/.test(text)) console.log(text); });
  win.webContents.on('render-process-gone', (event, why) => { console.error('Страница упала:', why.reason); app.exit(1); });
  win.loadFile(path.join(__dirname, 'bake.html'), { query: { jobs: jobs.join(',') } });
});

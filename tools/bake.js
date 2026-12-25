// Computes pictures in advance and puts them into assets/. Run it with: npm run bake -- <what>
//
//   npm run bake -- yard      the yard outside the window, four seasons
//   npm run bake -- rooms     the light of the rooms for the Recorded mode
//   npm run bake -- fire      a one-minute recording of the fire for the Recorded mode (needs ffmpeg)
//   npm run bake              everything at once
//
// Only needed after you change the rooms, the yard or the fire. No window opens: the page
// tools/bake.html works invisibly and sends the finished files here.

const { app, BrowserWindow, ipcMain } = require('electron');
const { spawn } = require('child_process');
const fs = require('fs'), path = require('path');

const root = path.join(__dirname, '..'), jobs = process.argv.slice(2).filter((a) => !a.startsWith('-'));
if (app.dock) app.dock.hide();

ipcMain.handle('save', (event, name, data) => {
  const file = path.join(root, 'assets', name);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, Buffer.from(data));
  console.log(`  ${name}  ${(data.byteLength / 1024).toFixed(0)} KB`);
});
// video: the page sends frames one by one, ffmpeg puts them into a file
let encoder = null;
ipcMain.handle('video-start', (event, name, { width, height, fps }) => {
  const file = path.join(root, 'assets', name);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  encoder = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'gray', '-s', `${width}x${height}`, '-r', fps, '-i', '-',
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '24', '-pix_fmt', 'yuv420p', '-color_range', 'tv', '-g', String(fps * 2), '-movflags', '+faststart', file], { stdio: ['pipe', 'inherit', 'inherit'] });
  encoder.name = name;
});
ipcMain.handle('video-frame', (event, data) => new Promise((done) => { if (encoder.stdin.write(Buffer.from(data))) done(); else encoder.stdin.once('drain', done); }));
ipcMain.handle('video-end', () => new Promise((done) => {
  encoder.on('close', () => { console.log(`  ${encoder.name}  ${(fs.statSync(path.join(root, 'assets', encoder.name)).size / 1048576).toFixed(1)} MB`); done(); });
  encoder.stdin.end();
}));
ipcMain.on('done', () => app.exit(0));

app.whenReady().then(() => {
  const win = new BrowserWindow({ width: 400, height: 300, show: false, webPreferences: { offscreen: true, nodeIntegration: true, contextIsolation: false, backgroundThrottling: false } });
  win.webContents.on('console-message', (event, level, text) => { if (!/Security Warning/.test(text)) console.log(text); });
  win.webContents.on('render-process-gone', (event, why) => { console.error('The page crashed:', why.reason); app.exit(1); });
  win.loadFile(path.join(__dirname, 'bake.html'), { query: { jobs: jobs.join(',') } });
});

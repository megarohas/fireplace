'use strict';
const { ipcRenderer } = require('electron');

// ---------- state ----------
const STATE_KEY = 'fireplace-state-v2';
const state = Object.assign(
  { theme: 'cottage', volume: 0.6, intensity: 1.0 },
  JSON.parse(localStorage.getItem(STATE_KEY) || '{}')
);
function saveState() {
  localStorage.setItem(STATE_KEY, JSON.stringify(state));
}

// ---------- themes ----------
const THEMES = {
  christmas: {
    label: 'Christmas',
    wallTop: '#0b1410', wallBottom: '#04211a',
    mortar: '#1c130e',
    brick: ['#5a3b2a', '#4e3323', '#634231', '#463022'],
    flame: ['#fffbe0', '#ffe08a', '#ffab3d', '#ff6a1f', '#d43a12'],
    ember: '#ffb054',
    glow: 'rgba(255,140,50,',
    decor: 'garland',
    wall: 'brick'
  },
  castle: {
    label: 'Castle',
    wallTop: '#181a1f', wallBottom: '#0c0d11',
    mortar: '#0a0b0d',
    stone: ['#41454e', '#383c44', '#4a4e58', '#2f333a'],
    flame: ['#ffffff', '#ffe9a0', '#ffc255', '#ff7d22', '#c22f0e'],
    ember: '#ffd27a',
    glow: 'rgba(255,120,40,',
    decor: 'stone',
    wall: 'stone'
  },
  cottage: {
    label: 'Cottage',
    wallTop: '#241811', wallBottom: '#150d08',
    mortar: '#0e0906',
    plank: ['#4a3524', '#3d2c1d', '#523a26', '#332417'],
    flame: ['#fff8dc', '#ffd985', '#ff9e35', '#f56a1c', '#bf360c'],
    ember: '#ffab52',
    glow: 'rgba(255,150,60,',
    decor: 'wood',
    wall: 'wood'
  }
};

// ---------- canvas ----------
const canvas = document.getElementById('c');
const ctx = canvas.getContext('2d');
let W = 0, H = 0;
let bg = null;               // offscreen background
let hearth = { cx: 0, baseY: 0, w: 0, h: 0 };
let lights = [];             // christmas twinkle lights

function rand(a, b) { return a + Math.random() * (b - a); }
function pick(arr) { return arr[(Math.random() * arr.length) | 0]; }

function resize() {
  W = canvas.width = window.innerWidth;
  H = canvas.height = window.innerHeight;
  const hw = Math.min(W * 0.55, 760);
  hearth = {
    cx: W / 2,
    baseY: H * 0.92,
    w: hw,
    h: Math.min(H * 0.55, hw * 0.72)
  };
  lights = [];
  if (THEMES[state.theme].decor === 'garland') {
    for (let s = 0; s < 3; s++) {
      const y0 = H * 0.06 + s * H * 0.015;
      const span = W / 3;
      for (let i = 0; i <= 22; i++) {
        const t = i / 22;
        lights.push({
          x: s * span + t * span,
          y: y0 + Math.sin(t * Math.PI) * H * 0.06,
          phase: Math.random() * Math.PI * 2,
          speed: rand(1.2, 2.6),
          color: pick(['#ff3b30', '#ffd60a', '#34c759', '#5ac8fa', '#ff9500'])
        });
      }
    }
  }
  buildBackground();
}

// ---------- background ----------
function buildBackground() {
  bg = document.createElement('canvas');
  bg.width = W; bg.height = H;
  const g = bg.getContext('2d');
  const theme = THEMES[state.theme];

  // wall gradient
  const wallGrad = g.createLinearGradient(0, 0, 0, H);
  wallGrad.addColorStop(0, theme.wallTop);
  wallGrad.addColorStop(1, theme.wallBottom);
  g.fillStyle = wallGrad;
  g.fillRect(0, 0, W, H);

  drawWallTexture(g, theme);
  drawHearth(g, theme);
  if (theme.decor === 'garland') drawGarland(g);
  drawVignette(g);
}

function drawWallTexture(g, theme) {
  if (theme.wall === 'brick') drawBricks(g, theme);
  else if (theme.wall === 'stone') drawStone(g, theme);
  else if (theme.wall === 'wood') drawPlanks(g, theme);
}

function drawBricks(g, theme) {
  const bh = Math.max(18, H / 34);
  const bw = bh * 2.6;
  for (let row = 0, y = 0; y < H; row++, y += bh) {
    const off = (row % 2) * bw / 2;
    for (let x = -bw; x < W; x += bw) {
      g.fillStyle = pick(theme.brick);
      g.globalAlpha = rand(0.75, 1);
      g.fillRect(x + off + 1.5, y + 1.5, bw - 3, bh - 3);
    }
  }
  g.globalAlpha = 1;
}

function drawStone(g, theme) {
  const cols = Math.ceil(W / 90) + 1;
  const rows = Math.ceil(H / 55) + 1;
  for (let r = 0; r < rows; r++) {
    for (let c = -1; c < cols; c++) {
      const x = c * 90 + (r % 2) * 45;
      const y = r * 55;
      g.fillStyle = pick(theme.stone);
      g.globalAlpha = rand(0.7, 1);
      roundRect(g, x + rand(1, 5), y + rand(1, 4), rand(70, 86), rand(42, 50), 10);
      g.fill();
    }
  }
  g.globalAlpha = 1;
}

function drawPlanks(g, theme) {
  const ph = Math.max(26, H / 26);
  for (let y = 0; y < H; y += ph) {
    g.fillStyle = pick(theme.plank);
    g.globalAlpha = rand(0.8, 1);
    g.fillRect(0, y + 1, W, ph - 2);
    // grain
    g.strokeStyle = 'rgba(0,0,0,0.25)';
    g.lineWidth = 1;
    for (let i = 0; i < 5; i++) {
      const gy = y + rand(4, ph - 4);
      g.beginPath();
      g.moveTo(0, gy);
      for (let x = 0; x <= W; x += 60) g.lineTo(x, gy + rand(-2, 2));
      g.stroke();
    }
  }
  g.globalAlpha = 1;
}

function drawHearth(g, theme) {
  const { cx, baseY, w, h } = hearth;
  const openW = w * 0.62;
  const openH = h * 0.78;
  const archR = openW / 2;
  const springY = baseY - openH + archR;

  // surround (bricks / stones / trim around opening)
  const surroundCols = theme.brick || theme.stone || theme.plank;
  const bw = 34;
  for (let a = Math.PI; a <= 2 * Math.PI + 0.01; a += Math.PI / 14) {
    g.save();
    g.translate(cx + Math.cos(a) * (archR + bw / 2), springY + Math.sin(a) * (archR + bw / 2));
    g.rotate(a + Math.PI / 2);
    g.fillStyle = pick(surroundCols);
    g.globalAlpha = rand(0.8, 1);
    g.fillRect(-bw / 2 - 2, -bw / 2, bw + 4, bw + 6);
    g.restore();
  }
  // side pillars
  for (let side = -1; side <= 1; side += 2) {
    const px = cx + side * (archR + bw / 2);
    for (let y = springY; y < baseY; y += bw) {
      g.fillStyle = pick(surroundCols);
      g.globalAlpha = rand(0.8, 1);
      g.fillRect(px - bw / 2, y, bw, bw - 2);
    }
  }
  g.globalAlpha = 1;

  // dark opening
  g.fillStyle = '#000';
  g.beginPath();
  g.moveTo(cx - archR, baseY);
  g.lineTo(cx - archR, springY);
  g.arc(cx, springY, archR, Math.PI, 0);
  g.lineTo(cx + archR, baseY);
  g.closePath();
  g.fill();

  // inner warm glow of the opening
  const ig = g.createRadialGradient(cx, baseY, 10, cx, baseY, openH);
  ig.addColorStop(0, theme.glow + '0.20)');
  ig.addColorStop(1, theme.glow + '0)');
  g.fillStyle = ig;
  g.beginPath();
  g.moveTo(cx - archR, baseY);
  g.lineTo(cx - archR, springY);
  g.arc(cx, springY, archR, Math.PI, 0);
  g.lineTo(cx + archR, baseY);
  g.closePath();
  g.fill();

  // mantel shelf
  g.fillStyle = '#1d130c';
  g.fillRect(cx - archR - bw - 30, springY - archR - 26, (archR + bw + 30) * 2, 22);
  g.fillStyle = 'rgba(255,170,90,0.10)';
  g.fillRect(cx - archR - bw - 30, springY - archR - 26, (archR + bw + 30) * 2, 4);

  // logs
  drawLogs(g, theme);
}

function drawLogs(g, theme) {
  const { cx, baseY } = hearth;
  const logW = hearth.w * 0.42;
  const logs = [
    { x: cx - logW / 2, y: baseY - 16, w: logW, h: 26, rot: -0.03 },
    { x: cx - logW * 0.4, y: baseY - 40, w: logW * 0.8, h: 22, rot: 0.05 },
    { x: cx - logW * 0.15, y: baseY - 8, w: logW * 0.5, h: 18, rot: 0.02 }
  ];
  for (const log of logs) {
    g.save();
    g.translate(log.x + log.w / 2, log.y + log.h / 2);
    g.rotate(log.rot);
    const lg = g.createLinearGradient(0, -log.h / 2, 0, log.h / 2);
    lg.addColorStop(0, '#2e1c10');
    lg.addColorStop(0.5, '#20130b');
    lg.addColorStop(1, '#120a05');
    g.fillStyle = lg;
    roundRect(g, -log.w / 2, -log.h / 2, log.w, log.h, log.h / 2);
    g.fill();
    // glowing cracks on the log
    g.strokeStyle = 'rgba(255,120,30,0.5)';
    g.lineWidth = 2;
    for (let i = 0; i < 4; i++) {
      const x0 = rand(-log.w / 2 + 20, log.w / 2 - 20);
      g.beginPath();
      g.moveTo(x0, -log.h / 2 + 3);
      g.lineTo(x0 + rand(-8, 8), log.h / 2 - 3);
      g.stroke();
    }
    g.restore();
  }
}

function drawGarland(g) {
  // two swags of greenery near the top, bulbs drawn dynamically
  g.strokeStyle = '#1e4d2b';
  g.lineWidth = 14;
  for (let s = 0; s < 3; s++) {
    const span = W / 3;
    const y0 = H * 0.06 + s * H * 0.015;
    g.beginPath();
    for (let i = 0; i <= 30; i++) {
      const t = i / 30;
      const x = s * span + t * span;
      const y = y0 + Math.sin(t * Math.PI) * H * 0.06;
      i === 0 ? g.moveTo(x, y) : g.lineTo(x, y);
    }
    g.stroke();
  }
}

function drawVignette(g) {
  const vg = g.createRadialGradient(W / 2, H * 0.6, H * 0.2, W / 2, H * 0.6, Math.max(W, H) * 0.85);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(0,0,0,0.75)');
  g.fillStyle = vg;
  g.fillRect(0, 0, W, H);
}

function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

// ---------- fire particles ----------
const flames = [];
const embers = [];
let spawnAcc = 0;

function spawnFlames(dt) {
  const { cx, baseY } = hearth;
  const rate = 220 * state.intensity;
  spawnAcc += rate * dt;
  while (spawnAcc >= 1) {
    spawnAcc -= 1;
    const spread = hearth.w * 0.36;
    flames.push({
      x: cx + rand(-spread / 2, spread / 2),
      y: baseY - rand(10, 40),
      vx: rand(-18, 18),
      vy: rand(-140, -60) * (0.7 + state.intensity * 0.3),
      life: 0,
      maxLife: rand(0.5, 1.3) / (0.7 + state.intensity * 0.3),
      size: rand(14, 42)
    });
    if (Math.random() < 0.12) {
      embers.push({
        x: cx + rand(-spread / 2, spread / 2),
        y: baseY - rand(20, 60),
        vx: rand(-25, 25),
        vy: rand(-160, -70),
        life: 0,
        maxLife: rand(1.2, 3),
        size: rand(1.5, 3.5),
        wobble: rand(2, 6)
      });
    }
  }
}

function updateParticles(dt, t) {
  for (let i = flames.length - 1; i >= 0; i--) {
    const p = flames[i];
    p.life += dt;
    if (p.life >= p.maxLife) { flames.splice(i, 1); continue; }
    p.vy -= 60 * dt; // buoyancy
    p.x += p.vx * dt + Math.sin(t * 6 + p.y * 0.02) * 30 * dt;
    p.y += p.vy * dt;
  }
  for (let i = embers.length - 1; i >= 0; i--) {
    const p = embers[i];
    p.life += dt;
    if (p.life >= p.maxLife) { embers.splice(i, 1); continue; }
    p.x += p.vx * dt + Math.sin(t * p.wobble) * 40 * dt;
    p.y += p.vy * dt;
    p.vy += 18 * dt; // slow down rise
  }
}

function drawFire(theme, t) {
  const { cx, baseY, w } = hearth;

  // big flickering glow
  const flick = 0.85 + 0.15 * Math.sin(t * 9.3) * Math.sin(t * 5.1) + 0.08 * Math.sin(t * 23);
  const glowR = w * (0.75 + 0.05 * Math.sin(t * 3.7));
  const gg = ctx.createRadialGradient(cx, baseY - 30, 10, cx, baseY - 30, glowR);
  gg.addColorStop(0, theme.glow + (0.34 * flick) + ')');
  gg.addColorStop(0.5, theme.glow + (0.10 * flick) + ')');
  gg.addColorStop(1, theme.glow + '0)');
  ctx.fillStyle = gg;
  ctx.fillRect(cx - glowR, baseY - 30 - glowR, glowR * 2, glowR * 2);

  // flames — additive
  ctx.globalCompositeOperation = 'lighter';
  for (const p of flames) {
    const f = p.life / p.maxLife;      // 0..1
    const r = p.size * (1 - f * 0.75);
    const colorIdx = Math.min(theme.flame.length - 1, (f * theme.flame.length) | 0);
    const c = theme.flame[colorIdx];
    const a = f < 0.15 ? f / 0.15 : 1 - (f - 0.15) / 0.85;
    const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
    grad.addColorStop(0, hexToRgba(c, 0.55 * a));
    grad.addColorStop(0.55, hexToRgba(c, 0.22 * a));
    grad.addColorStop(1, hexToRgba(c, 0));
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // bright core above logs
  const core = ctx.createRadialGradient(cx, baseY - 20, 0, cx, baseY - 20, w * 0.3);
  core.addColorStop(0, 'rgba(255,240,190,' + (0.30 * flick) + ')');
  core.addColorStop(1, 'rgba(255,240,190,0)');
  ctx.fillStyle = core;
  ctx.fillRect(cx - w * 0.3, baseY - 20 - w * 0.3, w * 0.6, w * 0.6);

  // embers
  ctx.fillStyle = theme.ember;
  for (const p of embers) {
    const f = p.life / p.maxLife;
    ctx.globalAlpha = (1 - f) * 0.9;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * (1 - f * 0.5), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';

  // christmas twinkle lights
  if (theme.decor === 'garland') {
    ctx.globalCompositeOperation = 'lighter';
    for (const L of lights) {
      const tw = 0.5 + 0.5 * Math.sin(t * L.speed + L.phase);
      const a = 0.25 + 0.75 * tw;
      const grad = ctx.createRadialGradient(L.x, L.y, 0, L.x, L.y, 9);
      grad.addColorStop(0, hexToRgba(L.color, 0.9 * a));
      grad.addColorStop(1, hexToRgba(L.color, 0));
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(L.x, L.y, 9, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
  }
}

function hexToRgba(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
}

// ---------- procedural crackle audio ----------
const audio = {
  ctx: null, master: null, roarGain: null, started: false, popTimer: null,
  noiseBuffer: null
};

function initAudio() {
  if (audio.started) return;
  audio.started = true;
  document.getElementById('soundhint').style.opacity = 0;

  const AC = window.AudioContext || window.webkitAudioContext;
  audio.ctx = new AC();
  audio.master = audio.ctx.createGain();
  audio.master.gain.value = state.volume;
  audio.master.connect(audio.ctx.destination);

  // noise buffer (white)
  const len = audio.ctx.sampleRate * 2;
  audio.noiseBuffer = audio.ctx.createBuffer(1, len, audio.ctx.sampleRate);
  const data = audio.noiseBuffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

  // low roar: brown-ish noise through lowpass
  const roarSrc = audio.ctx.createBufferSource();
  roarSrc.buffer = audio.noiseBuffer;
  roarSrc.loop = true;
  const lp = audio.ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 220;
  lp.Q.value = 0.7;
  audio.roarGain = audio.ctx.createGain();
  audio.roarGain.gain.value = 0.5 * state.intensity;
  roarSrc.connect(lp).connect(audio.roarGain).connect(audio.master);
  roarSrc.start();

  // slow amplitude wobble on the roar (fire breathing)
  const lfo = audio.ctx.createOscillator();
  lfo.frequency.value = 0.37;
  const lfoGain = audio.ctx.createGain();
  lfoGain.gain.value = 0.18 * state.volume;
  lfo.connect(lfoGain).connect(audio.roarGain.gain);
  lfo.start();

  schedulePop();
}

function schedulePop() {
  const delay = rand(25, 380) / state.intensity;
  audio.popTimer = setTimeout(() => {
    pop();
    if (Math.random() < 0.3) setTimeout(pop, rand(40, 160)); // double crackle
    schedulePop();
  }, delay);
}

function pop() {
  if (!audio.ctx || audio.ctx.state !== 'running') return;
  const dur = rand(0.015, 0.07);
  const src = audio.ctx.createBufferSource();
  src.buffer = audio.noiseBuffer;
  src.playbackRate.value = rand(0.7, 1.6);
  const bp = audio.ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = rand(700, 6500);
  bp.Q.value = rand(4, 14);
  const g = audio.ctx.createGain();
  const vol = rand(0.15, 1) * (Math.random() < 0.12 ? 2.2 : 1);
  const now = audio.ctx.currentTime;
  g.gain.setValueAtTime(0.0001, now);
  g.gain.exponentialRampToValueAtTime(vol, now + 0.004);
  g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
  src.connect(bp).connect(g).connect(audio.master);
  src.start(now, rand(0, 1.5), dur + 0.02);
  src.stop(now + dur + 0.05);
}

function updateAudioLevels() {
  if (!audio.ctx) return;
  audio.master.gain.setTargetAtTime(state.volume, audio.ctx.currentTime, 0.1);
  audio.roarGain.gain.setTargetAtTime(0.5 * state.intensity, audio.ctx.currentTime, 0.1);
}

// ---------- main loop ----------
let lastT = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastT) / 1000);
  lastT = now;
  const t = now / 1000;

  spawnFlames(dt);
  updateParticles(dt, t);

  ctx.drawImage(bg, 0, 0);
  drawFire(THEMES[state.theme], t);

  requestAnimationFrame(frame);
}

// ---------- UI ----------
const panel = document.getElementById('panel');
const themeBtns = document.getElementById('themeBtns');

for (const key of Object.keys(THEMES)) {
  const b = document.createElement('button');
  b.className = 'theme-btn' + (key === state.theme ? ' active' : '');
  b.textContent = THEMES[key].label;
  b.dataset.theme = key;
  b.addEventListener('click', () => {
    state.theme = key;
    saveState();
    document.querySelectorAll('.theme-btn').forEach(x => x.classList.toggle('active', x.dataset.theme === key));
    buildBackground();
  });
  themeBtns.appendChild(b);
}

document.getElementById('vol').value = state.volume * 100;
document.getElementById('vol').addEventListener('input', e => {
  state.volume = e.target.value / 100;
  saveState();
  updateAudioLevels();
});
document.getElementById('intensity').value = state.intensity * 100;
document.getElementById('intensity').addEventListener('input', e => {
  state.intensity = e.target.value / 100;
  saveState();
  updateAudioLevels();
});

document.getElementById('gear').addEventListener('click', () => panel.classList.toggle('open'));

window.addEventListener('keydown', e => {
  if (e.key === 'F11') { e.preventDefault(); ipcRenderer.send('toggle-fullscreen'); }
  if (e.key === 'Escape') panel.classList.remove('open');
});
window.addEventListener('resize', resize);

// audio needs a user gesture
window.addEventListener('pointerdown', initAudio, { once: false });
window.addEventListener('keydown', initAudio);

resize();
requestAnimationFrame(frame);
// Готовит звук треска из живых записей камина: node tools/sound.mjs <папка с записями>
//
// Что получается (в assets/sound/):
//   calm.ogg, lively.ogg — ровный треск, две петли разной длины: спокойный огонь и бодрый.
//                          Длина разная, поэтому вместе они почти никогда не повторяются;
//   pops.flac + pops.json — отдельные щелчки. Их программа щёлкает случайно, вместе с искрами.
//
// Записи (все CC0, то есть свободные), превью в MP3 с freesound.org:
//   bonny.mp3  — BonnyOrbit,  «Fireplace crackling wood little flame»  freesound.org/s/484338
//   jmehl.mp3  — jmehlferber, «fire-crackling»                         freesound.org/s/370938
//   samaro.mp3 — samarobryn,  «Crackling Fire»                         freesound.org/s/414767
//
// Нужен ffmpeg. Низ у записей срезан: гул огня приложение делает само (см. src/audio.js).

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const SR = 48000, from = process.argv[2], out = path.join(import.meta.dirname, '../assets/sound');
if (!from) { console.error('Укажи папку с записями: node tools/sound.mjs ~/Downloads/fire'); process.exit(1); }
const ffmpeg = (args, input) => execFileSync('ffmpeg', ['-v', 'error', '-y', ...args], { input, maxBuffer: 1 << 30 });
const dB = (v) => 10 ** (v / 20);

/** Запись → два канала чисел, без низа (ниже 330 Гц — гул и ветер в микрофоне). */
function read(name) {
  const b = ffmpeg(['-i', path.join(from, name + '.mp3'), '-af', 'highpass=f=330,highpass=f=330', '-ar', SR, '-ac', 2, '-f', 'f32le', '-']);
  const f = new Float32Array(b.buffer, b.byteOffset, b.length >> 2);
  return [0, 1].map((c) => Float32Array.from({ length: f.length / 2 }, (_, i) => f[i * 2 + c]));
}

/** Найти щелчки: место, пик, длина в миллисекундах и насколько тихо было перед ними. */
function pops(ch) {
  const ms = SR / 1000, n = Math.floor(ch[0].length / ms), e = new Float32Array(n);
  for (let i = 0; i < n; i++) for (let k = 0; k < ms; k++) e[i] = Math.max(e[i], Math.abs(ch[0][i * ms + k]), Math.abs(ch[1][i * ms + k]));
  const floor = Float32Array.from(e).sort()[n >> 1], list = [];
  for (let i = 40; i < n - 700; i++) {
    let before = floor, peak = 0;
    for (let k = 3; k < 25; k++) before = Math.max(before, e[i - k]);
    for (let k = 0; k < 6; k++) peak = Math.max(peak, e[i + k]);
    if (peak < floor * 8 || peak < before * 4 || e[i] < peak * 0.25) continue;
    let end = i + 6;
    while (end - i < 500 && Math.max(...e.subarray(end, end + 12)) > Math.max(floor * 2.2, peak * 0.03)) end++;
    list.push({ at: i, peak, length: end - i, clean: peak / before });
    i = end;
  }
  return list;
}

/** Петля ровного треска: громкие щелчки притушены (громкие программа добавит сама), концы сшиты. */
function loop(name, t0, t1, loudest, file) {
  const ch = read(name), fade = 2 * SR, a = t0 * SR, length = Math.round((t1 - t0) * SR), ms = SR / 1000;
  // ограничитель: за 3 мс до громкого места убавляем звук, потом плавно, за десятую секунды, возвращаем
  const gain = new Float32Array(Math.ceil(ch[0].length / ms) + 1).fill(1);
  for (let i = 0; i < gain.length - 1; i++) {
    let peak = 0;
    for (let k = i * ms; k < Math.min((i + 1) * ms, ch[0].length); k++) peak = Math.max(peak, Math.abs(ch[0][k]), Math.abs(ch[1][k]));
    for (let k = Math.max(0, i - 3); k <= i + 1; k++) gain[k] = Math.min(gain[k], dB(loudest) / peak);
  }
  for (let i = 1; i < gain.length; i++) gain[i] = Math.min(gain[i], gain[i - 1] * 1.02);
  for (let i = 0; i < ch[0].length; i++) { const k = Math.floor(i / ms), w = i / ms - k, g = gain[k] * (1 - w) + gain[k + 1] * w; ch[0][i] *= g; ch[1][i] *= g; }

  // между щелчками слышно шипение самой записи: в тихих местах убавляем его ещё в несколько раз
  const quiet = pops(ch).map((p) => p.peak).sort((a, b) => a - b)[0] * 0.8;
  for (let i = 0, level = 0; i < ch[0].length; i++) {
    level = Math.max(Math.abs(ch[0][i]), Math.abs(ch[1][i]), level * 0.99965);     // спадает за 60 мс
    const k = Math.max(0.2, Math.min(1, level / quiet));
    ch[0][i] *= k; ch[1][i] *= k;
  }
  // хвост в 0,1 с после петли — запас, чтобы на стыке не попасть в пустоту кодека
  const data = new Float32Array((length + SR / 10) * 2);
  for (let i = 0; i < length + SR / 10; i++) for (let c = 0; c < 2; c++) {
    const j = i % length, w = j / fade;
    data[i * 2 + c] = j < fade ? ch[c][a + j] * Math.sqrt(w) + ch[c][a + length + j] * Math.sqrt(1 - w) : ch[c][a + j];
  }
  ffmpeg(['-f', 'f32le', '-ar', SR, '-ac', 2, '-i', '-', '-c:a', 'libopus', '-b:a', '112k', path.join(out, file)], Buffer.from(data.buffer));
  return length / SR;
}

fs.mkdirSync(out, { recursive: true });
const loops = { calm: loop('bonny', 1.2, 59.2, -14, 'calm.ogg'), lively: loop('jmehl', 0.15, 22.15, -14, 'lively.ogg') };

// отдельные щелчки: только чистые, не зашкалившие и не слипшиеся с соседями
const chosen = [], pieces = [];
for (const [name, count] of [['jmehl', 22], ['bonny', 26], ['samaro', 20]]) {
  const ch = read(name);
  const good = pops(ch).filter((p) => p.peak < 0.93 && p.peak > 0.045 && p.clean > 7 && p.length > 7 && p.length < 330);
  good.sort((a, b) => b.clean * Math.sqrt(b.peak) - a.clean * Math.sqrt(a.peak));
  for (const p of good.slice(0, count)) {
    const s = p.at * 48 - 144, n = (p.length + 45) * 48 + 144, one = new Float32Array(n);
    let peak = 0;
    for (let i = 0; i < n; i++) { one[i] = (ch[0][s + i] + ch[1][s + i]) / 2 * Math.min(1, i / 96, (n - i) / 2160); peak = Math.max(peak, Math.abs(one[i])); }
    for (let i = 0; i < n; i++) one[i] *= 0.9 / peak;
    pieces.push(one); chosen.push({ length: p.length, seconds: n / SR });
  }
}
let at = 0; const list = [];
const track = new Float32Array(pieces.reduce((s, p) => s + p.length + 1440, 0));
pieces.forEach((p, i) => {
  track.set(p, at);
  // big — долгий щелчок с «телом»: на такие вылетают искры
  list.push({ at: +(at / SR).toFixed(4), length: +chosen[i].seconds.toFixed(4), big: chosen[i].length > 32 });
  at += p.length + 1440;
});
ffmpeg(['-f', 'f32le', '-ar', SR, '-ac', 1, '-i', '-', '-sample_fmt', 's16', path.join(out, 'pops.flac')], Buffer.from(track.buffer));
fs.writeFileSync(path.join(out, 'pops.json'), JSON.stringify({ loops, pops: list }));
console.log('петли, с:', loops, '· щелчков:', list.length, 'из них больших:', list.filter((p) => p.big).length, '· дорожка', (at / SR).toFixed(1), 'с');
for (const f of fs.readdirSync(out)) console.log(f, (fs.statSync(path.join(out, f)).size / 1024).toFixed(0) + ' КБ');

// Prepares the crackling sound from live recordings of a fireplace: node tools/sound.mjs <folder with the recordings>
//
// What comes out (in assets/sound/):
//   calm.ogg, lively.ogg — even crackling, two loops of different length: a calm fire and a lively one.
//                          The lengths differ, so together they almost never repeat;
//   pops.flac + pops.json — single pops. The program plays them at random, together with the sparks.
//
// The recordings (all CC0, that is, free to use), MP3 previews from freesound.org:
//   bonny.mp3  — BonnyOrbit,  «Fireplace crackling wood little flame»  freesound.org/s/484338
//   jmehl.mp3  — jmehlferber, «fire-crackling»                         freesound.org/s/370938
//   samaro.mp3 — samarobryn,  «Crackling Fire»                         freesound.org/s/414767
//
// Needs ffmpeg. The low end of the recordings is cut off: the app makes the hum of the fire itself (see src/audio.js).

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const SR = 48000, from = process.argv[2], out = path.join(import.meta.dirname, '../assets/sound');
if (!from) { console.error('Give the folder with the recordings: node tools/sound.mjs ~/Downloads/fire'); process.exit(1); }
const ffmpeg = (args, input) => execFileSync('ffmpeg', ['-v', 'error', '-y', ...args], { input, maxBuffer: 1 << 30 });
const dB = (v) => 10 ** (v / 20);

/** A recording → two channels of numbers without the low end (below 330 Hz there is only hum and wind in the microphone). */
function read(name) {
  const b = ffmpeg(['-i', path.join(from, name + '.mp3'), '-af', 'highpass=f=330,highpass=f=330', '-ar', SR, '-ac', 2, '-f', 'f32le', '-']);
  const f = new Float32Array(b.buffer, b.byteOffset, b.length >> 2);
  return [0, 1].map((c) => Float32Array.from({ length: f.length / 2 }, (_, i) => f[i * 2 + c]));
}

/** Find the pops: the place, the peak, the length in milliseconds and how quiet it was before them. */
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

/** A loop of even crackling: loud pops are turned down (the program adds loud ones itself), the ends are stitched together. */
function loop(name, t0, t1, loudest, file) {
  const ch = read(name), fade = 2 * SR, a = t0 * SR, length = Math.round((t1 - t0) * SR), ms = SR / 1000;
  // a limiter: 3 ms before a loud spot we turn the sound down, then smoothly, over a tenth of a second, bring it back
  const gain = new Float32Array(Math.ceil(ch[0].length / ms) + 1).fill(1);
  for (let i = 0; i < gain.length - 1; i++) {
    let peak = 0;
    for (let k = i * ms; k < Math.min((i + 1) * ms, ch[0].length); k++) peak = Math.max(peak, Math.abs(ch[0][k]), Math.abs(ch[1][k]));
    for (let k = Math.max(0, i - 3); k <= i + 1; k++) gain[k] = Math.min(gain[k], dB(loudest) / peak);
  }
  for (let i = 1; i < gain.length; i++) gain[i] = Math.min(gain[i], gain[i - 1] * 1.02);
  for (let i = 0; i < ch[0].length; i++) { const k = Math.floor(i / ms), w = i / ms - k, g = gain[k] * (1 - w) + gain[k + 1] * w; ch[0][i] *= g; ch[1][i] *= g; }

  // between the pops the hiss of the recording itself is heard: in quiet spots we turn it down several times more
  const quiet = pops(ch).map((p) => p.peak).sort((a, b) => a - b)[0] * 0.8;
  for (let i = 0, level = 0; i < ch[0].length; i++) {
    level = Math.max(Math.abs(ch[0][i]), Math.abs(ch[1][i]), level * 0.99965);     // decays in 60 ms
    const k = Math.max(0.2, Math.min(1, level / quiet));
    ch[0][i] *= k; ch[1][i] *= k;
  }
  // a tail of 0.1 s after the loop: a margin so that the seam does not run into the silence of the codec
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

// single pops: only clean ones, not clipped and not stuck to their neighbors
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
  // big: a long pop with a "body"; sparks fly out with these
  list.push({ at: +(at / SR).toFixed(4), length: +chosen[i].seconds.toFixed(4), big: chosen[i].length > 32 });
  at += p.length + 1440;
});
ffmpeg(['-f', 'f32le', '-ar', SR, '-ac', 1, '-i', '-', '-sample_fmt', 's16', path.join(out, 'pops.flac')], Buffer.from(track.buffer));
fs.writeFileSync(path.join(out, 'pops.json'), JSON.stringify({ loops, pops: list }));
console.log('loops, s:', loops, '· pops:', list.length, 'of them big:', list.filter((p) => p.big).length, '· track', (at / SR).toFixed(1), 's');
for (const f of fs.readdirSync(out)) console.log(f, (fs.statSync(path.join(out, f)).size / 1024).toFixed(0) + ' KB');

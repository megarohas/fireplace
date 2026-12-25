// The sound of the fire has three parts:
//   hum     — noise with only the bass left in. Made on the fly;
//   crackle — two loops from recordings of real fireplaces. Their lengths differ (58 and 22 seconds),
//             so together they hardly ever repeat;
//   pops    — separate pieces of the same recordings. Chance picks their time, pitch and side.
//             The picture answers a loud pop with a burst of sparks.
//
// The files are in assets/sound/, tools/sound.mjs prepares them.

const FOLDER = 'assets/sound/';
const rand = (a, b) => a + Math.random() * (b - a);
const load = async (name) => (await fetch(FOLDER + name)).arrayBuffer();

export class FireSound {
  /** state: the settings { volume, intensity }; onPop(power 0..1): a log popped loudly. */
  constructor(state, onPop) {
    this.state = state;
    this.onPop = onPop;
    this.ctx = null;
    this.pops = null;       // the list of pops, once it is loaded
    this.#schedule();
  }

  /** Turn on. Returns false if the system waits for a click: then call it again from a click. */
  async start() {
    if (this.ctx) await this.ctx.resume();
    else {
      this.ctx = new AudioContext();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.state.volume;
      this.master.connect(this.ctx.destination);
      this.#hum();
      this.#crackle().catch((error) => console.error('The crackle failed to load:', error));
    }
    return this.ctx.state === 'running';
  }

  /** Be quiet for a while: the app was minimized. */
  pause(yes) { if (yes) this.ctx?.suspend(); else this.ctx?.resume(); }

  #hum() {
    const { ctx, state } = this, noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const source = ctx.createBufferSource(), low = ctx.createBiquadFilter();
    source.buffer = noise; source.loop = true;
    low.type = 'lowpass'; low.frequency.value = 220; low.Q.value = 0.7;
    this.hum = ctx.createGain();
    this.hum.gain.value = 0.5 * state.intensity;
    source.connect(low).connect(this.hum).connect(this.master);
    source.start();

    // the hum slowly "breathes"
    const breath = ctx.createOscillator(), depth = ctx.createGain();
    breath.frequency.value = 0.37;
    depth.gain.value = 0.18 * state.volume;
    breath.connect(depth).connect(this.hum.gain);
    breath.start();
  }

  async #crackle() {
    const { ctx } = this, info = JSON.parse(new TextDecoder().decode(await load('pops.json')));
    const [calm, lively, track] = await Promise.all(['calm.ogg', 'lively.ogg', 'pops.flac'].map(async (n) => ctx.decodeAudioData(await load(n))));
    const loop = (buffer, length) => {
      const source = ctx.createBufferSource(), gain = ctx.createGain();
      source.buffer = buffer; source.loop = true; source.loopEnd = length;
      source.connect(gain).connect(this.master);
      source.start(0, rand(0, length));      // every launch starts from a different place
      return gain.gain;
    };
    this.calm = loop(calm, info.loops.calm);
    this.lively = loop(lively, info.loops.lively);
    this.calm.value = this.lively.value = 0;
    this.track = track;
    this.pops = info.pops;
    this.update();
  }

  /** When the next pop comes: about once a second on average, the stronger the fire, the more often. */
  #schedule() {
    const pause = -Math.log(1 - Math.random()) * 1000 / Math.max(0.25, this.state.intensity);
    setTimeout(() => { this.#event(); this.#schedule(); }, Math.min(pause, 6000));
  }

  /** A pop: either one loud pop with sparks, or a scattered patter, or something quiet. */
  #event() {
    const luck = Math.random();
    let after = 0;
    if (luck < 0.17) {
      const power = rand(0.35, 1);
      this.onPop(power);
      this.#pop(true, 0.5 * power, 0);
      after = Math.floor(rand(0, 4));        // a loud one is often followed by small ones
    } else if (luck < 0.55) after = Math.floor(rand(3, 9));
    else this.#pop(false, rand(0.05, 0.28), 0);
    const side = rand(-0.5, 0.5);
    for (let i = 0, t = 0.02; i < after; i++) { t += -Math.log(1 - Math.random()) * 0.045; this.#pop(false, rand(0.03, 0.2), t, side); }
  }

  #pop(big, loud, delay, side = rand(-0.55, 0.55)) {
    const { ctx, pops } = this;
    if (!pops || ctx.state !== 'running') return;
    const list = pops.filter((p) => p.big === big), p = list[Math.floor(Math.random() * list.length)];
    const source = ctx.createBufferSource(), gain = ctx.createGain(), pan = ctx.createStereoPanner();
    source.buffer = this.track;
    source.playbackRate.value = big ? rand(0.72, 1.05) : rand(0.85, 1.3);   // the thicker the log, the lower the sound
    gain.gain.value = loud;
    pan.pan.value = side;
    source.connect(gain).connect(pan).connect(this.master);
    source.start(ctx.currentTime + delay, p.at, p.length);
  }

  /** Pick up the new volume and flame intensity. */
  update() {
    if (!this.ctx) return;
    const { volume, intensity } = this.state, to = (param, value) => param?.setTargetAtTime(value, this.ctx.currentTime, 0.1);
    to(this.master.gain, volume);
    to(this.hum.gain, 0.5 * intensity);
    to(this.calm, 1.5);
    to(this.lively, 2.2 * Math.min(1.4, intensity));
  }
}

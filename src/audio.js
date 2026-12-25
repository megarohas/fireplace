// Звук огня из трёх частей:
//   гул     — шум, из которого оставлены только басы. Делается на лету;
//   треск   — две петли из записи настоящего камина. Они разной длины (58 и 22 секунды),
//             поэтому вместе почти не повторяются;
//   щелчки  — отдельные куски той же записи. Их время, высоту и сторону выбирает случай.
//             На громкий щелчок картинка отвечает снопом искр.
//
// Файлы лежат в assets/sound/, готовит их tools/sound.mjs.

const FOLDER = 'assets/sound/';
const rand = (a, b) => a + Math.random() * (b - a);
const load = async (name) => (await fetch(FOLDER + name)).arrayBuffer();

export class FireSound {
  /** state — настройки { volume, intensity }; onPop(сила 0..1) — громко щёлкнуло полено. */
  constructor(state, onPop) {
    this.state = state;
    this.onPop = onPop;
    this.ctx = null;
    this.pops = null;       // список щелчков, когда загрузится
    this.#schedule();
  }

  /** Включить. Вернёт false, если система ждёт клика: тогда надо позвать ещё раз из клика. */
  async start() {
    if (this.ctx) await this.ctx.resume();
    else {
      this.ctx = new AudioContext();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.state.volume;
      this.master.connect(this.ctx.destination);
      this.#hum();
      this.#crackle().catch((error) => console.error('Треск не загрузился:', error));
    }
    return this.ctx.state === 'running';
  }

  /** Замолчать на время: приложение свернули. */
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

    // гул медленно «дышит»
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
      source.start(0, rand(0, length));      // каждый запуск — с нового места
      return gain.gain;
    };
    this.calm = loop(calm, info.loops.calm);
    this.lively = loop(lively, info.loops.lively);
    this.calm.value = this.lively.value = 0;
    this.track = track;
    this.pops = info.pops;
    this.update();
  }

  /** Когда щёлкнет в следующий раз: в среднем раз в секунду, чем сильнее огонь, тем чаще. */
  #schedule() {
    const pause = -Math.log(1 - Math.random()) * 1000 / Math.max(0.25, this.state.intensity);
    setTimeout(() => { this.#event(); this.#schedule(); }, Math.min(pause, 6000));
  }

  /** Щёлкнуло: или один громкий щелчок с искрами, или рассыпчатая дробь, или что-то тихое. */
  #event() {
    const luck = Math.random();
    let after = 0;
    if (luck < 0.17) {
      const power = rand(0.35, 1);
      this.onPop(power);
      this.#pop(true, 0.5 * power, 0);
      after = Math.floor(rand(0, 4));        // за громким часто сыплется мелочь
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
    source.playbackRate.value = big ? rand(0.72, 1.05) : rand(0.85, 1.3);   // толще полено — ниже звук
    gain.gain.value = loud;
    pan.pan.value = side;
    source.connect(gain).connect(pan).connect(this.master);
    source.start(ctx.currentTime + delay, p.at, p.length);
  }

  /** Подхватить новые громкость и силу огня. */
  update() {
    if (!this.ctx) return;
    const { volume, intensity } = this.state, to = (param, value) => param?.setTargetAtTime(value, this.ctx.currentTime, 0.1);
    to(this.master.gain, volume);
    to(this.hum.gain, 0.5 * intensity);
    to(this.calm, 1.5);
    to(this.lively, 2.2 * Math.min(1.4, intensity));
  }
}

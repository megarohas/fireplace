// Звук: ровный гул огня и треск поленьев. Всё синтезируется на лету, аудиофайлов нет.
//
// Как это звучит, осталось прежним — код просто переехал сюда из renderer.js. Новое одно:
// треск щёлкает и без звука (до первого клика), а о громких щелчках узнаёт картинка —
// по ним из огня вылетают искры.

const rand = (a, b) => a + Math.random() * (b - a);

export class Crackle {
  /** state — настройки { volume, intensity }; onPop(сила 0..1) — треснуло полено. */
  constructor(state, onPop) {
    this.state = state;
    this.onPop = onPop;
    this.ctx = null;
    this.schedulePop();
  }

  /** Браузерный движок разрешает звук только после клика или клавиши — оттуда и зовём. */
  start() {
    if (this.ctx) return;
    const { state } = this, ctx = this.ctx = new AudioContext();
    this.master = ctx.createGain();
    this.master.gain.value = state.volume;
    this.master.connect(ctx.destination);

    // белый шум — сырьё и для гула, и для щелчков
    const len = ctx.sampleRate * 2;
    this.noise = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

    // низкий гул: шум через фильтр, пропускающий только басы
    const roar = ctx.createBufferSource();
    roar.buffer = this.noise;
    roar.loop = true;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 220;
    lp.Q.value = 0.7;
    this.roarGain = ctx.createGain();
    this.roarGain.gain.value = 0.5 * state.intensity;
    roar.connect(lp).connect(this.roarGain).connect(this.master);
    roar.start();

    // гул медленно «дышит»
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.37;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.18 * state.volume;
    lfo.connect(lfoGain).connect(this.roarGain.gain);
    lfo.start();
  }

  schedulePop() {
    setTimeout(() => {
      this.pop();
      if (Math.random() < 0.3) setTimeout(() => this.pop(), rand(40, 160)); // двойной щелчок
      this.schedulePop();
    }, rand(25, 380) / this.state.intensity);
  }

  /** Один щелчок: короткий всплеск шума через узкий фильтр. */
  pop() {
    const { ctx } = this;
    const loud = Math.random() < 0.12, vol = rand(0.15, 1) * (loud ? 2.2 : 1);
    if (loud) this.onPop(Math.min(1, vol / 2.2));
    if (!ctx || ctx.state !== 'running') return;

    const dur = rand(0.015, 0.07), now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    src.playbackRate.value = rand(0.7, 1.6);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = rand(700, 6500);
    bp.Q.value = rand(4, 14);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(vol, now + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    src.connect(bp).connect(g).connect(this.master);
    src.start(now, rand(0, 1.5), dur + 0.02);
    src.stop(now + dur + 0.05);
  }

  /** Подхватить новые громкость и силу огня. */
  update() {
    if (!this.ctx) return;
    this.master.gain.setTargetAtTime(this.state.volume, this.ctx.currentTime, 0.1);
    this.roarGain.gain.setTargetAtTime(0.5 * this.state.intensity, this.ctx.currentTime, 0.1);
  }
}

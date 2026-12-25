// Режим Live: свет в комнате просчитывается по лучам (scene/bake.js), огонь — симуляция газа
// (fire/flames.js). Снаружи устроен так же, как recorded/recording.js.

import { SceneKit } from './scene/kit.js';
import { Room } from './scene/bake.js';
import { Flames } from './fire/flames.js';
import { THEMES } from './themes/index.js';
import { FLAME_SIZE, PLANES, FIRE_LIGHTS, BURNERS } from './themes/hearth.js';

export class Live {
  /** Потянет ли видеокарта: комната пишется в пять картинок сразу, а чипы телефонов и телевизоров часто умеют только в четыре. */
  static fits(renderer) { const gl = renderer.getContext(); return gl.getParameter(gl.MAX_DRAW_BUFFERS) >= 5; }

  constructor(renderer, noise) {
    if (!Live.fits(renderer)) throw new Error('видеокарта не умеет писать пять слоёв света сразу');
    this.wall = { x: 3.05, y: 1.95 };     // до каких пор в темах построены стены, м
    this.room = new Room(renderer, noise);
    this.flames = new Flames(renderer, noise, FLAME_SIZE);
    this.flames.setBurners(BURNERS);
    for (let i = 0; i < 90; i++) this.flames.update(1 / 60, 1);   // к первому кадру огонь уже горит
    this.tiles = 2;                       // сколько плиток комнаты считаем за кадр
  }

  /** Построить комнату. Вернёт огоньки и окно: их рисуют поверх. */
  async load(name) {
    const theme = THEMES[name], kit = new SceneKit(theme.seed ?? 7);
    theme.build(kit);
    this.room.setScene(kit, { planes: PLANES, fire: FIRE_LIGHTS, ...theme.light });
    return { sprites: kit.sprites, glass: kit.glass };
  }

  order(width, height, view) { this.room.start(width, height, view); }

  /** Посчитать немного света; true — новая картинка готова. Кадр затянулся — берём меньше, есть запас — больше. */
  work(seconds) {
    this.tiles = seconds > 1 / 42 ? Math.max(1, this.tiles * 0.7) : Math.min(80, this.tiles * 1.05);
    return this.room.work(Math.round(this.tiles));
  }

  update(seconds, intensity) { this.flames.update(seconds, intensity); }

  get ready() { return !!this.room.target; }
  get target() { return this.room.target; }
  get view() { return this.room.view; }
  get heat() { return this.flames.texture; }
  /** Текстура, в альфе которой записано, видно ли пламя; пока нет чистовика — из черновика. */
  get mask() { return (this.room.samples ? this.room.target : this.room.draft).textures[1]; }

  /** Отдать картинки шейдерам, которые собирают кадр. */
  feed(probe, scene) {
    scene.uLayer.value = this.room.target.textures; scene.uDraft.value = this.room.draft.textures; scene.uSoft.value = this.room.soft;
  }
}

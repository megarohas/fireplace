// Live mode: the light in the room is ray traced (scene/bake.js), the fire is a gas simulation
// (fire/flames.js). From outside it looks the same as recorded/recording.js.

import { SceneKit } from './scene/kit.js';
import { Room } from './scene/bake.js';
import { Flames } from './fire/flames.js';
import { THEMES } from './themes/index.js';
import { FLAME_SIZE, PLANES, FIRE_LIGHTS, BURNERS } from './themes/hearth.js';

export class Live {
  /**
   * Can this device handle it. The room is written into five pictures at once, and phone and TV chips often manage only four.
   * Direct3D takes minutes to compile the shader of the room (see main.js), and without a graphics chip
   * (SwiftShader is Chromium's stand-in for one) the room would take hours.
   */
  static fits(renderer) {
    const gl = renderer.getContext(), info = gl.getExtension('WEBGL_debug_renderer_info');
    return gl.getParameter(gl.MAX_DRAW_BUFFERS) >= 5 && !/Direct3D|SwiftShader/.test(info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : '');
  }

  constructor(renderer, noise) {
    if (!Live.fits(renderer)) throw new Error('the graphics here cannot do Live');
    this.wall = { x: 3.05, y: 1.95 };     // how far the walls are built in the themes, m
    this.room = new Room(renderer, noise);
    this.flames = new Flames(renderer, noise, FLAME_SIZE);
    this.flames.setBurners(BURNERS);
    for (let i = 0; i < 90; i++) this.flames.update(1 / 60, 1);   // the fire is already burning by the first frame
    this.tiles = 2;                       // how many tiles of the room to compute per frame
  }

  /** Build the room. Returns the little lights and the window: they are drawn on top. */
  async load(name) {
    const theme = THEMES[name], kit = new SceneKit(theme.seed ?? 7);
    theme.build(kit);
    this.room.setScene(kit, { planes: PLANES, fire: FIRE_LIGHTS, ...theme.light });
    return { sprites: kit.sprites, glass: kit.glass };
  }

  order(width, height, view) { this.room.start(width, height, view); }

  /** Compute a bit of light; true means a new picture is ready. Slow frame: take less, time to spare: take more. */
  work(seconds) {
    this.tiles = seconds > 1 / 42 ? Math.max(1, this.tiles * 0.7) : Math.min(80, this.tiles * 1.05);
    return this.room.work(Math.round(this.tiles));
  }

  update(seconds, intensity) { this.flames.update(seconds, intensity); }

  get ready() { return !!this.room.target; }
  get target() { return this.room.target; }
  get view() { return this.room.view; }
  get heat() { return this.flames.texture; }
  /** The texture whose alpha says whether the flame is visible; from the draft until there is a final picture. */
  get mask() { return (this.room.samples ? this.room.target : this.room.draft).textures[1]; }

  /** Hand the pictures to the shaders that put the frame together. */
  feed(probe, scene) {
    scene.uLayer.value = this.room.target.textures; scene.uDraft.value = this.room.draft.textures; scene.uSoft.value = this.room.soft;
  }
}

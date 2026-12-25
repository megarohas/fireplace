// Sparks: they fly up over the logs, tremble in the flow and die out. A burst comes together with a crack.

import * as THREE from 'three';
import { noise } from '../scene/kit.js';

const COUNT = 200;

const vertex = /* glsl */ `
in vec3 position;               // corner of the rectangle: x along the trail 0..1, y across -1..1
in vec3 aHead, aTail;           // where the spark is now and where it was a moment ago
in vec2 aLook;                  // brightness and thickness in meters
uniform vec3 uEye;
uniform vec4 uView;             // center and half-size of the frame on the wall
out vec2 vAt; out float vBright; out vec2 vScreen;
vec2 toScreen(vec3 p) { return (uEye.xy + (p.xy - uEye.xy) * uEye.z / (uEye.z - p.z) - uView.xy) / uView.zw; }
void main() {
  vec2 a = toScreen(aTail), b = toScreen(aHead), size = vec2(aLook.y) / uView.zw;
  vec2 dir = (b - a) * uView.zw; float len = length(dir); dir = len > 1e-5 ? dir / len : vec2(0.0, 1.0);
  vec2 side = vec2(-dir.y, dir.x);
  vec2 p = mix(a, b, position.x) + (dir * (position.x * 2.0 - 1.0) + side * position.y) * size;
  vAt = vec2(position.x * 2.0 - 1.0, position.y); vBright = aLook.x; vScreen = p * 0.5 + 0.5;
  gl_Position = vec4(p, 0.0, 1.0);
}
`;

const fragment = /* glsl */ `
precision highp float;
in vec2 vAt; in float vBright; in vec2 vScreen;
uniform sampler2D uMask;        // is the air in front of the firebox clear at this place
out vec4 outColor;
void main() {
  float d = 1.0 - smoothstep(0.0, 1.0, abs(vAt.y));
  d *= d * (1.0 - smoothstep(0.55, 1.0, abs(vAt.x)));
  vec3 c = mix(vec3(1.0, 0.16, 0.02), vec3(1.0, 0.62, 0.22), clamp(vBright, 0.0, 1.0));
  float open = smoothstep(0.34, 0.66, textureLod(uMask, vScreen, 0.0).a);
  outColor = vec4(c * d * vBright * 26.0 * open, 0.0);
}
`;

export class Sparks {
  constructor() {
    this.list = Array.from({ length: COUNT }, () => ({ life: 0 }));
    this.next = 0; this.time = 0; this.wait = 0;
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    this.head = new THREE.InstancedBufferAttribute(new Float32Array(COUNT * 3), 3);
    this.tail = new THREE.InstancedBufferAttribute(new Float32Array(COUNT * 3), 3);
    this.look = new THREE.InstancedBufferAttribute(new Float32Array(COUNT * 2), 2);
    g.setAttribute('aHead', this.head); g.setAttribute('aTail', this.tail); g.setAttribute('aLook', this.look);
    this.material = new THREE.RawShaderMaterial({
      glslVersion: THREE.GLSL3, vertexShader: vertex, fragmentShader: fragment, depthTest: false, depthWrite: false, transparent: true, side: THREE.DoubleSide,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
      uniforms: { uEye: { value: new THREE.Vector3() }, uView: { value: new THREE.Vector4() }, uMask: { value: null } },
    });
    this.scene = new THREE.Scene();
    const mesh = new THREE.Mesh(g, this.material); mesh.frustumCulled = false;
    this.scene.add(mesh);
    this.camera = new THREE.Camera();
  }

  setView(view) {
    this.material.uniforms.uEye.value.fromArray(view.eye);
    this.material.uniforms.uView.value.set(...view.center, ...view.half);
  }

  #spawn(burst) {
    const s = this.list[this.next];
    this.next = (this.next + 1) % COUNT;
    const x = (Math.random() + Math.random() - 1) * 0.36;
    s.p = [x, 0.10 + Math.random() * 0.16, -0.21 + (Math.random() - 0.5) * 0.2];
    const push = burst ? 1.2 + Math.random() * 1.6 : 0.5 + Math.random() * 0.6;
    s.v = [(Math.random() - 0.5) * (burst ? 1.5 : 0.35), push, (Math.random() - 0.35) * (burst ? 0.5 : 0.1)];
    s.q = s.p.slice();
    s.life = s.full = 0.5 + Math.random() * (burst ? 0.9 : 1.5);
    s.size = 0.0014 + Math.random() * 0.0016;
    s.seed = Math.random() * 50;
  }

  /** A burst of sparks: called when a log cracks in the sound. */
  burst(power = 1) { for (let i = 0; i < 4 + power * 14 * Math.random(); i++) this.#spawn(true); }

  update(dt, intensity) {
    this.time += dt;
    this.wait -= dt * (0.25 + intensity);
    while (this.wait < 0) { this.wait += 0.05 + Math.random() * 0.30; this.#spawn(false); }
    this.list.forEach((s, i) => {
      if (s.life > 0) {
        s.life -= dt;
        const [x, y, z] = s.p, t = this.time;
        // the flow: up with acceleration and a little sideways, where the swirl blows
        const gx = noise(x * 5 + s.seed, y * 4 - t * 1.6, t * 0.7) * 2.6, gy = noise(x * 5, y * 4 - t * 1.6, t * 0.7 + s.seed) * 1.4;
        s.v[0] += (gx - s.v[0] * 1.5 - x * 0.8) * dt;
        s.v[1] += (0.95 + gy - s.v[1]) * 1.6 * dt;
        s.v[2] *= 1 - 0.8 * dt;
        for (let k = 0; k < 3; k++) s.p[k] += s.v[k] * dt;
        for (let k = 0; k < 3; k++) s.q[k] = s.p[k] - s.v[k] * 0.014;   // the trail: this is how far a spark flies "during the exposure"
      }
      const fade = s.life > 0 ? Math.min(1, s.life / s.full * 1.6) * (0.75 + 0.25 * Math.sin(this.time * 31 + s.seed * 9)) : 0;
      this.look.setXY(i, fade * fade, s.life > 0 ? s.size : 0);
      if (s.p) { this.head.setXYZ(i, ...s.p); this.tail.setXYZ(i, ...s.q); }
    });
    this.head.needsUpdate = this.tail.needsUpdate = this.look.needsUpdate = true;
  }

  render(renderer, target) {
    renderer.setRenderTarget(target);
    renderer.render(this.scene, this.camera);
  }
}

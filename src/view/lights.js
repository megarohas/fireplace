// Огоньки поверх просчитанной комнаты: язычки свечей и лампочки гирлянд.
// Свет от них на предметах уже посчитан вместе со сценой, здесь — только сами огоньки.

import * as THREE from 'three';

const vertex = /* glsl */ `
in vec3 position;                       // угол квадрата -1..1
in vec3 aAt; in vec4 aLook; in vec4 aColor;
uniform vec3 uEye; uniform vec4 uView; uniform float uTime;
out vec2 vAt; out vec3 vColor; flat out float vKind; flat out float vSeed;
void main() {
  float k = uEye.z / (uEye.z - aAt.z), candle = step(0.5, aLook.y);
  vec2 center = (uEye.xy + (aAt.xy - uEye.xy) * k - uView.xy) / uView.zw;
  vec2 size = aLook.x * k / uView.zw;
  // свеча растёт вверх от фитиля, лампочка — во все стороны
  vec2 q = position.xy * vec2(1.0, mix(1.0, 1.15, candle)) + vec2(0.0, candle * 0.95);
  vAt = position.xy; vColor = aColor.rgb * aColor.a; vKind = aLook.y; vSeed = aLook.z;
  // лампочки едва заметно переливаются, каждая в своём ритме
  if (candle < 0.5) vColor *= 0.72 + 0.28 * sin(uTime * aLook.w + aLook.z * 6.28);
  gl_Position = vec4(center + q * size, 0.0, 1.0);
}
`;

const fragment = /* glsl */ `
precision highp float; precision highp sampler3D;
in vec2 vAt; in vec3 vColor; flat in float vKind; flat in float vSeed;
uniform float uTime; uniform sampler3D uNoise;
out vec4 outColor;
void main() {
  if (vKind < 0.5) {
    float r = length(vAt), core = smoothstep(0.42, 0.18, r);
    outColor = vec4(vColor * (core * 5.0 + pow(max(1.0 - r, 0.0), 3.0) * 0.55) + vec3(core * core * 2.0), 0.0);
    return;
  }
  // язычок свечи: капля, которая чуть клонится и вытягивается
  float y = vAt.y * 0.5 + 0.5;
  float sway = textureLod(uNoise, vec3(vSeed, uTime * 0.021, 0.3), 0.0).r - 0.5, tall = 0.90 + 0.22 * (textureLod(uNoise, vec3(vSeed, uTime * 0.05, 0.7), 0.0).r - 0.5);
  y /= tall;
  float x = vAt.x - sway * 0.55 * y * y;
  float width = 0.40 * sqrt(max(y, 0.0)) * pow(max(1.0 - y, 0.0), 0.62) * 1.55;
  float body = smoothstep(width, width * 0.35, abs(x)) * step(0.0, y) * step(y, 1.0);
  float hollow = smoothstep(0.34, 0.05, y) * smoothstep(0.16, 0.0, abs(x));      // темнее у фитиля
  vec3 c = mix(vec3(1.0, 0.36, 0.05), vec3(1.0, 0.70, 0.27), smoothstep(0.15, 0.8, body)) * body * (1.0 - 0.75 * hollow) * 5.0;
  c += vec3(0.05, 0.14, 0.75) * smoothstep(0.24, 0.02, y) * smoothstep(0.30, 0.10, abs(x)) * step(0.0, y) * 0.8;
  c += vColor * 0.16 * pow(max(1.0 - length(vAt * vec2(0.9, 0.8)), 0.0), 2.0);   // ореол
  outColor = vec4(c, 0.0);
}
`;

// Снег за окном: каждая снежинка падает по кругу внутри оконного проёма. Маска та же, что у искр:
// она равна единице только там, где сквозь стекло видна улица.
const snowVertex = /* glsl */ `
in vec3 position; in vec4 aFlake;       // x, y — откуда, z — скорость и размер, w — фаза
uniform vec3 uEye; uniform vec4 uView; uniform float uTime; uniform vec3 uAt; uniform vec2 uSize;
out vec2 vAt; out vec2 vScreen; flat out float vNear;
void main() {
  float near = aFlake.z, fall = fract(aFlake.y - uTime * (0.030 + 0.050 * near));
  float side = fract(aFlake.x + 0.03 * sin(uTime * (0.5 + near) + aFlake.w * 6.28) + uTime * 0.006);
  vec3 p = uAt + vec3((side - 0.5) * uSize.x, (fall - 0.5) * uSize.y, 0.0);
  float k = uEye.z / (uEye.z - p.z);
  vec2 c = (uEye.xy + (p.xy - uEye.xy) * k - uView.xy) / uView.zw;
  vAt = position.xy; vNear = near;
  vec2 q = c + position.xy * (0.0018 + 0.0032 * near) / uView.zw;
  vScreen = q * 0.5 + 0.5;
  gl_Position = vec4(q, 0.0, 1.0);
}
`;
const snowFragment = /* glsl */ `
precision highp float;
in vec2 vAt; in vec2 vScreen; flat in float vNear;
uniform sampler2D uMask;
out vec4 outColor;
void main() {
  float d = smoothstep(1.0, 0.2, length(vAt));
  outColor = vec4(vec3(0.42, 0.55, 0.78) * d * (0.18 + 0.5 * vNear) * textureLod(uMask, vScreen, 0.0).a, 0.0);
}
`;

export class Lights {
  constructor(noise) {
    this.material = new THREE.RawShaderMaterial({
      glslVersion: THREE.GLSL3, vertexShader: vertex, fragmentShader: fragment, depthTest: false, depthWrite: false, transparent: true,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
      uniforms: { uEye: { value: new THREE.Vector3() }, uView: { value: new THREE.Vector4() }, uTime: { value: 0 }, uNoise: { value: noise } },
    });
    this.snowMaterial = new THREE.RawShaderMaterial({
      glslVersion: THREE.GLSL3, vertexShader: snowVertex, fragmentShader: snowFragment, depthTest: false, depthWrite: false, transparent: true,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
      uniforms: { uEye: this.material.uniforms.uEye, uView: this.material.uniforms.uView, uTime: this.material.uniforms.uTime, uMask: { value: null }, uAt: { value: new THREE.Vector3() }, uSize: { value: new THREE.Vector2() } },
    });
    this.scene = new THREE.Scene();
    this.camera = new THREE.Camera();
  }

  /** list — kit.sprites из темы, snow — kit.snow (место и размер окна) или ничего. */
  set(list, snow) {
    for (const m of this.scene.children.slice()) { this.scene.remove(m); m.geometry.dispose(); }
    const quad = (material, attributes) => {
      const g = new THREE.InstancedBufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
      g.setIndex([0, 1, 2, 0, 2, 3]);
      for (const [name, size, data] of attributes) g.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(data), size));
      const mesh = new THREE.Mesh(g, material); mesh.frustumCulled = false;
      this.scene.add(mesh);
    };
    if (list.length) {
      const at = [], look = [], color = [], c = new THREE.Color();
      list.forEach((s, i) => {
        at.push(...s.at); look.push(s.size, s.kind === 'candle' ? 1 : 0, (i * 0.61803) % 1, 0.7 + ((i * 0.377) % 1) * 1.6);
        c.set(s.color); color.push(c.r, c.g, c.b, s.power);
      });
      quad(this.material, [['aAt', 3, at], ['aLook', 4, look], ['aColor', 4, color]]);
    }
    if (snow) {
      this.snowMaterial.uniforms.uAt.value.fromArray(snow.at); this.snowMaterial.uniforms.uSize.value.fromArray(snow.size);
      const flakes = []; for (let i = 0; i < 150; i++) flakes.push(Math.random(), Math.random(), Math.random() ** 2, Math.random());
      quad(this.snowMaterial, [['aFlake', 4, flakes]]);
    }
  }

  setView(view) {
    this.material.uniforms.uEye.value.fromArray(view.eye);
    this.material.uniforms.uView.value.set(...view.center, ...view.half);
  }

  render(renderer, target) {
    if (!this.scene.children.length) return;
    renderer.setRenderTarget(target);
    renderer.render(this.scene, this.camera);
  }
}

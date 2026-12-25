// Мелкие помощники для проходов на весь экран: ими пользуются compose.js и yard/window.js.

import * as THREE from 'three';
import { fullscreenVertex } from '../scene/bake.glsl.js';

/** Значение для шейдера. */
export const slot = (value = null) => ({ value });

/** Картинка в памяти видеокарты с запасом по яркости. */
export const target = (w, h) => new THREE.WebGLRenderTarget(Math.max(1, w), Math.max(1, h), {
  type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter,
});

/** Материал для прохода на весь экран. */
export const pass = (fragmentShader, uniforms, vertexShader = fullscreenVertex, extra = {}) => new THREE.RawShaderMaterial({
  glslVersion: THREE.GLSL3, vertexShader, fragmentShader, uniforms, depthTest: false, depthWrite: false, ...extra,
});

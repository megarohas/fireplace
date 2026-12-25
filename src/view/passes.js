// Small helpers for full-screen passes: compose.js and yard/window.js use them.

import * as THREE from 'three';
import { fullscreenVertex } from '../scene/bake.glsl.js';

/** A value for a shader. */
export const slot = (value = null) => ({ value });

/** A picture in graphics memory with headroom for brightness. */
export const target = (w, h) => new THREE.WebGLRenderTarget(Math.max(1, w), Math.max(1, h), {
  type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter,
});

/** A material for a full-screen pass. */
export const pass = (fragmentShader, uniforms, vertexShader = fullscreenVertex, extra = {}) => new THREE.RawShaderMaterial({
  glslVersion: THREE.GLSL3, vertexShader, fragmentShader, uniforms, depthTest: false, depthWrite: false, ...extra,
});

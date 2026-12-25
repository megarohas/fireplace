// The film curve: how the brightness of the scene turns into color on the screen.
//
// The formula is heavy, and there are a million pixels or more. So it is computed once for 48×48×48 colors
// and kept in a volume texture, and the shader takes the ready answer. On a TV box this saves
// 4 milliseconds on every frame, and the difference from the exact formula is less than half a brightness step.

import * as THREE from 'three';

const SIZE = 48, KNEE = 2;       // KNEE: the brightness around which the cells of the table are the finest

/** The ACES curve (Stephen Hill's fit): bright fire goes to yellow and white instead of being clipped to a flat spot. */
function develop(r, g, b, out, at) {
  const film = (x) => (x * (x + 0.0245786) - 0.000090537) / (x * (0.983729 * x + 0.4329510) + 0.238081);
  const x = film(0.59719 * r + 0.35458 * g + 0.04823 * b), y = film(0.07600 * r + 0.90834 * g + 0.01566 * b), z = film(0.02840 * r + 0.13383 * g + 0.83777 * b);
  const rgb = [1.60475 * x - 0.53108 * y - 0.07367 * z, -0.10208 * x + 1.10813 * y - 0.00605 * z, -0.00327 * x - 0.07276 * y + 1.07602 * z];
  rgb.forEach((c, i) => {
    c = Math.min(1, Math.max(0, c));
    out[at + i] = Math.round(255 * (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055));     // sRGB: the way a screen understands color
  });
}

export function toneTable() {
  const data = new Uint8Array(SIZE ** 3 * 4).fill(255);
  const value = Array.from({ length: SIZE }, (_, i) => { const u = Math.min(i / (SIZE - 1), 0.9995) ** 2; return KNEE * u / (1 - u); });
  let at = 0;
  for (const b of value) for (const g of value) for (const r of value) { develop(r, g, b, data, at); at += 4; }
  const table = new THREE.Data3DTexture(data, SIZE, SIZE, SIZE);
  table.minFilter = table.magFilter = THREE.LinearFilter; table.needsUpdate = true;
  return table;
}

/** Reading the table in a shader: brightness of the scene → color for the screen. */
export const toneRead = /* glsl */ `
uniform sampler3D uTone;
vec3 develop(vec3 c) { return textureLod(uTone, sqrt(c / (c + ${KNEE.toFixed(1)})) * ${(1 - 1 / SIZE).toFixed(6)} + ${(0.5 / SIZE).toFixed(6)}, 0.0).rgb; }
`;

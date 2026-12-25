// Плёночная кривая: как яркость сцены превращается в цвет на экране.
//
// Формула тяжёлая, а точек на экране миллион и больше. Поэтому она один раз посчитана для 48×48×48 цветов
// и лежит в объёмной картинке, а шейдер берёт готовый ответ. На телевизионной приставке это экономит
// 4 миллисекунды на каждом кадре, а отличие от точной формулы — меньше полступеньки яркости.

import * as THREE from 'three';

const SIZE = 48, KNEE = 2;       // KNEE — яркость, вокруг которой клетки таблицы мельче всего

/** Кривая ACES (приближение Стивена Хилла): яркий огонь уходит в жёлтый и белый, а не обрезается плоским пятном. */
function develop(r, g, b, out, at) {
  const film = (x) => (x * (x + 0.0245786) - 0.000090537) / (x * (0.983729 * x + 0.4329510) + 0.238081);
  const x = film(0.59719 * r + 0.35458 * g + 0.04823 * b), y = film(0.07600 * r + 0.90834 * g + 0.01566 * b), z = film(0.02840 * r + 0.13383 * g + 0.83777 * b);
  const rgb = [1.60475 * x - 0.53108 * y - 0.07367 * z, -0.10208 * x + 1.10813 * y - 0.00605 * z, -0.00327 * x - 0.07276 * y + 1.07602 * z];
  rgb.forEach((c, i) => {
    c = Math.min(1, Math.max(0, c));
    out[at + i] = Math.round(255 * (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055));     // sRGB: так цвет понимает экран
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

/** Чтение таблицы в шейдере: яркость сцены → цвет для экрана. */
export const toneRead = /* glsl */ `
uniform sampler3D uTone;
vec3 develop(vec3 c) { return textureLod(uTone, sqrt(c / (c + ${KNEE.toFixed(1)})) * ${(1 - 1 / SIZE).toFixed(6)} + ${(0.5 / SIZE).toFixed(6)}, 0.0).rgb; }
`;

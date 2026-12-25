// How the recording is laid out. These numbers are needed both by the code that writes it (tools/bake.page.js)
// and by the code that shows it (recording.js and film.js), so they live separately.

/** Which part of the room is recorded, in meters, and how many pixels per meter. A screen of any shape cuts its own piece out of it. */
export const MASTER = { x: 2.45, bottom: -0.63, top: 1.95, scale: 700 };

/**
 * Pictures of a room, assets/rooms/<theme>/<name>.webp:
 *   light — light from the fire and the embers, all together;
 *   share — whose light it is: r — the left third of the flames, g — the right one, b — the embers, the rest — the middle (half the size);
 *   still — light that does not change: garlands, candles, the glow of the window;
 *   mask  — r — whether the flame is visible (1 — all three layers, 2/3 — the two front ones, 1/3 — the frontmost),
 *           g — glowing-hot spots, b — the window glass.
 * Brightness is stored as a cube root: the eye easily sees steps in the shadows, and this makes them finer there.
 */
export const PICTURES = ['light', 'share', 'still', 'mask'];

/**
 * The fire recording, assets/fire.mp4: a black-and-white video in a loop. At the top is the heat of the three flame layers side by side,
 * below it a smaller strip: where the gas already glows and where it is still transparent.
 */
export const FILM = {
  seconds: 60, fps: 30, blend: 1.5,   // blend: over this many seconds the end flows into the beginning
  cells: 448, soot: 112,              // height of both parts in pixels
  heat: 1.3,                          // what white stands for; the square root is stored
};

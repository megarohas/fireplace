// How the pictures of the yard in assets/yard/ are laid out: six tiles, three in a row.
//
//   warm — warm light (the lamp, the windows of the cabin)     depth — depth: 0 at the window, 1 far away
//   moon — moonlight                                           sway  — how much it sways in the wind
//   sky  — diffuse light of the sky                            open  — sky (1) or something stands there (0)
//
// The light is kept in separate parts, so the weather changes it on the fly: in the rain the moon goes out while
// the lamp keeps burning.

export const TILE = [480, 784];
export const TILES = ['warm', 'moon', 'sky', 'depth', 'sway', 'open'];

/** The brightness that becomes white in the file. */
export const RANGE = { warm: 5, moon: 3, sky: 2 };

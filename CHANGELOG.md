# Changelog

## 1.0.4 — 2026-12-25

- **Mac and Windows:** the screen no longer turns off while the fireplace is open. Minimize or close it, and the display follows the
  system settings again. On Android it has always been this way.

## 1.0.3 — 2026-12-25

The first public release. The picture, the fire and the sound are the same as in 1.0.2.

- Documentation in English, a README in English and Russian.
- MIT license; the licenses of the libraries are now packed into every build.
- Comments in the code and messages in the console are in English.

## 1.0.2 — 2026-12-25

- **TV:** a steady 30 frames per second on a Xiaomi TV Box S, where it used to be 24.
- **Menu:** with a remote you can see where the focus is right away. The first arrow press used to be lost.
- **Recorded:** a weak fire is no longer cut off at the top by a straight line, the tips die out by themselves.
- **Window:** the slow parts of the view are redrawn less often. Fixed: after switching from summer to another season the fireflies
  never went out completely and slowed the picture down.

## 1.0.1 — 2026-12-25

- **Android:** fixed an overexposed room on devices with Mali graphics.
- **Menu:** where the graphics chip cannot do Live, the button is gray and the menu says why. Before, the choice silently jumped
  back to Recorded.

## 1.0.0 — 2026-12-25

The first complete version.

- Three rooms: Cottage, Christmas and Castle. The light in them is computed with rays, the fire is a simulation of hot gas.
- A yard outside the window: four seasons, each with clear weather, rain or snow.
- Crackle from recordings of real fire; loud pops throw sparks.
- Two picture modes: Live computes everything on the fly, Recorded is for TVs, tablets and older laptops.
- A menu for mouse, touch, keyboard and remote.
- Builds for Mac, Windows, Android and Android TV.

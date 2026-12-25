# How the picture is made

There are no photos and no downloaded 3D models in Fireplace. The rooms, the yard and the fire are all built
by the code in this repository. This page explains how. For a map of the files and the things you can tune, see
[development.md](development.md).

- [The main idea](#the-main-idea)
- [1. The room is built](#1-the-room-is-built)
- [2. The room is lit](#2-the-room-is-lit)
- [3. The flames burn](#3-the-flames-burn)
- [4. The frame is put together](#4-the-frame-is-put-together)
- [5. The yard outside](#5-the-yard-outside)
- [6. The sound](#6-the-sound)
- [Recorded mode: the same, but prepared in advance](#recorded-mode-the-same-but-prepared-in-advance)
- [Weak devices](#weak-devices)

## The main idea

The room stands still and only the fire moves. And light simply adds up: a room lit by two lamps is the sum of the
room lit by the first one and the room lit by the second one.

So the expensive part, following the light through the room, is done **once**, separately for every source. After that
each frame only adds up ready pictures with the brightness the flames have right now. The walls flicker together with
the fire, the shadows move, and it costs next to nothing.

![Five layers of light and the finished frame](light-layers.jpg)

*Top row: what the left, the middle and the right third of the flames light up. Bottom row: the embers, the light that
does not depend on the fire (candles and the window), and the finished frame.*

## 1. The room is built

Files: [src/themes](../src/themes), [src/scene/kit.js](../src/scene/kit.js), [src/scene/materials.js](../src/scene/materials.js)

A theme is a function that puts things into the room one by one. The things are made by a few "machines": `stone()` turns
a flat outline into a stone with rounded edges, `block()` makes boards and beams, `loft()` makes logs, candles and rods,
`lathe()` makes everything that is turned, `needles()` and `fur()` grow pine needles and hair.

| Room | Parts | Triangles |
|---|---:|---:|
| Cottage | 1,554 | 711,000 |
| Christmas | 2,482 | 859,000 |
| Castle | 1,880 | 672,000 |

There are no image textures. The patterns of stone, brick, wood, coal, knitting and pine needles are formulas in the shader,
and their colors, roughness and relief come from one table of materials.

## 2. The room is lit

Files: [src/scene/bake.js](../src/scene/bake.js), [src/scene/bake.glsl.js](../src/scene/bake.glsl.js)

This is a path tracer that runs on the graphics chip in WebGL 2. For every pixel it sends a ray from the camera, looks at how
much light reaches the point it hits, and lets the ray bounce on. A search tree from
[three-mesh-bvh](https://github.com/gkjohnson/three-mesh-bvh) saves it from checking every triangle.

One pass is noisy, because the rays are partly random. The final picture is the average of **80 passes**. The random numbers are
a Sobol sequence with Owen scrambling, so the noise goes away several times faster than with plain random numbers.

The result is not one picture but **five layers of light**. Three are for the thirds of the flames, one for the embers, one for
everything that stays still. The alpha channels carry what the frame needs later: which flame layers are visible in this pixel,
where the logs glow, and where the ray flew out of the window.

So that you do not have to stare at a black screen:

1. first comes a **draft** at a third of the size, 24 passes: it is ready in a moment, a little soft but free of noise;
2. then the final picture is computed in tiles of 192 pixels, a few per frame, and the draft slowly dissolves into it. On an
   Apple M4 this takes about half a minute at full size.

## 3. The flames burn

Files: [src/fire/flames.js](../src/fire/flames.js), [src/fire/flames.glsl.js](../src/fire/flames.glsl.js), [src/fire/sparks.js](../src/fire/sparks.js)

The fire is a simulation of hot gas, 60 steps per second: heat makes the gas rise, the flow carries the heat along, the pressure
pushes the gas apart, the tips cool down. There are **three flat layers**: behind the logs, between them and in front of them. That
is why the tongues of flame go around the logs.

- velocity: 160×160 cells per layer; it is smooth, so this is enough;
- heat: 448×448 cells per layer; the thin tongues live here;
- the flames come from 13 burners placed along the logs and the embers;
- up to 200 sparks fly on top.

The start is random, so in Live the fire never repeats.

## 4. The frame is put together

Files: [src/stage.js](../src/stage.js), [src/view/compose.js](../src/view/compose.js), [src/view/compose.glsl.js](../src/view/compose.glsl.js), [src/view/tone.js](../src/view/tone.js)

1. **Probe.** The brightness of the left, middle and right third of the flames is measured right on the graphics chip.
2. **Scene.** The five layers are added up with these brightnesses. The flames, the shimmer of hot air, the glow of the embers
   and the window go on top.
3. **Little lights.** Candle flames, light bulbs and sparks.
4. **Glow.** The bright parts are shrunk and blurred in six steps and added back: this is the halo around the fire.
5. **Film.** The brightness is turned into screen colors by the ACES curve: a very bright flame goes to yellow and white
   instead of becoming a flat spot. Then come a slight darkening of the corners and a little grain.

## 5. The yard outside

Files: [src/yard/scene.js](../src/yard/scene.js), [src/yard/picture.js](../src/yard/picture.js), [src/yard/window.js](../src/yard/window.js), [src/yard/window.glsl.js](../src/yard/window.glsl.js)

![All seasons and weather](windows.jpg)

The yard is a 3D scene of the same kind, with up to 4.5 million triangles, so it is computed in advance and stored in `assets/yard`.
Each season is one file with six tiles: warm light (the lamp, the windows of the cabin), moonlight, light of the sky, depth, how
much things sway in the wind, and where the sky is.

Everything that moves is drawn on the fly:

- when it rains, the moon goes out but the lamp keeps burning, because their light is stored separately;
- the depth lets the far snowflakes disappear behind the trees;
- every raindrop on the glass is a small lens that shows the yard upside down;
- in clear weather petals fall in spring, fireflies circle in summer, leaves whirl in autumn, and in every season but summer smoke
  rises from the chimney;
- in winter frost grows in the corners of the glass.

The yard, the clouds and the smoke change slowly, so they are redrawn ten times a second. The snow, the rain and the glass are redrawn
in every frame.

## 6. The sound

Files: [src/audio.js](../src/audio.js), [tools/sound.mjs](../tools/sound.mjs)

- **Hum**: noise with only the bass left in, made on the fly.
- **Crackle**: two loops cut from recordings of real fire. They last 58 and 22 seconds, so together they hardly ever repeat.
- **Pops**: single cracks from the same recordings. Chance picks the moment, the pitch and the side. A loud pop also throws a burst
  of sparks in the picture.

## Recorded mode: the same, but prepared in advance

Files: [src/recorded](../src/recorded), [tools/bake.js](../tools/bake.js)

This is the mode the fireplace starts in. Live is an option in the menu.

| Step | Live | Recorded |
|---|---|---|
| Light in the room | path traced at launch | four pictures per room in `assets/rooms` |
| Flames | simulated | `assets/fire.mp4`, one minute in a loop |
| Frame, sparks, little lights, weather | live | live |

The video is black and white: its brightness is heat, not color. The color, the height of the flames and their light on the walls are still
computed in every frame, so the fire intensity slider works here too, and the walls flicker in time with the flames.

The pictures of a room cover more of it than a normal screen shows. Every screen cuts out the piece it needs.

`src/live.js` and `src/recorded/recording.js` look the same from outside. The rest of the code does not know which of them is at work.

## Weak devices

- **Live needs a chip that can write into five pictures at once.** Many phones, tablets and TV boxes can only do four, so there the Live
  button is gray.
- **Fewer pixels.** A computer draws up to 3.2 million pixels, an Android phone or tablet up to 1.4, a TV up to 0.92. The screen stretches
  the picture the rest of the way.
- **Recorded watches itself.** If it manages fewer than 23 frames per second twice in a row, it starts drawing fewer pixels.
- **Live has a safety catch.** If the graphics driver crashes before the picture has been on the screen for ten seconds, or there is no
  picture for a minute, the fireplace starts over in Recorded.
- **On Windows the app draws through OpenGL.** Chromium normally uses Direct3D there, and its compiler needs about a minute for the shader
  that lights the room. At the first frame it compiles the shader again, this time everything freezes, and Chromium kills the graphics
  process. OpenGL takes seconds. Where there is no OpenGL, Chromium goes back to Direct3D, and the Live button is gray.

On a Xiaomi TV Box S (four Cortex-A55 cores, Mali-G31, 2 GB of memory) Recorded runs at a steady 30 frames per second: a frame
takes 28 milliseconds out of the 33 available.

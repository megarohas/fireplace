# Development

How to run the project, where things are, what can be tuned and what to watch out for. How the picture itself works is
described in [how-it-works.md](how-it-works.md).

- [Run](#run)
- [Where things are](#where-things-are)
- [What to tune](#what-to-tune)
- [Add a theme](#add-a-theme)
- [After you change a room, the yard or the fire](#after-you-change-a-room-the-yard-or-the-fire)
- [Build](#build)
- [Release](#release)
- [Watch out for](#watch-out-for)

## Run

You need [Node.js](https://nodejs.org) 22.12 or newer.

```bash
npm install
npm start
```

There is no bundler and no build step: the page loads the files from `src/` as they are, and the libraries come through the import
map in `index.html`. Change a file, press **Cmd+R** (**Ctrl+R** on Windows), and you see the result. The console is in the menu
**View → Toggle Developer Tools**; on Windows the menu shows up when you press **Alt**.

The settings live in `localStorage` under the key `fireplace-state-v2`.

## Where things are

| File | What it does |
|---|---|
| `main.js` | the app window on a computer |
| `index.html`, `style.css` | the page and the look of the menu |
| `renderer.js` | settings and the main loop |
| `src/menu.js` | the menu, the keys, the remote, hiding the button and the cursor |
| `src/stage.js` | ties everything together: theme change, window size, one frame |
| `src/live.js` | Live mode: the room and the fire are computed on the fly |
| `src/recorded/` | Recorded mode; `format.js` describes how the recording is laid out |
| `src/audio.js` | the hum of the fire and the crackle |
| `src/themes/*.js` | the three fireplaces; `hearth.js` is the shared firebox with the logs, `props.js` the shared things |
| `src/yard/scene.js` | what the yard is built of |
| `src/yard/picture.js` | how the pictures of the yard are laid out |
| `src/yard/window.js`, `window.glsl.js` | the weather and the view through the glass |
| `src/scene/kit.js` | "machines" that make shapes: a stone, a board, a candle, pine needles, leaves |
| `src/scene/materials.js` | the table of materials: colors, gloss, relief |
| `src/scene/bake.js`, `bake.glsl.js` | computing the light with rays |
| `src/fire/flames.js`, `flames.glsl.js` | the simulation of the flames |
| `src/fire/sparks.js` | sparks |
| `src/view/compose.js`, `compose.glsl.js` | putting the frame together, glow, color |
| `src/view/tone.js` | the color table: how the brightness of the fire looks on a screen |
| `src/view/lights.js` | candle flames and light bulbs |
| `src/view/passes.js` | small helpers for full-screen shader passes |
| `tools/bake.js`, `bake.page.js` | make the recording: `npm run bake` |
| `tools/make-dmg.mjs` | packs the Mac app into a disk image |
| `tools/sound.mjs` | makes the crackle out of the source recordings |
| `android/` | the wrapper for Android: one full-screen page |

The `*.glsl.js` files are code for the graphics chip.

## What to tune

| I want | Where |
|---|---|
| taller or shorter flames | `src/fire/flames.js`: `uCooling` in `update()`, less means taller |
| the same in Recorded mode | `src/recorded/film.js`: `intensity` |
| a calmer or a wilder fire | `src/fire/flames.js`: `uGust` (gusts) and `uSwirl` (curls) |
| more light from the fire on the walls | `src/stage.js`: `FIRELIGHT` |
| a brighter or a darker theme | the file of the theme: `light.exposure` |
| more glow around the fire | `src/view/compose.js`: `uBloomAmount` |
| another color of brick, wood or stone | `src/scene/materials.js` |
| to remove or move a thing | the file of the theme, `build()`: one line is one thing |
| denser snow, heavier rain | `src/yard/window.glsl.js`: the lines `flakes(…)` and `streaks(…)` |
| a brighter lamp or moon outside | `src/yard/window.js`: the table `LOOK` |
| the button to hide sooner | `src/menu.js`: `HIDE` |
| a sharper or a faster picture | `renderer.js`: `pixels`, how many pixels to draw |

## Add a theme

1. Copy `src/themes/cottage.js` under a new name, change `label` and the things in `build()`.
2. Add it to `src/themes/index.js`. The button in the menu appears by itself.
3. Put a thumbnail into `assets/<name>.jpg`, 240×200.
4. Make its pictures for Recorded mode: `npm run bake -- rooms`.

Sizes are in meters: x to the right, y up, z towards the viewer. The wall is z = 0, the floor of the firebox is y = 0.

## After you change a room, the yard or the fire

Live mode shows the change right away. The recording has to be made again:

```bash
npm run bake
```

This takes about fifteen minutes on an Apple M4, and no window opens. You can do it in parts:

| Command | When | Result |
|---|---|---|
| `npm run bake -- rooms` | after changes in `src/themes` | `assets/rooms` |
| `npm run bake -- yard` | after changes in `src/yard/scene.js` | `assets/yard` |
| `npm run bake -- fire` | after changes in the flames; needs `ffmpeg` | `assets/fire.mp4` |

A noisy draft is five times faster: `QUICK=0.2 npm run bake -- rooms`.

## Build

```bash
npm run dist:mac
```

```bash
npm run dist:win
```

```bash
npm run dist:android
```

The results go to `dist/`:

- **Mac** (Apple Silicon): `Fireplace-…-mac.dmg`. Has to be built on a Mac: it uses `codesign` and `diskutil`. The app is signed
  ad hoc and not notarized by Apple.
- **Windows** (x64): the installer `Fireplace-…-windows-setup.exe` and `Fireplace-…-windows-portable.exe`, which needs no
  installation. A Mac can build both, without Wine. They are not signed.
- **Android**: one APK for phone, tablet and TV. Needs the Android SDK (`build-tools` and `platforms`) and JDK 17; Gradle is not
  used. It is signed with the debug key that Android Studio creates in `~/.android/debug.keystore`. For an app store you need a key
  of your own: pass it in the variables `KEYSTORE` and `KEYSTORE_PASS`. Install it with
  `adb install -r dist/Fireplace-…-android.apk`.

## Release

1. Raise the version in `package.json` and `package-lock.json`, add an entry to [CHANGELOG.md](../CHANGELOG.md), commit, tag `v<version>`.
2. Build the four files from the tagged commit.
3. Attach them to the release under names without the version, so that the links in the README always lead to the latest one:

| Built file | Name in the release |
|---|---|
| `Fireplace-…-android.apk` | `fireplace.apk` |
| `Fireplace-…-mac.dmg` | `fireplace-mac.dmg` |
| `Fireplace-…-windows-setup.exe` | `fireplace-windows-setup.exe` |
| `Fireplace-…-windows-portable.exe` | `fireplace-windows-portable.exe` |

An installed APK can only be updated by one signed with the same key.

## Watch out for

- On Windows `main.js` asks Chromium to try OpenGL first (`DefaultANGLEOpenGL`), because Direct3D chokes on `src/scene/bake.glsl.js`. After
  you update Electron, check on Windows that the Live button is not gray: if it is, Chromium no longer knows this switch.
- `BURNERS`, the maximum number of burners, is written twice: in `flames.js` and in the shader `flames.glsl.js`. Change both.
- Never raise an exact zero to a power in a shader: `pow(0.0, 1.5)` gives "not a number" on Mali graphics chips (Android), and one such
  pixel overexposes the whole room. You will not see this on a Mac.
- In shaders with half precision (`soft` in `compose.glsl.js`) mark coordinates and time as `highp`, otherwise the picture turns into
  steps on Android. You will not see this on a Mac either.
- On a Xiaomi TV box a frame takes 28 milliseconds out of the 33 available. If you add something heavy, check it there.
- `stone()` is good for stones but bends long narrow strips. For those there are `block()` and `loft()`.
- The walls are built up to x = ±3.2 and y = 2.0. If you move them, correct `wall` in `src/live.js`, otherwise black edges appear on
  unusual screens.
- An error in a shader is only visible in the console of the page.
- There is no `require` and no `electron` on Android: everything that depends on them has to work without them (see how `renderer.js`
  does it).
- A new file from the `three` library has to be added both to `android/build.sh` and to `build.files` in `package.json`: only the
  parts that are needed go into the builds.

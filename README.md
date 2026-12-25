<div align="center">

<img src="docs/icon.png" width="112" alt="Fireplace icon">

# Fireplace

**A living fireplace for your whole screen: the flames are simulated and never repeat, the room flickers with them, and outside the window it is snowing.**

[![Download](https://img.shields.io/github/v/release/megarohas/fireplace?label=Download&color=e8702a&style=for-the-badge)](https://github.com/megarohas/fireplace/releases/latest)
&nbsp;
[![License: MIT](https://img.shields.io/badge/license-MIT-333333?style=for-the-badge)](LICENSE)

[![Download for macOS](https://img.shields.io/badge/macOS-Apple%20Silicon-111111?style=for-the-badge&logo=apple&logoColor=white)](https://github.com/megarohas/fireplace/releases/latest/download/fireplace-mac.dmg)
&nbsp;
[![Download the Windows installer](https://img.shields.io/badge/Windows-installer-111111?style=for-the-badge&logo=data:image%2Fsvg%2Bxml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyNCAyNCIgZmlsbD0iI2ZmZiI%2BPHBhdGggZD0iTTAgMGgxMXYxMUgwek0xMyAwaDExdjExSDEzek0wIDEzaDExdjExSDB6TTEzIDEzaDExdjExSDEzeiIvPjwvc3ZnPg%3D%3D)](https://github.com/megarohas/fireplace/releases/latest/download/fireplace-windows-setup.exe)
&nbsp;
[![Download the portable Windows version](https://img.shields.io/badge/Windows-portable-111111?style=for-the-badge&logo=data:image%2Fsvg%2Bxml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyNCAyNCIgZmlsbD0iI2ZmZiI%2BPHBhdGggZD0iTTAgMGgxMXYxMUgwek0xMyAwaDExdjExSDEzek0wIDEzaDExdjExSDB6TTEzIDEzaDExdjExSDEzeiIvPjwvc3ZnPg%3D%3D)](https://github.com/megarohas/fireplace/releases/latest/download/fireplace-windows-portable.exe)
&nbsp;
[![Download the Android APK](https://img.shields.io/badge/Android-phone%20%C2%B7%20tablet%20%C2%B7%20TV-111111?style=for-the-badge&logo=android&logoColor=white)](https://github.com/megarohas/fireplace/releases/latest/download/fireplace.apk)

**English** | [Русский](README.ru.md)

[Pictures](#pictures) · [Install](#install) · [Controls](#controls) · [Live and Recorded](#live-and-recorded) · [FAQ](#faq) · [How it works](#how-it-works) · [Build](#build-it-yourself)

<img src="docs/fire.webp" width="100%" alt="A fire burning in a stone fireplace of a cottage: a cat sleeps by the hearth, snow falls outside the window">

</div>

---

## What is this?

Most fireplaces for a screen are a film in a loop. **Fireplace** is a small 3D world instead:

- the **fire is a simulation of hot gas**, not a film: you see a minute of it computed in advance, and in Live mode it never repeats;
- the **light comes from the fire**: the bricks, the copper kettle and the sleeping cat flicker together with the flames;
- **outside the window it is always night**: choose winter, spring, summer or autumn, and clear sky, rain or snow;
- the **crackle is real**: it is cut from recordings of real fire, and a loud pop throws sparks.

The fire and the light in the room are computed in advance, so it runs on almost anything. And if you have a decent graphics card, turn on
[Live](#live-and-recorded): your computer will compute the same fire and the same light by itself, while you watch.

One program for **Mac, Windows, Android phones and tablets, and Android TV**. It is free and open source, has no ads and no accounts,
and works without the internet.

> Fireplace is an ordinary app that you open, not a system screensaver.

## Pictures

| | |
|:---:|:---:|
| <img src="docs/cottage.jpg" alt="Cottage: a stone fireplace with an oak beam, a woodpile, a copper kettle and a sleeping ginger cat, autumn outside the window"> | <img src="docs/christmas.jpg" alt="Christmas: a white mantel with a garland and stockings, a Christmas tree, presents and a nutcracker"> |
| **Cottage**: rough stone, an oak beam, a cat by the fire | **Christmas**: a garland, stockings, a tree and presents |
| <img src="docs/castle.jpg" alt="Castle: a pointed stone fireplace, a knight in armor, banners and a chest of gold"> | <img src="docs/tv.jpg" alt="The menu on a TV: a frame shows what the remote is pointing at"> |
| **Castle**: hewn stone, a knight and a chest of gold | **On a TV**: the menu is larger and works with the remote |

### Outside the window

The Cottage and the Christmas room have a window. The season and the weather change right away, and any weather goes with any season.

| Winter, snow | Spring, rain | Summer, clear | Autumn, clear |
|:---:|:---:|:---:|:---:|
| <img src="docs/window-winter.jpg" alt="Winter: a snowman, a lamp and a cabin in the falling snow"> | <img src="docs/window-spring.jpg" alt="Spring: a blooming tree and tulips behind drops of rain on the glass"> | <img src="docs/window-summer.jpg" alt="Summer: a string of light bulbs over a garden under the moon"> | <img src="docs/window-autumn.jpg" alt="Autumn: orange leaves and a glowing pumpkin"> |

<details>
<summary><b>All twelve views</b></summary>
<br>

Columns: winter, spring, summer, autumn. Rows: clear, rain, snow.

<img src="docs/windows.jpg" alt="Four seasons in clear weather, rain and snow">

</details>

## Features

- 🔥 **A living fire.** Three layers of flame go around the logs, sparks fly, the embers breathe. Its strength is a slider, from 10 to 200 %.
- 🏠 **Three rooms**, built in 3D and lit with ray tracing. Each one is full of small things worth a closer look.
- 🌙 **A yard outside**: four seasons, each with clear weather, rain or snow. Drops run down the glass, fireflies circle in summer, frost
  grows on the window in winter.
- 🔊 **Real crackle** and a low hum, with a volume slider.
- 📺 **At home on a TV.** The arrows, OK and Back on the remote are enough.
- 🫥 **Nothing in the way.** After three seconds the button and the cursor hide, and only the fire remains.
- 🪶 **Runs on weak devices too**: a steady 30 frames per second on a TV box with 2 GB of memory.
- 🧪 **A [Live](#live-and-recorded) mode** for the curious: a gas simulation and ray tracing right on your graphics card.
- 🔒 **Private.** The app never goes online. On Android it asks for no permissions at all.

## Install

| System | File | What you need |
|---|---|---|
| **Mac** | [`fireplace-mac.dmg`](https://github.com/megarohas/fireplace/releases/latest/download/fireplace-mac.dmg) | Apple Silicon (M1 or newer), macOS 11 or newer |
| **Windows**, installer | [`fireplace-windows-setup.exe`](https://github.com/megarohas/fireplace/releases/latest/download/fireplace-windows-setup.exe) | 64-bit Windows 10 or 11 |
| **Windows**, portable | [`fireplace-windows-portable.exe`](https://github.com/megarohas/fireplace/releases/latest/download/fireplace-windows-portable.exe) | the same, but nothing is installed |
| **Android** and **Android TV** | [`fireplace.apk`](https://github.com/megarohas/fireplace/releases/latest/download/fireplace.apk) | Android 7.0 or newer with an up-to-date Android System WebView |

The SHA-256 checksums are in the [release notes](https://github.com/megarohas/fireplace/releases/latest).

### Mac

1. Open `fireplace-mac.dmg` and drag **Fireplace** to **Applications**.
2. The app is not notarized by Apple, so you have to allow the first launch: open the app, close the warning, then go to
   **System Settings → Privacy & Security**, scroll down and click **Open Anyway**.
3. If macOS says that the app is damaged, run this in the Terminal and open it again:

   ```bash
   xattr -dr com.apple.quarantine /Applications/Fireplace.app
   ```

### Windows

1. Run the installer, or just open the portable version: it is a single file.
2. The app is not signed, so SmartScreen shows a warning: click **More info → Run anyway**.

> The Windows build is fresh — [bug reports](https://github.com/megarohas/fireplace/issues) are welcome.

### Android phone or tablet

1. Open [this link](https://github.com/megarohas/fireplace/releases/latest/download/fireplace.apk) on the device and download the file.
2. Open the file, allow installing apps from this source when Android asks, and press **Install**.

### Android TV and Google TV

**With the free “Downloader” app, no computer needed:**

1. On the TV, install **Downloader** (by AFTVnews) from Google Play.
2. Allow it to install apps: **Settings → Apps → Security & restrictions → Unknown sources → Downloader**. The path differs a little
   between TVs; look for “Unknown sources”.
3. Open Downloader, type this address and press **Go**:

   ```
   https://github.com/megarohas/fireplace/releases/latest/download/fireplace.apk
   ```

4. Press **Install**, then **Open**. The app is in the row of apps, under a picture of a fireplace.

**From a phone or a USB stick:** send [`fireplace.apk`](https://github.com/megarohas/fireplace/releases/latest/download/fireplace.apk) to the TV with an app like
**Send Files to TV** or **LocalSend**, or copy it to a USB stick, and open it with a file manager.

**With adb:**

```bash
adb connect <TV-IP>:5555
adb install fireplace.apk
```

## Controls

<img src="docs/menu.jpg" width="100%" alt="The menu: rooms, season and weather, volume, flame intensity and picture mode">

| | Computer | Phone, tablet | TV remote |
|---|---|---|---|
| Open the menu | the button in the lower right corner or **Enter** | touch the screen, then the button in the lower right corner | **OK** |
| Move around the menu | mouse or **arrows** | finger | **arrows** |
| Choose | click or **Enter** | touch | **OK** |
| Move a slider | mouse or **← →** | finger | **← →** |
| Close the menu | **Esc** or a click on the fireplace | **Back** or a touch on the fireplace | **Back** |
| Full screen | **F** or **F11** | always | always |

On a Mac, F11 usually belongs to the system, that is why there is F. If you touch nothing for 3 seconds, the button and the cursor hide; a
forgotten menu closes after 20. The settings are remembered.

## Live and Recorded

The menu has a **Picture** switch with two modes:

| | Live | Recorded |
|---|---|---|
| Fire | a gas simulation, new every time | a one-minute recording in a loop |
| Light in the room | computed with rays at launch | computed in advance, stored in files |
| Flickering walls, sparks, weather, fire strength | live | also live |
| Made for | the curious and for benchmarks; needs a decent graphics chip | every evening, on any device |

The fireplace starts in Recorded. Turn Live on in the menu, and it will stay on until you change your mind. If Live crashes the graphics driver
or shows nothing for a minute, the fireplace goes back to Recorded by itself. If Recorded cannot keep up, it draws fewer pixels by itself.

The graphics chips of many phones, tablets and TVs cannot do Live. There this button is gray.

## FAQ

<details>
<summary><b>Does it need the internet?</b></summary>
<br>

No. Everything is inside the app, and it never goes online. The APK does not even have the permission to.
</details>

<details>
<summary><b>Will the screen turn off?</b></summary>
<br>

No, it stays on while the fireplace is open. On a computer, minimize or close it and the display follows your system settings again.
</details>

<details>
<summary><b>In Live the room is a little blurry at first. Is that normal?</b></summary>
<br>

Yes. Live computes the light in the room anew after every launch, change of the room or of the window size. First you see a soft
draft, and within about half a minute it becomes sharp.
</details>

<details>
<summary><b>The fans get loud or the laptop gets warm</b></summary>
<br>

Live simulates the fire up to 60 times per second, and the graphics chip has real work to do. Switch **Picture** back to **Recorded**: it looks almost
the same and is much lighter.
</details>

<details>
<summary><b>Why is Live gray on my TV, phone or computer?</b></summary>
<br>

Live writes the light of the room into five pictures at once, and many mobile graphics chips can only write into four. Recorded shows the same
rooms, prepared in advance.

On Windows, Live needs OpenGL. If the button is gray there, install the graphics driver from the website of NVIDIA, AMD or Intel.
</details>

<details>
<summary><b>Instead of the fireplace I see “This fireplace needs WebGL 2”, or a black screen on Android</b></summary>
<br>

On Android the picture is drawn by **Android System WebView**, on Android 7–9 by Chrome. Update them in Google Play and open the app again. On a computer update the graphics driver.
</details>

<details>
<summary><b>Can it damage an OLED screen?</b></summary>
<br>

The room stands still, and OLED screens do not like pictures that never change. An evening is fine, but do not leave it on for days.
</details>

<details>
<summary><b>Is there a version for Macs with Intel, Linux or iPhone?</b></summary>
<br>

There are no ready builds. On an Intel Mac or Linux you can try to [run it from the source](#build-it-yourself), but nobody has checked that yet.
</details>

<details>
<summary><b>What has it been tested on?</b></summary>
<br>

A Mac with an M4 chip, a Windows 11 computer with a GeForce RTX 3060, a Samsung Galaxy Tab S6 Lite tablet and a Xiaomi TV Box S. There are many
other graphics chips out there, so if something is wrong on yours, please [tell me](https://github.com/megarohas/fireplace/issues).
</details>

<details>
<summary><b>How do I update or remove it?</b></summary>
<br>

To update, download the new file and install it over the old one: the settings stay. To remove, delete it like any other app.
</details>

## How it works

The room stands still, and only the fire moves. So the light is followed through the room with rays only once, separately for each part of the
fire, and after that every frame just adds up ready pictures with the brightness the flames have right now. That is why the walls flicker in time with
the fire, and it costs next to nothing.

![The light of the left, middle and right part of the flames, of the embers, of the candles and the window, and their sum](docs/light-layers.jpg)

*The light of the left, middle and right part of the flames; of the embers; of the candles and the window; and all of it together.*

- **Rooms**: 670,000 to 860,000 triangles each, built by code. No downloaded models, no photo textures.
- **Light**: path tracing on the graphics chip, 80 passes: about half a minute on an Apple M4. Recorded has it ready, Live does it at launch.
- **Fire**: a gas simulation in three layers, 60 steps per second.
- **Yard**: up to 4.5 million triangles, computed in advance. Sky, snow, rain and drops on the glass are drawn on the fly.

It is written in plain JavaScript and GLSL with [three.js](https://threejs.org), without a bundler. The whole story with all the details is in
**[docs/how-it-works.md](docs/how-it-works.md)**.

## Build it yourself

You need [Node.js](https://nodejs.org) 22.12 or newer.

```bash
git clone https://github.com/megarohas/fireplace.git
cd fireplace
npm install
npm start
```

Builds for all systems go to `dist/`:

```bash
npm run dist:mac
npm run dist:win
npm run dist:android
```

The Mac version is built on a Mac, the Windows version on a Mac or on Windows, the Android version needs the Android SDK and JDK 17.

Want another room, taller flames or thicker snow? **[docs/development.md](docs/development.md)** shows where everything is, what can be tuned and how
to add a fireplace of your own. What has changed between versions is in the [changelog](CHANGELOG.md).

## Credits

- [three.js](https://threejs.org), [three-mesh-bvh](https://github.com/gkjohnson/three-mesh-bvh) and [Electron](https://www.electronjs.org).
- Fire recordings from freesound.org, all released into the public domain (CC0): [BonnyOrbit](https://freesound.org/people/BonnyOrbit/sounds/484338/),
  [jmehlferber](https://freesound.org/people/jmehlferber/sounds/370938/), [samarobryn](https://freesound.org/people/samarobryn/sounds/414767/).

## License

[MIT](LICENSE). The licenses of the libraries are in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

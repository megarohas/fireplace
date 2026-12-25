# Third-party notices

Fireplace itself is released under the [MIT License](LICENSE). It is built on the work of others; their
licenses are below. `LICENSE` and this file are also packed into every build.

| What | Version | License | Where it is used |
|---|---|---|---|
| [three.js](https://threejs.org) | 0.188.0 | MIT | all builds: talks to the graphics chip |
| [three-mesh-bvh](https://github.com/gkjohnson/three-mesh-bvh) | 0.10.1 | MIT | all builds: the search tree for ray tracing |
| [Electron](https://www.electronjs.org) | 33.4.11 | MIT | Mac and Windows builds: the window the page runs in |
| Fire recordings from [freesound.org](https://freesound.org) | — | CC0 1.0 | all builds: the crackle |

## Sound

The crackle is cut from three recordings of real fire. Their authors released them into the public domain
under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/), so no attribution is required. Thank you anyway:

- [BonnyOrbit — Fireplace crackling wood little flame](https://freesound.org/people/BonnyOrbit/sounds/484338/)
- [jmehlferber — fire-crackling](https://freesound.org/people/jmehlferber/sounds/370938/)
- [samarobryn — Crackling Fire](https://freesound.org/people/samarobryn/sounds/414767/)

The low hum of the fire is synthesized by the app.

## Formulas

Two published methods are implemented in the shaders:

- Brent Burley, *Practical Hash-based Owen Scrambling*, Journal of Computer Graphics Techniques, 2020: the
  random numbers of the ray tracer ([src/scene/bake.glsl.js](src/scene/bake.glsl.js));
- the ACES film curve as fitted by Stephen Hill: the colors of bright fire ([src/view/tone.js](src/view/tone.js)).

## three.js

```
The MIT License

Copyright © 2010-2026 three.js authors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.
```

## three-mesh-bvh

```
MIT License

Copyright (c) 2018 Garrett Johnson

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## Electron

```
Copyright (c) Electron contributors
Copyright (c) 2013-2020 GitHub Inc.

Permission is hereby granted, free of charge, to any person obtaining
a copy of this software and associated documentation files (the
"Software"), to deal in the Software without restriction, including
without limitation the rights to use, copy, modify, merge, publish,
distribute, sublicense, and/or sell copies of the Software, and to
permit persons to whom the Software is furnished to do so, subject to
the following conditions:

The above copyright notice and this permission notice shall be
included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND,
EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF
MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND
NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE
LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION
OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION
WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
```

Electron contains Chromium, Node.js, FFmpeg and other components with licenses of their own. The complete list
comes with every desktop build as `LICENSES.chromium.html`: on Windows it lies next to the program, on a Mac
inside it, in `Fireplace.app/Contents/Resources/licenses`. On Android the page is drawn by the WebView
that is already in the system, so none of this is included there.

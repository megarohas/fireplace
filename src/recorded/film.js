// Fire from a recording: a one-minute video in a loop instead of the simulation. A separate part
// of the processor decodes the video, so this costs next to nothing even for a TV.

import * as THREE from 'three';

export class Film {
  constructor(src) {
    const video = this.video = document.createElement('video');
    video.muted = video.loop = video.playsInline = video.disableRemotePlayback = true;
    // download the whole recording: the Android version cannot jump from the end of the minute to the start otherwise
    this.loaded = fetch(src).then((r) => r.blob()).then((blob) => { video.src = URL.createObjectURL(blob); });
    this.texture = new THREE.VideoTexture(video);     // three.js picks up every new frame by itself
    this.texture.generateMipmaps = false;
    this.tune = new THREE.Vector3(1, 1, 0);
    // a minimized app pauses the video: wake it up when we are visible again
    document.addEventListener('visibilitychange', () => { if (!document.hidden) this.play(); });
  }

  play() { return this.loaded.then(() => this.video.play()).catch((error) => console.warn('The fire recording failed to start:', error.message)); }

  /** Is the first frame ready. */
  get ready() { return this.video.readyState >= 2; }

  /** There is only one recording, so weak and strong fire are made from it: we change the height of the flames, their heat and how fast they cool towards the top. */
  set intensity(value) {
    if (value < 1) this.tune.set(Math.pow(value, 0.4), Math.pow(value, 0.19), 0.75 * (1 - value));
    else this.tune.set(Math.pow(value, 0.32), Math.pow(value, 0.22), 0);
  }
}

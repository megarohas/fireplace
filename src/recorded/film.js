// Огонь из записи: минутное видео по кругу вместо симуляции. Видео распаковывает
// отдельная часть процессора, поэтому это почти ничего не стоит даже телевизору.

import * as THREE from 'three';

export class Film {
  constructor(src) {
    const video = this.video = document.createElement('video');
    video.muted = video.loop = video.playsInline = video.disableRemotePlayback = true;
    // скачиваем запись целиком: с Android-версией иначе не вернуться из конца минуты в начало
    this.loaded = fetch(src).then((r) => r.blob()).then((blob) => { video.src = URL.createObjectURL(blob); });
    this.texture = new THREE.VideoTexture(video);     // three.js сам забирает каждый новый кадр
    this.texture.generateMipmaps = false;
    this.tune = new THREE.Vector2(1, 1);
    // свёрнутое приложение ставит видео на паузу — будим его, когда нас снова видно
    document.addEventListener('visibilitychange', () => { if (!document.hidden) this.play(); });
  }

  play() { return this.loaded.then(() => this.video.play()).catch((error) => console.warn('Запись огня не запустилась:', error.message)); }

  /** Готов ли первый кадр. */
  get ready() { return this.video.readyState >= 2; }

  /** Запись одна, поэтому слабый и сильный огонь получаем из неё: меняем высоту языков и жар. */
  set intensity(value) { const weak = value < 1; this.tune.set(Math.pow(value, weak ? 0.5 : 0.32), Math.pow(value, weak ? 0.32 : 0.22)); }
}

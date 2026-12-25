# Fireplace

Полноэкранный процедурный камин для macOS и Windows. Огонь рендерится на canvas
в реальном времени (никакого видео), звук треска генерируется через Web Audio API
(никаких аудиофайлов).

## Запуск (разработка)

```bash
npm install
npm start
```

## Управление

- **F11** — полноэкранный режим
- **Esc** — закрыть меню
- **⚙** (внизу справа) — настройки:
  - темы камина: Christmas (по умолчанию), Castle, Cottage
  - громкость
  - интенсивность огня
- Звук включается после первого клика (требование браузерных движков).

Настройки сохраняются между запусками (localStorage).

## Сборка под дистрибуцию (опционально)

```bash
npm install --save-dev electron-builder
```

Добавь в package.json:

```json
"build": {
  "appId": "com.dummy.fireplace",
  "mac": { "category": "public.app-category.entertainment" },
  "win": { "target": "nsis" }
}
```

Потом `npx electron-builder --mac --win`. Один и тот же код работает на обеих
системах — разницы в технологиях нет.
// Упаковывает dist/mac-arm64/Fireplace.app в образ диска с ярлыком «Программы».
// Зовёт его npm run dist:mac. Свой упаковщик вместо встроенного в electron-builder:
// тот на macOS 27 часто падает с «Resource busy».
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const root = join(import.meta.dirname, '..'), { version, build: { productName: name } } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
const app = join(root, 'dist/mac-arm64', `${name}.app`), out = join(root, 'dist', `${name}-${version}-mac.dmg`);
if (!existsSync(app)) throw new Error(`нет ${app}: сначала electron-builder --mac dir`);

// подпись «сама себе»: без неё новые Маки не запускают программу вообще
execFileSync('codesign', ['--force', '--deep', '--sign', '-', app], { stdio: 'inherit' });
execFileSync('codesign', ['--verify', '--deep', '--strict', app], { stdio: 'inherit' });

const temp = mkdtempSync(join(tmpdir(), 'dmg-')), stage = join(temp, name);
try {
  execFileSync('ditto', [app, join(stage, `${name}.app`)]);
  symlinkSync('/Applications', join(stage, 'Applications'));
  rmSync(out, { force: true });
  execFileSync('diskutil', ['image', 'create', 'from', '--format', 'ULMO', '--volumeName', name, stage, out], { stdio: 'ignore' });
  console.log(out);
} finally { rmSync(temp, { recursive: true, force: true }); }

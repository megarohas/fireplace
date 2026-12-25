// Packs dist/mac-arm64/Fireplace.app into a disk image with a shortcut to the Applications folder.
// It is called by npm run dist:mac. Our own packer instead of the one built into electron-builder:
// on macOS 27 that one often fails with "Resource busy".
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const root = join(import.meta.dirname, '..'), { version, build: { productName: name } } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
const app = join(root, 'dist/mac-arm64', `${name}.app`), out = join(root, 'dist', `${name}-${version}-mac.dmg`);
if (!existsSync(app)) throw new Error(`there is no ${app}: run electron-builder --mac dir first`);

// an ad-hoc signature: without it new Macs do not launch the program at all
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

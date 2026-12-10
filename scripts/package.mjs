// Zips dist/ for upload to the Chrome Web Store (manifest.json must sit at the root of the zip).
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { zipSync } from 'fflate';

const root = resolve(import.meta.dirname, '..');
const dist = join(root, 'dist');

const files = {};
for (const entry of readdirSync(dist, { recursive: true, withFileTypes: true })) {
  if (!entry.isFile()) continue;
  const path = join(entry.parentPath, entry.name);
  files[path.slice(dist.length + 1).replaceAll('\\', '/')] = new Uint8Array(readFileSync(path));
}

const { version } = JSON.parse(readFileSync(join(dist, 'manifest.json'), 'utf8'));
const out = `overwatched-${version}.zip`;
writeFileSync(join(root, out), zipSync(files));
console.log(`Wrote ${out}`);

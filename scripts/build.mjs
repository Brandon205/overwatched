// Builds the extension into dist/.
// Chrome content scripts can't be ES modules, so each entry gets its own build:
//   1. popup + options HTML pages (also copies public/: manifest + icons)
//   2. content script as a single IIFE file
//   3. background service worker as an ES module
import { build } from 'vite';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const outDir = resolve(root, 'dist');
const common = { configFile: false, logLevel: 'warn' };

await build({
  ...common,
  root: resolve(root, 'src'),
  base: '',
  publicDir: resolve(root, 'public'),
  build: {
    outDir,
    emptyOutDir: true,
    // Chrome supports modulepreload natively; the polyfill would add a (harmless) fetch() call to the bundle.
    modulePreload: { polyfill: false },
    rollupOptions: {
      input: {
        popup: resolve(root, 'src/popup/popup.html'),
        options: resolve(root, 'src/options/options.html'),
      },
    },
  },
});

for (const [entry, format, fileName] of [
  ['src/content/index.ts', 'iife', 'content.js'],
  ['src/background/index.ts', 'es', 'background.js'],
]) {
  await build({
    ...common,
    publicDir: false,
    build: {
      outDir,
      emptyOutDir: false,
      lib: { entry: resolve(root, entry), formats: [format], name: 'Overwatched', fileName: () => fileName },
    },
  });
}

console.log('Built extension into dist/');

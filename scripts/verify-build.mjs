import { readFile, stat } from 'node:fs/promises';
import { join } from 'node:path';

const html = await readFile('dist/index.html', 'utf8');
const base = '/TITAN-QG/';
const tags = (pattern) => [...html.matchAll(pattern)].map((match) => match[0]);
const attr = (tag, name) => tag.match(new RegExp(name + '=["\\x27]([^"\\x27]+)["\\x27]', 'i'))?.[1];
const css = tags(/<link[^>]*>/gi).filter((tag) => attr(tag, 'rel') === 'stylesheet').map((tag) => attr(tag, 'href')).filter((url) => url?.startsWith(base));
const js = tags(/<script[^>]*>/gi).filter((tag) => attr(tag, 'type') === 'module').map((tag) => attr(tag, 'src')).filter((url) => url?.startsWith(base));

function localPath(url) {
  if (!url.startsWith(base)) throw new Error('Asset is not prefixed with ' + base + ': ' + url);
  return join('dist', url.slice(base.length));
}

const appLinks = tags(/<link[^>]*>/gi)
  .filter((tag) => ['icon', 'apple-touch-icon', 'manifest'].includes(attr(tag, 'rel')))
  .map((tag) => attr(tag, 'href'))
  .filter(Boolean);
const manifestLink = appLinks.find((url) => url.endsWith('/manifest.webmanifest'));
const pngFaviconLink = appLinks.find((url) => url.endsWith('/favicon-48.png'));
const appleIconLink = appLinks.find((url) => url.endsWith('/apple-touch-icon.png'));
if (!manifestLink || !pngFaviconLink || !appleIconLink) {
  throw new Error('Compiled HTML is missing the PWA manifest or platform icon links.');
}
for (const url of appLinks) {
  const path = localPath(url);
  const info = await stat(path);
  if (!info.isFile() || info.size === 0) throw new Error('Missing app icon or manifest asset: ' + path);
}
if (!css.length) throw new Error('No compiled stylesheet link found in dist/index.html');
if (!js.length) throw new Error('No compiled JavaScript module found in dist/index.html');
for (const url of [...css, ...js]) {
  const path = localPath(url);
  const info = await stat(path);
  if (!info.isFile() || info.size === 0) throw new Error('Missing or empty built asset: ' + path);
}
console.log('[BUILD] Verified ' + css.length + ' stylesheet(s) and ' + js.length + ' JavaScript module(s) under ' + base);


const requiredPwaFiles = [
  ['manifest.webmanifest', 'file'],
  ['sw.js', 'file'],
  ['favicon-48.png', 'image'],
  ['favicon-96.png', 'image'],
  ['apple-touch-icon.png', 'image'],
  ['icon-192.png', 'image'],
  ['icon-512.png', 'image'],
  ['icon-512-maskable.png', 'image']
];

for (const [filename, kind] of requiredPwaFiles) {
  const path = join('dist', filename);
  const info = await stat(path);
  if (!info.isFile() || info.size === 0) throw new Error('Missing or empty PWA file: ' + path);
  if (kind === 'image') {
    const png = await readFile(path);
    if (png.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a') {
      throw new Error('PWA icon is not a valid PNG: ' + path);
    }
    const width = png.readUInt32BE(16);
    const height = png.readUInt32BE(20);
    if (width !== height) throw new Error('PWA icon must be square: ' + path);
  }
}

const manifest = JSON.parse(await readFile(join('dist', 'manifest.webmanifest'), 'utf8'));
if (manifest.start_url !== base || manifest.scope !== base || manifest.display !== 'standalone') {
  throw new Error('PWA manifest start_url, scope or display mode is incorrect for ' + base);
}

const iconSizes = new Map([
  ['favicon-48.png', 48],
  ['favicon-96.png', 96],
  ['apple-touch-icon.png', 180],
  ['icon-192.png', 192],
  ['icon-512.png', 512],
  ['icon-512-maskable.png', 512]
]);
for (const [filename, expectedSize] of iconSizes) {
  const png = await readFile(join('dist', filename));
  const width = png.readUInt32BE(16);
  const height = png.readUInt32BE(20);
  if (width !== expectedSize || height !== expectedSize) {
    throw new Error(filename + ' must be ' + expectedSize + 'x' + expectedSize + ' pixels.');
  }
}
console.log('[PWA] Verified manifest, service worker and ' + iconSizes.size + ' square PNG icons.');

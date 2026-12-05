import { readFile, readdir, stat } from 'node:fs/promises';
import { join } from 'node:path';

const html = await readFile('dist/index.html', 'utf8');
const base = '/TITAN-QG/';
const css = [...html.matchAll(/<link\\b[^>]*rel=["']stylesheet["'][^>]*href=["']([^"']+)["'][^>]*>/gi)].map((m) => m[1]);
const js = [...html.matchAll(/<script\\b[^>]*type=["']module["'][^>]*src=["']([^"']+)["'][^>]*><\\/script>/gi)].map((m) => m[1]);

function localPath(url) {
  if (!url.startsWith(base)) throw new Error('Asset is not prefixed with ' + base + ': ' + url);
  return join('dist', url.slice(base.length));
}

if (!css.length) throw new Error('No compiled stylesheet link found in dist/index.html');
if (!js.length) throw new Error('No compiled JavaScript module found in dist/index.html');
for (const url of [...css, ...js]) {
  const path = localPath(url);
  const info = await stat(path);
  if (!info.isFile() || info.size === 0) throw new Error('Missing or empty built asset: ' + path);
}
console.log('[BUILD] Verified ' + css.length + ' stylesheet(s) and ' + js.length + ' JavaScript module(s) under ' + base);

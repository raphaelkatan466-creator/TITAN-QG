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

if (!css.length) throw new Error('No compiled stylesheet link found in dist/index.html');
if (!js.length) throw new Error('No compiled JavaScript module found in dist/index.html');
for (const url of [...css, ...js]) {
  const path = localPath(url);
  const info = await stat(path);
  if (!info.isFile() || info.size === 0) throw new Error('Missing or empty built asset: ' + path);
}
console.log('[BUILD] Verified ' + css.length + ' stylesheet(s) and ' + js.length + ' JavaScript module(s) under ' + base);

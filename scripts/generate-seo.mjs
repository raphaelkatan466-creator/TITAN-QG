import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const distDir = resolve('dist');
const siteUrlRaw = (process.env.VITE_SITE_URL || '').trim();
const robotsPath = resolve(distDir, 'robots.txt');

await mkdir(distDir, { recursive: true });

if (!siteUrlRaw) {
  await writeFile(robotsPath, 'User-agent: *\nAllow: /\n', 'utf8');
  console.warn('[SEO] VITE_SITE_URL is empty: robots.txt is ready, but sitemap.xml was not generated. Set the real public URL before submitting a sitemap to Search Console.');
  process.exit(0);
}

let siteUrl;
try {
  siteUrl = new URL(siteUrlRaw);
} catch {
  throw new Error('VITE_SITE_URL must be a complete public URL, for example https://your-domain.example/');
}

if (siteUrl.protocol !== 'https:' || siteUrl.hostname === 'example.com' || siteUrl.hostname.endsWith('.example')) {
  throw new Error('VITE_SITE_URL must be the real public website URL, not a placeholder.');
}

siteUrl.search = '';
siteUrl.hash = '';
if (!siteUrl.pathname.endsWith('/')) siteUrl.pathname += '/';

const canonical = siteUrl.toString();
const sitemapLocation = canonical.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const lastmod = new Date().toISOString().slice(0, 10);
const xml = '<?xml version="1.0" encoding="UTF-8"?>\n' +
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
  '  <url>\n' +
  '    <loc>' + sitemapLocation + '</loc>\n' +
  '    <lastmod>' + lastmod + '</lastmod>\n' +
  '  </url>\n' +
  '</urlset>\n';

await writeFile(resolve(distDir, 'sitemap.xml'), xml, 'utf8');
await writeFile(robotsPath, 'User-agent: *\nAllow: /\n\nSitemap: ' + canonical + 'sitemap.xml\n', 'utf8');

const htmlPath = resolve(distDir, 'index.html');
const html = await readFile(htmlPath, 'utf8');
const canonicalLink = '<link rel="canonical" href="' + canonical + '">';
const existingCanonical = /<link\s+rel=["']canonical["'][^>]*>/i;
const updatedHtml = existingCanonical.test(html)
  ? html.replace(existingCanonical, canonicalLink)
  : html.replace('</head>', '  ' + canonicalLink + '\n</head>');
await writeFile(htmlPath, updatedHtml, 'utf8');

console.log('[SEO] sitemap.xml and robots.txt generated for ' + canonical);
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const distDir = resolve('dist');
const defaultSiteUrl = 'https://raphaelkatan466-creator.github.io/TITAN-QG/';
const siteUrlRaw = (process.env.VITE_SITE_URL || defaultSiteUrl).trim();

let siteUrl;
try {
  siteUrl = new URL(siteUrlRaw);
} catch {
  throw new Error('VITE_SITE_URL must be a complete public URL, for example https://your-site.example/');
}

if (siteUrl.protocol !== 'https:') {
  throw new Error('The public site URL must use HTTPS.');
}

siteUrl.search = '';
siteUrl.hash = '';
if (!siteUrl.pathname.endsWith('/')) siteUrl.pathname += '/';

const canonical = siteUrl.toString();
const xmlEscape = (value) => value
  .replaceAll('&', '&amp;')
  .replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;')
  .replaceAll('"', '&quot;')
  .replaceAll("'", '&apos;');

const sitemapUrl = canonical + 'sitemap.xml';
const lastmod = new Date().toISOString().slice(0, 10);
const sitemapXml = [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  '  <url>',
  '    <loc>' + xmlEscape(canonical) + '</loc>',
  '    <lastmod>' + lastmod + '</lastmod>',
  '  </url>',
  '</urlset>',
  ''
].join('\n');

await mkdir(distDir, { recursive: true });
await writeFile(resolve(distDir, 'sitemap.xml'), sitemapXml, 'utf8');
await writeFile(
  resolve(distDir, 'robots.txt'),
  [
    'User-agent: *',
    'Allow: /',
    '',
    'Sitemap: ' + sitemapUrl,
    ''
  ].join('\n'),
  'utf8'
);

const htmlPath = resolve(distDir, 'index.html');
let html = await readFile(htmlPath, 'utf8');

const canonicalTag = '<link rel="canonical" href="' + canonical + '">';
const canonicalPattern = /<link\s+rel=["']canonical["'][^>]*>/i;
html = canonicalPattern.test(html)
  ? html.replace(canonicalPattern, canonicalTag)
  : html.replace('</head>', '  ' + canonicalTag + '\n</head>');

const ogUrlTag = '<meta property="og:url" content="' + canonical + '">';
const ogUrlPattern = /<meta\s+property=["']og:url["'][^>]*>/i;
html = ogUrlPattern.test(html)
  ? html.replace(ogUrlPattern, ogUrlTag)
  : html.replace('</head>', '  ' + ogUrlTag + '\n</head>');

const websiteSchema = {
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  name: 'TITAN QG',
  description: 'Application web de journal d’entraînement, de routines adaptables et de progression personnelle.',
  url: canonical,
  inLanguage: 'fr-FR'
};
const schemaTag = '<script id="structuredWebsiteData" type="application/ld+json">' +
  JSON.stringify(websiteSchema).replaceAll('<', '\\u003c') +
  '</script>';
const schemaPattern = /<script\s+id=["']structuredWebsiteData["'][^>]*>[\s\S]*?<\/script>/i;
html = schemaPattern.test(html)
  ? html.replace(schemaPattern, schemaTag)
  : html.replace('</head>', '  ' + schemaTag + '\n</head>');

await writeFile(htmlPath, html, 'utf8');

console.log('[SEO] Generated sitemap.xml and robots.txt for ' + canonical);
console.log('[SEO] Canonical and WebSite structured data added to dist/index.html');
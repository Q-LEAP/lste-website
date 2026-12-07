// Refreshes sitemap.xml: every <lastmod> comes from the page's last git
// commit (today's date if the page has uncommitted changes), and pages that
// carry <meta name="robots" content="noindex..."> are dropped. The list of
// URLs, their order, changefreq and priority stay as written in sitemap.xml:
// add a new page there by hand once, this script keeps its date in step.
import { readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SITE = 'https://www.lste.lu/';
const git = (...args) => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8' }).trim();
const today = new Date().toISOString().slice(0, 10);

const xml = await readFile(path.join(ROOT, 'sitemap.xml'), 'utf8');
const dirty = new Set(git('status', '--porcelain').split('\n').filter(Boolean).map((l) => l.slice(3).replace(/^"|"$/g, '')));

let kept = 0, dropped = [];
const out = xml.replace(/  <url>.*?<\/url>\n/g, (entry) => {
  const loc = entry.match(/<loc>(.*?)<\/loc>/)[1];
  const rel = loc.replace(SITE, '');
  const file = rel === '' ? 'index.html' : rel.endsWith('/') ? `${rel}index.html` : rel;
  if (!existsSync(path.join(ROOT, file))) { dropped.push(`${loc} (missing)`); return ''; }
  if (/<meta name="robots" content="[^"]*noindex/i.test(execFileSync('cat', [path.join(ROOT, file)], { encoding: 'utf8' }))) {
    dropped.push(`${loc} (noindex)`); return '';
  }
  const date = dirty.has(file) ? today : (git('log', '-1', '--format=%cs', '--', file) || today);
  kept++;
  return entry.replace(/<lastmod>.*?<\/lastmod>/, `<lastmod>${date}</lastmod>`);
});

await writeFile(path.join(ROOT, 'sitemap.xml'), out);
console.log(`sitemap.xml: ${kept} URL(s)${dropped.length ? `, dropped ${dropped.join(', ')}` : ''}`);

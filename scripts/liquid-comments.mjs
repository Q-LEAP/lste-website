// Turns internal HTML comments into Liquid comments so they stay in the
// source for maintainers but are no longer published: GitHub Pages builds the
// site with Jekyll, which drops {% comment %}...{% endcomment %} from the
// output, whereas <!-- ... --> ships to every visitor.
//
// Kept as HTML comments: the marker comments the build scripts look for
// (<!--NAV_START-->, <!--HOME_NEWS_END-->...), and anything inside <script>
// or <style>. Jekyll only runs Liquid on files with front matter, so a page
// that ends up with a Liquid comment gets an empty front matter block.
//
// Usage: node scripts/liquid-comments.mjs          (convert)
//        node scripts/liquid-comments.mjs --check  (exit 1 if any remain)
import { readFile, writeFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const EXCLUDE_DIRS = new Set(['node_modules', '.git', '.claude', '_source', 'scripts', 'src', 'awards', 'wp-content', 'worker', 'documentation', '_site']);
const EXTRA_DIRS = ['src/partials', 'src/news-queue'];
const MARKER = /^<!--[A-Z0-9_]+-->$/;
const CHECK = process.argv.includes('--check');

async function findHtml(dir, top = true) {
  const out = [];
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) {
      if (top && dir === ROOT && EXCLUDE_DIRS.has(e.name)) continue;
      if (EXCLUDE_DIRS.has(e.name) && dir === ROOT) continue;
      out.push(...(await findHtml(p, false)));
    } else if (e.name.endsWith('.html') && !e.name.startsWith('.')) out.push(p);
  }
  return out;
}

function convert(html) {
  // Split out <script>/<style> blocks so their contents are never touched.
  const parts = html.split(/(<script\b[\s\S]*?<\/script>|<style\b[\s\S]*?<\/style>)/i);
  let count = 0;
  for (let i = 0; i < parts.length; i += 2) {
    parts[i] = parts[i].replace(/<!--([\s\S]*?)-->/g, (m, body) => {
      if (MARKER.test(m)) return m;
      count++;
      return `{% comment %}${body}{% endcomment %}`;
    });
  }
  return { html: parts.join(''), count };
}

const files = [...(await findHtml(ROOT))];
for (const d of EXTRA_DIRS) files.push(...(await findHtml(path.join(ROOT, d), false)));

let total = 0, touched = 0;
for (const f of files) {
  const src = await readFile(f, 'utf8');
  let { html, count } = convert(src);
  const isPartial = f.includes(`${path.sep}src${path.sep}partials${path.sep}`);
  const needsFm = !isPartial && html.includes('{% comment %}') && !html.startsWith('---\n');
  if (needsFm) html = `---\n---\n${html}`;
  if (count || needsFm) {
    total += count; touched++;
    if (CHECK) console.log(`${path.relative(ROOT, f)}: ${count} HTML comment(s)${needsFm ? ', no front matter' : ''}`);
    else await writeFile(f, html);
  }
}
if (CHECK) {
  if (touched) { console.error(`${total} HTML comment(s) would be published.`); process.exit(1); }
  console.log('No internal HTML comments left.');
} else console.log(`Converted ${total} comment(s) in ${touched} file(s).`);

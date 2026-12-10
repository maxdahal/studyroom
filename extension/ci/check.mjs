// Canvas Flow CI, stage 1: static checks. No dependencies.
//   - manifest.json parses, and every file it (or code) points to exists
//   - every script parses (node --check)
//   - every stylesheet is balanced (braces, comments, strings)
//   - house rule: the Inter font is never used
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { join, relative, extname } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = join(fileURLToPath(import.meta.url), '..', '..');
const SKIP = new Set(['node_modules', 'tests', 'ci', '.github', '.git', 'dist', '.impeccable']);
const problems = [];
const fail = (msg) => problems.push(msg);

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    if (SKIP.has(name)) continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out); else out.push(p);
  }
  return out;
}
const files = walk(ROOT);
const rel = (p) => relative(ROOT, p);

// 1. Manifest
let manifest = {};
try { manifest = JSON.parse(readFileSync(join(ROOT, 'manifest.json'), 'utf8')); } catch (e) { fail(`manifest.json does not parse: ${e.message}`); }
if (manifest.manifest_version !== 3) fail('manifest_version must be 3');
if (!/^\d+(\.\d+){0,3}$/.test(manifest.version || '')) fail(`manifest version "${manifest.version}" is not a Chrome version number`);
const refs = new Set();
for (const cs of manifest.content_scripts || []) for (const f of [...(cs.js || []), ...(cs.css || [])]) refs.add(f);
if (manifest.background?.service_worker) refs.add(manifest.background.service_worker);
if (manifest.action?.default_popup) refs.add(manifest.action.default_popup);
for (const v of Object.values(manifest.icons || {})) refs.add(v);
for (const v of Object.values(manifest.action?.default_icon || {})) refs.add(v);
for (const w of manifest.web_accessible_resources || []) for (const r of w.resources || []) if (!r.includes('*')) refs.add(r);
// Files code asks for at runtime: getURL('x'), mountHost(..., ['styles/x.css']), createDocument({ url: 'x' })
for (const f of files.filter((f) => f.endsWith('.js'))) {
  const src = readFileSync(f, 'utf8');
  for (const m of src.matchAll(/getURL\(\s*['"`]([^'"`$]+)['"`]/g)) refs.add(m[1]);
  for (const m of src.matchAll(/['"`]((?:styles|offscreen|assets|fonts|content)\/[\w./-]+\.(?:css|html|js|png|svg|woff2?|jpg))['"`]/g)) refs.add(m[1]);
}
for (const r of refs) if (!existsSync(join(ROOT, r))) fail(`missing file referenced by the extension: ${r}`);
// Styles injected into shadow roots must be web-accessible.
const war = new Set((manifest.web_accessible_resources || []).flatMap((w) => w.resources || []));
for (const r of refs) if (r.startsWith('styles/') && !(manifest.content_scripts || []).some((c) => (c.css || []).includes(r)) && !war.has(r) && !war.has('styles/*')) fail(`${r} is loaded at runtime but not listed in web_accessible_resources`);

// 2. Scripts parse
for (const f of files.filter((f) => ['.js', '.mjs'].includes(extname(f)))) {
  const r = spawnSync(process.execPath, ['--check', f], { encoding: 'utf8' });
  if (r.status !== 0) fail(`${rel(f)} does not parse:\n${(r.stderr || '').split('\n').slice(0, 4).join('\n')}`);
}

// 3. Stylesheets balanced
for (const f of files.filter((f) => f.endsWith('.css'))) {
  const s = readFileSync(f, 'utf8');
  let depth = 0, i = 0, line = 1;
  while (i < s.length) {
    const c = s[i];
    if (c === '\n') line++;
    if (c === '/' && s[i + 1] === '*') { const end = s.indexOf('*/', i + 2); if (end < 0) { fail(`${rel(f)}:${line} comment never closed`); break; } line += s.slice(i, end).split('\n').length - 1; i = end + 2; continue; }
    if (c === '"' || c === "'") { let j = i + 1; while (j < s.length && s[j] !== c && s[j] !== '\n') j += s[j] === '\\' ? 2 : 1; if (s[j] !== c) { fail(`${rel(f)}:${line} string never closed`); break; } i = j + 1; continue; }
    if (c === '{') depth++;
    if (c === '}') { depth--; if (depth < 0) { fail(`${rel(f)}:${line} extra "}"`); break; } }
    i++;
  }
  if (depth > 0) fail(`${rel(f)}: ${depth} "{" never closed`);
}

// 4. House rule: never the Inter font
for (const f of files.filter((f) => /\.(css|js|html)$/.test(f))) {
  readFileSync(f, 'utf8').split('\n').forEach((l, n) => {
    if (/font-family[^;]*\bInter\b|font:[^;]*\bInter\b|['"]Inter( var| Variable| Display)?['"]/.test(l)) fail(`${rel(f)}:${n + 1} uses the Inter font (house rule: never Inter)`);
  });
}
for (const f of files) if (/\binter\b/i.test(rel(f)) && /\.(woff2?|ttf|otf)$/.test(f)) fail(`${rel(f)}: Inter font file shipped`);

if (problems.length) {
  console.error(`✗ static checks: ${problems.length} problem(s)\n  - ${problems.join('\n  - ')}`);
  process.exit(1);
}
console.log(`✓ static checks: manifest, ${refs.size} referenced files, ${files.filter((f) => /\.m?js$/.test(f)).length} scripts, ${files.filter((f) => f.endsWith('.css')).length} stylesheets, no Inter`);

'use strict';
const fs = require('node:fs');
const path = require('node:path');
const root = process.cwd();
const failures = [];
const htmlFiles = [];
const cssFiles = [];
const ignored = new Set(['.git', 'node_modules', '.github']);
function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (ignored.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full);
    else if (entry.isFile()) {
      if (/\.html?$/i.test(entry.name)) htmlFiles.push(full);
      if (/\.css$/i.test(entry.name)) cssFiles.push(full);
    }
  }
}
walk(root);
const rel = file => path.relative(root, file).split(path.sep).join('/');
function resolveLocal(fromFile, raw, label) {
  let value;
  try { value = decodeURIComponent(raw.trim()); }
  catch { failures.push(rel(fromFile) + ': malformed URL encoding in ' + label + ': ' + raw); return null; }
  if (!value || /^(?:https?:|mailto:|tel:|data:|javascript:|blob:|\/\/)/i.test(value)) return null;
  const hashAt = value.indexOf('#');
  const fragment = hashAt >= 0 ? value.slice(hashAt + 1) : '';
  const pathname = (hashAt >= 0 ? value.slice(0, hashAt) : value).split('?', 1)[0];
  if (!pathname) return { target: fromFile, fragment };
  if (pathname.startsWith('/')) {
    // GitHub Pages is hosted at the domain root for this repository.
    var target = path.resolve(root, '.' + pathname);
  } else {
    var target = path.resolve(path.dirname(fromFile), pathname);
  }
  if (target !== root && !target.startsWith(root + path.sep)) {
    failures.push(rel(fromFile) + ': local URL escapes repository: ' + raw);
    return null;
  }
  let candidates = [target];
  if (!path.extname(target)) candidates = [path.join(target, 'index.html'), target + '.html', target];
  else if (fs.existsSync(target) && fs.statSync(target).isDirectory()) candidates = [path.join(target, 'index.html')];
  const found = candidates.find(candidate => fs.existsSync(candidate) && fs.statSync(candidate).isFile());
  if (!found) {
    failures.push(rel(fromFile) + ': missing local target (' + label + '): ' + raw);
    return null;
  }
  return { target: found, fragment };
}
const idsByFile = new Map();
for (const [route, dataFile, getIds] of [
  ['pcm26/history/index.html', 'pcm26/data/research-history.json', data => (data.records || []).map(x => 'record-' + x.record)],
  ['pcm26/workbench/index.html', 'pcm26/data/research-tasks.json', data => (data.tasks || []).map(x => x.id)],
  ['pcm26/graph/index.html', 'pcm26/data/research-graph.json', data => (data.relationships || []).map(x => 'relation-' + x.id)],
]) {
  const fullRoute = path.join(root, route);
  const dataPath = path.join(root, dataFile);
  if (fs.existsSync(fullRoute) && fs.existsSync(dataPath)) {
    try {
      const ids = idsByFile.get(path.resolve(fullRoute)) || new Set();
      for (const id of getIds(JSON.parse(fs.readFileSync(dataPath, 'utf8')))) ids.add(id);
      idsByFile.set(path.resolve(fullRoute), ids);
    } catch (error) { failures.push(dataFile + ': unable to build dynamic anchor manifest (' + error.message + ')'); }
  }
}
for (const file of htmlFiles) {
  const html = fs.readFileSync(file, 'utf8');
  const ids = new Set();
  for (const m of html.matchAll(/\bid=["']([^"']+)["']/gi)) ids.add(m[1]);
  for (const m of html.matchAll(/\bname=["']([^"']+)["']/gi)) ids.add(m[1]);
  const existing = idsByFile.get(path.resolve(file)) || new Set();
  for (const id of ids) existing.add(id);
  idsByFile.set(path.resolve(file), existing);
}
let checked = 0, fragmentChecks = 0;
function checkReference(fromFile, raw, label) {
  if (!raw || raw.startsWith('#')) {
    if (raw && raw.length > 1) {
      const fragment = raw.slice(1);
      if (!idsByFile.get(path.resolve(fromFile))?.has(fragment)) {
        failures.push(rel(fromFile) + ': missing in-page fragment #' + fragment);
      } else fragmentChecks++;
    }
    return;
  }
  const result = resolveLocal(fromFile, raw, label);
  if (!result) return;
  checked++;
  if (result.fragment) {
    const ids = idsByFile.get(path.resolve(result.target));
    if (ids && !ids.has(result.fragment)) failures.push(rel(fromFile) + ': missing fragment #' + result.fragment + ' in ' + raw);
    else if (ids) fragmentChecks++;
  }
}
for (const file of htmlFiles) {
  const html = fs.readFileSync(file, 'utf8');
  const markup = html.replace(/(<script\b[^>]*>)[\s\S]*?<\/script>/gi, '$1</script>').replace(/(<style\b[^>]*>)[\s\S]*?<\/style>/gi, '$1</style>');
  for (const m of markup.matchAll(/\b(?:href|src|poster|action)\s*=\s*["']([^"']+)["']/gi)) {
    checkReference(file, m[1].trim(), m[0].slice(0, m[0].indexOf('=')).trim());
  }
  for (const m of markup.matchAll(/\bsrcset\s*=\s*["']([^"']+)["']/gi)) {
    for (const candidate of m[1].split(',')) checkReference(file, candidate.trim().split(/\s+/)[0], 'srcset');
  }
  for (const m of html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)) {
    for (const u of m[1].matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/gi)) checkReference(file, u[1].trim(), 'inline CSS url()');
    for (const u of m[1].matchAll(/@import\s+["']([^"']+)["']/gi)) checkReference(file, u[1].trim(), 'inline CSS @import');
  }
}
for (const file of cssFiles) {
  const css = fs.readFileSync(file, 'utf8');
  for (const u of css.matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/gi)) checkReference(file, u[1].trim(), 'CSS url()');
  for (const u of css.matchAll(/@import\s+["']([^"']+)["']/gi)) checkReference(file, u[1].trim(), 'CSS @import');
}
const sitemap = path.join(root, 'sitemap.xml');
const requiredRoutes = [
  '/', '/pcm26/', '/pcm26/progress/', '/pcm26/issues/', '/pcm26/timeline/',
  '/pcm26/history/', '/pcm26/graph/', '/pcm26/functions/', '/pcm26/fields/',
  '/pcm26/workbench/', '/pcm26/review/', '/pcm26/checkpoint/'
];

if (fs.existsSync(sitemap)) {
  const xml = fs.readFileSync(sitemap, 'utf8');
  for (const route of requiredRoutes) if (!xml.includes('<loc>https://aprilfade.github.io' + route + '</loc>')) failures.push('sitemap.xml: missing required archive route ' + route);
  for (const m of xml.matchAll(/<loc>(https?:\/\/[^<]+)<\/loc>/gi)) {
    const url = new URL(m[1]);
    if (url.hostname !== 'aprilfade.github.io') continue;
    const pathname = decodeURIComponent(url.pathname);
    const target = pathname === '/' ? root : path.resolve(root, '.' + pathname);
    const candidates = pathname === '/' ? [path.join(root, 'index.html')] : (path.extname(pathname) ? [target] : [path.join(target, 'index.html'), target + '.html']);
    if (!candidates.some(p => fs.existsSync(p) && fs.statSync(p).isFile())) failures.push('sitemap.xml: missing canonical route ' + url.pathname);
  }
}
if (failures.length) {
  console.error('Site link and asset integrity failed (' + failures.length + ' issue(s)):');
  console.error(failures.map((item, i) => (i + 1) + '. ' + item).join('\n'));
  process.exit(1);
}
console.log('Site link and asset integrity passed: ' + htmlFiles.length + ' HTML pages, ' + cssFiles.length + ' CSS files, ' + checked + ' local references and ' + fragmentChecks + ' fragment references checked.');

'use strict';

// Run with node scripts/build-search-index.cjs. No browser, network or npm install.
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const excluded = new Set(['node_modules', 'vendor', 'tests', 'scripts', 'artifacts', 'shots',
  'coverage', 'playwright-report', 'test-results', 'tmp', 'temp', 'dist', 'build']);

function* sources(dir, prefix = '') {
  for (const name of fs.readdirSync(dir).sort()) {
    if (/^[._]|^playwright[_-]/.test(name) || excluded.has(name)) continue;
    const file = path.join(dir, name);
    const stat = fs.lstatSync(file);
    if (stat.isDirectory()) yield* sources(file, prefix + name + '/');
    else if (stat.isFile() && /\.html?$|\.json$/i.test(name) &&
      !/^(?:package(?:-lock)?|tsconfig|manifest|search-index|.*\.config)\.json$/i.test(name) &&
      // The generated link graph repeats page titles without their search destinations.
      prefix + name !== 'links-graph.json' && prefix + name !== 'search.html') yield prefix + name;
  }
}

const compact = s => s.replace(/\s+/g, ' ').trim();
const clip = (s, n) => s.length > n ? s.slice(0, n - 1).replace(/[\ud800-\udbff]$/, '').trimEnd() + '…' : s;
const entities = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', mdash: '—', ndash: '–', middot: '·', hellip: '…' };
function decode(s) {
  return s.replace(/&(#x[\da-f]+|#\d+|\w+);/gi, (raw, code) => {
    if (code[0] !== '#') return Object.hasOwn(entities, code) ? entities[code] : raw;
    const n = Number(code.slice(1).replace(/^x/i, '0x'));
    return n && n <= 0x10ffff ? String.fromCodePoint(n) : '';
  });
}

function plain(html) {
  return compact(decode(html
    .replace(/<!--[\s\S]*?-->|<(script|style|svg|noscript|template|nav|footer)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, ' ')
    .replace(/<\/(?:span|strong|em|b|i|small|code|mark)>\s*<(?:span|strong|em|b|i|small|code|mark)\b[^>]*>/gi, ' ')
    .replace(/<\/?(?:span|strong|em|b|i|small|code|mark)\b[^>]*>/gi, '')
    .replace(/<\/?[a-z][^>]*>/gi, ' ')));
}

function attr(tag, key) {
  const match = tag.match(new RegExp('\\s' + key + '\\s*=\\s*(?:"([^"]*)"|\'([^\']*)\'|([^\\s>]+))', 'i'));
  return decode(match?.[1] ?? match?.[2] ?? match?.[3] ?? '');
}

const route = name => '/' + name.replace(/(^|\/)index\.html$/, '$1').split('/').map(encodeURIComponent).join('/');
const siteOf = file => file.includes('/') ? file.split('/')[0] : '主页';
const words = values => compact(values.flat(Infinity).filter(x => typeof x === 'string' || typeof x === 'number').join(' '));

// Preserve headings and sample several parts of long sections, including the end.
function excerpt(text, size) {
  if (text.length <= size) return text;
  const width = Math.floor((size - 2) / 4);
  const middle = Math.floor((text.length - width) * .6);
  const slice = start => text.slice(start, start + width).replace(/^[\udc00-\udfff]|[\ud800-\udbff]$/g, '');
  return clip(text, width * 2) + slice(middle) + '…' + slice(text.length - width);
}

function readPage(name, html, add) {
  const url = route(name);
  const clean = html.replace(/<!--[\s\S]*?-->|<(script|style|svg|template|noscript|nav|footer)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, ' ');
  const meta = Object.create(null);
  for (const [tag] of clean.matchAll(/<meta\b[^>]*>/gi)) {
    meta[(attr(tag, 'name') || attr(tag, 'property')).toLowerCase()] = attr(tag, 'content');
  }
  if (/\bnoindex\b/i.test(meta.robots)) return;
  const ids = new Set([...clean.matchAll(/<[a-z][^>]*\sid\s*=[^>]*>/gi)].map(([tag]) => attr(tag, 'id')));
  const body = clean.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i)?.[1] ??
    clean.replace(/<head\b[^>]*>[\s\S]*?<\/head>/i, '');
  const h1 = plain(body.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i)?.[1] || '');
  const title = plain(clean.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i)?.[1] || '') || h1 || name;
  const description = compact(meta.description || meta['og:description'] || '');
  const parts = new Map([['', []]]);
  const stack = [''];
  let start = 0;
  for (const match of body.matchAll(/<\/?(?:section|article|header)\b[^>]*>|<h[2-4]\b[^>]*\sid\s*=[^>]*>/gi)) {
    const [tag] = match;
    parts.get(stack.at(-1)).push(body.slice(start, match.index));
    start = match.index;
    if (tag.startsWith('</')) {
      if (stack.length > 1) stack.pop();
    } else {
      const id = attr(tag, 'id');
      if (/^<h\d/i.test(tag)) {
        if (stack.length > 1 && stack.at(-1)) continue;
        stack.pop();
      }
      stack.push(id || stack.at(-1) || '');
      if (!parts.has(id)) parts.set(id, []);
    }
  }
  parts.get(stack.at(-1)).push(body.slice(start));

  for (const [id, chunks] of parts) {
    const fragment = chunks.join(' ');
    const headings = [...fragment.matchAll(/<h[1-5]\b[^>]*>([\s\S]*?)<\/h[1-5]>/gi)].map(m => plain(m[1])).filter(Boolean);
    const label = id ? attr(fragment.split('>')[0], 'aria-label') || headings[0] || title : title;
    const text = plain(fragment.replace(/<(button|select)\b[^>]*>[\s\S]*?<\/\1>/gi, ' '))
      .replace(/正在(?:加载|读取|展开)[^。…]{0,36}…+/g, '').trim();
    const extra = [...fragment.matchAll(/<[^>]+\sdata-search=[^>]*>/gi)].map(([tag]) => attr(tag, 'data-search'));
    const summary = id ? compact(text.replace(label, '')) : description || text;
    if (id && id === 'related-research' && name.includes('/records/')) continue;
    if (id && (!summary || (/^record-/.test(id) && /详情 ↗$/.test(label)))) continue;
    // Only the individual acts have a valid reading page, the bare template has no content.
    if (!id && /<body\b[^>]*data-page="act"/.test(clean)) continue;
    add(name, url + (id ? '#' + encodeURIComponent(id) : ''), label, summary,
      [id ? h1 : meta.keywords, headings.filter(h => h !== label && h !== h1), extra,
        !id && description ? excerpt(text, 150) : ''],
      !id && /^\/[^/]+\/$/.test(url) && h1 ? clip(h1, 18) : '');
  }
  return ids;
}

// The home page renders its shortcut names from literal CONFIG fields. Never execute site JS.
function shortcuts(js, add) {
  const config = js.match(/const CONFIG\s*=\s*\{([\s\S]*?)\n\};/)?.[1] || '';
  const links = [...config.matchAll(/name:\s*"([^"]+)",\s*desc:\s*"([^"]+)"/g)];
  if (links.length) add('index.html', '/#groups', '常用链接与传送锚点',
    links.map(m => m[1]).join('、'), links.map(m => m[2]).filter(desc => !/\d{6,}/.test(desc)));
  const bio = config.match(/\bbio:\s*"([^"]+)"/)?.[1];
  const tags = config.match(/\btags:\s*\[([^\]]*)\]/)?.[1]?.replace(/"/g, '').split(',').filter(t => !/\d{6,}/.test(t));
  if (bio) add('index.html', '/', '', '', [bio, tags]);
}

// Some collections are rendered at runtime. Join them to their public routes,
// rather than sending readers to a raw data dump or a duplicated projection.
function collection(file, data, files, pages, add) {
  const base = route(file).split('/').slice(0, 2).join('/') + '/';
  // Only apply archive-specific conventions when the companion pages exist.
  const archive = pages.has(base + 'functions/') && pages.has(base + 'fields/');
  const put = (target, title, summary, tags) => {
    const url = base + target;
    if (!pages.has(url.split(/[?#]/)[0])) throw new Error(file + ' 找不到目标 ' + url);
    add(file, url, title, summary, tags, true);
  };
  if (data.acts && data.volumes && pages.has(base + 'act.html')) {
    for (const volume of data.volumes) {
      put('#v' + volume.number, volume.name + ' · ' + volume.region, volume.lead, [volume.period, '提瓦特 主线']);
      const part = path.posix.join(siteOf(file), volume.file);
      const contents = files.get(part);
      for (const act of data.acts.filter(x => x.volume === volume.number)) {
        const body = contents?.[act.id];
        if (!body) throw new Error(part + ' 缺少正文 ' + act.id);
        put('act.html?id=' + encodeURIComponent(act.id), act.title, words(body.paragraphs),
          [act.chapter, act.act, act.region, act.version, act.id, body.terms, body.hook, body.quotes]);
      }
      files.delete(part);
    }
  } else if (Array.isArray(data) && data[0]?.aliases && data[0].acts && pages.has(base + 'entries.html')) {
    for (const t of data) put('entries.html?name=' + encodeURIComponent(t.name), t.name, t.text,
      [t.kind, t.aliases, t.profile?.title, t.profile?.group, '提瓦特']);
  } else if (file.endsWith('/timeline3d/chapters.json') && data.chapters && pages.has(base + 'timeline3d.html')) {
    for (const c of data.chapters) put('timeline3d.html#' + c.id, '微缩时间线 · ' + c.name, c.intro,
      [c.chapter, c.english, c.motif]);
  } else if (!archive) {
    return false;
  } else if (file.endsWith('/function-index.json') && data.functions) {
    for (const f of data.functions) put('functions/#fn-' + f.id, f.id, f.summary,
      [f.keywords, f.category, f.evidence, f.boundary]);
  } else if (file.endsWith('/database-field-index.json') && data.fields) {
    for (const f of data.fields) put('fields/#field-' + f.id, f.id + ' ' + f.table + '.' + f.column,
      f.label + ' · ' + f.evidence, [f.valueType, f.boundary]);
  } else if (file.endsWith('/research-tasks.json') && data.tasks) {
    for (const t of data.tasks) put('workbench/#' + t.id, t.title, t.description, [t.nextStep, t.status]);
  } else if (file.endsWith('/research-index.json') && data.records) {
    for (const r of data.records) put('records/' + r.id + '/', r.title, r.summary,
      [r.keywords, r.category, r.phase.map(n => 'Phase ' + n), r.evidence, r.boundary]);
  } else if (file.endsWith('/research-history.json') && data.records) {
    for (const r of data.records) put('history/#record-' + r.record, r.title + ' · 修订历史',
      words(r.commits.map(c => c.message)), r.commits.map(c => c.sha.slice(0, 7)));
  } else if (file.endsWith('/research-graph.json') && data.relationships) {
    const entities = new Map(data.entities.map(e => [e.id, [e.label, e.type, e.topics]]));
    for (const r of data.relationships) put('graph/#relation-' + r.id, r.label, r.note,
      [r.type, r.from, r.to, entities.get(r.from), entities.get(r.to)]);
  } else if (file.endsWith('/function-field-links.json') && data.relationships) {
    for (const r of data.relationships) add(file, base + 'cross-references/', r.functionId + ' · ' + r.fieldId, r.note, [r.record]);
  } else if (!file.endsWith('/evidence-review.json') || !data.items?.[0]?.source) {
    return false;
  }
  return true;
}

// Prefer an existing local HTML target. Resolve relative links from the data
// file, then the nearest index page. Ignore remote links and missing hashes.
function landing(file, item, pages) {
  let parent = path.posix.dirname(file);
  let home = route(file);
  while (parent !== '.') {
    const index = route(parent + '/index.html');
    if (pages.has(index)) { home = index; break; }
    parent = path.posix.dirname(parent);
  }
  if (!file.includes('/') && pages.has('/')) home = '/';
  const link = item.href || item.url || item.path;
  const anchor = item.id || item.slug;
  if (typeof link === 'string') {
    for (const base of [route(file), home, '/']) {
      let parsed;
      try { parsed = new URL(link, 'https://aprilfade.github.io' + base); } catch { continue; }
      if (parsed.origin !== 'https://aprilfade.github.io') continue;
      const target = parsed.pathname.replace(/\/index\.html$/, '/');
      const page = pages.has(target) ? target : target + '/';
      if (!pages.has(page)) continue;
      let hash = '';
      try { hash = decodeURIComponent(parsed.hash.slice(1)); } catch { continue; }
      return page + parsed.search + (hash && pages.get(page).has(hash) ? '#' + encodeURIComponent(hash) : '');
    }
  }
  return home + (anchor && pages.get(home)?.has(String(anchor)) ? '#' + encodeURIComponent(anchor) : '');
}

function generic(file, data, pages, add) {
  if (!data || typeof data !== 'object') return;
  if (!Array.isArray(data)) {
    const label = data.title || data.name || data.label || data.heading || data.question || data.id || data.slug || data.version;
    const summary = words([data.summary, data.description, data.desc, data.excerpt, data.intro, data.lead,
      data.text, data.body, data.content, data.paragraphs, data.answer, data.note, data.notes, data.details]);
    const tags = [data.keywords, data.tags, data.aliases, data.category, data.type, data.id, data.version];
    if (label && (summary || data.title || data.name || words(tags.slice(0, 3)))) {
      add(file, landing(file, data, pages), plain(String(label)), plain(summary), [plain(words(tags))]);
    }
  }
  for (const child of Object.values(data)) if (child && typeof child === 'object') generic(file, child, pages, add);
}

function build(directory = root) {
  const read = name => fs.readFileSync(path.join(directory, name), 'utf8').replace(/^\uFEFF/, '');
  const pages = new Map(), files = new Map(), entries = new Map();
  function add(file, url, title, summary, tags, replace = false, siteTitle = '') {
    const key = replace || !title ? url : url + '\n' + title;
    const previous = entries.get(key);
    const label = clip(title || previous?.title || '', 96);
    if (!label) return;
    const text = excerpt(summary || previous?.summary || '', 176);
    const supplied = words([...new Set([words(tags), previous?.keywords, replace ? previous?.summary : ''])]);
    // Keep technical names and version numbers that fell between the excerpts.
    const missing = new Set(summary.match(/[A-Za-z0-9][\w.+-]{2,}/g) || []);
    const terms = [...missing].filter(term => !text.includes(term) && !supplied.includes(term));
    const keywords = words([supplied, terms]);
    const entry = { site: siteOf(file), url, title: label, summary: text, keywords: clip(keywords, 168) };
    if (siteTitle) entry.siteTitle = siteTitle;
    entries.set(key, entry);
  }
  for (const file of sources(directory)) {
    if (/\.json$/i.test(file)) {
      let data;
      try { data = JSON.parse(read(file)); }
      catch (error) { throw new Error(file + ' 无法读取 JSON：' + error.message); }
      if (data) files.set(file, data);
    } else {
      const ids = readPage(file, read(file), (name, url, title, summary, tags, siteTitle) =>
        add(name, url, title, summary, tags, true, siteTitle));
      if (ids) pages.set(route(file), ids);
    }
  }
  if (pages.get('/')?.has('groups') && fs.existsSync(path.join(directory, 'assets/site.js'))) {
    shortcuts(read('assets/site.js'), add);
  }
  for (const [file, data] of files) {
    if (!collection(file, data, files, pages, add)) generic(file, data, pages, add);
  }
  return [...entries.values()];
}

if (require.main === module) {
  const entries = build();
  if (!entries.length) throw new Error('没有找到可搜索的内容');
  const json = JSON.stringify(entries) + '\n';
  fs.writeFileSync(path.join(root, 'search-index.json'), json);
  console.log('站内搜索：' + entries.length + ' 条，' + Buffer.byteLength(json) + ' B，' +
    [...new Set(entries.map(x => x.site))].join(' / '));
}
module.exports = { build };

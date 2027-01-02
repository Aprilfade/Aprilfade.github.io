'use strict';

// node scripts/audit-csp.cjs [--json | --write]   (offline, no site code runs)
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const root = path.resolve(__dirname, '..');
const origin = 'https://aprilfade.github.io';
const self = "'self'";
const excluded = /^\.|^playwright[_-]|^node_modules$/i;

function* pages(dir = '') {
  for (const e of fs.readdirSync(path.join(root, dir), { withFileTypes: true })) {
    if (excluded.test(e.name)) continue;
    const file = path.posix.join(dir, e.name);
    if (e.isDirectory()) yield* pages(file);
    else if (e.isFile() && /\.html?$/i.test(file)) yield file;
  }
}

// Only inspect directly linked, same-site CSS/JS. Never follow a link on disk.
function localAsset(url, kind) {
  if (!url || url.origin !== origin || !/^https?:$/.test(url.protocol)) return;
  const file = url.pathname.slice(1);
  if (!(kind === 'css' ? /\.css$/i : /\.m?js$/i).test(file)) return;
  let dir = root;
  for (const part of file.split('/')) {
    if (excluded.test(part) || !/^[\w-][\w.-]*$/.test(part)) return;
    dir = path.join(dir, part);
    const stat = fs.lstatSync(dir, { throwIfNoEntry: false });
    if (!stat || stat.isSymbolicLink()) return;
  }
  if (fs.statSync(dir).isFile()) return file;
}

function decode(s) {
  const named = { amp: '&', quot: '"', apos: "'", lt: '<', gt: '>', colon: ':', sol: '/', Tab: '\t', NewLine: '\n' };
  return s.replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (raw, key) => {
    if (key[0] !== '#') return Object.hasOwn(named, key) ? named[key] : raw;
    const n = Number(key.slice(1).replace(/^x/i, '0x'));
    return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : '\uFFFD';
  });
}

// Quotes may contain >. Do not interpret JS strings, CSS or textarea content as markup.
function* elements(html) {
  const tags = /<!--[\s\S]*?(?:-->|$)|<![^>]*>|<([a-z][\w:.-]*)(?=[\s/>])((?:[^<>"']|"[^"]*"|'[^']*')*)>/gi;
  let m;
  while ((m = tags.exec(html))) {
    if (!m[1]) continue;
    const tag = m[1].toLowerCase();
    const attrs = Object.create(null), offsets = Object.create(null);
    const attr = /([^\s=<>"'/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g;
    for (const a of m[2].matchAll(attr)) {
      const key = a[1].toLowerCase();
      attrs[key] ??= decode(a[2] ?? a[3] ?? a[4] ?? '');
      offsets[key] ??= m.index + 1 + tag.length + a.index;
    }
    const start = tags.lastIndex;
    let body = '';
    if (/^(script|style|textarea|title|iframe|xmp|noembed|noframes)$/.test(tag)) {
      const end = new RegExp('</' + tag + '\\s*>', 'ig');
      end.lastIndex = start;
      const close = end.exec(html);
      body = html.slice(start, close?.index ?? html.length);
      tags.lastIndex = close ? end.lastIndex : html.length;
    }
    yield { tag, attrs, offsets, at: m.index, body, start };
  }
}

function resolve(value, base) {
  try { return new URL(value, base); } catch { return null; }
}

// Report origins only. Discard userinfo, query, fragment, data and code.
function source(url) {
  if (!url) return null;
  if (['data:', 'blob:'].includes(url.protocol)) return url.protocol;
  if (!/^(https?|wss?):$/.test(url.protocol)) return null;
  return url.origin === origin ? self : url.origin;
}

function cssRequests(css, add) {
  const text = css.replace(/\/\*[\s\S]*?\*\//g, s => s.replace(/[^\n]/g, ' '));
  const refs = /(@import\s+)(?!url\()(?:"([^"]+)"|'([^']+)')|(@import\s*)?\burl\(\s*(?:"([^"]*)"|'([^']*)'|([^)]*?))\s*\)|"[^"]*"|'[^']*'/gi;
  for (const m of text.matchAll(refs)) {
    const url = m[2] ?? m[3] ?? m[5] ?? m[6] ?? m[7];
    if (!url || url.startsWith('#')) continue;
    const font = /@font-face\b/i.test(text.slice(text.lastIndexOf('}', m.index) + 1, m.index));
    const kind = m[1] || m[4] ? 'style' : font ? 'font' : 'img';
    add(kind + '-src', url, m.index, kind === 'style' ? '@import' : 'url()');
  }
}

// Static JS hints only. Follow a literal prefix assigned to a variable, e.g.
// const api = 'https://example.org/' + path; fetch(api). Never execute JS.
function jsRequests(js, add, flag) {
  const literals = new Map(), nodes = new Map();
  // An HTML escape helper often contains /[&<>"']/g. Its quotes aren't JS strings.
  const tokens = new RegExp([
    /\/\/[^\n]*|\/\*[\s\S]*?\*\//,
    /\/(?:\\.|[^/\\\n\[])*\[(?:\\.|[^\]\\\n])*\](?:\\.|[^/\\\n])*\/[a-z]*/,
    /"(?:\\[\s\S]|[^"\\\n])*"|'(?:\\[\s\S]|[^'\\\n])*'|`(?:\\[\s\S]|[^`\\])*`/,
    /\b([\w$]+)\s*(?:\.\s*(src|href|rel))?\s*=\s*(?!=|>)/,
    /\b(fetch|sendBeacon|WebSocket|EventSource|SharedWorker|Worker|serviceWorker\.register|import|importScripts|[\w$]+\.open)\s*\(\s*/,
    /\b(?:import|export)\s+(?:[^;'"\n]*?\s+from\s+)?(?=['"])/,
  ].map(re => re.source).join('|'), 'g');
  for (const m of js.matchAll(tokens)) {
    if (/^['"`/]/.test(m[0])) continue;
    const [, name, prop, call] = m;
    let tail = js.slice(m.index + m[0].length);
    if (name && !prop) {
      const el = /^(?:document\.createElement\(\s*['"](link|img|script|iframe|audio|video)['"]|new (Image|XMLHttpRequest)\s*\()/.exec(tail);
      if (el) nodes.set(name, el[1] || el[2]);
      const literal = /^(['"`])([^'"`\n]*)\1/.exec(tail);
      if (literal && /^(?:(?:https?|wss?):)?\/\/[^/'"`$\s]+(?:\/|$)|^\.{0,2}\/(?!\/)/i.test(literal[2])) literals.set(name, literal[2]);
      else literals.delete(name);
      continue;
    }
    let kind = 'connect';
    if (prop) {
      const type = nodes.get(name);
      if (type === 'link' && prop === 'rel' && /^['"]stylesheet['"]/.test(tail)) nodes.set(name, 'stylesheet');
      if (prop === 'rel' || (prop === 'href' && type !== 'stylesheet')) continue;
      kind = { stylesheet: 'style', script: 'script', iframe: 'frame', img: 'img', Image: 'img', audio: 'media', video: 'media' }[type];
      if (!kind) continue;
    } else if (call?.endsWith('.open')) {
      if (nodes.get(call.split('.')[0]) !== 'XMLHttpRequest') continue;
      tail = tail.replace(/^[^,]*,\s*/, '');
    } else if (!call || call.startsWith('import')) kind = 'script';
    else if (/Worker|register/.test(call)) kind = 'worker';
    tail = tail.replace(/^new\s+URL\(\s*/, '');
    const literal = /^(["'`])([^"'`\n]*)\1/.exec(tail);
    const raw = literal ? literal[2] : literals.get(/^[\w$]+/.exec(tail)?.[0]);
    const via = prop || call || 'import';
    if (!raw || /^(?:(?:\w+:)?\/\/[^/]*?)?\$\{/.test(raw)) flag(m.index, via + ' 动态目标');
    else add(kind + '-src', raw, m.index, via);
  }
}

const asType = { image: 'img', script: 'script', style: 'style', font: 'font', fetch: 'connect',
  audio: 'media', video: 'media', track: 'media', document: 'frame', worker: 'worker' };
const mediaType = { img: 'img', image: 'img', use: 'img', iframe: 'frame', frame: 'frame', video: 'media',
  audio: 'media', track: 'media', embed: 'object', object: 'object' };

function audit(documents) {
  const files = [], inline = [], attributes = [], requests = [], forms = [], review = [];
  const assets = new Map(), loadedBy = Object.create(null);

  function context(file, text, base, start = 0) {
    const location = pos => ({ file, line: text.slice(0, start + pos).split('\n').length });
    const flag = (pos, reason) => review.push({ ...location(pos), reason });
    function add(directive, value, pos, via) {
      const url = value?.trim() ? resolve(value, base) : null;
      const src = source(url);
      if (src) requests.push({ ...location(pos), directive, source: src, via });
      else flag(pos, via + ' 空值、特殊协议或无效地址');
      return url;
    }
    return { location, flag, add };
  }

  for (const [file, input] of documents) {
    files.push(file);
    const html = input.replace(/\r\n?/g, '\n');
    const page = new URL('/' + file, origin);
    const tags = [...elements(html)];
    const baseNode = tags.find(t => t.tag === 'base' && 'href' in t.attrs);
    const base = baseNode ? resolve(baseNode.attrs.href, page) || page : page;
    const { location, flag, add } = context(file, html, base);
    if (baseNode) add('base-uri', base.href, baseNode.at, 'base');
    for (const { tag, attrs: a, offsets, at, body, start } of tags) {
      const type = (a.type || '').split(';')[0].trim().toLowerCase();
      function linked(kind, value) {
        const url = add(kind === 'js' ? 'script-src' : 'style-src', value, at, tag);
        const asset = localAsset(url, kind);
        if (asset) {
          assets.set(asset, kind);
          (loadedBy[asset] ??= []).push(file);
        } else if (url?.origin === origin) flag(at, tag + ' 未展开本地资源');
      }
      for (const key of Object.keys(a)) {
        if (key === 'style' || /^on[a-z][\w-]*$/.test(key)) {
          attributes.push({ ...location(offsets[key]), tag, name: key });
          const ref = (d, u, _, via) => add(d, u, offsets[key], via);
          if (key === 'style') cssRequests(a.style, ref);
          else jsRequests(a[key], ref, (_, reason) => flag(offsets[key], reason));
        }
      }
      if (/^javascript:/i.test(a.href?.trim())) flag(at, 'javascript: 链接');
      if ('srcdoc' in a) flag(at, 'srcdoc 嵌套文档');
      if (tag === 'form' || (/^(button|input)$/.test(tag) && 'formaction' in a)) {
        const key = tag === 'form' ? 'action' : 'formaction';
        const value = a[key]?.trim();
        const url = value ? resolve(value, base) : page;
        const src = source(url);
        const mode = !(key in a) ? '缺省' : !value ? '空值' : '显式';
        const form = { ...location(at), tag, key, mode, source: src };
        // Only name a local destination already present in the public page list.
        if (src === self && value && documents.has(url.pathname.slice(1))) form.page = url.pathname.slice(1);
        forms.push(form);
        if (src !== self) flag(at, key + ' 需核实提交目标');
      }
      if (tag === 'style' || tag === 'script') {
        const active = tag === 'style' ? !type || type === 'text/css' :
          !type || /^(module|importmap|speculationrules|(?:text|application)\/(?:x-)?(?:java|ecma)script(?:1\.[0-5])?|text\/(?:jscript|livescript))$/.test(type);
        if (tag === 'script' && 'src' in a) {
          if (active) linked('js', a.src);
          continue;
        }
        const kind = !active ? 'data' : !body.trim() ? 'empty' : tag;
        const entry = { ...location(at), tag, kind, nonce: !!a.nonce };
        if (kind === 'style' || kind === 'script') {
          entry.hash = 'sha256-' + createHash('sha256').update(body).digest('base64');
          const ctx = context(file, html, base, start);
          if (kind === 'style') cssRequests(body, ctx.add);
          else if (type === 'importmap' || type === 'speculationrules') flag(at, type + ' 内的目标需核对');
          else jsRequests(body, ctx.add, ctx.flag);
        }
        inline.push(entry);
      }
      if (tag === 'link') {
        const rel = (a.rel || '').toLowerCase().split(/\s+/);
        if (rel.includes('stylesheet')) linked('css', a.href);
        else if (rel.includes('modulepreload')) add('script-src', a.href, at, 'modulepreload');
        else if (rel.includes('preload')) {
          const as = a.as?.toLowerCase();
          const kind = Object.hasOwn(asType, as) && asType[as];
          if (kind && a.href) add(kind + '-src', a.href, at, 'preload');
          else if (!a.imagesrcset) flag(at, 'preload 类型或地址待核对');
        } else if (rel.includes('manifest')) add('manifest-src', a.href, at, 'manifest');
        else if (rel.some(r => /^(icon|apple-touch-icon(-precomposed)?|mask-icon)$/.test(r))) add('img-src', a.href, at, 'icon');
        else if (rel.some(r => /^(preconnect|dns-prefetch|prefetch)$/.test(r))) {
          flag(at, '资源提示 ' + (source(resolve(a.href, base)) || '未知'));
        }
      }
      let kind = Object.hasOwn(mediaType, tag) && mediaType[tag];
      if (tag === 'input' && type === 'image') kind = 'img';
      if (tag === 'source') kind = type.startsWith('image/') ? 'img' : 'media';
      const src = tag === 'object' ? a.data : /^(use|image)$/.test(tag) ? a.href || a['xlink:href'] : a.src;
      if (kind && src && !src.startsWith('#')) add(kind + '-src', src, at, tag);
      if (a.poster) add('img-src', a.poster, at, 'poster');
      const srcset = a.srcset || a.imagesrcset || '';
      const candidate = /[^\s,]\S*/g;
      let m;
      while ((m = candidate.exec(srcset))) {
        add('img-src', m[0].replace(/,+$/, ''), at, 'srcset');
        if (m[0].endsWith(',')) continue;
        const comma = srcset.indexOf(',', candidate.lastIndex);
        if (comma < 0) break;
        candidate.lastIndex = comma + 1;
      }
      if (a.ping) for (const url of a.ping.trim().split(/\s+/)) add('connect-src', url, at, 'ping');
    }
  }

  for (const [file, kind] of assets) {
    const code = fs.readFileSync(path.join(root, file), 'utf8').replace(/\r\n?/g, '\n');
    const { add, flag } = context(file, code, new URL('/' + file, origin));
    if (kind === 'css') cssRequests(code, add);
    else jsRequests(code, add, flag);
  }

  const sources = {};
  for (const r of requests) (sources[r.directive] ??= new Set()).add(r.source);
  for (const f of forms) if (f.source) (sources['form-action'] ??= new Set()).add(f.source);
  for (const d of Object.keys(sources)) sources[d] = [...sources[d]].sort();
  const totals = { pages: files.length, assets: assets.size, forms: forms.length };
  for (const kind of ['script', 'style', 'data', 'empty']) {
    const rows = inline.filter(r => r.kind === kind);
    totals[kind] = rows.length;
    if (kind === 'script' || kind === 'style') {
      totals[kind + 'Hashes'] = new Set(rows.map(r => r.hash)).size;
      totals[kind + 'WithNonce'] = rows.filter(r => r.nonce).length;
    }
  }
  totals.styleAttrs = attributes.filter(r => r.name === 'style').length;
  totals.events = attributes.length - totals.styleAttrs;
  totals.external = requests.filter(r => r.source !== self).length;
  totals.review = review.length;
  return { totals, sources, files, loadedBy, inline, attributes, requests, forms, review };
}

function scan() {
  const files = [...pages()].sort();
  if (!files.length) throw new Error('No HTML pages found');
  return audit(new Map(files.map(file => [file, fs.readFileSync(path.join(root, file), 'utf8')])));
}

// Candidate values for Report-Only, scoped to each page. Keep sensitive
// directives restrictive, even when a page currently uses other sources.
function candidates({ files, loadedBy, requests, inline }) {
  return Object.fromEntries(files.map(file => {
    const rules = new Map();
    const allow = (d, value) => {
      if (!rules.has(d)) rules.set(d, new Set([self]));
      rules.get(d).add(value);
    };
    for (const d of ['default-src', 'base-uri', 'form-action', 'script-src', 'style-src']) allow(d, self);
    for (const r of requests) {
      if (r.file !== file && !loadedBy[r.file]?.includes(file)) continue;
      if (['base-uri', 'object-src'].includes(r.directive)) continue;
      if (/^(https|wss):\/\//.test(r.source) && !r.source.includes('*')) allow(r.directive, r.source);
    }
    for (const item of inline) {
      if (item.file === file && item.hash) allow(item.kind + '-src', "'" + item.hash + "'");
    }
    const policy = [...rules].map(([key, values]) => [key, ...values].join(' '));
    policy.push("object-src 'none'", "script-src-attr 'none'", "style-src-attr 'none'");
    return [file, policy.join('; ')];
  }));
}

function markdown(result) {
  const { totals: t, sources, files, loadedBy, inline, attributes, requests, forms, review } = result;
  const place = r => r.file + ':' + r.line;
  const lines = [
    '# 站点 CSP 静态体检', '',
    `扫描 ${t.pages} 个 HTML 页面和直接引用的 ${t.assets} 个同站 JS/CSS 文件。同源基准为 ${origin}。`, '',
    `- ${t.script} 段可执行脚本和 ${t.style} 段内联样式需要授权。去重后分别为 ${t.scriptHashes} 个脚本哈希、${t.styleHashes} 个样式哈希。已有 nonce 属性的分别为 ${t.scriptWithNonce} 和 ${t.styleWithNonce} 段。`,
    `- 另有 ${t.data} 段数据或非活动内容（如 JSON-LD）、${t.empty} 段空白内容，均从上述需求中扣除。`,
    `- ${t.styleAttrs} 个 style 属性，${t.events} 个事件属性。强制执行候选策略会拦截这些属性。元素 nonce 和下表的块哈希无法授权属性，建议改用 CSS 类和 addEventListener。`,
    `- 表单与提交按钮目标共 ${t.forms} 处。同源提交可用 \`form-action 'self'\`，缺省或空 action 指向当前文档。跨源提交需逐项确认。`,
    '', '## 保留现有功能所需的源', '',
    '按指令列出静态命中。仅在使用对应功能的页面放行外源。普通跳转、canonical、结构化数据和正文中的网址不作为资源请求。', '',
    '| 指令 | 源 | 引用处数 |', '|---|---|---:|',
  ];
  for (const d of Object.keys(sources).sort()) {
    for (const src of sources[d]) {
      const refs = d === 'form-action' ? forms : requests.filter(r => r.directive === d);
      lines.push(`| ${d} | \`${src}\` | ${refs.filter(r => r.source === src).length} |`);
    }
  }
  lines.push('', '### 非同源请求与特殊协议', '');
  if (!t.external) lines.push('未检出。');
  for (const r of requests.filter(r => r.source !== self)) {
    const pages = loadedBy[r.file];
    lines.push(`- ${place(r)} · ${r.via} → \`${r.directive} ${r.source}\`` + (pages ? '，引用页面为 ' + pages.join('、') : ''));
  }
  lines.push('', '## 建议的试运行方式', '',
    "1. 静态页面优先按页使用下表中的 SHA-256。保留标签内部首尾空白，换行按 HTML 解析规则归一化。内容变更后重算。有动态响应能力时也可为每次响应生成不可预测的新 nonce，同时写入响应头与相应标签。",
    "2. 用 `node scripts/audit-csp.cjs --json` 读取 `reportOnly` 下的逐页候选值。以 `default-src 'self'` 为基础，限制 base 和表单同源，禁止 object 和内联属性。只为已识别的 HTTPS/WSS 请求及内联块补充来源。逐项复核，避免通配符与 `'unsafe-inline'`。",
    "3. 在支持响应头的环境先试 `Content-Security-Policy-Report-Only` 并配置自己的报告端点。检查上表功能、属性拦截和下方待核对项，再决定是否强制执行。报告端点和允许谁嵌入本站的 `frame-ancestors` 需按部署条件单独确定。",
    '', '## 表单目标', '', '| 位置 | 元素与属性 | 取值 | 目标源 | 已知站内页面 |', '|---|---|---|---|---|');
  for (const f of forms) lines.push(`| ${place(f)} | ${f.tag}.${f.key} | ${f.mode} | ${f.source || "待核对"} | ${f.page || (f.mode === "显式" ? "—" : "当前页")} |`);

  lines.push('', '## 按页面定位', '', '单元格列出起始行号，重复行号对应同一行的多个命中。', '',
    '| 页面 | 脚本 | 样式块 | style 属性 | 事件属性 | 数据 / 空白 |', '|---|---|---|---|---|---|');
  for (const file of files) {
    const blocks = inline.filter(i => i.file === file);
    const attrs = attributes.filter(i => i.file === file);
    const list = rows => rows.map(r => r.line + (r.name && r.name !== 'style' ? ' ' + r.name : '')).join(', ') || '—';
    const columns = [file, list(blocks.filter(i => i.kind === 'script')), list(blocks.filter(i => i.kind === 'style')),
      list(attrs.filter(i => i.name === 'style')), list(attrs.filter(i => i.name !== 'style')), list(blocks.filter(i => !i.hash))];
    lines.push('| ' + columns.join(' | ') + ' |');
  }
  lines.push('', '## 逐块哈希清单', '', '| 指令 | 可加入的哈希源 | 位置 |', '|---|---|---|');
  for (const kind of ['script', 'style']) {
    const hashes = new Map();
    for (const r of inline.filter(i => i.kind === kind)) {
      if (!hashes.has(r.hash)) hashes.set(r.hash, []);
      hashes.get(r.hash).push(place(r));
    }
    for (const [hash, locations] of hashes) lines.push(`| ${kind}-src | \`'${hash}'\` | ${locations.join(", ")} |`);
  }

  lines.push('', '## 待核对的引用', '');
  if (!review.length) lines.push('未检出。');
  for (const row of review) lines.push('- ' + place(row) + ' · ' + row.reason);
  lines.push('', '## 范围与复跑', '',
    '- 递归读取 .html 和 .htm，跳过隐藏项、Playwright 临时目录、node_modules 和符号链接。检查 HTML 标签、属性、CSS 引用和常见 JS 请求写法。共享的本地 JS/CSS 文件只统计一次。',
    '- 离线静态分析没有执行页面或请求远端。动态拼接、运行时生成的标签或属性、间接导入和重定向需另行验证。引用次数不代表实际网络次数。',
    '- 第三方样式表由 `style-src` 控制。若其中还引用了字体文件，需在试运行时确认实际的 `font-src` 源，不能从样式表域名推定。',
    '- `node scripts/audit-csp.cjs` 输出本报告。加 `--write` 更新 CSP-REPORT.md，加 `--json` 查看逐项来源、行号和候选策略。', '');
  return lines.join('\n');
}

if (require.main === module) {
  const args = process.argv.slice(2);
  if (args.length > 1 || (args.length && !['--write', '--json'].includes(args[0]))) {
    console.error('Usage: node scripts/audit-csp.cjs [--write | --json]');
    process.exitCode = 1;
  } else {
    const result = scan();
    if (args[0] === '--json') console.log(JSON.stringify({ ...result, reportOnly: candidates(result) }, null, 2));
    else if (args[0] === '--write') {
      fs.writeFileSync(path.join(root, 'CSP-REPORT.md'), markdown(result));
      console.log('CSP-REPORT.md', JSON.stringify(result.totals));
    } else process.stdout.write(markdown(result));
  }
}

module.exports = { audit, scan, candidates, markdown };

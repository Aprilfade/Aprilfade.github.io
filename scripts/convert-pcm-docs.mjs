// 把 PCM26 仓库 docs/ 下的研究文档转成 pcm26/articles/ 静态页（可重跑）。
// 用法：node scripts/convert-pcm-docs.mjs [docsDir]
import fs from 'node:fs';
import path from 'node:path';

const docsDir = process.argv[2] || 'D:/Desktop/work/pcm2026-汉化/docs';
const siteDir = path.resolve(import.meta.dirname, '..');
const outDir = path.join(siteDir, 'pcm26', 'articles');
const ORIGIN = 'https://aprilfade.github.io';
fs.mkdirSync(outDir, { recursive: true });

const esc = (s) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const escAttr = (s) => esc(s).replaceAll('"', '&quot;');

// 文档文件名 -> 生成页 slug；供内链改写使用
const SLUGS = new Map();
for (const f of fs.readdirSync(docsDir).filter((x) => x.endsWith('.md'))) {
  const slug = f.replace(/\.md$/, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'doc';
  SLUGS.set(f, slug);
}

function mapHref(href) {
  if (/^(?:https?:|mailto:|tel:|data:|#)/i.test(href)) return href;
  const base = href.split('#')[0].replace(/^\.\//, '').split(/[?#]/)[0];
  const name = base.split('/').pop();
  if (name.endsWith('.md') && SLUGS.has(name)) return './' + SLUGS.get(name) + '.html';
  return null; // 指向仓库其它文件的相对链接在静态站里不可达，渲染成纯文本
}

function inline(s) {
  let t = esc(s);
  t = t.replace(/`([^`]+)`/g, (_, c) => `<code>${c}</code>`);
  t = t.replace(/!\[([^\]]*)\]\(([^)\s]+)[^)]*\)/g, (_, alt, src) => {
    const mapped = mapHref(src);
    const label = alt || src;
    return mapped ? `<a href="${escAttr(mapped)}">[图: ${esc(label)}]</a>` : `[图: ${esc(label)}]`;
  });
  t = t.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, txt, href) => {
    const mapped = mapHref(href);
    return mapped ? `<a href="${escAttr(mapped)}">${txt}</a>` : `<span class="ref">${txt}</span>`;
  });
  t = t.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  t = t.replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>');
  return t;
}

function mdToHtml(md) {
  const lines = md.replace(/\r\n?/g, '\n').split('\n');
  const out = [];
  let i = 0;
  const isTableSep = (l) => /^\s*\|?[\s:|-]+\|[\s:|-]*$/.test(l) && l.includes('-');
  while (i < lines.length) {
    const l = lines[i];
    if (/^```/.test(l)) {
      const buf = []; i++;
      while (i < lines.length && !/^```/.test(lines[i])) buf.push(lines[i++]);
      i++;
      out.push(`<pre><code>${esc(buf.join('\n'))}</code></pre>`);
      continue;
    }
    let m = /^(#{1,6})\s+(.*)$/.exec(l);
    if (m) {
      const level = m[1].length;
      out.push(`<h${level} id="${escAttr(m[2].trim().toLowerCase().replace(/[^\w\u4e00-\u9fa5]+/g, '-'))}">${inline(m[2])}</h${level}>`);
      i++; continue;
    }
    if (l.includes('|') && i + 1 < lines.length && isTableSep(lines[i + 1])) {
      const rows = []; const heads = l.split('|').map((s) => s.trim()).filter((s, idx, a) => !(idx === 0 && s === '') && !(idx === a.length - 1 && s === ''));
      i += 2;
      while (i < lines.length && lines[i].includes('|') && lines[i].trim()) { rows.push(lines[i]); i++; }
      let h = '<div class="table-wrap"><table><thead><tr>' + heads.map((c) => `<th>${inline(c)}</th>`).join('') + '</tr></thead><tbody>';
      for (const r of rows) {
        const cells = r.split('|').map((s) => s.trim());
        if (cells[0] === '') cells.shift();
        if (cells[cells.length - 1] === '') cells.pop();
        h += '<tr>' + cells.map((c) => `<td>${inline(c)}</td>`).join('') + '</tr>';
      }
      out.push(h + '</tbody></table></div>');
      continue;
    }
    if (/^\s*([-*_])\s*\1\s*\1[\s\-*_]*$/.test(l)) { out.push('<hr>'); i++; continue; }
    if (/^>\s?/.test(l)) {
      const buf = [];
      while (i < lines.length && /^>\s?/.test(lines[i])) buf.push(lines[i++].replace(/^>\s?/, ''));
      out.push('<blockquote><p>' + inline(buf.join(' ')) + '</p></blockquote>');
      continue;
    }
    if (/^\s*([-*+]|\d+\.)\s+/.test(l)) {
      const ordered = /^\s*\d+\./.test(l);
      const items = [];
      while (i < lines.length && (/^\s*([-*+]|\d+\.)\s+/.test(lines[i]) || (/^\s{2,}\S/.test(lines[i]) && items.length))) {
        if (/^\s*([-*+]|\d+\.)\s+/.test(lines[i])) items.push(lines[i].replace(/^\s*([-*+]|\d+\.)\s+/, ''));
        else items[items.length - 1] += ' ' + lines[i].trim();
        i++;
      }
      out.push(ordered ? '<ol>' : '<ul>');
      for (const it of items) out.push('<li>' + inline(it) + '</li>');
      out.push(ordered ? '</ol>' : '</ul>');
      continue;
    }
    if (!l.trim()) { i++; continue; }
    const buf = [];
    while (i < lines.length && lines[i].trim() && !/^(#|```|>|\s*([-*+]|\d+\.)\s)/.test(lines[i]) && !(lines[i].includes('|') && i + 1 < lines.length && isTableSep(lines[i + 1]))) buf.push(lines[i++]);
    out.push('<p>' + inline(buf.join(' ')) + '</p>');
  }
  return out.join('\n');
}

function excerpt(md, title) {
  const body = md.split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('#') && !l.startsWith('```') && !/^[-*+]\s/.test(l) && !/^\d+\.\s/.test(l) && !l.includes('|'));
  const first = body.find((l) => !l.startsWith('>') && !/^[-*_]{3,}$/.test(l));
  let text = (first || title)
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/[`*_>#]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (text.length > 110) text = text.slice(0, 108) + '…';
  const desc = text ? `${text} — PCM26 研究文档` : `${title} — PCM26 研究文档`;
  return [...desc].length > 160 ? [...desc].slice(0, 159).join('') + '…' : desc;
}

function page({ title, description, slug, bodyHtml }) {
  const url = `${ORIGIN}/pcm26/articles/${encodeURIComponent(slug)}.html`;
  return `<!doctype html>
<html lang="zh-CN" dir="ltr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="description" content="${escAttr(description)}">
<title>${esc(title)}</title>
<link rel="canonical" href="${url}">
<meta property="og:type" content="website">
<meta property="og:title" content="${escAttr(title)}">
<meta property="og:description" content="${escAttr(description)}">
<meta property="og:url" content="${url}">
<meta property="og:site_name" content="伴星不摸鱼 · 提瓦特旅者档案">
<meta property="og:locale" content="zh_CN">
<meta property="og:image" content="${ORIGIN}/avatar.jpg">
<meta property="og:image:alt" content="伴星不摸鱼的个人头像">
<meta name="twitter:card" content="summary">
<meta name="twitter:title" content="${escAttr(title)}">
<meta name="twitter:description" content="${escAttr(description)}">
<meta name="twitter:image" content="${ORIGIN}/avatar.jpg">
<meta name="twitter:image:alt" content="伴星不摸鱼的个人头像">
<link rel="stylesheet" href="articles.css">
</head>
<body>
<header class="bar"><a href="../">← PCM26 研究档案</a><a href="./">文档目录</a></header>
<main class="doc">
<article>
${bodyHtml}
</article>
</main>
<footer class="foot">PCM26 Research Archive · 研究文档 · <a href="../">返回档案首页</a></footer>
</body>
</html>
`;
}

const files = fs.readdirSync(docsDir).filter((f) => f.endsWith('.md'));
const items = [];
const seenTitle = new Map();
for (const f of files) {
  const raw = fs.readFileSync(path.join(docsDir, f), 'utf8').replace(/^\uFEFF/, '');
  const slug = SLUGS.get(f);
  const title = (raw.match(/^#\s+(.+)$/m)?.[1] || f.replace(/\.md$/, '')).replace(/[*`]/g, '').trim();
  items.push({ slug, title, file: f, raw });
}
// 同名标题加来源区分，保证 title 全站唯一
for (const it of items) {
  const key = it.title.trim().toLowerCase();
  if (seenTitle.has(key)) {
    const first = seenTitle.get(key);
    if (!first.disambiguated) {
      first.disambiguated = true;
      first.title = `${first.title} · ${first.slug}`;
    }
    it.disambiguated = true;
    it.title = `${it.title} · ${it.slug}`;
  } else seenTitle.set(key, it);
}
const out = [];
const seenDesc = new Set();
for (const it of items) {
  let desc = excerpt(it.raw, it.title);
  if (seenDesc.has(desc)) desc = excerpt(it.raw, it.title + ' · ' + it.slug);
  if (seenDesc.has(desc)) desc = `${it.title}（${it.slug}） — PCM26 研究文档`;
  seenDesc.add(desc);
  const pageTitle = `${it.title} · PCM26 研究文档`;
  const html = page({ title: pageTitle, description: desc, slug: it.slug, bodyHtml: mdToHtml(it.raw) });
  fs.writeFileSync(path.join(outDir, it.slug + '.html'), html, 'utf8');
  out.push({ slug: it.slug, title: it.title, file: it.file, bytes: Buffer.byteLength(it.raw) });
}

out.sort((a, b) => a.slug.localeCompare(b.slug));
const idxTitle = 'PCM26 研究文档目录 · 伴星不摸鱼';
const idxDesc = '来自 PCM26 汉化仓库 docs/ 的研究文章与指南目录，共 ' + out.length + ' 篇。';
const idxUrl = `${ORIGIN}/pcm26/articles/`;
const indexHtml = `<!doctype html>
<html lang="zh-CN" dir="ltr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="description" content="${escAttr(idxDesc)}">
<title>${esc(idxTitle)}</title>
<link rel="canonical" href="${idxUrl}">
<meta property="og:type" content="website">
<meta property="og:title" content="${escAttr(idxTitle)}">
<meta property="og:description" content="${escAttr(idxDesc)}">
<meta property="og:url" content="${idxUrl}">
<meta property="og:site_name" content="伴星不摸鱼 · 提瓦特旅者档案">
<meta property="og:locale" content="zh_CN">
<meta property="og:image" content="${ORIGIN}/avatar.jpg">
<meta property="og:image:alt" content="伴星不摸鱼的个人头像">
<meta name="twitter:card" content="summary">
<meta name="twitter:title" content="${escAttr(idxTitle)}">
<meta name="twitter:description" content="${escAttr(idxDesc)}">
<meta name="twitter:image" content="${ORIGIN}/avatar.jpg">
<meta name="twitter:image:alt" content="伴星不摸鱼的个人头像">
<link rel="stylesheet" href="articles.css">
</head>
<body>
<header class="bar"><a href="../">← PCM26 研究档案</a></header>
<main class="doc">
<h1>PCM26 研究文档</h1>
<p>来自汉化仓库 <code>docs/</code> 的研究文章与指南，共 ${out.length} 篇。</p>
<ul class="toc">
${out.map((it) => `<li><a href="./${it.slug}.html">${esc(it.title)}</a> <span>${esc(it.file)}</span></li>`).join('\n')}
</ul>
</main>
<footer class="foot">PCM26 Research Archive · 文档目录 · <a href="../">返回档案首页</a></footer>
</body>
</html>
`;
fs.writeFileSync(path.join(outDir, 'index.html'), indexHtml, 'utf8');
console.log('converted', out.length, 'docs ->', outDir);

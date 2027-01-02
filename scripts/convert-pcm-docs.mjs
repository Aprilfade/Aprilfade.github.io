// 把 PCM26 仓库 docs/ 下的研究文档转成 pcm26/articles/ 静态页（一次性生成，可重跑）。
// 用法：node scripts/convert-pcm-docs.mjs [docsDir]
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const docsDir = process.argv[2] || 'D:/Desktop/work/pcm2026-汉化/docs';
const siteDir = path.resolve(import.meta.dirname, '..');
const outDir = path.join(siteDir, 'pcm26', 'articles');
fs.mkdirSync(outDir, { recursive: true });

const esc = (s) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const escAttr = (s) => esc(s).replaceAll('"', '&quot;');

function inline(s) {
  let t = esc(s);
  t = t.replace(/`([^`]+)`/g, (_, c) => `<code>${c}</code>`);
  t = t.replace(/!\[([^\]]*)\]\(([^)\s]+)[^)]*\)/g, (_, alt, src) => `<a href="${escAttr(src)}">[图: ${esc(alt || src)}]</a>`);
  t = t.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, txt, href) => `<a href="${escAttr(href)}">${txt}</a>`);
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
    // 代码块
    if (/^```/.test(l)) {
      const buf = []; i++;
      while (i < lines.length && !/^```/.test(lines[i])) buf.push(lines[i++]);
      i++;
      out.push(`<pre><code>${esc(buf.join('\n'))}</code></pre>`);
      continue;
    }
    // 标题
    let m = /^(#{1,6})\s+(.*)$/.exec(l);
    if (m) {
      const level = m[1].length;
      out.push(`<h${level} id="${escAttr(m[2].trim().toLowerCase().replace(/[^\w\u4e00-\u9fa5]+/g, '-'))}">${inline(m[2])}</h${level}>`);
      i++; continue;
    }
    // 表格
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
    // 分隔线
    if (/^\s*([-*_])\s*\1\s*\1[\s\-*_]*$/.test(l)) { out.push('<hr>'); i++; continue; }
    // 引用块
    if (/^>\s?/.test(l)) {
      const buf = [];
      while (i < lines.length && /^>\s?/.test(lines[i])) buf.push(lines[i++].replace(/^>\s?/, ''));
      out.push('<blockquote><p>' + inline(buf.join(' ')) + '</p></blockquote>');
      continue;
    }
    // 列表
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
    // 空行
    if (!l.trim()) { i++; continue; }
    // 段落
    const buf = [];
    while (i < lines.length && lines[i].trim() && !/^(#|```|>|\s*([-*+]|\d+\.)\s)/.test(lines[i]) && !(lines[i].includes('|') && i + 1 < lines.length && isTableSep(lines[i + 1]))) buf.push(lines[i++]);
    out.push('<p>' + inline(buf.join(' ')) + '</p>');
  }
  return out.join('\n');
}

const PAGE = (title, bodyHtml, canonical) => `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="description" content="${escAttr(title)} — PCM26 研究文档">
<link rel="stylesheet" href="articles.css">
<title>${esc(title)} · PCM26 研究文档</title>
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

const files = fs.readdirSync(docsDir).filter((f) => f.endsWith('.md'));
const items = [];
for (const f of files) {
  const raw = fs.readFileSync(path.join(docsDir, f), 'utf8');
  const slug = f.replace(/\.md$/, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'doc';
  const title = (raw.match(/^#\s+(.+)$/m)?.[1] || f.replace(/\.md$/, '')).replace(/[*`]/g, '').trim();
  fs.writeFileSync(path.join(outDir, slug + '.html'), PAGE(title, mdToHtml(raw)), 'utf8');
  items.push({ slug, title, file: f, bytes: Buffer.byteLength(raw) });
}

items.sort((a, b) => a.slug.localeCompare(b.slug));
const indexHtml = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="stylesheet" href="articles.css">
<title>PCM26 研究文档目录</title>
</head>
<body>
<header class="bar"><a href="../">← PCM26 研究档案</a></header>
<main class="doc">
<h1>PCM26 研究文档</h1>
<p>来自汉化仓库 <code>docs/</code> 的研究文章与指南，共 ${items.length} 篇。</p>
<ul class="toc">
${items.map((it) => `<li><a href="./${it.slug}.html">${esc(it.title)}</a> <span>${esc(it.file)}</span></li>`).join('\n')}
</ul>
</main>
<footer class="foot">PCM26 Research Archive · 文档目录 · <a href="../">返回档案首页</a></footer>
</body>
</html>
`;
fs.writeFileSync(path.join(outDir, 'index.html'), indexHtml, 'utf8');
console.log('converted', items.length, 'docs ->', outDir);

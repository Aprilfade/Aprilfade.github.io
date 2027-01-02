'use strict';

// node scripts/build-notice.cjs [--check] — only repository inputs, no registry requests.
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const pending = '待核';
const categories = ['随站代码', '开发与测试', '字体与图标', '项目与站点', '资料来源'];
const skip = new Set(['node_modules', 'artifacts', 'shots', 'coverage', 'test-results', 'tmp', 'temp', 'dist', 'build']);
const packageName = /^(?:@[\w-][\w.-]*\/)?[\w-][\w.-]*$/;
const exact = v => typeof v === 'string' && /^\d+\.\d+\.\d+(?:[-+][\w.+-]+)?$/.test(v) ? v : '';

function license(value) {
  if (Array.isArray(value)) {
    const ids = new Set(value.map(license));
    return ids.size === 1 ? [...ids][0] : '';
  }
  if (value && typeof value === 'object') return license(value.type);
  if (typeof value !== 'string' || !/^[\w().+ -]+$/.test(value.trim()) ||
      /^(?:unknown|none|null|tbd|not specified|see license|noassertion)\b/i.test(value.trim())) return '';
  return value.trim();
}

function* files(dir, prefix = '') {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const file = prefix + entry.name;
    if (file !== '.github' && (/^[._]|^playwright[_-]|^pcm26-integrity-/.test(entry.name) || skip.has(entry.name))) continue;
    if (entry.isDirectory()) yield* files(path.join(dir, entry.name), file + '/');
    else if (entry.isFile() && file !== 'notice/index.html') yield file;
  }
}

function packages(all, read, local, add) {
  for (const file of all) {
    if (/(^|\/)(vendor|addons)\//.test(file) ||
        !/(^|\/)(?:package(?:-lock)?\.json|npm-shrinkwrap\.json|pnpm-lock\.yaml|yarn\.lock)$/.test(file)) continue;
    const prefix = file.slice(0, file.lastIndexOf('/') + 1);
    const manifest = prefix + 'package.json';
    const pkg = all.has(manifest) ? JSON.parse(read(manifest)) : {};
    const direct = { ...pkg.devDependencies, ...pkg.peerDependencies, ...pkg.optionalDependencies, ...pkg.dependencies };
    const runtime = { ...pkg.optionalDependencies, ...pkg.dependencies };
    const declared = new Set();
    function record(name, data, location = 'node_modules/' + name) {
      if (!packageName.test(name) || data.link) return;
      const directDep = Object.hasOwn(direct, name) && location === 'node_modules/' + name;
      if (directDep) declared.add(name);
      const source = [file];
      if (directDep) source.push(manifest);
      const dev = directDep ? !Object.hasOwn(runtime, name) : data.dev;
      let version = exact(data.version);
      const id = license(data.license ?? data.licenses);
      const metadata = prefix + location + '/package.json';
      const installed = local(metadata);
      if (installed?.name === name && (!version || version === installed.version)) {
        version ||= exact(installed.version);
        const localId = license(installed.license ?? installed.licenses);
        if (localId) add(dev ? 1 : 0, name, [metadata], version, localId);
        source.push(metadata);
      }
      add(dev ? 1 : 0, name, source, version, id);
    }
    if (file === manifest) {
      if (['npm-shrinkwrap.json', 'package-lock.json', 'pnpm-lock.yaml', 'yarn.lock'].some(n => all.has(prefix + n))) continue;
    } else if (file.endsWith('.json')) {
      const lock = JSON.parse(read(file));
      if (lock.packages) {
        for (const [loc, data] of Object.entries(lock.packages)) {
          const name = loc.match(/(?:^|\/)node_modules\/((?:@[^/]+\/)?[^/]+)$/)?.[1];
          if (name) record(name, data, loc);
        }
      } else {
        function legacy(deps, base) {
          for (const [name, data] of Object.entries(deps || {})) {
            const loc = base + 'node_modules/' + name;
            record(name, data, loc);
            legacy(data.dependencies, loc + '/');
          }
        }
        legacy(lock.dependencies, '');
      }
    } else {
      // Read only package keys and exact versions. Never publish resolution URLs.
      let name, inPackages = false;
      for (const line of read(file).split('\n')) {
        if (file.endsWith('yarn.lock')) {
          if (/^\S/.test(line)) name = line.match(/^["']?((?:@[\w.-]+\/)?[\w.-]+)@/)?.[1];
          const v = line.match(/^\s+version:?\s+["']?([\w.+-]+)/)?.[1];
          if (name && exact(v)) record(name, { version: v });
        } else {
          if (/^\S/.test(line)) inPackages = /^packages:/.test(line);
          const match = line.match(/^  ['"]?\/?((?:@[\w.-]+\/)?[\w.-]+)[@/](\d+\.\d+\.\d+(?:-[\w.-]+)?)/);
          if (inPackages && match) record(match[1], { version: match[2] });
        }
      }
    }
    for (const [name, spec] of Object.entries(direct)) {
      if (!declared.has(name) && !/^(workspace|file|link):/.test(spec)) record(name, { version: spec });
    }
  }
  for (const file of all) {
    if (!/^\.github\/workflows\/[^/]+\.ya?ml$/.test(file)) continue;
    for (const [, args] of read(file).matchAll(/^\s*(?:-\s*)?(?:run:\s*)?npm (?:install|i)\s+(.+)$/gm)) {
      for (const spec of args.split(/\s+/)) {
        if (spec.startsWith('#')) break;
        const match = spec.match(/^((?:@[\w.-]+\/)?[\w.-]+)@([\w.+-]+)$/);
        if (!match || !exact(match[2])) continue;
        const [, name, version] = match;
        const metadata = 'node_modules/' + name + '/package.json';
        const pkg = local(metadata);
        const same = pkg?.name === name && pkg.version === version;
        add(1, name, same ? [file, metadata] : [file], version, same ? license(pkg.license) : '');
      }
    }
  }
}

function vendor(all, read, add) {
  const groups = new Map();
  for (const file of all) {
    const match = file.match(/^((?:.*\/)?(?:vendor|works\/addons)\/)([^/]+)(\/.*)?$/);
    if (!match) continue;
    const [, base, part, sub] = match;
    const group = base.endsWith('addons/') || !sub ? base : base + part + '/';
    if (!groups.has(group)) groups.set(group, []);
    groups.get(group).push(file);
  }
  for (const [dir, paths] of groups) {
    const meta = dir + 'package.json';
    const pkg = all.has(meta) ? JSON.parse(read(meta)) : {};
    const notice = paths.find(f => /^licen[sc]e(?:\.(?:md|txt))?$/i.test(f.slice(dir.length)));
    const body = notice ? read(notice) : '';
    const direct = dir.endsWith('vendor/');
    const entries = direct ? paths.filter(f => /\.(?:m?js|css|woff2?|ttf|otf)$/i.test(f)) : [dir.slice(0, -1)];
    for (const entry of entries) {
      const slug = path.posix.basename(entry).replace(/(?:\.min)?\.(?:m?js|css|woff2?|ttf|otf)$/i, '');
      const parts = slug.match(/^(.*?)[-@.]v?(\d+\.\d+\.\d+(?:-[\w.-]+)?)$/);
      const name = pkg.name || parts?.[1] || slug;
      const scripts = (direct ? [entry] : paths).filter(p => /\.(?:m?js|css)$/.test(p));
      const headers = scripts.map(f => read(f).slice(0, 360)).join('\n');
      const ids = new Set([license(pkg.license)]);
      for (const [, tag] of (body + '\n' + headers).matchAll(/SPDX-License-Identifier:[ \t]*([^\r\n*]+)/g)) {
        ids.add(license(tag));
      }
      if (/^\s*(?:The )?MIT License\s*$/i.test(body.split('\n')[0])) ids.add('MIT');
      const sources = [all.has(meta) ? meta : direct ? entry : dir];
      if (notice) sources.push(notice);
      const revision = headers.match(/Three\.js (r\d+),/i)?.[1];
      const title = revision ? 'Three.js 扩展' : name === 'three' ? 'Three.js' : name;
      const credit = body.match(/^Copyright © [\d-]+ three\.js authors/im)?.[0] || '';
      const modules = revision ? scripts.map(f => path.posix.basename(f, '.js')).join('、') : '';
      for (const id of ids) {
        add(/\.(?:woff2?|ttf|otf)$/i.test(entry) ? 2 : 0, title, sources,
          exact(pkg.version) || revision || parts?.[2], id, [credit, modules].filter(Boolean).join(' · '));
      }
    }
  }
}

// Keep project names and public hosts, never whole outbound URLs or account links.
function references(all, read, add) {
  const home = new URL('https://aprilfade.github.io/');
  const iconFiles = new Set();
  function external(raw) {
    let url;
    try { url = new URL(raw.replaceAll('&amp;', '&'), home); } catch { return; }
    if (!/^https?:$/.test(url.protocol) || url.username || url.password || url.hostname === home.hostname ||
        /^(?:localhost|127\.|0\.0\.0\.0|\[)/.test(url.hostname)) return;
    return url;
  }
  function project(raw, file, footer = false) {
    const url = external(raw);
    if (!url) return;
    const host = url.hostname;
    if (/^(?:github\.com|gitlab\.com|codeberg\.org)$/.test(host)) {
      const [, owner, repo] = url.pathname.split('/');
      if (!repo || !/^[\w.-]+$/.test(repo) || owner.toLowerCase() === home.hostname.split('.')[0]) return;
      add(3, repo.replace(/\.git$/, ''), [file], '', '', host);
    } else if (footer || host.startsWith('docs.')) add(3, host, [file]);
  }
  function asset(raw, file) {
    const url = external(raw);
    if (!url) return;
    const families = url.searchParams.getAll('family');
    if (/^fonts\./.test(url.hostname) && families.length) {
      for (const family of families.flatMap(s => s.split('|'))) {
        const name = family.split(':')[0].trim();
        if (/^[\p{L}\d ._-]{1,80}$/u.test(name)) add(2, name, [file], '', '', url.hostname);
      }
    } else {
      const pkg = url.pathname.match(/^\/(?:npm\/|ajax\/libs\/)?((?:@[\w.-]+\/)?[\w.-]+)(?:@|\/)(\d+\.\d+\.\d+)\b/);
      const kind = /icon|fonts?\.|font-?awesome|\.(?:woff2?|ttf|otf|svg)$/i.test(url.hostname + url.pathname) ? 2 : 3;
      add(kind, pkg?.[1] || url.hostname, [file], pkg?.[2], '', pkg ? url.hostname : '');
    }
  }
  for (const file of all) {
    if (/^(?:scripts|tests|docs|\.github)\//.test(file) || /(^|\/)(vendor|addons)\//.test(file)) continue;
    if (/\.(?:woff2?|ttf|otf)$/i.test(file)) add(2, path.posix.basename(file), [file]);
    if (!/\.(?:html?|css|m?js)$/i.test(file)) continue;
    const text = read(file).replace(/<!--[\s\S]*?-->|\/\*[\s\S]*?\*\//g, '');
    for (const [, raw] of text.matchAll(/(?:\burl\(\s*|@import\s+|\.href\s*=\s*)["']?((?:https?:)?\/\/[^\s"'<>）)]+)/gi)) asset(raw, file);
    if (file === 'assets/site.js') {
      for (const [, name, raw] of text.matchAll(/\bname:\s*"([^"]+)"[^\n]*?\burl:\s*"([^"]+)"/g)) {
        const url = external(raw);
        if (url && ['obsproject.com', 'www.deepseek.com', 'docs.github.com'].includes(url.hostname)) add(3, name, [file], '', '', url.hostname);
        else project(raw, file);
      }
    }
    if (file.startsWith('teyvat/') && text.includes('https://baike.mihoyo.com/ys/obc/')) {
      add(4, '观测枢', [file], '', '', 'baike.mihoyo.com');
    }
    if (!/\.html?$/i.test(file)) continue;
    const html = text.replace(/<(script|style|template)\b[^>]*>[\s\S]*?<\/\1>/gi, tag => tag.slice(0, tag.indexOf('>') + 1));
    for (const [tag] of html.matchAll(/<(?:script|link|use)\b[^>]*>/gi)) {
      const raw = tag.match(/\s(?:href|src|xlink:href)\s*=\s*["']?([^\s"'<>]+)/i)?.[1];
      if (!raw || /^<link/i.test(tag) && !/\b(?:stylesheet|icon|preload)\b/i.test(tag)) continue;
      if (/^<link/i.test(tag) && /\bicon\b/i.test(tag) && !/^(?:\w+:|\/\/)/.test(raw)) {
        const filePath = path.posix.resolve('/', path.posix.dirname(file), raw.split(/[?#]/)[0]).slice(1);
        if (all.has(filePath)) iconFiles.add(filePath);
      } else asset(raw, file);
    }
    for (const [, href] of html.matchAll(/<a\b[^>]*\shref\s*=\s*["']?([^\s"'<>]+)/gi)) project(href, file);
    for (const [, footer] of html.matchAll(/<footer\b[^>]*>([\s\S]*?)<\/footer>/gi)) {
      for (const [, href] of footer.matchAll(/<a\b[^>]*\shref\s*=\s*["']?([^\s"'<>]+)/gi)) project(href, file, true);
      const text = footer.replace(/<[^>]*>/g, ' ');
      const fork = text.match(/\/(biliLive-tools)\s*·\s*([\w.-]+)/i);
      if (fork && license(fork[2])) add(3, fork[1], [file], '', '', '页脚为分支标注 ' + fork[2] + '，上游许可待核');
      for (const label of ['观测枢', '《主线全览》']) {
        if (text.includes(label)) add(4, label, [file]);
      }
      if (text.includes('游戏文本版权归米哈游所有')) add(4, '游戏文本', [file], '', '', '页脚注明版权归米哈游所有');
    }
  }
  if (iconFiles.size) add(2, '本地站点图标', [...iconFiles], '', '', '未找到图标库署名，来源待核');
}

function scan(directory = root) {
  const all = new Set([...files(directory)].sort());
  const read = file => fs.readFileSync(path.join(directory, file), 'utf8').replace(/^\uFEFF/, '');
  // Resolve only package metadata under this checkout. Skip links and parent directories.
  function local(relative) {
    let dir = directory;
    for (const part of relative.split('/')) {
      if (!/^@?[\w-][\w.-]*$/.test(part)) return;
      dir = path.join(dir, part);
      const info = fs.lstatSync(dir, { throwIfNoEntry: false });
      if (!info || info.isSymbolicLink()) return;
    }
    return JSON.parse(read(relative));
  }
  const rows = new Map();
  function add(kind, name, sources, version = '', id = '', note = '') {
    const key = [kind, name.toLowerCase(), version].join('\n');
    if (!rows.has(key)) rows.set(key, { kind: categories[kind], name, version: version || pending, ids: new Set(), sources: new Set(), notes: new Set() });
    const row = rows.get(key);
    if (id) row.ids.add(id);
    if (note) row.notes.add(note);
    for (const source of sources) row.sources.add(source);
  }
  packages(all, read, local, add);
  vendor(all, read, add);
  references(all, read, add);
  return [...rows.keys()].sort().map(key => {
    const { kind, name, version, ids, sources, notes } = rows.get(key);
    if (ids.size > 1) notes.add('许可声明不一致');
    return { kind, name, version, license: ids.size === 1 ? [...ids][0] : pending,
      sources: [...sources].sort(), note: [...notes].join(' · ') };
  });
}

const escape = s => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const title = '第三方致谢与许可';
const description = '感谢为本站提供代码、工具、字体和资料的项目与作者。可按名称、用途或许可证筛选，并查看每项的本地出处。';
const policy = '版本和许可来自仓库中的包元数据、锁文件、安装命令及随附声明。缺少依据时标为“待核”。外部项目和资料仅列作引用，具体使用条件请查阅原文。';

function evidence(source, md) {
  const href = '../' + source.split('/').map(encodeURIComponent).join('/');
  const code = '<code>' + escape(source).replaceAll('|', '&#124;') + '</code>';
  if (!/\/licen[sc]e(\.(?:txt|md))?$/i.test(source)) return code;
  return md ? '[' + code + '](' + href + ')' : '<a href="' + href + '">' + code + '</a>';
}

function markdown(rows) {
  const clean = s => escape(s).replaceAll('|', '&#124;').replace(/[\r\n]+/g, ' ');
  return ['# ' + title, '', description, '', policy, '',
    '[打开筛选页](../notice/index.html) · 运行 `node scripts/build-notice.cjs` 更新两份清单。', '',
    '| 名称 | 用途 | 版本 | 许可证 | 仓库出处与说明 |', '| --- | --- | --- | --- | --- |',
    ...rows.map(row => {
      const sources = row.sources.map(s => evidence(s, true));
      if (row.note) sources.unshift(clean(row.note));
      return '| ' + [clean(row.name), row.kind, clean(row.version), clean(row.license), sources.join('<br>')].join(' | ') + ' |';
    }), ''].join('\n');
}

function page(rows) {
  const options = key => [...new Set(rows.map(row => row[key]))].map(v => '<option>' + escape(v) + '</option>').join('');
  const list = rows.map(row => `      <li data-kind="${row.kind}" data-license="${escape(row.license)}">
        <div><h2>${escape(row.name)}</h2><span>${row.kind}</span></div>
        <p>版本 <strong>${escape(row.version)}</strong></p>
        <p>许可 <strong>${escape(row.license)}</strong></p>
        <details>
          <summary>查看出处</summary>
          ${row.note ? '<p>' + escape(row.note) + '</p>\n          ' : ''}${row.sources.map(s => evidence(s, false)).join(' ')}
        </details>
      </li>`).join('\n');
  return `<!doctype html>
<html lang="zh-CN" dir="ltr">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${title} · 伴星不摸鱼</title>
  <meta name="description" content="${description}">
  <link rel="canonical" href="https://aprilfade.github.io/notice/">
  <meta property="og:type" content="website">
  <meta property="og:title" content="${title} · 伴星不摸鱼">
  <meta property="og:description" content="${description}">
  <meta property="og:url" content="https://aprilfade.github.io/notice/">
  <meta property="og:site_name" content="伴星不摸鱼 · 提瓦特旅者档案">
  <meta property="og:locale" content="zh_CN">
  <meta property="og:image" content="https://aprilfade.github.io/avatar.jpg">
  <meta property="og:image:alt" content="伴星不摸鱼的个人头像">
  <meta name="twitter:card" content="summary">
  <meta name="twitter:title" content="${title} · 伴星不摸鱼">
  <meta name="twitter:description" content="${description}">
  <meta name="twitter:image" content="https://aprilfade.github.io/avatar.jpg">
  <meta name="twitter:image:alt" content="伴星不摸鱼的个人头像">
  <link rel="icon" href="../favicon.png" type="image/png">
  <link rel="stylesheet" href="../assets/site.css">
  <link rel="stylesheet" href="../colophon/colophon.css">
  <link rel="stylesheet" href="./notice.css">
  <script src="./notice.js" defer></script>
  <link rel="stylesheet" href="../assets/command-palette.css"><script src="../assets/command-palette.js" defer></script>
  <link rel="stylesheet" href="../assets/print.css" media="print">
</head>
<body id="notice-top">
  <!-- 由 node scripts/build-notice.cjs 生成 -->
  <a class="skip" href="#content">跳到正文</a>
  <header>
    <a class="brand" href="../"><span aria-hidden="true">✦</span> 伴星不摸鱼</a>
    <nav aria-label="站点导航">
      <a href="../colophon/">这座站怎么搭的</a>
      <a href="../sitemap.html">全站导览</a>
      <a href="../search.html">站内搜索</a>
    </nav>
  </header>
  <main id="content">
    <div class="cover">
      <div>
        <span lang="en">Credits &amp; licenses</span>
        <h1>${title}</h1>
        <p>${description}</p>
      </div>
      <a href="../site/NOTICE.md" download>下载清单 ↓ <code>NOTICE.md</code></a>
    </div>
    <form id="filters" name="notice" role="search" aria-label="筛选致谢清单" hidden>
      <label>关键词<input name="q" type="search" placeholder="名称、版本或出处"></label>
      <label>用途<select name="kind"><option value="">全部用途</option>${options('kind')}</select></label>
      <label>许可证<select name="license"><option value="">全部许可</option>${options('license')}</select></label>
      <button type="reset">清空筛选</button>
    </form>
    <p id="status" role="status" aria-atomic="true">共 ${rows.length} 项</p>
    <ul id="credits">
${list}
    </ul>
    <p class="policy">${policy}</p>
  </main>
  <footer>
    <a href="../colophon/">返回建站说明</a>
    <a href="#notice-top">回到页首 ↑</a>
  </footer>
</body>
</html>
`;
}

function build(directory = root) {
  const entries = scan(directory);
  return { 'site/NOTICE.md': markdown(entries), 'notice/index.html': page(entries) };
}

function main(args) {
  if (args.length && (args.length > 1 || args[0] !== '--check')) throw new Error('用法：node scripts/build-notice.cjs [--check]');
  for (const [file, expected] of Object.entries(build())) {
    const target = path.join(root, file);
    if (fs.existsSync(target) && fs.readFileSync(target, 'utf8').replace(/\r\n/g, '\n') === expected) {
      console.log(file + ' 与生成结果一致。');
      continue;
    }
    if (args.length) throw new Error(file + ' 缺失或过期，请运行 node scripts/build-notice.cjs');
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, expected);
    console.log('已生成 ' + file);
  }
}

if (require.main === module) {
  try { main(process.argv.slice(2)); }
  catch (error) { console.error('build-notice: ' + error.message); process.exitCode = 1; }
}
module.exports = { scan, build };

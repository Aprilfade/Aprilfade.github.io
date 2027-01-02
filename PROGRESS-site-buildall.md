# 站点维护入口

工作区原先就有修改和未跟踪文件，包括现有的生成脚本和页面。本轮只新增入口、测试、维护说明和这份记录。更新志只有 `changelog/check.cjs`，条目由人维护，入口会先核对它们的来源。导览要排在 XML 和搜索索引前面，因为它可能改变参与扫描的页面。

## 动手前

以下命令都从仓库根目录运行，使用本机 Node.js。

```text
> node --version
v22.23.4
> node -e "const fs=require('node:fs');for (const f of ['scripts/build-site.cjs','tests/build-site.cjs','docs/MAINTENANCE.md','PROGRESS-site-buildall.md']) console.log(f,fs.existsSync(f)?'exists':'absent')"
scripts/build-site.cjs absent
tests/build-site.cjs absent
docs/MAINTENANCE.md absent
PROGRESS-site-buildall.md absent
> node changelog/check.cjs
PASS: 18 entries (5 dated), 6 versions, source notes, homepage entry and 52 local references.
> node scripts/build-site-guide.cjs --check
全站导览 8 个板块，44 个页面，404 含 10 个子站。
两页与磁盘一致。
> node -e "const fs=require('node:fs');const xml=require('./scripts/build-sitemap.cjs').build();const entries=require('./scripts/build-search-index.cjs').build();for(const [file,want,n] of [['sitemap.xml',xml,xml.match(/<url>/g).length],['search-index.json',JSON.stringify(entries)+'\n',entries.length]]){const got=fs.readFileSync(file,'utf8');console.log(file,'count',n,'exact',got===want,'LF',got.replaceAll('\r\n','\n')===want,'without dates',got.replaceAll('\r\n','\n').replace(/<lastmod>[^<]+/g,'')===want.replace(/<lastmod>[^<]+/g,''))}"
sitemap.xml count 44 exact true LF true without dates true
search-index.json count 281 exact true LF true without dates true
```

现有 XML 连同日期、JSON 连同末尾换行都和生成结果完全一致。为核对本轮是否碰过原文件，同时记录文件名、内容和修改时间的合并摘要。

```text
> node -e "const fs=require('node:fs'),hash=require('node:crypto').createHash('sha256');const files=['README.md','index.html','changelog/index.html','sitemap.html','404.html','sitemap.xml','search-index.json','changelog/check.cjs','scripts/build-sitemap.cjs','scripts/build-site-guide.cjs','scripts/build-search-index.cjs'];for(const f of files)hash.update(f).update(fs.readFileSync(f)).update(String(fs.statSync(f,{bigint:true}).mtimeNs));console.log(files.length,'files (bytes + mtime)',hash.digest('hex'))"
11 files (bytes + mtime) 8f5468a606f259b007ad401c3a788fb526b92eed1f8fc51a0c4ccaf31a6034f3
```

## 接入和复验

新增 `scripts/build-site.cjs`，执行前检查脚本路径，参数拼错也会在写入前退出。导览沿用原有的 `--check`，XML 和 JSON 用生成器导出的 `build()` 在内存里比对。新增的 `tests/build-site.cjs` 检查文件内容和修改时间，并且只在测试目录的临时副本中故意缺一个脚本。更新步骤放进了 `docs/MAINTENANCE.md`，README 保持原样。

首次运行在网关断开前已输出到 XML 一致，后半段结果无法取回。续跑时工作区有并行改动，新增了 `/colophon/` 和 RSS 生成器，首页、更新志和导览脚本等也发生了变化。原合并摘要不能再用于证明工作区不变。下面两次复验都正确返回了 1，分别截住未同步的导览和站点地图。本轮没有在真实站点执行写入命令。

```text
> node scripts/build-site.cjs --check
> node changelog/check.cjs
PASS: 18 entries (5 dated), 6 versions, source notes, homepage entry and 54 local references.
> node scripts/build-site-guide.cjs --check
全站导览 9 个板块，45 个页面，404 含 11 个子站。
需要重新生成 sitemap.html、404.html
build-site: scripts/build-site-guide.cjs 执行失败 (1)
> node scripts/build-site.cjs --check
> node changelog/check.cjs
PASS: 18 entries (5 dated), 6 versions, source notes, homepage entry and 54 local references.
> node scripts/build-site-guide.cjs --check
全站导览 8 个板块，45 个页面，404 含 11 个子站。
两页与磁盘一致。
build-site: sitemap.xml 已过期，请运行 node scripts/build-site.cjs
```

并行工作后来同步了导览、地图和搜索索引。本轮把新出现的 `scripts/build-feeds.cjs` 也接到最后一步。这个脚本在加载时直接写两份 RSS，未导出生成函数。只读模式用 Node 内置的 `vm` 给这一份脚本传入单独的文件接口，读源文件，写入操作只做字符串比对。其他脚本的文件接口不受影响。如果 RSS 脚本将来改用新的文件接口，这里也需要跟进。没有 RSS 脚本也没有订阅文件的原始站点仍能走前四步。

接入中复跑 `node scripts/build-site.cjs --check` 一度返回 `build-site: fs.existsSync is not a function`。当时 RSS 脚本新增了可选日期来源检查，在只读接口补上 `existsSync` 后通过。

## 最终验证

下面四条命令均退出 0。两条语法检查无输出。最小测试从 tests 目录调用入口，快照覆盖更新志页面、导览、404、XML 地图、搜索索引和两份 RSS。

```text
> node --check scripts/build-site.cjs
> node --check tests/build-site.cjs
> node scripts/build-site.cjs --check
> node changelog/check.cjs
PASS: 18 entries (5 dated), 6 versions, source notes, homepage entry and 54 local references.
> node scripts/build-site-guide.cjs --check
全站导览 8 个板块，45 个页面，404 含 11 个子站。
两页与磁盘一致。
sitemap.xml 与生成结果一致。
search-index.json 与生成结果一致。
changelog/feed.xml 与生成结果一致。
releases/feed.xml 与生成结果一致。
站点校验通过。
> node tests/build-site.cjs
PASS: --check stopped before running any step. build-site: 缺少脚本 scripts/build-search-index.cjs
PASS: build stopped before running any step. build-site: 缺少脚本 scripts/build-search-index.cjs
PASS: --check left 7 files and their timestamps unchanged.
```

### 只在样例里写入

这段 PowerShell 命令在 tests 下新建临时站点，使用真实生成脚本，更新志自检转到原站只读执行。先生成再校验，逐一损坏副本里的六个生成物，再验证缺脚本、旧版站点、缺输出以及参数拼错的行为。运行后删除本次临时目录。退出码为 0。

```powershell
@'
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const parent = path.resolve('tests'), dir = fs.mkdtempSync(path.join(parent, '.site-flow-'));
const file = name => path.join(dir, name);
const write = (name, text) => { fs.mkdirSync(path.dirname(file(name)), {recursive:true}); fs.writeFileSync(file(name), text); };
const run = (...args) => require('node:child_process').spawnSync(process.execPath, ['scripts/build-site.cjs', ...args], {cwd:dir, encoding:'utf8'});
try {
  for (const name of ['site','site-guide','sitemap','search-index','feeds']) {
    const src = 'scripts/build-' + name + '.cjs';
    write(src, fs.readFileSync(src));
  }
  write('changelog/check.cjs', "require('../../../changelog/check.cjs')");
  for (const name of ['changelog', 'releases', 'pcm26/phases']) write(name + '/index.html', fs.readFileSync(name + '/index.html'));
  write('index.html', '<title>Home</title><h1>Home</h1>');
  for (const name of ['sitemap.html','404.html']) write(name, '<title>Links</title><!-- site-guide:start -->\n<!-- site-guide:end -->');
  const build = run();
  assert.equal(build.status, 0, build.stderr);
  console.log(build.stdout.trim());
  const check = run('--check');
  assert.equal(check.status, 0, check.stderr);
  console.log('PASS: build then --check');
  for (const name of ['sitemap.html','404.html','sitemap.xml','search-index.json','changelog/feed.xml','releases/feed.xml']) {
    const original = fs.readFileSync(file(name));
    write(name, original.toString().replace(/href="|<url>|^\[|<rss /, 'stale'));
    const before = fs.readFileSync(file(name)), stat = fs.statSync(file(name), {bigint:true});
    assert.notDeepEqual(before, original);
    const bad = run('--check');
    assert.equal(bad.status, 1);
    assert.ok(bad.stderr.includes(name), bad.stderr);
    assert.deepEqual(fs.readFileSync(file(name)), before);
    assert.equal(fs.statSync(file(name), {bigint:true}).mtimeNs, stat.mtimeNs);
    console.log('PASS: stale ' + name + ' rejected, unchanged');
    write(name, original);
  }
  fs.unlinkSync(file('scripts/build-feeds.cjs'));
  const missing = run('--check');
  assert.equal(missing.status, 1);
  assert.ok(missing.stderr.includes('scripts/build-feeds.cjs'));
  console.log('PASS: missing RSS generator detected');
  for (const name of ['changelog/feed.xml','releases/feed.xml']) fs.unlinkSync(file(name));
  assert.equal(run('--check').status, 0);
  console.log('PASS: site without RSS');
  fs.unlinkSync(file('search-index.json'));
  for (const opt of ['--check','--chek']) {
    const bad = run(opt);
    assert.equal(bad.status, 1);
    assert.ok(bad.stderr.includes(opt === '--check' ? 'search-index.json' : '--check'));
    assert.equal(fs.existsSync(file('search-index.json')), false);
    console.log('PASS: ' + opt + ' failed without creating missing output');
  }
} finally {
  assert.equal(path.dirname(dir), parent);
  fs.rmSync(dir, {recursive:true, force:true});
}
'@ | node
```

```text
> node changelog/check.cjs
PASS: 18 entries (5 dated), 6 versions, source notes, homepage entry and 54 local references.
> node scripts/build-site-guide.cjs
全站导览 2 个板块，4 个页面，404 含 2 个子站。
已更新 sitemap.html、404.html
> node scripts/build-sitemap.cjs
sitemap.xml: 5 URLs, scan started 2027-01-02T04:58:38.097Z
> node scripts/build-search-index.cjs
站内搜索：43 条，16613 B，主页 / changelog / pcm26 / releases
> node scripts/build-feeds.cjs
changelog/feed.xml: 18 items
releases/feed.xml: 5 items
站点生成完成。
PASS: build then --check
PASS: stale sitemap.html rejected, unchanged
PASS: stale 404.html rejected, unchanged
PASS: stale sitemap.xml rejected, unchanged
PASS: stale search-index.json rejected, unchanged
PASS: stale changelog/feed.xml rejected, unchanged
PASS: stale releases/feed.xml rejected, unchanged
PASS: missing RSS generator detected
PASS: site without RSS
PASS: --check failed without creating missing output
PASS: --chek failed without creating missing output
```

最后检查文档中的入口路径、工作区文件状态和测试目录。以下命令退出 0。

```text
> git status --short -- scripts/build-site.cjs tests/build-site.cjs docs/MAINTENANCE.md PROGRESS-site-buildall.md README.md
?? PROGRESS-site-buildall.md
?? docs/MAINTENANCE.md
?? scripts/build-site.cjs
?? tests/build-site.cjs
> node -e "const fs=require('node:fs'),assert=require('node:assert/strict');const doc=fs.readFileSync('docs/MAINTENANCE.md','utf8');for(const name of ['changelog/check.cjs','scripts/build-site-guide.cjs','scripts/build-sitemap.cjs','scripts/build-search-index.cjs','scripts/build-feeds.cjs','scripts/build-site.cjs','tests/build-site.cjs'])assert.ok(doc.includes(name)&&fs.statSync(name).isFile(),name);assert.ok(doc.includes('node scripts/build-site.cjs --check'));console.log('PASS: 7 documented script paths and --check');assert.ok(!fs.readdirSync('tests').some(n=>/^\.(site-flow|build-site)-/.test(n)));console.log('PASS: no fixture directories left')"
PASS: 7 documented script paths and --check
PASS: no fixture directories left
```

本轮只新增上面四个文件。没有提交或推送，没有安装依赖。真实站点只跑了只读模式，完整写入使用临时样例，未做浏览器或实机验证。

TASK_DONE

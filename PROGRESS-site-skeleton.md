# 主页站的 404 和地图

最后生成于 **2027-01-01 21:36:09.992 UTC**，从 36 条增至 **43 条**。原来的地址全部保留，新增 /bililive/、/exesystem/、/releases/、/teyvat/timeline3d.html、/pcm26/search/、/search.html、/works/。这是当时磁盘的快照，后续加页可再跑 `node scripts/build-sitemap.cjs`。

全站链接、两个新页面、本地浏览器和 XML 校验通过。另一路的 /works/ 和 /#archive 与磁盘搜索索引不一致，站内搜索完整性检查仍报过期。下方有去掉本轮改动后的对照结果。

开工时已经有未提交的首页和 XML 改动。以工作区的 36 条为准，保留已有路由。robots.txt 已指向正确的 HTTPS 地址。首页只在页脚加一个导览入口，不动导航和共享样式。

## 改之前

在仓库根目录用 PowerShell 和 Node v22.23.4 执行。磁盘清点是原始 HTML 数量，含需要传入 id 的单幕模板。首次清点时还没有 works/index.html。

```powershell
@'
const fs = require('node:fs');
const xml = fs.readFileSync('sitemap.xml','utf8');
const loc = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => new URL(m[1]).pathname);
const old = new Set(loc);
const pages = fs.readdirSync('.',{recursive:true}).filter(f => /\.html?$/i.test(f) && !/(^|[\\/])([._]|artifacts|scripts|tests|node_modules|shots)/.test(f)).map(f => '/' + f.replaceAll('\\','/').replace(/(^|\/)index\.html$/,'$1')).sort();
const home = fs.readFileSync('index.html','utf8');
console.log('HTML',pages.length,'loc',loc.length,'unique',old.size,'lastmod',(xml.match(/<lastmod>/g)||[]).length);
console.log('on disk only:',pages.filter(p=>!old.has(p)).join(' ')||'-');
console.log('XML only:',loc.filter(p=>!pages.includes(p)).join(' ')||'-');
console.log('404',pages.includes('/404.html'),'guide',pages.includes('/sitemap.html'),'home link',home.includes('href="./sitemap.html"'),'works',pages.includes('/works/'));
'@ | node
node tests/link-integrity.cjs
node tests/pcm26-project-integrity.cjs
node tests/ai-workflow-integrity.cjs
node tests/qqbot-integrity.cjs
node -e "const {build}=require('./scripts/build-search-index.cjs');const a=build(),b=require('./search-index.json');console.log('search index',a.length,b.length,'equal',JSON.stringify(a)===JSON.stringify(b))"
```

```
HTML 43 loc 36 unique 36 lastmod 26
on disk only: /bililive/ /exesystem/ /pcm26/search/ /releases/ /search.html /teyvat/act.html /teyvat/timeline3d.html
XML only: -
404 false guide false home link false works false
Site link and asset integrity passed: 43 HTML pages, 11 CSS files, 558 local references and 192 fragment references checked.
PCM26 project pages passed: routes, IDs, handover rows, verification limits and static markup.
PASS AI workflow: both entries, canonical, sitemap, references and 4 notes.
PASS QQBot and homepage: 68 local references, JSON-LD, 3 scripts, 3 screenshots.
search index 258 258 equal true
```

首次用 PowerShell 默认管道送入工作流最后一段脚本，报了两项。

```powershell
$gate = Get-Content -Encoding UTF8 .github/workflows/site-quality.yml | Select-Object -Skip 61 | ForEach-Object { $_ -replace '^          ','' } | Select-Object -SkipLast 1
$gate | node
```

```
1. Release workflow must require a manual workflow_dispatch trigger
2. JSON-LD Person metadata is missing or inconsistent with the site identity
```

本地检出的工作流是 CRLF，原检查按 LF 匹配。默认管道还会转码脚本内的中文。改由 Node 直接以 UTF-8 提取同一段检查，仅读取时把 CRLF 转为 Linux CI 的 LF，不改工作流文件。下方同时跑了搜索回归。

```powershell
@'
const fs = require('node:fs');
const read = fs.readFileSync;
// Emulate the LF checkout used on the Linux runner, without changing files.
fs.readFileSync = (name, enc) => enc === 'utf8' ? read(name, enc).replace(/\r\n/g,'\n') : read(name, enc);
const workflow = fs.readFileSync('.github/workflows/site-quality.yml','utf8');
const gate = workflow.split("node <<'NODE'\n")[1].split('\n          NODE')[0];
new Function('require',gate.replace(/^          /gm,''))(require);
'@ | node
$OutputEncoding = [System.Text.UTF8Encoding]::new($false)
node tests/site-search-integrity.cjs
```

```
Static quality gate passed: inline JS, CSS structure, IDs, fragments, ARIA, image metadata, external-link safety and SEO metadata.
站内搜索校验通过，258 条，254 个地址，含新子站增量测试。
```

## 做了哪些改动

- 404.html 复用站内搜索页的样式、浅深色和搜索框。样式表、图标、导航和表单都从域名根目录寻址。可回首页、查关键词、打开导览或直接进四个板块。
- sitemap.html 是纯静态导览。首页在页脚插入一行 `<a href="./sitemap.html">全站导览</a>`。写入时读回去掉该行，和当时原文逐字比较，输出 `index.html +1 line, all other bytes unchanged`。
- 404 和导览均用 `noindex,follow`，不把错误页和导航链接的重复内容放进站内搜索和 XML。提瓦特单幕模板依赖查询参数 id，裸地址会显示编号不存在，因此只收录可直接打开的章节总表等页面。两个搜索入口可以独立使用，均收录。
- 以后在仓库根目录运行 `node scripts/build-sitemap.cjs` 即可。脚本只用 Node 内置模块，以脚本自身位置定位仓库。递归扫描公开的 .html / .htm，跳过隐藏目录、构建和测试产物、符号链接、404 和标明不索引的页面。目录首页折叠为尾斜杠，路径逐段编码，再按路径排序。沿用原有频率和权重规则。lastmod 统一用各 HTML 文件的 UTC 修改日期，重新检出或复制文件可能改变它，单独更新数据文件不会改变它。

## 从预检到第一次生成

```powershell
node --check scripts/build-sitemap.cjs
@'
const fs=require('node:fs'), assert=require('node:assert/strict');
const {build}=require('./scripts/build-sitemap.cjs');
const routes=xml=>new Map([...xml.matchAll(/<url><loc>([^<]+)<\/loc>(.*?)<\/url>/g)]
  .map(([,url,meta])=>[new URL(url).pathname,meta.replace(/<lastmod>[^<]+<\/lastmod>/,'')]));
const before=routes(fs.readFileSync('sitemap.xml','utf8')), next=routes(build());
for(const [url,meta] of before){
  assert(next.has(url),url);
  if(meta) assert.equal(next.get(url),meta);
}
console.log('retained',before.size,'routes and existing frequencies/priorities');
console.log('new', [...next.keys()].filter(k=>!before.has(k)).join(' '));
'@ | node
```

```
retained 36 routes and existing frequencies/priorities
new /bililive/ /exesystem/ /pcm26/search/ /releases/ /search.html /teyvat/timeline3d.html
```

预检和实际写入之间，另一路建好了 works/index.html，脚本自动多收了一条 /works/，静态导览也补上了“微缩图鉴”。下面的时间来自执行机，均为 UTC。最后再跑了一次开头的磁盘清点。

```powershell
node scripts/build-sitemap.cjs
$first = [IO.File]::ReadAllText((Resolve-Path sitemap.xml))
node scripts/build-sitemap.cjs
if ($first -cne [IO.File]::ReadAllText((Resolve-Path sitemap.xml))) { throw 'Sitemap changed' }
'Identical output on second run'
[xml]$map = Get-Content sitemap.xml -Raw -Encoding utf8
"XML parsed, entries = $($map.urlset.url.Count)"
git diff --check -- index.html sitemap.xml
```

```
sitemap.xml: 43 URLs, scan started 2027-01-01T21:32:22.916Z
sitemap.xml: 43 URLs, scan started 2027-01-01T21:32:24.007Z
Identical output on second run
XML parsed, entries = 43
warning: in the working copy of 'sitemap.xml', LF will be replaced by CRLF the next time Git touches it
HTML 46 loc 43 unique 43 lastmod 43
on disk only: /404.html /sitemap.html /teyvat/act.html
XML only: -
404 true guide true home link true works true
```

git diff --check 退出码为 0，只有换行符提示。并行建站期间第一次跑 `node tests/link-integrity.cjs` 时，作品页引用的两个文件还没落盘。

```
Site link and asset integrity failed (2 issue(s)):
1. works/index.html: missing local target (href): ./works.css
2. works/index.html: missing local target (src): ./gallery.js
```

## 额外检查

用内存中的新子站测试增删页面、乱序目录、中文、空格、&、忽略目录和 noindex。第一次发现无引号的 `content=noindex` 会漏判，已修正脚本并用同一输入重跑。没有写测试文件。

<details>
<summary>展开生成器测试命令</summary>

```powershell
@'
const fs=require('node:fs'), path=require('node:path'), assert=require('node:assert/strict');
const {build}=require('./scripts/build-sitemap.cjs');
const files={
  'index.html':'<title>Home</title>',
  'future/index.html':'<title>New</title>',
  'future/a & b/\u5c71.html':'<h1>Map</h1>',
  '.draft/index.html':'', '_data/a.html':'', 'tests/a.html':'', 'artifacts/a.html':'',
  '404.html':'', 'future/x.txt':'', 'future/data.json':'{}',
  'future/no.html':"<meta content='noindex, follow' name='robots'>",
  'future/skip.html':'<meta name=robots content=noindex>',
  'future/act.html':'<body data-page="act">'
};
// In-memory file tree only. No fixture written to the checkout.
const rel=p=>path.relative('.',p).split(path.sep).join('/');
fs.readdirSync=dir=>{
  const prefix=rel(dir) ? rel(dir)+'/' : '';
  return [...new Set(Object.keys(files).filter(f=>f.startsWith(prefix))
    .map(f=>f.slice(prefix.length).split('/')[0]))].reverse().map(name=>({
    name,isFile:()=>Object.hasOwn(files,prefix+name),isDirectory:()=>!Object.hasOwn(files,prefix+name)
  }));
};
fs.readFileSync=file=>files[rel(file)];
fs.statSync=()=>({mtime:new Date('2026-01-01T00:00:00Z')});
const routes=()=>[...build('.').matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>new URL(m[1]).pathname);
const expected=['/','/future/','/future/a%20%26%20b/%E5%B1%B1.html'];
console.log('fixture',routes().join(' '));
assert.deepEqual(routes(),expected);
delete files['future/index.html'];
assert.deepEqual(routes(),[expected[0],expected[2]]);
console.log('PASS discovery, ordering, escaping, exclusions and deletion');
'@ | node 2>&1 | Select-String 'fixture |AssertionError|^PASS ' | ForEach-Object { $_.Line }
```

</details>

修正前的输出

```
fixture / /future/ /future/a%20%26%20b/%E5%B1%B1.html /future/skip.html
  throw new AssertionError(obj);
AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
```

修正后 `node --check scripts/build-sitemap.cjs` 无输出，测试结果如下。

```
fixture / /future/ /future/a%20%26%20b/%E5%B1%B1.html
PASS discovery, ordering, escaping, exclusions and deletion
```

中途用下列命令检查搜索差异，并在内存中去掉新增的两个页面和首页那行入口，重建一份对照。两份生成结果逐条相同。此时与磁盘索引有差异的是并行新增的 /works/ 和首页 /#archive 区块，没改 search-index.json。

<details>
<summary>展开搜索对照和差异命令</summary>

```powershell
@'
const fs=require('node:fs'), path=require('node:path'), assert=require('node:assert/strict');
const {build}=require('./scripts/build-search-index.cjs');
const live=build(), list=fs.readdirSync, read=fs.readFileSync;
// For the control build only, hide the two new pages and omit the new footer link in memory.
fs.readdirSync=(dir,...args)=>{
  const names=list(dir,...args);
  return path.resolve(dir)===process.cwd() ? names.filter(n=>!['404.html','sitemap.html'].includes(n)) : names;
};
fs.readFileSync=(file,enc)=>{
  const data=read(file,enc);
  if(path.resolve(file)!==path.resolve('index.html')) return data;
  const control=data.replace(/^ *<a href="\.\/sitemap\.html">.*<\/a>\r?\n/m,'');
  assert(control!==data);
  return control;
};
assert.deepEqual(build(),live);
console.log('PASS same',live.length,'search entries with and without the two pages and footer link');
'@ | node
@'
const {build}=require('./scripts/build-search-index.cjs');
const actual=build(), saved=require('./search-index.json');
const diff=(a,b)=>a.filter(x=>!b.some(y=>JSON.stringify(x)===JSON.stringify(y)));
console.log('new or changed routes', [...new Set(diff(actual,saved).map(x=>x.url))].join(' ')||'-');
console.log('missing or changed routes', [...new Set(diff(saved,actual).map(x=>x.url))].join(' ')||'-');
console.log('404 / guide entries',actual.filter(x=>/^\/(404|sitemap)\.html/.test(x.url)).length);
'@ | node
```

</details>

```
PASS same 259 search entries with and without the two pages and footer link
new or changed routes /#archive /works/
missing or changed routes /#archive
404 / guide entries 0
```

## 浏览器里实际走了一遍

本机 Chrome，Playwright 拦截请求后用仓库内的文件应答，缺失路径返回 HTTP 404 和 404.html。测试 320 像素深色、1280 像素浅色，首页点击导览，核对全部一级板块。再分别从 /lost 和 /more/levels/missing/ 检查样式、根路径、横向溢出、回首页入口和搜索结果。没有访问线上站点，GitHub Pages 的真实部署响应未验证。

<details>
<summary>展开改前和改后运行的同一段浏览器命令</summary>

```powershell
@'
const fs = require('node:fs'), assert = require('node:assert/strict');
const {chromium} = require('playwright');
(async () => {
  const browser = await chromium.launch({channel:'chrome',args:['--disable-background-networking']});
  try {
    const origin = 'https://site.test';
    const page = await browser.newPage({reducedMotion:'reduce'});
    page.setDefaultTimeout(6000);
    const errors = [];
    page.on('pageerror', e => errors.push(e.name));
    await page.route('**/*', r => {
      const u = new URL(r.request().url());
      if (u.origin !== origin) return r.abort();
      const file = u.pathname.slice(1) + (u.pathname.endsWith('/') ? 'index.html' : '');
      if (fs.existsSync(file) && fs.statSync(file).isFile()) return r.fulfill({path:file});
      return r.fulfill({status:404,contentType:'text/html',body:fs.existsSync('404.html') ?
        fs.readFileSync('404.html') : '<h1>404</h1>'});
    });
    const fits = () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
    for (const width of [320,1280]) {
      await page.setViewportSize({width,height:820});
      await page.emulateMedia({colorScheme:width===320?'dark':'light'});
      await page.goto(origin + '/');
      const entry = page.locator('footer a[href="./sitemap.html"]');
      console.log(width,'home guide links',await entry.count(),'home fits',await fits());
      if (!(await entry.count())) continue;
      await entry.click();
      assert.equal(page.url(),origin+'/sitemap.html');
      assert(await fits());
      assert.equal(await page.locator('script').count(),0);
      const sections = fs.readdirSync('.',{withFileTypes:true}).filter(e =>
        e.isDirectory() && !/^[._]/.test(e.name) && fs.existsSync(e.name+'/index.html'));
      for (const s of sections) assert(await page.locator('a[href="/'+s.name+'/"]').count(),s.name);
      for (const missing of ['/lost','/more/levels/missing/']) {
        const res = await page.goto(origin + missing);
        assert.equal(res.status(),404);
        assert(await fits());
        assert(await page.evaluate(() => document.styleSheets[0]?.cssRules.length > 0));
        assert(await page.locator('a[href="/"]').first().isVisible());
        assert(await page.evaluate(() => [...document.querySelectorAll('[href],[src],[action]')]
          .every(a=>/^\/(?!\/)/.test(a.getAttribute('href')||a.getAttribute('src')||a.getAttribute('action')))));
      }
      await page.getByRole('searchbox').fill('HireStaff');
      await page.getByRole('searchbox').press('Enter');
      await page.locator('#results a').first().waitFor();
      assert.equal(new URL(page.url()).searchParams.get('q'),'HireStaff');
      console.log(width,'guide sections',sections.length,'404 shallow/deep + CSS + search OK');
    }
    assert.deepEqual(errors,[]);
    console.log('page errors',errors.length);
  } finally { await browser.close(); }
})().catch(e=>{console.error(e.message);process.exitCode=1});
'@ | node
```

</details>

改前还没有导览和错误页，只检查了首页。

```
320 home guide links 0 home fits true
1280 home guide links 0 home fits true
page errors 0
```

改后

```
320 home guide links 1 home fits true
320 guide sections 9 404 shallow/deep + CSS + search OK
1280 home guide links 1 home fits true
1280 guide sections 9 404 shallow/deep + CSS + search OK
page errors 0
```

## 收尾复跑

依次重跑上面的双次生成及 XML 解析、磁盘清点、下面的独立校验、开头四个站点回归和索引比较、LF 环境的质量检查，最后运行下方的搜索回归和上面的搜索差异命令。此时作品页的 CSS 和脚本已就位，全站链接通过。搜索断言失败单列在输出里，未改搜索文件。没有提交或推送。

<details>
<summary>展开 XML、页面目标和 robots 校验</summary>

```powershell
@'
const fs = require('node:fs'), assert = require('node:assert/strict');
const xml = fs.readFileSync('sitemap.xml','utf8');
const {build} = require('./scripts/build-sitemap.cjs');
assert.equal(xml,build());
const urls = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]);
assert.deepEqual(urls,[...new Set(urls)].sort());
const routes = urls.map(u => new URL(u).pathname);
for(const url of urls){
  const u = new URL(url);
  assert.equal(u.origin,'https://aprilfade.github.io');
  assert(!u.search && !u.hash && !u.pathname.endsWith('/index.html'));
  const file=decodeURIComponent(u.pathname.slice(1))+(u.pathname.endsWith('/')?'index.html':'');
  const date=fs.statSync(file).mtime.toISOString().slice(0,10);
  assert(xml.includes('<loc>'+url+'</loc><lastmod>'+date+'</lastmod>'));
}
const pages = fs.readdirSync('.',{recursive:true}).filter(f => /\.html?$/i.test(f) &&
  !/(^|[\\/])([._]|artifacts|scripts|tests|node_modules|shots)/.test(f))
  .map(f=>'/' + f.replaceAll('\\','/').replace(/(^|\/)index\.html$/,'$1'));
const omitted = ['/404.html','/sitemap.html','/teyvat/act.html'];
assert.deepEqual(routes,pages.filter(p => !omitted.includes(p)).sort());
for(const name of ['404.html','sitemap.html']){
  const doc=fs.readFileSync(name,'utf8');
  assert(doc.includes('content="noindex,follow"'));
  for (const [,value] of doc.matchAll(/(?:href|action|src)="([^"]+)"/g)) {
    assert(/^\/(?!\/)/.test(value));
    assert(fs.statSync(value.slice(1)+(value.endsWith('/')?'index.html':'')).isFile());
  }
}
assert(fs.readFileSync('robots.txt','utf8').includes('Sitemap: https://aprilfade.github.io/sitemap.xml'));
console.log('PASS',urls.length,'sorted unique canonical URLs, disk coverage, dates, robots and both pages');
'@ | node
```

</details>

```powershell
node tests/site-search-integrity.cjs 2>&1 | Select-String 'AssertionError|站内搜索校验通过' | ForEach-Object { $_.Line }
```

```
sitemap.xml: 43 URLs, scan started 2027-01-01T21:36:08.867Z
sitemap.xml: 43 URLs, scan started 2027-01-01T21:36:09.992Z
Identical output on second run
XML parsed, entries = 43
warning: in the working copy of 'sitemap.xml', LF will be replaced by CRLF the next time Git touches it
HTML 46 loc 43 unique 43 lastmod 43
on disk only: /404.html /sitemap.html /teyvat/act.html
XML only: -
404 true guide true home link true works true
PASS 43 sorted unique canonical URLs, disk coverage, dates, robots and both pages
Site link and asset integrity passed: 46 HTML pages, 12 CSS files, 604 local references and 201 fragment references checked.
PCM26 project pages passed: routes, IDs, handover rows, verification limits and static markup.
PASS AI workflow: both entries, canonical, sitemap, references and 4 notes.
PASS QQBot and homepage: 70 local references, JSON-LD, 3 scripts, 3 screenshots.
search index 259 258 equal false
Static quality gate passed: inline JS, CSS structure, IDs, fragments, ARIA, image metadata, external-link safety and SEO metadata.
AssertionError [ERR_ASSERTION]: 索引过期，请运行 node scripts/build-search-index.cjs
new or changed routes /#archive /works/
missing or changed routes /#archive
404 / guide entries 0
```

TASK_DONE

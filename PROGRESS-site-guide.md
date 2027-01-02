# 全站导览

改前在工作区读到了 10 个子站。导览漏了更新志，404 还缺录播工具、鱼鱼猫场控、在线考试、QQBot 和微缩图鉴。两个 HTML 文件原本都未跟踪。保留现有首页、子站、回归脚本和 XML 的工作区状态，不提交。

下面的盘点通过 `require` 调用扫描函数，在内存里取路由。只数实际链接，表头里的首页、搜索也算。没有执行写入 XML 的入口。

```powershell
$OutputEncoding = [System.Text.UTF8Encoding]::new($false)
@'
const {build} = require('./scripts/build-sitemap.cjs');
const read = file => require('node:fs').readFileSync(file, 'utf8');
const urls = [...build().matchAll(/<loc>([^<]+)/g)].map(m => new URL(m[1]).pathname);
const sites = urls.filter(url => /^\/[^/]+\/$/.test(url));
for (const file of ['sitemap.html','404.html']) {
  const page = read(file);
  const links = new Set([...page.matchAll(/<a\b[^>]* href="(\/[^"]*)"/g)].map(m => m[1]));
  const missing = sites.filter(s => !links.has(s));
  console.log(file, 'sites=' + (sites.length - missing.length) + '/' + sites.length,
    'pages=' + urls.filter(s => links.has(s)).length + '/' + urls.length, 'missing=' + (missing.join(' ') || '-'));
}
'@ | node
```

```text
sitemap.html sites=9/10 pages=16/44 missing=/changelog/
404.html sites=4/10 pages=5/44 missing=/bililive/ /changelog/ /ds-proxy/ /exesystem/ /qqbot/ /works/
> node tests/link-integrity.cjs
Site link and asset integrity passed: 47 HTML pages, 13 CSS files, 681 local references and 229 fragment references checked.
> node tests/site-search-integrity.cjs
站内搜索校验通过，281 条，277 个地址，含新子站增量测试。
```

已启动本地浏览器回归，使用机器已有的 Playwright 1.56.1 和 Chromium 141.0.7390.37。截图仍在内存生成，跳过向 artifacts 保存 PNG，避免覆盖原有文件。

## 两页现在怎样用

导览有 8 区，合计 44 个页面。提瓦特纪行、PCM26 项目各 4 项，直播与社群、作品与工具各 3 项，PCM26 专题索引 8 项、研究记录 10 项、研究进度 9 项，站点服务 3 项。每个页面只在内容区列一次。无脚本时可以浏览全部条目并按锚点跳转。启用后能按板块、标题、路径过滤，多词用空格分开，地址栏保留 q 参数。方向键选择，回车打开，Esc 清空。没有结果时可以带着关键词去站内搜索。

`scripts/build-site-guide.cjs` 调用 `scripts/build-sitemap.cjs` 导出的 build，从本次扫描结果和 HTML 标题生成两页。排除 404、导览自身、禁止索引的页面和需要剧情参数的阅读页。未分类的新子站自动进入“更多板块”。404 从同一批页面取顶层目录首页。生成脚本只替换两页 site-guide 注释之间的内容，保留 head 元数据和其他改动。未改 XML 生成器和子站。

刚加完生成标记时先用 --check 验证能报过期，再连跑两次生成。语法检查均无输出。

```text
> node --check scripts/build-site-guide.cjs
> node --check assets/site-guide.js
> node scripts/build-site-guide.cjs --check
全站导览 8 个板块，44 个页面，404 含 10 个子站。
需要重新生成 sitemap.html、404.html
before generation exit=1
> node scripts/build-site-guide.cjs
全站导览 8 个板块，44 个页面，404 含 10 个子站。
已更新 sitemap.html、404.html
> node scripts/build-site-guide.cjs
全站导览 8 个板块，44 个页面，404 含 10 个子站。
两页与磁盘一致。
> node scripts/build-site-guide.cjs --check
全站导览 8 个板块，44 个页面，404 含 10 个子站。
两页与磁盘一致。
> node tests/link-integrity.cjs
Site link and asset integrity passed: 47 HTML pages, 14 CSS files, 720 local references and 245 fragment references checked.
> node tests/site-search-integrity.cjs
站内搜索校验通过，281 条，277 个地址，含新子站增量测试。
> 重跑上面的盘点命令
sitemap.html sites=10/10 pages=44/44 missing=-
404.html sites=10/10 pages=11/44 missing=-
```

## 本地浏览器

单独启动 Python 服务跨命令访问时遇到 `page.goto: net::ERR_CONNECTION_TIMED_OUT`，因此改用同一 Node 进程启动回环服务。以下为 PowerShell 启动方法。浏览器临时目录设在工作区，保留原有断言，拦下写到 artifacts 的 PNG。默认浏览器路径启动提示 `browserType.launch: Executable doesn't exist`，改用现有的配套缓存，未安装依赖。

```powershell
$env:PLAYWRIGHT_BROWSERS_PATH = Join-Path $HOME 'AppData/Local/ms-playwright'
$env:TMP = $env:TEMP = (Get-Location).Path
$env:TEYVAT3D_SHOTS = '0'
$OutputEncoding = [System.Text.UTF8Encoding]::new($false)
$wrapper = @'
const fs = require('node:fs');
const path = require('node:path');
const types = {html:'text/html; charset=utf-8',js:'text/javascript',css:'text/css',json:'application/json',svg:'image/svg+xml',webp:'image/webp',jpg:'image/jpeg',png:'image/png',woff2:'font/woff2',wasm:'application/wasm',xml:'application/xml',avif:'image/avif'};
const server = require('node:http').createServer((req,res)=>{
  const route=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);
  const file=path.resolve('.'+route+(route.endsWith('/')?'index.html':''));
  if(!file.startsWith(process.cwd()+path.sep) || !fs.statSync(file,{throwIfNoEntry:false})?.isFile()){
    res.writeHead(404);return res.end();
  }
  const data=fs.readFileSync(file);
  res.writeHead(200,{'Content-Type':types[path.extname(file).slice(1)]||'application/octet-stream','Content-Length':data.length});
  res.end(data);
});
const write = fs.promises.writeFile;
fs.promises.writeFile = async function(file,...args){
  if(typeof file === 'string' && path.dirname(path.resolve(file))===path.resolve('artifacts') && file.endsWith('.png'))return;
  return write.call(this,file,...args);
};
server.listen(0,'127.0.0.1',()=>{
  server.unref();
  process.env.SITE_BASE_URL='http://127.0.0.1:'+server.address().port+'/';
  require('./'+process.argv[1]);
});
'@
$files = @((Select-String -Path .github/workflows/browser-smoke.yml -Pattern 'run: node (tests/[\w-]+\.cjs)' | ForEach-Object { $_.Matches[0].Groups[1].Value })) + @('changelog/browser.cjs','releases/browser.cjs','works/browser.cjs')
$failed = @()
foreach ($file in $files) {
  Write-Output ('> node -e $wrapper ' + $file)
  node -e $wrapper $file 2>&1 | ForEach-Object { "$_" }
  if ($LASTEXITCODE -ne 0) { $failed += $file }
}
Write-Output "browser runs=$($files.Count) failed=$($failed.Count) $failed"
if ($failed.Count) { exit 1 }
```

改前用同样方法单跑搜索与主回归，原输出如下。

```text
> node -e $wrapper tests/site-search-browser.cjs
全站搜索交互通过，覆盖手机、桌面、子站面板、11 个范围、键盘、直达链接、空结果、延迟加载和失败重试。
> node -e $wrapper tests/browser-smoke.cjs
PASS: desktop layout and interactions
PASS: desktop-compact layout and interactions
PASS: desktop-medium layout and interactions
PASS: tablet layout and interactions
PASS: mobile layout and interactions
PASS: compact-mobile layout and interactions
PASS: PCM26 archive, unified cross-index search, evidence filters, empty state, topic pages and navigation
PASS: evidence links and asynchronous task deep link
PASS: desktop hero and project grid audited at 1280, 1366, 1920, 2560 and 3840px; viewport baselines captured
PASS: animated intro can be bypassed immediately by keyboard
PASS: ultra visual mode scales particles, persists explicit choice, and remains keyboard reversible
PASS: forced-colors mode preserves high-contrast keyboard focus
browser runs=2 failed=0
```

502 中断后重新运行 --check，生成区与磁盘一致。工作区已多出无障碍和页面矩阵回归，续跑时一并纳入。中断前没收到完整结果的浏览器批次不计为通过。

## 导览专项

用内存样本模拟新增、移除子站，核对未分类入口、路径编码、字符转义和排除规则，不写入样本文件。另从根目录直接统计子站入口，对照 404 导航。

<details>
<summary>盘点和增减子站的复跑命令</summary>

```powershell
$OutputEncoding = [System.Text.UTF8Encoding]::new($false)
@'
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const {build,render} = require('./scripts/build-site-guide.cjs');
const groups = build();
const pages = groups.flatMap(g=>g.pages.map(p=>p.href));
assert.equal(pages.length,44);
assert.equal(new Set(pages).size,44);
assert.ok(groups.every(g=>g.intro && g.title && g.pages.length));
const roots=fs.readdirSync('.',{withFileTypes:true}).filter(d=>d.isDirectory() && !d.name.startsWith('.') && fs.existsSync(path.join(d.name,'index.html'))).map(d=>'/'+d.name+'/').sort();
const errorPage = fs.readFileSync('404.html','utf8').match(/<nav\b[^>]*>([\s\S]*?)<\/nav>/)[1];
assert.deepEqual([...errorPage.matchAll(/href="([^"]+)"/g)].map(m=>m[1]).sort(),roots);
assert.deepEqual(render(build()),render(groups));
console.log('PASS 44 unique links, 8 sections, 404 matches all '+roots.length+' top-level index.html files, repeatable render');
const sample=path.resolve('.virtual-guide');
const files = {'index.html':'<title>首页</title>', '404.html':'', 'sitemap.html':'', 'tmp/test.html':'', 'private.html':'<meta name="robots" content="noindex">', 'story.html':'<body data-page="act">', 'new/index.html':'<script><h1>隐藏</h1></script><h1>云 &amp; 风</h1>', 'new/地图 A.html':'<title>雨 &lt;雪&gt;</title>'};
fs.readdirSync=dir=>{
  const rel = path.relative(sample,dir).split(path.sep).join('/');
  const prefix=rel?rel+'/':'';
  const names=Object.keys(files).filter(f=>f.startsWith(prefix)).map(f=>f.slice(prefix.length).split('/')[0]);
  return [...new Set(names)].map(name=>({name,isFile:()=>Object.hasOwn(files,prefix+name),isDirectory:()=>!Object.hasOwn(files,prefix+name)}));
};
fs.readFileSync=f=>files[path.relative(sample,f).split(path.sep).join('/')];
fs.statSync=()=>({mtime:new Date(0)});
const added=render(build(sample));
assert.deepEqual(added['404.html'].map(s=>s.trim()),['<a href="/new/">云 &amp; 风</a>']);
assert.ok(added['sitemap.html'].join('').includes(encodeURIComponent('地图 A')+'.html">雨 &lt;雪&gt;'));
assert.equal(added['sitemap.html'].filter(s=>s.includes('<li>')).length,3);
delete files['new/index.html'];
assert.equal(render(build(sample))['404.html'].length,0);
console.log('PASS in-memory add/remove subsite, encoded URL, HTML entities, exclusions and title fallback');
'@ | node
```

</details>

```text
PASS 44 unique links, 8 sections, 404 matches all 10 top-level index.html files, repeatable render
PASS in-memory add/remove subsite, encoded URL, HTML entities, exclusions and title fallback
```

专项用前面的 $wrapper 启动同进程服务。十种宽度都检查内容和横向溢出，320 和 1440 还验证了筛选、跳转、回退。关闭 JavaScript 后再查原始链接和 404。这里只验证了本机 Chromium 模拟的视口，没跑真机或线上站。

<details>
<summary>浏览器专项的内联命令</summary>

```powershell
$test = @'
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
async function test(){
  const base=process.env.SITE_BASE_URL, url=base+'sitemap.html';
  const routes=[...require('./scripts/build-sitemap.cjs').build().matchAll(/<loc>([^<]+)/g)].map(m=>new URL(m[1]).pathname);
  const sites=routes.filter(s=>/^\/[^/]+\/$/.test(s)), errors=[];
  const browser=await chromium.launch();
  async function check(p,n){
    const state=await p.evaluate(()=>{
      const overflow=[...document.querySelectorAll('h2, a, .query, section, nav, main')].filter(e=>e.offsetWidth && (e.scrollWidth>e.clientWidth+1||e.getBoundingClientRect().right>innerWidth+1||e.getBoundingClientRect().left<0));
      const visible=[...document.querySelectorAll('section:not([hidden])')];
      const valid=visible.every(s=>{
        const a=document.querySelector('nav a[href="#'+s.id+'"]');
        const size=s.querySelectorAll('li:not([hidden]) a').length;
        return size&&s.querySelector('p').textContent&&!a.hidden&&size===+a.querySelector('span').textContent&&size===parseInt(s.querySelector('small').textContent);
      });
      return {bad:overflow.map(e=>e.id||e.tagName),width:document.documentElement.scrollWidth<=innerWidth,valid,count:visible.length};
    });
    assert.deepEqual(state.bad,[]);
    assert.ok(state.width&&state.valid);
    if(n!=null){
      assert.equal(await p.locator('nav a:visible').count(),state.count);
      assert.equal(await p.locator('section li a:visible').count(),n);
      assert.ok((await p.locator('#status').innerText()).startsWith(state.count+' 个板块 · '+n+' '));
    }
  }
  try{
    for(const width of [320,390,620,760,768,900,901,1024,1440,1920]){
      const p=await browser.newPage({viewport:{width,height:820},colorScheme:width===320||width===901?'dark':'light'});
      p.setDefaultTimeout(6000);
      p.on('pageerror',e=>errors.push(e.message));
      await p.route(u=>u.origin!==new URL(base).origin,r=>r.abort());
      await p.goto(url);
      await check(p,44);
      assert.deepEqual((await p.locator('li a').evaluateAll(ns=>ns.map(n=>n.pathname))).sort(),routes);
      const q=p.getByRole('searchbox');
      if([320,1440].includes(width)){
        await p.locator('nav a[href="#records"]').click();
        assert.equal(new URL(p.url()).hash,'#records');
        assert.ok(await p.locator('#records').evaluate(e=>e.getBoundingClientRect().top<innerHeight));
        assert.equal(await p.locator('nav [aria-current]').getAttribute('href'),'#records');
        await p.locator('#records .back').click();
        assert.equal(new URL(p.url()).hash,'#top');
        await p.keyboard.press('/');
        assert.ok(await q.evaluate(e=>e===document.activeElement));
        await q.fill('ＰｃＭ２６　字段');
        await check(p,2);
        await q.press('ArrowDown');
        assert.equal(await p.locator('a:focus').getAttribute('href'),'/pcm26/cross-references/');
        await p.keyboard.press('ArrowDown');
        assert.equal(await p.locator('a:focus').getAttribute('href'),'/pcm26/fields/');
        await p.keyboard.press('ArrowUp');
        await p.keyboard.press('Escape');
        await check(p,44);
        await q.fill('直播与社群');
        await check(p,3);
        await q.fill('phase-157');
        await check(p,1);
        await p.reload();
        assert.equal(await q.inputValue(),'phase-157');
        await check(p,1);
        await q.fill('<img src=x>[.*');
        await check(p,0);
        assert.ok(await p.locator('#empty').isVisible());
        assert.ok(await p.locator('#submit').isDisabled());
        assert.equal(await p.locator('main img').count(),0);
        assert.equal(new URL(await p.locator('#empty a').getAttribute('href'),base).searchParams.get('q'),'<img src=x>[.*');
        await p.locator('#clear').click();
        assert.ok(!new URL(p.url()).searchParams.has('q'));
        await check(p,44);
        await q.fill('汉化');
        await q.press('Enter');
        await p.waitForURL(base+'pcm26/phases/');
        await p.goBack();
        await check(p,1);
        assert.equal(await q.inputValue(),'汉化');
        await q.fill('ChAngelog');
        await p.locator('#submit').click();
        await p.waitForURL(base+'changelog/');
        console.log('PASS '+width+' jumps, filter, counts, arrows, reset, empty, Enter, back and open');
      }
      await p.goto(base+'404.html');
      await check(p);
      assert.deepEqual((await p.locator('nav a').evaluateAll(ns=>ns.map(n=>n.pathname))).sort(),sites);
      if(width===320){
        await q.fill('QQBot');
        await q.press('Enter');
        await p.waitForURL(base+'search.html?q=QQBot');
        await p.locator('#results a').first().waitFor();
      }
      await p.close();
    }
    console.log('PASS layout 320/390/620/760/768/900/901/1024/1440/1920, light and dark, 404 links and search');
    const p=await browser.newPage({javaScriptEnabled:false,viewport:{width:320,height:720}});
    await p.goto(url);
    assert.ok(await p.locator('form').isHidden());
    await check(p,44);
    await p.locator('nav a[href="#topics"]').click();
    assert.equal(new URL(p.url()).hash,'#topics');
    await p.locator('a[href="/pcm26/fields/"]').click();
    await p.waitForURL(base+'pcm26/fields/');
    await p.goto(base+'404.html');
    assert.equal(await p.locator('nav a:visible').count(),10);
    for(const route of routes) assert.equal((await p.request.get(new URL(route,base).href)).status(),200);
    assert.deepEqual(errors,[]);
    console.log('PASS JS off: all links, anchors, destination, 404. HTTP 200 for '+routes.length+' pages. No page errors.');
  } finally {await browser.close();}
}
'@
$wrapper.Replace("require('./'+process.argv[1]);","test().catch(e=>{console.error(e);process.exitCode=1;});") + "`n" + $test | node
```

</details>

```text
PASS 320 jumps, filter, counts, arrows, reset, empty, Enter, back and open
PASS 1440 jumps, filter, counts, arrows, reset, empty, Enter, back and open
PASS layout 320/390/620/760/768/900/901/1024/1440/1920, light and dark, 404 links and search
PASS JS off: all links, anchors, destination, 404. HTTP 200 for 44 pages. No page errors.
```

## 本地加载检查

沿用现有性能脚本，每个配置测 3 次。首次运行只取两页，改后也跑了工作流的默认路由。以下保留请求数、字节和加载时间中位数。期间工作区还有元数据及其他文件变化，耗时受同机并行工作影响。

```powershell
$env:PERF_RUNS = '3'
node -e $wrapper scripts/measure-site-perf.cjs /sitemap.html /404.html | ForEach-Object { $_ | ConvertFrom-Json | Select-Object route,width,runs,requests,bytes,dcl,load | ConvertTo-Json -Compress }
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
node -e $wrapper scripts/measure-site-perf.cjs | ForEach-Object { $_ | ConvertFrom-Json | Select-Object route,width,dpr,runs,requests,bytes,dcl,load | ConvertTo-Json -Compress }
exit $LASTEXITCODE
```

改前两页输出如下。

```text
{"route":"/sitemap.html","width":1440,"runs":3,"requests":2,"bytes":8787,"dcl":30,"load":61}
{"route":"/404.html","width":1440,"runs":3,"requests":2,"bytes":8256,"dcl":21,"load":158}
```

改后输出如下。

```text
{"route":"/sitemap.html","width":1440,"runs":3,"requests":4,"bytes":25632,"dcl":75,"load":75}
{"route":"/404.html","width":1440,"runs":3,"requests":2,"bytes":9893,"dcl":12,"load":15}
{"route":"/","width":1440,"dpr":1,"runs":3,"requests":6,"bytes":333853,"dcl":32,"load":153}
{"route":"/","width":390,"dpr":2,"runs":3,"requests":6,"bytes":333853,"dcl":25,"load":37}
{"route":"/","width":390,"dpr":3,"runs":3,"requests":6,"bytes":396961,"dcl":27,"load":32}
{"route":"/","width":1440,"dpr":2,"runs":3,"requests":6,"bytes":396961,"dcl":25,"load":31}
{"route":"/pcm26/","width":1440,"dpr":1,"runs":3,"requests":6,"bytes":67033,"dcl":116,"load":117}
{"route":"/pcm26/search/","width":1440,"dpr":1,"runs":3,"requests":6,"bytes":46701,"dcl":43,"load":44}
{"route":"/pcm26/workbench/","width":1440,"dpr":1,"runs":3,"requests":3,"bytes":47024,"dcl":15,"load":65}
{"route":"/pcm26/review/","width":1440,"dpr":1,"runs":3,"requests":5,"bytes":49398,"dcl":15,"load":51}
{"route":"/pcm26/traceability/","width":1440,"dpr":1,"runs":3,"requests":7,"bytes":56710,"dcl":18,"load":54}
{"route":"/pcm26/records/phase-40-pak-index/","width":1440,"dpr":1,"runs":3,"requests":5,"bytes":35180,"dcl":84,"load":84}
```

## 全站回归结果

上面工作流提取出的 22 个浏览器脚本均通过。页面矩阵过了 168 个组合，含导览的 6 种宽度和两套配色。额外运行了更新志、发布与下载和作品页的 3 个专项。前两个通过，作品页在 Chromium 141 两次未通过按 R 复位后的画面逐像素比对。脚本在这里直接访问首页和作品子站，没进入导览或 404。通过脚本已有的 WORKS_BROWSER 选项切换到本机 Chrome 后，原断言全部通过。未改动该子站或测试，Chromium 的差异原因未确认。

<details>
<summary>25 个脚本的命令和输出，略去本机路径行</summary>

```text
> node -e $wrapper tests/browser-smoke.cjs
PASS: desktop layout and interactions
PASS: desktop-compact layout and interactions
PASS: desktop-medium layout and interactions
PASS: tablet layout and interactions
PASS: mobile layout and interactions
PASS: compact-mobile layout and interactions
PASS: PCM26 archive, unified cross-index search, evidence filters, empty state, topic pages and navigation
PASS: evidence links and asynchronous task deep link
PASS: desktop hero and project grid audited at 1280, 1366, 1920, 2560 and 3840px; viewport baselines captured
PASS: animated intro can be bypassed immediately by keyboard
PASS: ultra visual mode scales particles, persists explicit choice, and remains keyboard reversible
PASS: forced-colors mode preserves high-contrast keyboard focus
> node -e $wrapper tests/a11y-browser.cjs
Keyboard a11y: 47 pages, 356 forward stops, 14 skip links, 0 failed pages
> node -e $wrapper tests/layout-rhythm-browser.cjs
PASS: homepage section order and desktop vertical rhythm at 1024, 1280, 1440 and 1920px
> node -e $wrapper tests/navigation-scale-browser.cjs
PASS: desktop navigation scale and frame fit at 1600, 1920, 2560 and 3840px
> node -e $wrapper tests/night-mode-contrast-browser.cjs
PASS: night-mode project category labels meet WCAG AA contrast on the dark archive surface
> node -e $wrapper tests/home-images-browser.cjs
Homepage image selection, preload reuse and shared badge passed at six screen settings.
> node -e $wrapper tests/site-search-browser.cjs
全站搜索交互通过，覆盖手机、桌面、子站面板、11 个范围、键盘、直达链接、空结果、延迟加载和失败重试。
> node -e $wrapper tests/qqbot-browser.cjs
PASS QQBot: both homepage entries, navigation, image decoding, gallery, keyboard and no-JS fallback.
> node -e $wrapper tests/ds-proxy-browser.cjs
PASS ds-proxy: navigation, layout, local demo, keyboard, return link and script-free content.
> node -e $wrapper tests/ai-workflow-browser.cjs
PASS AI workflow: navigation, archive, tool list, keyboard, return trip, night mode and no JS.
> node -e $wrapper tests/teyvat-browser.cjs
PASS 提瓦特 · 7 种宽度、按页取数、跨幕阅读、双向词条、筛选、待补、错链和失败重试
> node -e $wrapper tests/teyvat3d-browser.cjs
Teyvat 3D browser checks passed with Chromium 141.0.7390.37.
> node -e $wrapper tests/pcm26-project-browser.cjs
PCM26 project pages passed without JS: both entries, links, keyboard, rewards and 10 widths.
> node -e $wrapper tests/traceability-browser.cjs
Traceability browser smoke passed: exact source links, 4 hops, search, evidence/domain filters, desktop screenshot and narrow viewport.
> node -e $wrapper tests/function-field-coverage-browser.cjs
Function-field coverage browser smoke passed.
> node -e $wrapper tests/review-graph-closure-browser.cjs
Graph relationship evidence review browser smoke passed: 10 edges, unresolved priority, links, Phase filters, empty/error states and narrow layouts.
> node -e $wrapper tests/revision-diff-browser.cjs
Revision diff browser smoke passed: field changes, index sync, independent panels for a shared SHA, keyboard focus, retry and error state.
> node -e $wrapper tests/search-browser.cjs
PCM26 search browser tests passed: cross-catalog search, relevance ranking, quoted phrases, URL state, type filters, NFKC normalization and keyboard shortcuts.
> node -e $wrapper tests/record-evidence-browser.cjs
Research record evidence browser tests passed: all 10 records, authoritative status/boundary/evidence, task links, no-task state and desktop/mobile layout.
> node -e $wrapper tests/research-navigation-browser.cjs
Research navigation audit passed: archive links all 10 records; homepage → search → record → function/field → source record → archive.
> node -e $wrapper tests/catalog-performance-browser.cjs
Catalog performance budget passed. Raw index sizes: {"research-index.json":9692,"function-index.json":4973,"database-field-index.json":7579,"research-tasks.json":10224}. Combined search payload: 32468 bytes; all eight indexes: 69719 bytes / 102400 bytes. Search usable: 599 ms; resource timings: [{"name":"/pcm26/data/research-index.json","duration":5},{"name":"/pcm26/data/function-index.json","duration":8},{"name":"/pcm26/data/database-field-index.json","duration":9},{"name":"/pcm26/data/research-tasks.json","duration":10}]. Workbench usable: 540 ms. Offline service-worker caching remains deferred.
> node -e $wrapper tests/site-matrix.cjs
Site matrix (light/dark)
┌─────────┬──────────────────┬─────────┬─────────┬─────────┬─────────┬─────────┬─────────┐
│ (index) │ page             │ 360px   │ 390px   │ 768px   │ 1024px  │ 1440px  │ 1920px  │
├─────────┼──────────────────┼─────────┼─────────┼─────────┼─────────┼─────────┼─────────┤
│ 0       │ '/'              │ 'ok/ok' │ 'ok/ok' │ 'ok/ok' │ 'ok/ok' │ 'ok/ok' │ 'ok/ok' │
│ 1       │ '/search.html'   │ 'ok/ok' │ 'ok/ok' │ 'ok/ok' │ 'ok/ok' │ 'ok/ok' │ 'ok/ok' │
│ 2       │ '/sitemap.html'  │ 'ok/ok' │ 'ok/ok' │ 'ok/ok' │ 'ok/ok' │ 'ok/ok' │ 'ok/ok' │
│ 3       │ '/ai/'           │ 'ok/ok' │ 'ok/ok' │ 'ok/ok' │ 'ok/ok' │ 'ok/ok' │ 'ok/ok' │
│ 4       │ '/bililive/'     │ 'ok/ok' │ 'ok/ok' │ 'ok/ok' │ 'ok/ok' │ 'ok/ok' │ 'ok/ok' │
│ 5       │ '/changelog/'    │ 'ok/ok' │ 'ok/ok' │ 'ok/ok' │ 'ok/ok' │ 'ok/ok' │ 'ok/ok' │
│ 6       │ '/ds-proxy/'     │ 'ok/ok' │ 'ok/ok' │ 'ok/ok' │ 'ok/ok' │ 'ok/ok' │ 'ok/ok' │
│ 7       │ '/exesystem/'    │ 'ok/ok' │ 'ok/ok' │ 'ok/ok' │ 'ok/ok' │ 'ok/ok' │ 'ok/ok' │
│ 8       │ '/pcm26/'        │ 'ok/ok' │ 'ok/ok' │ 'ok/ok' │ 'ok/ok' │ 'ok/ok' │ 'ok/ok' │
│ 9       │ '/pcm26/search/' │ 'ok/ok' │ 'ok/ok' │ 'ok/ok' │ 'ok/ok' │ 'ok/ok' │ 'ok/ok' │
│ 10      │ '/qqbot/'        │ 'ok/ok' │ 'ok/ok' │ 'ok/ok' │ 'ok/ok' │ 'ok/ok' │ 'ok/ok' │
│ 11      │ '/releases/'     │ 'ok/ok' │ 'ok/ok' │ 'ok/ok' │ 'ok/ok' │ 'ok/ok' │ 'ok/ok' │
│ 12      │ '/teyvat/'       │ 'ok/ok' │ 'ok/ok' │ 'ok/ok' │ 'ok/ok' │ 'ok/ok' │ 'ok/ok' │
│ 13      │ '/works/'        │ 'ok/ok' │ 'ok/ok' │ 'ok/ok' │ 'ok/ok' │ 'ok/ok' │ 'ok/ok' │
└─────────┴──────────────────┴─────────┴─────────┴─────────┴─────────┴─────────┴─────────┘
Pages: 14 Cases: 168 Passed: 168 Failed: 0 Dark text checks: 9928
> node -e $wrapper changelog/browser.cjs
PASS: homepage round trips and disclosures at 320, 390, 768 and 1440px.
PASS: no JS, keyboard, deep link, all 18 details and 21 destinations.
PASS: local resources and expanded layout at 11 widths from 320 to 1920px.
> node -e $wrapper releases/browser.cjs
PASS releases: homepage round trips, touch, keyboard, no JS and 13 widths.
> node -e $wrapper works/browser.cjs
PASS: homepage project link opens works/
AssertionError [ERR_ASSERTION]: The expression evaluated to a falsy value:
System.Management.Automation.RemoteException
  assert(original.equals(await snap()))
System.Management.Automation.RemoteException
  generatedMessage: true,
  code: 'ERR_ASSERTION',
  actual: false,
  expected: true,
  operator: '==',
  diff: 'simple'
}
browser runs=25 failed=1 works/browser.cjs
```

</details>

单独复跑的结果如下。

```text
> node -e $wrapper works/browser.cjs
PASS: homepage project link opens works/
AssertionError [ERR_ASSERTION]: The expression evaluated to a falsy value:

  assert(original.equals(await snap()))

  generatedMessage: true,
  code: 'ERR_ASSERTION',
  actual: false,
  expected: true,
  operator: '==',
  diff: 'simple'
}
> $env:WORKS_BROWSER = 'chrome'
> node -e $wrapper works/browser.cjs
PASS: homepage project link opens works/
PASS: windrest render, drag, wheel, reset, keyboard, presets and three screenshots
PASS: blossom render, drag, wheel, reset, keyboard, presets and three screenshots
PASS: strada render, drag, wheel, reset, keyboard, presets and three screenshots
PASS: on-demand model loading, history, deep link, pinch zoom and touch layouts at 390px / 320px
PASS: WebGL fallback, no console errors or external requests
```

## 中断后的静态检查

恢复后其他工作在根目录留下了 `.media2-qa` 下的页面副本。原始链接脚本会扫描这个目录，63 条错误都在其中。例子是 `1. .media2-qa/orig/ai/index.html: missing local target (href): ./notes.css`。保留这个目录和原脚本。下面第一遍把报错按目录汇总，第二遍只在该次 Node 进程跳过该目录。公开页面的 722 个本地引用和 245 个锚点全部通过。SEO 扫描并行时曾报一次 `ENOENT` 和 `scandir`，重跑已通过。

```powershell
node --check scripts/build-site-guide.cjs
node --check assets/site-guide.js
node scripts/build-site-guide.cjs --check
node scripts/audit-a11y.cjs
node scripts/audit-seo.cjs
node tests/site-search-integrity.cjs
node tests/link-integrity.cjs 2>&1 | ForEach-Object { "$_" } | Group-Object {if($_ -match '^\d+\. \.media2-qa/'){'only .media2-qa'}else{$_}} | Select-Object Count,Name | Format-Table -Wrap
Write-Output "link-integrity exit=$LASTEXITCODE"
node -e "const fs=require('fs'),list=fs.readdirSync;fs.readdirSync=(dir,options)=>list(dir,options).filter(e=>e.name!=='.media2-qa');require('./tests/link-integrity.cjs')"
```

```text
全站导览 8 个板块，44 个页面，404 含 10 个子站。
两页与磁盘一致。
Static a11y: 47 HTML pages, 0 issues
SEO audit passed: 47 HTML pages, descriptions <= 160 characters, canonical URLs, OG/Twitter images and JSON-LD checked.
站内搜索校验通过，281 条，277 个地址，含新子站增量测试。

Count Name
----- ----
    1 Site link and asset integrity failed (63 issue(s)):
   63 only .media2-qa


link-integrity exit=1
Site link and asset integrity passed: 47 HTML pages, 14 CSS files, 722 local references and 245 fragment references checked.
```

## 新增建站说明页后的更新

工作区在回归期间发生变化。原始链接检查重新通过，随后新增了 /colophon/「这座站怎么搭的」。生成器首次扫描就把它收进“更多板块”，实测 --check 提示需要更新两页。我把它归入“站点服务”，改了这个板块的说明并重建。现在是 **8 个板块，45 个页面，404 覆盖全部 11 个子站**。上文 44 个页面和 10 个子站是此前一轮的快照。站点服务从 3 项变成 4 项，其余区计数没变。

```text
> node tests/link-integrity.cjs
Site link and asset integrity passed: 47 HTML pages, 14 CSS files, 725 local references and 253 fragment references checked.
> node scripts/build-site-guide.cjs --check
全站导览 9 个板块，45 个页面，404 含 11 个子站。
需要重新生成 sitemap.html、404.html
> node --check scripts/build-site-guide.cjs
> node scripts/build-site-guide.cjs
全站导览 8 个板块，45 个页面，404 含 11 个子站。
已更新 sitemap.html、404.html
> node scripts/build-site-guide.cjs --check
全站导览 8 个板块，45 个页面，404 含 11 个子站。
两页与磁盘一致。
```

再次执行上面的增减子站检查，将旧快照里的 44 改为 45。再次执行浏览器专项，将 `check(p,44)` 改成 `check(p,routes.length)`，无脚本 404 入口数与 `sites.length` 比对。前一轮通过的 168 组浏览器矩阵对应新增页面之前的站点。

```text
PASS 45 unique links, 8 sections, 404 matches all 11 top-level index.html files, repeatable render
PASS in-memory add/remove subsite, encoded URL, HTML entities, exclusions and title fallback
> node scripts/audit-a11y.cjs
Static a11y: 48 HTML pages, 0 issues
> node scripts/audit-seo.cjs
SEO audit passed: 48 HTML pages, descriptions <= 160 characters, canonical URLs, OG/Twitter images and JSON-LD checked.
> node tests/link-integrity.cjs
Site link and asset integrity passed: 48 HTML pages, 15 CSS files, 762 local references and 266 fragment references checked.
> node tests/site-search-integrity.cjs
AssertionError [ERR_ASSERTION]: 索引过期，请运行 node scripts/build-search-index.cjs
> node -e $wrapper tests/site-search-browser.cjs
全站搜索交互通过，覆盖手机、桌面、子站面板、11 个范围、键盘、直达链接、空结果、延迟加载和失败重试。
```

用内存重建结果找出差异来源。search-index.json 不在允许改动的范围里，没有写入。作品页的单独 Chromium 复测仍在同一像素断言失败。

```powershell
@'
const disk = require('./search-index.json');
const fresh = require('./scripts/build-search-index.cjs').build();
const urls = new Set([...disk,...fresh].map(row=>row.url));
const entries = (rows,u)=>JSON.stringify(rows.filter(row=>row.url===u));
const diff = [...urls].filter(u=>entries(disk,u)!==entries(fresh,u));
console.log('saved='+disk.length+' fresh='+fresh.length+' changed='+diff.length);
console.log('changed pages:',[...new Set(diff.map(u=>u.split(/[?#]/)[0]))].join(' '));
console.log('guide or 404 in generated search index:',fresh.some(row=>/^\/(sitemap|404)\.html/.test(row.url)));
'@ | node
```

```text
saved=281 fresh=288 changed=8
changed pages: /works/ /colophon/
guide or 404 in generated search index: false
```

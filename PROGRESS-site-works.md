# 微缩场景上架记录

先检查了工作区。首页和若干共用脚本已有修改，起初没有 `works/`，也没有本报告。只从用户指定的两个工程读取模型、截图和展示所需代码。两个工程都叫风栖屿，第二件选「花信」，青瓦、五叶风车和粉花能与第一件区分开。

改前在站点根目录运行

```text
> node tests/link-integrity.cjs
Site link and asset integrity passed: 43 HTML pages, 11 CSS files, 558 local references and 192 fragment references checked.
> node tests/site-search-integrity.cjs
站内搜索校验通过，258 条，254 个地址，含新子站增量测试。
```

机器现有 Playwright 1.56.1 缺少配套 Chromium，默认启动返回 `browserType.launch: Executable doesn't exist`。没有下载安装。用已有 Chrome 验证得到 `Chrome 159.0.8154.113`、`WebGL2 true`。单独启动的 Python 回环服务在另一次命令中返回 `page.goto: net::ERR_CONNECTION_TIMED_OUT`，改用同进程 Node 静态服务。改前先运行了两个首页测试。

```text
tests/home-images-browser.cjs
Homepage image selection, preload reuse and shared badge passed at six screen settings.
Exit 0
tests/layout-rhythm-browser.cjs
PASS: homepage section order and desktop vertical rhythm at 1024, 1280, 1440 and 1920px
Exit 0
```

改前的主冒烟脚本也通过了。下文浏览器输出中的文件名对应 `Test-SiteBrowser 文件名`，运行方法见后文。

```text
tests/browser-smoke.cjs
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
Exit 0
```

## 交付内容

- 首页只在项目区新增一行作品导航。打开 `works/` 默认显示风栖屿，`works/#blossom` 直接打开花信。点击作品时才加载对应的 GLB，来回切换复用解析结果。显示静态构图，拖拽或按方向键旋转，滚轮、双指或按钮缩放，按 R 回到全景。支持全屏。无 WebGL 2 时保留说明与可放大的截图。
- 取第一件的 `windrest.glb` 和第二件的 `windrest-blossom-s248-b5-d1.glb`。只读原件，第二件在站内简写为 `blossom.glb`。两件均无外置贴图。保留各三张原工程截图，用现有 Pillow 缩到 1440 像素宽并转 WebP，质量 86。花信的图组也展示麦浪、晴风，另两款只放截图。
- 使用站内 `assets/vendor/three-0.188.0` 的两份核心文件。与源工程同版本构建比对过。补充源工程的 GLTFLoader、OrbitControls、BufferGeometryUtils、SkeletonUtils 和 MIT 许可，调整模块引用并去掉文档网址。天空沿用第一个工程的绘制函数和随机数函数，照明和三个机位依据两件原作设置。没有搬生成器、依赖目录或其他 GLB。
- 没动源工程、共用样式、搜索索引、已有测试或 CI。没安装包，没提交、推送或部署。浏览器截图在 `works/.regression/` 隔离，验完清理。没有物理手机或线上实测。

拷贝时使用 `target.read_bytes() == src.read_bytes()` 对两份 GLB 比对，截图转换时打印了尺寸和字节数。

```text
windrest.glb 2643636 identical True
blossom.glb 4341076 identical True
main.webp (1440, 972) 104588
mill.webp (1440, 972) 118254
below.webp (1440, 972) 86804
blossom.webp (1440, 900) 96974
harvest.webp (1440, 900) 90396
grotto.webp (1440, 900) 83750
```

## 为什么没有改全站搜索

第一版把入口追加在项目介绍里，`node tests/site-search-integrity.cjs` 报 `AssertionError [ERR_ASSERTION]: 索引过期，请运行 node scripts/build-search-index.cjs`。用构建器的只读 `build()` 对比现有索引，只有两条差异。

```text
entries stored / built 258 259
/#archive [ 'summary' ]
/works/ new
```

按限定的写入范围，首页改为单独一行导航，保留原项目介绍。展台暂时用 `noindex, follow`。首页入口和直链可用，站内搜索和遵循该指令的外部搜索引擎不会收录展台。若日后由站点维护者统一收录，需移除作品页的 robots 标签，并在同一轮重新生成共享索引。本轮没有运行写入索引的命令。

```text
index.html: one navigation line added at 214 other bytes preserved
entries stored / built 258 258
```

## 浏览器怎么跑的

沿用站点的 Playwright、`SITE_BASE_URL` 和静态目录。测试入口是 `node works/browser.cjs`、`node tests/browser-smoke.cjs` 等。本机缺少默认 Chromium，现有测试在内存中指定 Chrome 通道，原测试文件与断言未修改。复跑时可在站点根目录使用下面的 PowerShell，输出每行最多 190 个字符。若已有静态服务，给 `SITE_BASE_URL` 指定站点根地址即可直接跑展台测试，本机另设 `WORKS_BROWSER=chrome`。

```powershell
New-Item -ItemType Directory -Force -Path works/.regression | Out-Null
$launch=@'
const { chromium } = require('playwright');
const launch = chromium.launch.bind(chromium);
chromium.launch = (opts = {}) => launch({
  ...opts, channel: 'chrome',
  args: [...(opts.args || []), '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1']
});
const fs = require('node:fs'), path = require('node:path'), root = process.cwd();
const test = path.resolve(process.argv[2]);
if (/browser-smoke|night-mode-contrast|navigation-scale|traceability|function-field-coverage/.test(path.basename(test))) process.chdir('works/.regression');
const types = {html:'text/html; charset=utf-8',css:'text/css',js:'text/javascript',mjs:'text/javascript',json:'application/json',png:'image/png',webp:'image/webp',jpg:'image/jpeg',svg:'image/svg+xml',glb:'model/gltf-binary',woff2:'font/woff2'};
const server = require('node:http').createServer((q,r)=>{
  const name = decodeURIComponent(new URL(q.url,'http://localhost').pathname);
  const f = path.resolve(root, '.'+name+(name.endsWith('/')?'index.html':''));
  if (!f.startsWith(root+path.sep)||!types[f.split('.').pop()]||!fs.existsSync(f)) {r.writeHead(404).end();return}
  r.writeHead(200, {'Content-Type':types[f.split('.').pop()],'Content-Length':fs.statSync(f).size});
  fs.createReadStream(f).pipe(r);
}).listen(0,'127.0.0.1',()=>{
  process.env.SITE_BASE_URL = 'http://127.0.0.1:'+server.address().port+'/';
  server.unref();
  require(test);
});
'@
function Test-SiteBrowser($test) {
Write-Output $test
$launch | node - $test 2>&1 | ForEach-Object { $_.ToString() } | Where-Object {$_ -notmatch '(?i)\b[a-z]:[\\/]|/Users/|secret|cookie|token|password|account|[0-9]{7}|https://|@|Management.Automation'} | ForEach-Object {$_.Substring(0,[math]::Min(190,$_.Length))}
Write-Output "Exit $LASTEXITCODE"
}
Test-SiteBrowser works/browser.cjs
Test-SiteBrowser tests/home-images-browser.cjs
Test-SiteBrowser tests/site-search-browser.cjs
Test-SiteBrowser tests/browser-smoke.cjs
foreach ($item in 'layout-rhythm','navigation-scale','night-mode-contrast','traceability','function-field-coverage','review-graph-closure','revision-diff','search','record-evidence','research-navigation','catalog-performance') {
  Test-SiteBrowser "tests/$item-browser.cjs"
}
```

下面是增加入口后跑的跨页回归。最后一项的长行按上述命令截断。

```text
tests/traceability-browser.cjs
Traceability browser smoke passed: exact source links, 4 hops, search, evidence/domain filters, desktop screenshot and narrow viewport.
Exit 0
tests/function-field-coverage-browser.cjs
Function-field coverage browser smoke passed.
Exit 0
tests/review-graph-closure-browser.cjs
Graph relationship evidence review browser smoke passed: 10 edges, unresolved priority, links, Phase filters, empty/error states and narrow layouts.
Exit 0
tests/revision-diff-browser.cjs
Revision diff browser smoke passed: field changes, index sync, independent panels for a shared SHA, keyboard focus, retry and error state.
Exit 0
tests/search-browser.cjs
PCM26 search browser tests passed: cross-catalog search, relevance ranking, quoted phrases, URL state, type filters, NFKC normalization and keyboard shortcuts.
Exit 0
tests/record-evidence-browser.cjs
Research record evidence browser tests passed: all 10 records, authoritative status/boundary/evidence, task links, no-task state and desktop/mobile layout.
Exit 0
tests/research-navigation-browser.cjs
Research navigation audit passed: archive links all 10 records; homepage → search → record → function/field → source record → archive.
Exit 0
tests/catalog-performance-browser.cjs
Catalog performance budget passed. Raw index sizes: {"research-index.json":9692,"function-index.json":4973,"database-field-index.json":7579,"research-tasks.json":10224}. Combined search payl
Exit 0
```

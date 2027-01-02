# 站内搜索二期

一期报告和工作区一致，8 个子站首页、提瓦特的 3 个阅读页已有普通链接。方向键、回车、子站筛选和最初的状态提示也在。子站里缺少就地输入，PCM26 深层页和提瓦特微缩时间线还没有入口。保留首页、PCM26 的本页搜索快捷键，保留 phases 和 mods 的纯静态要求。入口不接入 works/、changelog/。

动手前在 Node 22.23.4 跑了基线。Playwright 默认的 Chromium 缺失，本机有 Chrome 159.0.8154.113。单独起的 Python 服务跨沙箱进程访问超时，改成同一次 Node 调用内起回环 HTTP 服务，给测试设置 SITE_BASE_URL，用 Playwright 的 chrome 通道，无需安装。基线使用原测试断言，截图写到工作区隔离目录。

```text
> node tests/site-search-integrity.cjs
站内搜索校验通过，258 条，254 个地址，含新子站增量测试。
> node tests/unified-search.cjs
Unified search catalogue checks passed: 4 catalogues, 41 indexed items, unique IDs and navigation targets.
> node tests/pcm26-project-integrity.cjs
PCM26 project pages passed: routes, IDs, handover rows, verification limits and static markup.
> node tests/link-integrity.cjs
Site link and asset integrity passed: 46 HTML pages, 12 CSS files, 604 local references and 201 fragment references checked.
> node tests/site-search-browser.cjs
全站搜索交互通过，覆盖手机、桌面、全部入口、筛选、键盘、直达链接和加载失败。
> node tests/search-browser.cjs
PCM26 search browser tests passed: cross-catalog search, relevance ranking, quoted phrases, URL state, type filters, NFKC normalization and keyboard shortcuts.
> node tests/browser-smoke.cjs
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
```

五轮计时包含读源文件、拼索引、序列化、gzip 和与文件比对。命令在下方，省略首轮另外打印的站点列表。

```text
> node -e "const fs=require('fs'), z=require('zlib'),{build}=require('./scripts/build-search-index.cjs'), disk=fs.readFileSync('search-index.json'); console.log('disk',disk.length,'B gzip',z.gzipSync(disk).length,'B'); for(let i=0;i<5;i++){let t=performance.now(), data=build(), b=Buffer.from(JSON.stringify(data)+'\n'); console.log('build + serialize',data.length,b.length,'B gzip',z.gzipSync(b).length,'B equal',b.equals(disk),'ms',Math.round(performance.now()-t)); if(!i) console.log([...new Set(data.map(x=>x.site))].map(site=>[site,data.filter(x=>x.site===site).length,data.find(x=>x.site===site&&x.siteTitle)?.siteTitle]));}"
disk 130213 B gzip 48927 B
build + serialize 258 130213 B gzip 48927 B equal true ms 142
build + serialize 258 130213 B gzip 48927 B equal true ms 108
build + serialize 258 130213 B gzip 48927 B equal true ms 114
build + serialize 258 130213 B gzip 48927 B equal true ms 103
build + serialize 258 130213 B gzip 48927 B equal true ms 130
```

## 入口和搜索页

8 个子站共 41 页。39 页在页头引用同一份 `assets/site-search-entry.js`，脚本优先复用原链接，缺入口时才插入。两页纯静态说明 `pcm26/mods/`、`pcm26/phases/` 只加链接，直接去搜索页。首页继续用原链接。没动 works/、changelog/ 下的文件。

点击增强后的入口，或在空闲的页面上按 `/`、`Ctrl+K`、`⌘K` 打开原生对话框。只在这时嵌入同源 `search.html` 并加载索引。面板内按 Esc、点关闭或点遮罩退出，点“在搜索页打开”可以把关键词和范围带到独立页面。研究档案已有的快捷键优先，不接管输入框、编辑区或其他打开的对话框。支持在新标签页打开原来的链接。

`search.html` 和 `assets/site-search.{js,css}` 增加按范围实时计数、加载进度、失败重试、空结果时扩大范围或清空、快捷键提示。小屏的筛选按钮可横向滑动。在搜索页上，方向键选择，回车打开，Esc 从结果回到输入框，再按可清空或移出焦点。独立页和面板使用同一套匹配、高亮和键盘逻辑。标题前缀加权，英文标题支持驼峰、空格、连字符或下划线分词后的首字母。技术标识符可忽略词内部分分隔符。没增加索引字段，没改构建脚本。

第一版扩展专项抓到了 bililive 页头两个入口。bililive、ds-proxy 和 qqbot 的原链接与 nav 并排。修正共享脚本查找范围后，这三站都复用原链接。监管重启前的 browser-smoke 结果不计，恢复后接着回归。

```text
> node tests/site-search-browser.cjs
AssertionError [ERR_ASSERTION]: /bililive/
2 !== 1
> node tests/site-search-browser.cjs
全站搜索交互通过，覆盖手机、桌面、子站面板、11 个范围、键盘、直达链接、空结果、延迟加载和失败重试。
> node tests/search-browser.cjs
PCM26 search browser tests passed: cross-catalog search, relevance ranking, quoted phrases, URL state, type filters, NFKC normalization and keyboard shortcuts.
```

## 重建与校验

最终索引 281 条，277 个地址，139600 字节。gzip 后 52178 字节，增加 3251 字节。并行工作期间，原构建器自动收录了更新志 22 条、作品 1 条。保留自动发现子站的行为，没给这两个子站改入口。只统计原来 9 个范围时仍是 130213 字节，gzip 后 48927 字节。五轮中位数从 114 ms 到 125 ms，最后五轮与磁盘内容逐字节一致。计时包含 gzip 和校验，会随本机负载变化。共享入口脚本原始大小 3566 字节，gzip 后 1477 字节。

```text
> node scripts/build-search-index.cjs
站内搜索：281 条，139600 B，ai / bililive / changelog / ds-proxy / exesystem / 主页 / pcm26 / qqbot / releases / teyvat / works
> node tests/site-search-integrity.cjs
站内搜索校验通过，281 条，277 个地址，含新子站增量测试。
> node tests/unified-search.cjs
Unified search catalogue checks passed: 4 catalogues, 41 indexed items, unique IDs and navigation targets.
> node tests/link-integrity.cjs
Site link and asset integrity passed: 47 HTML pages, 13 CSS files, 681 local references and 229 fragment references checked.
> node tests/pcm26-project-integrity.cjs
PCM26 project pages passed: routes, IDs, handover rows, verification limits and static markup.
> node tests/qqbot-integrity.cjs
PASS QQBot and homepage: 73 local references, JSON-LD, 4 scripts, 3 screenshots.
> node tests/ai-workflow-integrity.cjs
PASS AI workflow: both entries, canonical, sitemap, references and 4 notes.
> node tests/teyvat-integrity.cjs
提瓦特校验通过 · 8 卷，50 条任务及 1 行待补，100 段对白，51 条词条，10 份 JSON 共 73577 B，177 处本地引用。
> node tests/research-detail-page-integrity.cjs
Canonical research/detail-page synchronization passed: 10 records; title, ID, summary, evidence and boundary match.
> node -e "const fs=require('fs'), z=require('zlib'),{build}=require('./scripts/build-search-index.cjs'), disk=fs.readFileSync('search-index.json'); console.log('disk',disk.length,'B gzip',z.gzipSync(disk).length,'B'); for(let i=0;i<5;i++){let t=performance.now(), data=build(), b=Buffer.from(JSON.stringify(data)+'\n'); console.log('build + serialize',data.length,b.length,'B gzip',z.gzipSync(b).length,'B equal',b.equals(disk),'ms',Math.round(performance.now()-t)); if(!i) console.log([...new Set(data.map(x=>x.site))].map(site=>[site,data.filter(x=>x.site===site).length,data.find(x=>x.site===site&&x.siteTitle)?.siteTitle]));}"
disk 139600 B gzip 52178 B
build + serialize 281 139600 B gzip 52178 B equal true ms 163
build + serialize 281 139600 B gzip 52178 B equal true ms 125
build + serialize 281 139600 B gzip 52178 B equal true ms 128
build + serialize 281 139600 B gzip 52178 B equal true ms 114
build + serialize 281 139600 B gzip 52178 B equal true ms 107
> node -e "const z=require('zlib'),idx=require('./search-index.json');const prior=Buffer.from(JSON.stringify(idx.filter(x=>!['works','changelog'].includes(x.site)))+'\n'); console.log('first 9 scopes',prior.length,'B gzip',z.gzipSync(prior).length,'B');"
first 9 scopes 130213 B gzip 48927 B
```

`node --check` 分别检查了 `assets/site-search-entry.js`、`assets/site-search.js`、`tests/site-search-browser.cjs`、`tests/site-search-integrity.cjs` 和 `tests/ds-proxy-browser.cjs`，以及 `git diff --check -- pcm26`，均无输出，退出码 0。中间一次全站链接校验输出 `Site link and asset integrity failed (6 issue(s)):`，当时只筛出了汇总行。原样重跑即通过，具体原因未核实，最后一次通过结果见上。

## 浏览器实测

工作流里的 20 个浏览器脚本都有通过记录。原 `tests/browser-smoke.cjs` 保持不变，最后一次 12 条 PASS 与开头的基线相同。重建后再跑两个搜索脚本都以 0 退出，输出见上。扩展的 `tests/site-search-integrity.cjs` 覆盖前缀排序、HS / MCE、DYN.coach、dsproxy、版本号、C++、方括号和正则符号。扩展的浏览器专项覆盖全部范围计数、入口请求数、快捷键、中文输入、返回、跨页和同页跳转、慢加载、503 重试。特别复测了同页锚点，之前从函数页搜另一个函数会跳到目标却留下遮罩，现已在打开结果时关闭面板。

本机实际用工作区临时运行器 `node .site-search2-qa/run.cjs <脚本名去掉 .cjs>` 启动本地静态服务和 Chrome 再载入对应测试。报告按仓库里的命令列出。默认 Chromium 可用时，可在仓库根目录用 `python -m http.server 8765 --bind 127.0.0.1` 启动服务，另一终端执行下列命令。临时运行器和临时浏览器目录不交付。

```text
> node tests/browser-smoke.cjs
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
> node tests/pcm26-project-browser.cjs
PCM26 project pages passed without JS: both entries, links, keyboard, rewards and 10 widths.
> node tests/ai-workflow-browser.cjs
PASS AI workflow: navigation, archive, tool list, keyboard, return trip, night mode and no JS.
> node tests/qqbot-browser.cjs
PASS QQBot: both homepage entries, navigation, image decoding, gallery, keyboard and no-JS fallback.
> node tests/ds-proxy-browser.cjs
PASS ds-proxy: navigation, layout, local demo, keyboard, return link and script-free content.
> node tests/teyvat-browser.cjs
PASS 提瓦特 · 7 种宽度、按页取数、跨幕阅读、双向词条、筛选、待补、错链和失败重试
> node tests/teyvat3d-browser.cjs
Teyvat 3D browser checks passed with Chromium 159.0.8154.113.
> node tests/layout-rhythm-browser.cjs
PASS: homepage section order and desktop vertical rhythm at 1024, 1280, 1440 and 1920px
> node tests/navigation-scale-browser.cjs
PASS: desktop navigation scale and frame fit at 1600, 1920, 2560 and 3840px
> node tests/night-mode-contrast-browser.cjs
PASS: night-mode project category labels meet WCAG AA contrast on the dark archive surface
> node tests/home-images-browser.cjs
Homepage image selection, preload reuse and shared badge passed at six screen settings.
> node tests/traceability-browser.cjs
Traceability browser smoke passed: exact source links, 4 hops, search, evidence/domain filters, desktop screenshot and narrow viewport.
> node tests/function-field-coverage-browser.cjs
Function-field coverage browser smoke passed.
> node tests/review-graph-closure-browser.cjs
Graph relationship evidence review browser smoke passed: 10 edges, unresolved priority, links, Phase filters, empty/error states and narrow layouts.
> node tests/revision-diff-browser.cjs
Revision diff browser smoke passed: field changes, index sync, independent panels for a shared SHA, keyboard focus, retry and error state.
> node tests/record-evidence-browser.cjs
Research record evidence browser tests passed: all 10 records, authoritative status/boundary/evidence, task links, no-task state and desktop/mobile layout.
> node tests/research-navigation-browser.cjs
Research navigation audit passed: archive links all 10 records; homepage → search → record → function/field → source record → archive.
> node tests/catalog-performance-browser.cjs
Catalog performance budget passed. Raw index sizes: {"research-index.json":9692,"function-index.json":4973,"database-field-index.json":7579,"research-tasks.json":10224}. Combined search payload: 32468 bytes; all eight indexes: 69719 bytes / 102400 bytes.
```

最后一条只摘录预算部分。场控和 3D 回归各有一个需要说明的环境差异。临时服务从响应中去掉新增的入口脚本，两个问题仍能复现。

- `tests/ds-proxy-browser.cjs` 在手机上可能早于首页菜单初始化就点击了按钮，报 `locator.click: Timeout 8000ms exceeded.`。改为等按钮获得初始化时设置的 aria-label。站点本地资源清单明确增加共享脚本，并断言恰好一个增强入口。Chrome 159 在点 #demo 时还会自动重取本地站标，原测试报 `The interactive example should stay offline`，对照组也捕获 `320 other /favicon.png #demo`。测试只排除资源类型 other 且 URL 完全等于本站 favicon.png 的请求，其他网络请求和 WebSocket 仍然要求为零。
- 3D 脚本曾报 `reset should restore the stopped scene`。两幅 1440 × 415 截图只有 3 个像素不同，单通道最大差值 1。临时运行器给这一项的 Chrome 加 `--disable-gpu-compositing` 后通过，未改 3D 页面渲染逻辑或它的测试断言。默认合成模式下该项未通过。

另用 `node .site-search2-qa/run.cjs -` 从标准输入运行 Playwright 布局抽查，遍历 8 个目录的 HTML，检查入口唯一、位置、点击命中、页头宽度、预加载及页面报错。独立页和面板分别搜“蒙德”并选提瓦特。下面两组数组依次是视口宽、文档宽、首条结果顶部位置、选中范围完整可见、首条结果出现在首屏、输入框有焦点。320 像素手机上的面板首条结果从初版的约 441 像素移到 213 像素。这里的宽度检查只覆盖搜索页、面板和各子站入口，PCM26 其他正文的既有布局问题未改。

```text
1440 pages 41 enhanced 39 static 2 fail [] preloads 0 errors 0
320 pages 41 enhanced 39 static 2 fail [] preloads 0 errors 0
1440 page [1440,1440,481,true,true,true] panel [940,940,284,true,true,true]
320 page [320,320,340,true,true,true] panel [307,307,213,true,true,true]
390 page [390,390,340,true,true,true] panel [374,374,213,true,true,true]
768 page [768,768,514,true,true,true] panel [737,737,329,true,true,true]
1024 page [1024,1024,481,true,true,true] panel [940,940,284,true,true,true]
2560 page [2560,2560,481,true,true,true] panel [940,940,284,true,true,true]
```

留了[桌面搜索页](artifacts/site-search2-wide.png)和[窄屏面板](artifacts/site-search2-compact.png)两张截图。验证基于本地 Chrome 和模拟触屏，未验证线上部署或物理手机。改动留在工作区，未提交、未推送。

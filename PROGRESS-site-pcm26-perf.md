# PCM26 页面性能实测

在当前工作区取基线，保留了开始前已有的页面和测试改动。只用本机回环服务，Node 22.23.4、Playwright 1.56.1、无头 Chrome 159.0.8154.113。Playwright 自带的 Chromium 在这台机器上不可用。浏览器临时目录和回归截图放在测试目录，未读取已有浏览器资料。

## 改动前

先写了 `tests/pcm26-perf.cjs`，在未改站点时执行。每页每轮新开浏览器上下文，1440 × 900，未限速。页面顺序固定，连跑 3 轮，各列独立取中位数。没有用跨机阈值判断通过。

- fcp 是导航到首次内容绘制的毫秒数。ready 是主要内容选择器命中后再过两次 rAF 的时间戳，起点也是导航。它反映表格或异步数据出现的时机，回调可能早于浏览器上报的绘制时间。fields 等待关联索引链接，record 等待证据卡片。
- height 是文档全高（px）。nodes 用 TreeWalker 统计当前文档含文本、注释和文档自身的节点，elements 是元素数，不含浏览器内部影子树。
- loadKiB 是加载后相对同一新页 about:blank 的 JS 堆增量，scrollKiB 是滚动后相对滚动前的增量。每次取数前用 CDP 强制 GC，再读 Runtime.getHeapUsage.usedSize。微小负数属于回收波动。该口径不含浏览器进程、图片解码或显存。
- 从顶到底再返回，逐帧设置滚动位置，检查到达距离和回顶。fps 用 90 个 rAF 间隔的总时长折算，p95 是帧间隔第 95 百分位（ms），slow 是超过 25 ms 的间隔数。该试验测主线程帧回调，不代表所有显示器、手指滚动或游戏实机表现。
- filter 是回顶、测完堆之后连续派发 10 次搜索输入的同步耗时（ms，脚本内固定输入序列），不含后续绘制。无此列的页未做输入测试。
- review、search、history、fields、workbench 分别是审阅、搜索、修订历史、字段表和空历史工作台。record 取 records/staff-hire-fire-flow/。activity 是单列的工作台压力样本，在独立上下文里为 6 个任务各放入 100 条合成修改，只写临时 localStorage。其余页面均为站内原始数据。

本轮用临时本机启动器在 127.0.0.1 随机端口提供静态文件（no-store），自动设置 SITE_BASE_URL 和 PLAYWRIGHT_CHANNEL。以下为实际命令和输出。启动器仅供本轮隔离临时目录和截图使用。复测可在仓库根起本机静态服务，按现有浏览器测试设置 SITE_BASE_URL，选择 chrome 后运行 `node tests/pcm26-perf.cjs`，默认地址为 http://127.0.0.1:8765/。

```text
node --check tests/pcm26-perf.cjs
node tests/.pcm26-run/run.cjs pcm26-perf
> node tests/pcm26-perf.cjs
Chrome 159.0.8154.113 1440x900 runs=3 frames=90 events=600
page fcp ready height nodes elements loadKiB fps p95 slow scrollKiB filter
review 88 192.2 14188 1087 656 749.8 119.6 9.3 0 -1.9 11.6
search 92 162.5 4665 738 389 763.4 114.7 14.4 0 -1.9 9.4
history 80 137 1754 436 270 732 113.1 14.9 0 -1.8 26
fields 124 119.2 3314 621 355 712.8 111.5 14.1 0 -1.8
record 132 162.4 3493 379 213 683.4 113.9 13.3 0 -1.8
workbench 104 206.7 5453 757 452 767.3 116 11.1 0 -1.8 12.4
activity 112 226 5460 3169 1658 894.6 116.1 11.5 0 -1.9 37.8
pcm26-perf exit=0
```

最长的审阅页有 41 项，原测试会立即断言全部 41 项存在。字段表有 17 行，函数和字段都支持锚点直达。这里没有现成的分页器，测的是实际导航、筛选与滚动。基线未见持续滚动卡顿，先保留整表、页内查找和深链。测量页没有大图，另两页 phases 和 mods 各一张 SVG，已有禁用 JS 的交互测试。优先处理折叠的修改历史和修订历史重复渲染。

## 工作台的长修改历史

只改 workbench/index.html 的内联脚本。把每项任务重复两次的全量筛选并入原有的最近活动遍历，最近活动仍统计全部事件。按当前筛选结果，每个任务 10 条以内保持原先的即时渲染，保留短记录的页内查找。超过 10 条时先填摘要总数，第一次展开才构建明细，合上再打开直接复用。这个门槛是本轮取的折中，长历史未展开前浏览器无法在明细里查找。没有改导入、导出和本地存储格式。

新增的交互测试用两项任务、101 条模拟变更，验证鼠标、Enter、空格、反复开合、两类状态事件、字段变更、转义和任务隔离。改前先取一次结果。脚本编辑时用 Node 的 new Function 做语法检查，用 assert.equal 对比替换掉内联脚本之后的全文。

```text
node tests/.pcm26-run/run.cjs pcm26-perf-browser
> node tests/pcm26-perf-browser.cjs
activity initial=100 opened=100 status=67 field=33; keyboard, reopen and task isolation passed
history burst through two frames=31.1ms writes=10
history empty, search, sort and first disclosure passed
pcm26-perf-browser exit=0

workbench inline JS parsed; non-script content unchanged

$env:PCM26_PAGES='workbench,activity'; node tests/.pcm26-run/run.cjs pcm26-perf pcm26-perf-browser
> node tests/pcm26-perf.cjs
Chrome 159.0.8154.113 1440x900 runs=3 frames=90 events=600
page fcp ready height nodes elements loadKiB fps p95 slow scrollKiB filter
workbench 96 194 5453 757 452 768.4 144 7.1 0 -1.8 13.7
activity 96 191.8 5460 769 458 861.5 144 7 0 -1.9 16.1
pcm26-perf exit=0
> node tests/pcm26-perf-browser.cjs
activity initial=0 opened=100 status=67 field=33; keyboard, reopen and task isolation passed
history burst through two frames=31.2ms writes=10
history empty, search, sort and first disclosure passed
pcm26-perf-browser exit=0
```

600 条压力样本的 DOM 从 3,169 降到 769（少 75.7%），加载堆增量减少 33.1 KiB，筛选从 37.8 降到 16.1 ms。空历史的节点数不变，筛选从 12.4 到 13.7 ms。此轮有其他回归测试在运行，两个样本都测到了 144 fps；主机负载和刷新节拍在变，帧率变化不能直接算作优化收益。

## 修订时间格式和连续输入

history/index.html 的每次筛选都会重建修订项，原先每个日期都重新准备一次本地化格式。先只把 zh-CN、Asia/Taipei 的格式器移到外层复用。用 Node 逐个对比全部 20 个提交日期和一个无效日期，文本不变。随后才给搜索输入加 rAF 合并，排序变更会取消待执行的帧并立即按当前值渲染。初始化失败时和原来一样不绑定筛选，保留错误提示。

为了避免把延后的工作算成节省，另用 MutationObserver 数 #historyRecords 直接子节点变更，并测 10 次输入到第二个 rAF 回调的耗时。连续测 9 轮取耗时中位数。第一步仍写 10 次，第二步每轮都只写 1 次，新测试有断言。原来的比较按钮、折叠状态、重复提交的独立面板以及键盘焦点仍由原测试验证。

```text
history inline JS parsed; non-script content unchanged; formatted dates identical: 21
$env:PCM26_PAGES='history'; node tests/.pcm26-run/run.cjs pcm26-perf pcm26-perf-browser review-graph-closure-browser
> node tests/pcm26-perf.cjs
Chrome 159.0.8154.113 1440x900 runs=3 frames=90 events=600
page fcp ready height nodes elements loadKiB fps p95 slow scrollKiB filter
history 164 304.2 1754 436 270 731.9 112.7 15.4 0 -1.8 8.1
pcm26-perf exit=0
> node tests/pcm26-perf-browser.cjs
activity initial=0 opened=100 status=67 field=33; keyboard, reopen and task isolation passed
history burst through two frames=16.5ms writes=10
history empty, search, sort and first disclosure passed
pcm26-perf-browser exit=0
> node tests/review-graph-closure-browser.cjs
page.reload: Timeout 30000ms exceeded.
review-graph-closure-browser exit=1

$env:PCM26_PAGES='history'; node tests/.pcm26-run/run.cjs pcm26-perf pcm26-perf-browser revision-diff-browser
> node tests/pcm26-perf.cjs
Chrome 159.0.8154.113 1440x900 runs=3 frames=90 events=600
page fcp ready height nodes elements loadKiB fps p95 slow scrollKiB filter
history 88 118.3 1754 437 270 732.2 120 9.4 0 -1.8 0.3
pcm26-perf exit=0
> node tests/pcm26-perf-browser.cjs
activity initial=0 opened=100 status=67 field=33; keyboard, reopen and task isolation passed
history burst through two frames=17.6ms writes=1
history empty, search, sort and first disclosure passed
pcm26-perf-browser exit=0
> node tests/revision-diff-browser.cjs
Revision diff browser smoke passed: field changes, index sync, independent panels for a shared SHA, keyboard focus, retry and error state.
revision-diff-browser exit=0
```

单独换格式器后筛选同步耗时从 26 降到 8.1 ms，当轮 ready 升到 304.2 ms。合并输入后同步部分 0.3 ms 中不含实际渲染；两帧口径从最初 31.1 到 16.5 再到 17.6 ms，最后一步主要减少重复 DOM 写入，未观察到额外的两帧耗时收益。第二步多出的 1 个节点是编辑工具补在文件末尾的换行，已恢复原始文件结尾并在整组复测中复核。

## 审阅页 503 后的请求

改站点前已启动原有回归测试，审阅页报 page.reload 超时。原测试单跑也复现。追踪到模拟 503 后其余两个 JSON 已返回 200，却缺少 requestfinished，原逻辑直接抛错，没有消费响应体。只改 review/index.html 的 HTTP 失败分支，取消这一批未读的响应体，保留原来的 HTTP 状态提示。成功分支依旧按原顺序读取索引。没有放宽等待条件。以下截取失败点和修复后对应的请求事件，requestfailed 是主动取消产生的。

```text
$env:TRACE_REVIEW=1; node tests/.pcm26-run/run.cjs review-graph-closure-browser
response /pcm26/data/evidence-review.json 503
requestfinished /pcm26/data/evidence-review.json
response /pcm26/data/research-graph.json 200
response /pcm26/data/research-index.json 200
page.reload: Timeout 30000ms exceeded.
review-graph-closure-browser exit=1

review inline JS parsed; non-script content unchanged
$env:PCM26_PAGES='review'; $env:TRACE_REVIEW=1; node tests/.pcm26-run/run.cjs pcm26-perf review-graph-closure-browser
> node tests/pcm26-perf.cjs
Chrome 159.0.8154.113 1440x900 runs=3 frames=90 events=600
page fcp ready height nodes elements loadKiB fps p95 slow scrollKiB filter
review 96 206.6 14188 1087 656 749.9 108.8 16.4 0 -1.9 11.9
pcm26-perf exit=0
> node tests/review-graph-closure-browser.cjs
response /pcm26/data/evidence-review.json 503
response /pcm26/data/research-graph.json 200
response /pcm26/data/research-index.json 200
requestfailed /pcm26/data/research-graph.json
requestfailed /pcm26/data/research-index.json
Graph relationship evidence review browser smoke passed: 10 edges, unresolved priority, links, Phase filters, empty/error states and narrow layouts.
review-graph-closure-browser exit=0
```

该改动解决失败时页面长期不能进入网络空闲的问题。正常加载的节点数仍是 1,087，未观察到首屏加速。

## 整组复测

恢复原文件 CRLF 和末尾后，同一个启动器按顺序先跑性能，再跑新增交互检查和原有浏览器工作流。启动器给原测试选择同一台机器的 Chrome、把截图输出定向到本轮测试临时目录、限制外部域名解析。原测试代码、断言、超时时间都保留。修订比较使用原测试提供的模拟响应。各次命令在独立 PowerShell 会话里运行，最后这组没有指定 PCM26_PAGES。

```text
node --check tests/pcm26-perf.cjs; node --check tests/pcm26-perf-browser.cjs
git diff --check -- pcm26/history/index.html pcm26/review/index.html pcm26/workbench/index.html
node tests/.pcm26-run/run.cjs pcm26-perf pcm26-perf-browser browser-smoke review-graph-closure-browser revision-diff-browser search-browser pcm26-project-browser traceability-browser function-field-coverage-browser record-evidence-browser research-navigation-browser catalog-performance-browser site-search-browser a11y-browser layout-rhythm-browser navigation-scale-browser night-mode-contrast-browser home-images-browser qqbot-browser ds-proxy-browser ai-workflow-browser teyvat-browser teyvat3d-browser site-matrix
history inline script parsed, CRLF preserved, ends at </html>: true
review inline script parsed, CRLF preserved, ends at </html>: true
workbench inline script parsed, CRLF preserved, ends at </html>: true
> node tests/pcm26-perf.cjs
Chrome 159.0.8154.113 1440x900 runs=3 frames=90 events=600
page fcp ready height nodes elements loadKiB fps p95 slow scrollKiB filter
review 100 184.8 14188 1087 656 749.9 110.7 16.2 0 -1.9 12.6
search 128 199.5 4665 738 389 763.4 109.7 16.3 0 -1.9 11.8
history 104 147.4 1754 436 270 732.2 106.8 15.7 0 -1.8 0.3
fields 128 134.6 3314 621 355 712.8 106.4 16.4 0 -1.8
record 128 161.5 3493 379 213 683.4 106.3 16.4 0 -1.8
workbench 104 212.9 5453 757 452 768.4 103.8 16.4 0 -1.8 16.7
activity 108 216.3 5460 769 458 861.5 110.6 16.4 0 -1.9 16.2
pcm26-perf exit=0
> node tests/pcm26-perf-browser.cjs
activity initial=0 opened=100 status=67 field=33; keyboard, reopen and task isolation passed
history burst through two frames=16.4ms writes=1
history empty, search, sort and first disclosure passed
pcm26-perf-browser exit=0
```

| 观察项 | 改动前 | 最终 | 读数说明 |
| --- | ---: | ---: | --- |
| 工作台 600 条修改，DOM 节点 | 3,169 | 769 | 少 2,400 个，页面高度同为 5,460 px |
| 同一压力样本，加载 JS 堆增量 | 894.6 KiB | 861.5 KiB | 少 33.1 KiB，活动数据仍完整保留 |
| 同一压力样本，10 次筛选 | 37.8 ms | 16.2 ms | 同步工作少约 57% |
| 同一压力样本，ready | 226 ms | 216.3 ms | 幅度小，不能排除波动 |
| 空历史工作台，10 次筛选 | 12.4 ms | 16.7 ms | 此轮较慢，节点数同为 757 |
| 修订历史，10 次输入后的列表写入 | 10 次 | 1 次 | 每轮都只写一次 |
| 修订历史，输入到第二帧 | 31.1 ms | 16.4 ms | 包含延后执行的渲染 |
| 审阅页，滚动 p95 | 9.3 ms | 16.2 ms | 整组复测节拍较慢，没有证据表明滚动变快 |

七个场景两次整组的 slow 中位数均为 0。作为参照，未改的搜索页 FCP 从 92 到 128 ms，滚动 p95 从 14.4 到 16.3 ms。首屏和帧率受本机状态影响，不能从这三轮推断全面提速。没有实机触屏、低端设备、跨浏览器或公网验证。此处只测页面，不涉及游戏。

## 静态检查

```text
> node tests/data-integrity.cjs
PCM26 knowledge-base integrity passed: 10 research records, 8 functions, 17 database fields, 15 graph entities, 10 graph relationships, 10 revision-history records and 31 evidence-review items.
> node tests/actionable-research-tasks.cjs
Actionable research task review passed: all six tasks remain open, retain explicit evidence boundaries, and have concrete verification steps.
> node tests/unified-search.cjs
Unified search catalogue checks passed: 4 catalogues, 41 indexed items, unique IDs and navigation targets.
> node tests/review-graph-closure-integrity.cjs
Graph relationship review integrity passed: 10 edges resolve to 10 source records and 15 entities.
> node tests/revision-diff-integrity.cjs
Revision diff integrity passed: 10 records, 2 unique commits, on-demand field and index audit wired.
> node tests/pcm26-project-integrity.cjs
PCM26 project pages passed: routes, IDs, handover rows, verification limits and static markup.
> node tests/research-detail-page-integrity.cjs
Canonical research/detail-page synchronization passed: 10 records; title, ID, summary, evidence and boundary match.
> node tests/function-field-coverage-integrity.cjs
Function-field coverage integrity passed: 4 registered edges, 6 unlinked functions, 13 unlinked fields; no dangling endpoints.
> node tests/traceability-integrity.cjs
Evidence traceability integrity passed: 10 source records, 8 functions, 17 fields, 10 graph edges, 6 tasks.
git diff --check -- pcm26/history/index.html pcm26/review/index.html pcm26/workbench/index.html
git status --short -- pcm26/data
```

以上 9 项通过，最后两条命令无输出，数据目录干净。

## 交互回归结果

PCM26 在原有 9 个专项脚本中全部通过，主站 browser-smoke 和 site-search-browser 也通过。覆盖工作台本地状态、导入导出与回滚、历史比较、记录跳转、审阅筛选、模拟失败、无 JS 和移动布局。全站矩阵 204 个组合通过。按上面列出的整组命令运行原工作流中的 22 个浏览器脚本，18 个通过、4 个未通过。下方为对应控制台输出节选，保留所有退出码。

```text
PASS: PCM26 archive, unified cross-index search, evidence filters, empty state, topic pages and navigation
PASS: evidence links and asynchronous task deep link
browser-smoke exit=0
Graph relationship evidence review browser smoke passed: 10 edges, unresolved priority, links, Phase filters, empty/error states and narrow layouts.
review-graph-closure-browser exit=0
Revision diff browser smoke passed: field changes, index sync, independent panels for a shared SHA, keyboard focus, retry and error state.
revision-diff-browser exit=0
PCM26 search browser tests passed: cross-catalog search, relevance ranking, quoted phrases, URL state, type filters, NFKC normalization and keyboard shortcuts.
search-browser exit=0
PCM26 project pages passed without JS: both entries, links, keyboard, rewards and 10 widths.
pcm26-project-browser exit=0
Traceability browser smoke passed: exact source links, 4 hops, search, evidence/domain filters, desktop screenshot and narrow viewport.
traceability-browser exit=0
Function-field coverage browser smoke passed.
function-field-coverage-browser exit=0
Research record evidence browser tests passed: all 10 records, authoritative status/boundary/evidence, task links, no-task state and desktop/mobile layout.
record-evidence-browser exit=0
Research navigation audit passed: archive links all 10 records; homepage → search → record → function/field → source record → archive.
research-navigation-browser exit=0
catalog-performance-browser exit=0
全站搜索交互通过，覆盖手机、桌面、子站面板、14 个范围、键盘、直达链接、空结果、延迟加载和失败重试。
site-search-browser exit=0
/teyvat/characters.html Tab 5: no visible focus indicator on input#query
Keyboard a11y: 52 pages, 388 forward stops, 18 skip links, 1 failed pages
a11y-browser exit=1
layout-rhythm-browser exit=0
navigation-scale-browser exit=0
night-mode-contrast-browser exit=0
home-images-browser exit=0
locator.click: Timeout 8000ms exceeded.
qqbot-browser exit=1
ds-proxy-browser exit=0
AssertionError [ERR_ASSERTION]: Navigation wraps at 1101
ai-workflow-browser exit=1
teyvat-browser exit=0
AssertionError [ERR_ASSERTION]: reset should restore the stopped scene
teyvat3d-browser exit=1
Pages: 17 Cases: 204 Passed: 204 Failed: 0 Dark text checks: 12082
site-matrix exit=0
```

工作区在本轮期间又出现了 flow 页面和命令面板相关测试。为核对 PCM26 的具体覆盖范围，临时启动器仅在 PCM26_ONLY=1 时把原键盘脚本的页面清单限定到 pcm26/，逐项断言不变。随后取消限定，单独复跑失败项和新出现的命令面板交互。两次键盘检查是独立的，下面分别保留输出。前一次全站检查有 52 页，后来扫描到 53 页。

```text
$env:PCM26_ONLY='1'
node tests/.pcm26-run/run.cjs a11y-browser
> node tests/a11y-browser.cjs
Keyboard a11y: 31 pages, 228 forward stops, 3 skip links, 0 failed pages
a11y-browser exit=0

Remove-Item Env:PCM26_ONLY
node tests/.pcm26-run/run.cjs qqbot-browser ai-workflow-browser teyvat3d-browser command-palette-browser a11y-browser
> node tests/qqbot-browser.cjs
locator.waitFor: Error: strict mode violation: locator('dialog') resolved to 2 elements:
qqbot-browser exit=1
> node tests/ai-workflow-browser.cjs
AssertionError [ERR_ASSERTION]: Navigation wraps at 1101
ai-workflow-browser exit=1
> node tests/teyvat3d-browser.cjs
AssertionError [ERR_ASSERTION]: reset should restore the stopped scene
teyvat3d-browser exit=1
> node tests/command-palette-browser.cjs
1440px · 14 个入口通过，索引按需读取，打开、关闭和焦点还原正常。
1440px · Ctrl/Meta+K、/、↑↓ 循环、Enter、Esc、主题、搜索、工具页、锚点和子站跳转通过。
1440px · 输入保护、中文组字、空结果、其他浮层、失败重试和延迟返回的新条目通过。
320px · 14 个入口通过，索引按需读取，打开、关闭和焦点还原正常。
320px · Ctrl/Meta+K、/、↑↓ 循环、Enter、Esc、主题、搜索、工具页、锚点和子站跳转通过。
320px · 输入保护、中文组字、空结果、其他浮层、失败重试和延迟返回的新条目通过。
command-palette-browser exit=0
> node tests/a11y-browser.cjs
/teyvat/characters.html Tab 5: no visible focus indicator on input#query
Keyboard a11y: 53 pages, 396 forward stops, 19 skip links, 1 failed pages
a11y-browser exit=1
```

PCM26 31 页、228 个正向焦点停靠点、3 个跳转链接，失败 0 页。新增的命令面板测试通过，含工作台和函数链接。全站 4 项未通过，复跑仍在下列范围外的位置失败。

- 全站键盘检查在 /teyvat/characters.html 第 5 次 Tab 找不到 input#query 的可见焦点。该页用父元素边框变色，测试识别轮廓或阴影。早一轮 /notice/ 也曾丢失焦点，后续没有再报。
- QQBot 首轮点击首页移动菜单超时，复跑进入 QQBot 后通用 dialog 定位同时匹配预览弹窗和命令面板。
- AI 工具入口测试在首页宽度 1101 px 时测到导航占两行，预期一行。
- 提瓦特 3D 测试的重置画布截图与初始截图不一致。

这些位置都不在本轮允许修改的 PCM26 脚本和样式范围内。未改其他子站、主页、既有测试或测试断言。

## 本地重测和交接

本轮目标是量出 PCM26 基线，降低长记录和连续输入的开销，保住原有交互。PCM26 的改动和验证已完成。全站 4 项仍需另行授权扩大范围才能修复。若继续处理全站，先执行 `python -m http.server 8765 --bind 127.0.0.1` 在仓库根启动预览，再在具备默认 Chromium 的测试环境执行 `node tests/a11y-browser.cjs` 复现全站焦点问题，其他失败脚本见上。

自动审批以策略限制拒绝了临时目录清理和逐项清理。本轮临时启动器、截图仍在 tests/.pcm26-run/，根目录还留有浏览器启动探测产生的一对 Playwright 临时目录，不属于交付代码。性能测试支持指定 Chrome，启动预览后在另一个终端运行以下命令即可。每次使用新上下文，支持通过 PCM26_PAGES 选择以逗号分隔的场景名。

```powershell
$env:SITE_BASE_URL='http://127.0.0.1:8765/'
$env:PLAYWRIGHT_CHANNEL='chrome'
$env:TEMP=(Resolve-Path tests).Path
$env:TMP=$env:TEMP
node tests/pcm26-perf.cjs
node tests/pcm26-perf-browser.cjs
```

交付改动为三个页面的内联脚本、两个新增测试和本报告。未改题目原文和内容索引，未提交、未推送。

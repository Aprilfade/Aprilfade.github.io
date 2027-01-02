# PCM26 审阅队列与修订对比

基线为 `43d39ee`，分支为 `style/selected-repo-identities`。只改 `pcm26/review/index.html`、`pcm26/history/index.html` 和两条已有浏览器回归。两条脚本均已由 `.github/workflows/browser-smoke.yml` 调用。未改研究数据、首页、资源、性能脚本或工作流，未提交、未推送。

## 复现与修复

- 审阅队列有 31 条投影和 10 条图谱关系。输入卡片原文 `Phase 26` 时，带有 `Phase 25 / Phase 26` 的 1 条记录和 3 条关系都搜不到。搜索串原先只追加了数字，现在也包含与卡片共用的阶段标签。用例覆盖大小写、首尾空格、第二阶段、类型与状态交集、空态计数和恢复。
- 320px 宽时，审阅页状态下拉框右边缘到 349px。函数证据和字段名也会超出内容区。工具栏控件宽度限制为容器宽度，卡片里的长标识符允许换行。回归检查 320px、360px 下整页及工具栏、卡片、证据框和标题的实际布局。
- 历史索引中 10 条记录共享两个提交。20 个面板原先只有 2 个不同的 ID，第二条记录按 Enter 会展开第一条记录的面板。现在以记录 ID 和完整 SHA 生成唯一 ID，按钮通过 `aria-controls` 定位面板，并同步 `aria-expanded`。
- 原生 `disabled` 让请求结束后的焦点落在 `BODY`。加载期间改用 `aria-disabled` 配合重复触发保护，请求结束时解除。回归在同一 SHA 的两条记录上分别展开，再用空格独立收起，还验证了等待期间连按 Enter、请求失败后收起重试。
- 两页索引请求进行中或已返回 503 时，原来的筛选监听器会用初始空数组重绘，覆盖加载或失败提示。现在首次成功渲染后才绑定监听器，首次渲染仍会读取提前输入的条件。

## 本地命令与实测

Windows PowerShell，Node v22.23.4，Playwright 1.56.1，Chromium 141.0.7390.37，均为 headless。沿用工作流中的 Python 静态服务与测试的 `SITE_BASE_URL`。此环境跨命令连接 8765 超时，实跑时由同一个 Node 父进程启动 Python 和测试，监听 8877，结束时关闭该服务。两页读取仓库里的真实 JSON，历史对比沿用测试对 GitHub API 和 raw 文件的本地拦截，没有验证在线 GitHub 响应。

```powershell
$env:PLAYWRIGHT_BROWSERS_PATH="$HOME\AppData\Local\ms-playwright"
$env:SITE_BASE_URL="http://127.0.0.1:8877/"
@'
const {spawn,spawnSync}=require('node:child_process')
const server=spawn('python3',['-u','-m','http.server','8877','--bind','127.0.0.1'],{windowsHide:true,stdio:['ignore','pipe','ignore']})
server.stdout.once('data',data=>{
  console.log(data.toString().trim())
  try {
    for(const file of ['tests/review-graph-closure-browser.cjs','tests/revision-diff-browser.cjs']){
      console.log('node '+file)
      if(spawnSync(process.execPath,[file],{stdio:'inherit',windowsHide:true}).status!==0)process.exitCode=1
    }
  } finally { server.kill() }
})
server.on('exit',code=>{if(code)process.exitCode=1})
'@ | node
```

原回归通过。先扩展测试，在未改页面上得到以下失败摘录。

```text
node tests/review-graph-closure-browser.cjs
AssertionError [ERR_ASSERTION]: Phase 26 should find the record and three edges tagged with a second phase
0 !== 4
node tests/revision-diff-browser.cjs
AssertionError [ERR_ASSERTION]: Enter should expand the comparison in the selected record
false !== true
```

只修阶段匹配和面板归属后，两个后续断言也分别复现。

```text
node tests/review-graph-closure-browser.cjs
AssertionError [ERR_ASSERTION]: review page should fit the viewport
349 !== 320
node tests/revision-diff-browser.cjs
AssertionError [ERR_ASSERTION]: keyboard focus should stay on the compare button
false !== true
```

补上换行、宽度和焦点修复后通过。随后用 Playwright 拦截索引请求返回 503，新增的两条失败状态断言在修复前输出如下节选。

```text
node tests/review-graph-closure-browser.cjs
AssertionError [ERR_ASSERTION]: filters must not hide a failed review request
  actual: '显示 0 / 0 条 · 队列为只读视图',
  expected: /HTTP 503/,
node tests/revision-diff-browser.cjs
AssertionError [ERR_ASSERTION]: sorting must not hide a failed history request
  actual: '显示 0 / 0 条研究记录 · 0 条文件修订',
  expected: /HTTP 503/,
```

最终两条回归退出码均为 0。

```text
Serving HTTP on 127.0.0.1 port 8877 (http://127.0.0.1:8877/) ...
node tests/review-graph-closure-browser.cjs
Graph relationship evidence review browser smoke passed: 10 edges, unresolved priority, links, Phase filters, empty/error states and narrow layouts.
node tests/revision-diff-browser.cjs
Revision diff browser smoke passed: field changes, index sync, independent panels for a shared SHA, keyboard focus, retry and error state.
```

## 补充验证

以下命令在仓库根目录运行，均通过。历史检查限于索引和页面接线，未对浅克隆中缺失的历史 Git 对象做验证。链接统计是运行时的工作区快照。

```text
node tests/revision-diff-integrity.cjs
Revision diff integrity passed: 10 records, 2 unique commits, on-demand field and index audit wired.
node tests/review-graph-closure-integrity.cjs
Graph relationship review integrity passed: 10 edges resolve to 10 source records and 15 entities.
node tests/link-integrity.cjs
Site link and asset integrity passed: 29 HTML pages, 1 CSS files, 396 local references and 99 fragment references checked.
node tests/data-integrity.cjs
PCM26 knowledge-base integrity passed: 10 research records, 8 functions, 17 database fields, 15 graph entities, 10 graph relationships, 10 revision-history records and 31 evidence-review items.
git diff --check -- pcm26/history/index.html pcm26/review/index.html tests/review-graph-closure-browser.cjs tests/revision-diff-browser.cjs
```

另用同一静态服务和临时 `node` 标准输入脚本做了以下 headless 探测，输出单列，不计入上述两条常驻回归。

- 遍历 5 种类型 × 5 种状态 × 4 种排序，对照未筛选列表检查来源集合与顺序。按 320、360、375、390、414、600、760、761、768、900、1024、1440px 检查页面与卡片、工具栏、统计栏的横向尺寸。
- 延迟放行真实 JSON，请求完成前分别输入 `Phase 26`、`phase-40-pak-index`。历史页再从无结果切到标题排序，清空搜索，检查每个按钮所指的面板。
- 核对审阅条目中标题与操作链接的一致性，按目标页面分组，检查 HTTP 状态及片段 ID 对应的元素是否有可见布局。

```text
Review: 100 filter/sort combinations passed; 12 viewport widths passed (320-1440px).
review 正在加载审阅队列… => 显示 4 / 41 条 · 队列为只读视图
history 正在加载历史记录… => 显示 1 / 10 条研究记录 · 2 条文件修订
History: all 20 button/panel pairs match after empty state and title sort.
Review links: 41 matching title/action pairs, 9 HTTP 200 pages, 35 visible fragment targets.
```

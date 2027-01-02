# 全站无障碍自动检查

全站 47 页，静态问题从 9 项降到 0 项。4 页只新增了 9 个 `aria-label`。写入时重读每个文件，逐个核对 ID 和原标签，撤去新增属性后与写入前的文件逐字节一致。没有改 `<head>`、图片地址或样式表。并行更新使部分行号后移，以下保留首轮位置，复查可按 ID 定位。

| 文件 | 补名称的控件 ID | 数量 |
| --- | --- | ---: |
| pcm26/cross-references/index.html | kind、coverage | 2 |
| pcm26/review/index.html | search、type、status、sort | 4 |
| pcm26/traceability/index.html | status、category | 2 |
| pcm26/workbench/index.html | search | 1 |

## 改前发现

`node --check scripts/audit-a11y.cjs` 无输出，`node scripts/audit-a11y.cjs` 退出码为 1。

```text
pcm26/cross-references/index.html:8:110 form-label <select>
pcm26/cross-references/index.html:8:285 form-label <select>
pcm26/review/index.html:2:3248 form-label <input>
pcm26/review/index.html:2:3319 form-label <select>
pcm26/review/index.html:2:3553 form-label <select>
pcm26/review/index.html:2:3832 form-label <select>
pcm26/traceability/index.html:25:108 form-label <select>
pcm26/traceability/index.html:25:380 form-label <select>
pcm26/workbench/index.html:2:5226 form-label <input>
Static a11y: 47 HTML pages, 9 issues
```

已核对控件内容。交叉引用页缺类型和覆盖状态，复核页缺搜索、类型、证据状态和排序，溯源页缺证据状态和研究领域，工作台缺搜索。其余已启用的静态规则未报错。

本机 Playwright 1.56.1 缺默认 Chromium，使用已安装的 Chrome 159.0.8154.113。开发检查时首轮有 6 页报警。逐个跟踪发现动态页面还在插入控件，搜索页自动聚焦，另有短页在最后一个链接之后回到第一个链接。改为等待本地请求完成、先从自动聚焦框退一步、到最后一个可用控件为止。改 HTML 前 `node tests/a11y-browser.cjs` 的稳定基线如下。

```text
Keyboard a11y: 47 pages, 356 forward stops, 14 skip links, 0 failed pages
```

33 页没有现成的跳转链接，包括 28 个 PCM26 页面（除 mods 和 phases 外）、404.html、search.html、sitemap.html、teyvat/timeline3d.html 和 works/index.html。需要新增锚点或调整模板，超出本轮属性修改范围。是否有其他绕过重复导航的方式还需逐页判断。

## 现有检查的改前结果

```text
node tests/link-integrity.cjs
Site link and asset integrity passed: 47 HTML pages, 13 CSS files, 681 local references and 229 fragment references checked.
node tests/function-field-coverage-integrity.cjs
Function-field coverage integrity passed: 4 registered edges, 6 unlinked functions, 13 unlinked fields; no dangling endpoints.
node tests/review-graph-closure-integrity.cjs
Graph relationship review integrity passed: 10 edges resolve to 10 source records and 15 entities.
node tests/traceability-integrity.cjs
Evidence traceability integrity passed: 10 source records, 8 functions, 17 fields, 10 graph edges, 6 tasks.
node tests/actionable-research-tasks.cjs
Actionable research task review passed: all six tasks remain open, retain explicit evidence boundaries, and have concrete verification steps.
```

`node tests/site-search-integrity.cjs` 首次遍历时有并行浏览器临时文件消失，报 `Error: ENOENT: no such file or directory, lstat`（省略临时路径）。改前重试输出为 `站内搜索校验通过，281 条，277 个地址，含新子站增量测试。`

## 已接入的检查

`.github/workflows/site-quality.yml` 运行静态规则样例和全站扫描。`.github/workflows/browser-smoke.yml` 复用原有 Playwright、Chromium 和预览服务。两个工作流用本机 Playwright 自带的 YAML 解析器读回，核对每条命令在对应任务中只出现一次。未运行远端 CI。

`scripts/audit-a11y.cjs` 只用 Node 内置模块，递归查找站点的 HTML 和 HTM，略过隐藏目录、依赖和临时浏览器目录。检查文档语言、图片 alt、按钮与链接名称、标题层级、重复 ID、表单标签、aria-labelledby 引用和 tabindex。允许装饰图空 alt，tabindex 按站点约定只用 0 和 -1。失败时打印文件、行、列和规则，退出码为 1。

`tests/a11y-browser.cjs` 在 1366 × 900、减少动态效果的桌面窗口中，每页按最多 8 次 Tab，再用 Shift+Tab 逐个返回。检查焦点是否可见、是否落入隐藏内容、是否提前循环或逆序。对已有 14 条跳转链接检查首个停靠点、Enter 后的正文目标和再按 Tab 的落点，移除这些链接会报错。其他页面新增同类链接也会检查。

## 改后复测

以下三个语法检查均无输出。静态规则样例含 1 个正常页面和 15 个反例。

```text
node --check scripts/audit-a11y.cjs
node --check tests/a11y-fixtures.cjs
node --check tests/a11y-browser.cjs
node tests/a11y-fixtures.cjs
Static a11y fixtures passed: valid page and 15 negative cases.
node scripts/audit-a11y.cjs
Static a11y: 47 HTML pages, 0 issues
```

本地复测由同一个 Node 进程启动预览和测试，结束后关闭预览。分开启动时当前环境的回环请求曾超时。等效的服务命令和 PowerShell 测试命令如下，CI 用原有的 Chromium。

```text
python -u -m http.server 8765 --bind 127.0.0.1
$env:PLAYWRIGHT_CHANNEL='chrome'
node tests/a11y-browser.cjs
Keyboard a11y: 47 pages, 356 forward stops, 14 skip links, 0 failed pages
```

另外用 `node` 从标准输入运行一次性 Playwright 验证。对表中 9 个 ID 分别与 `getByRole('searchbox' 或 'combobox', { name, exact: true })` 取交集。按此次拟定的名称，改前、改后输出分别为

```text
Named searchboxes and comboboxes: 0/9
Named searchboxes and comboboxes: 9/9
```

同一检查函数还在内存中跑了 6 个刻意构造的反例，用 Playwright 拦截本地测试页，不写入站点。分别检测到了取消焦点线、拦截 Tab、跳转目标缺失、跳转链接排在第二位、控件在屏幕外、拦截 Shift+Tab。

```text
Detected: hidden ring
Detected: trap
Detected: skip target
Detected: skip order
Detected: offscreen
Detected: reverse
```

工作流解析、关联测试和差异检查的输出如下。差异检查未发现空白错误。

```text
node  （读取 playwright-core/lib/utilsBundle 的 yaml.parse，按任务统计 run 中的新增命令）
site-quality.yml parsed: 2 a11y commands present exactly once
browser-smoke.yml parsed: 1 a11y commands present exactly once
node tests/function-field-coverage-integrity.cjs
Function-field coverage integrity passed: 4 registered edges, 6 unlinked functions, 13 unlinked fields; no dangling endpoints.
node tests/review-graph-closure-integrity.cjs
Graph relationship review integrity passed: 10 edges resolve to 10 source records and 15 entities.
node tests/traceability-integrity.cjs
Evidence traceability integrity passed: 10 source records, 8 functions, 17 fields, 10 graph edges, 6 tasks.
node tests/actionable-research-tasks.cjs
Actionable research task review passed: all six tasks remain open, retain explicit evidence boundaries, and have concrete verification steps.
node tests/site-search-integrity.cjs
站内搜索校验通过，281 条，277 个地址，含新子站增量测试。
git diff --check -- pcm26/cross-references/index.html pcm26/review/index.html pcm26/traceability/index.html pcm26/workbench/index.html .github/workflows/site-quality.yml .github/workflows/browser-smoke.yml
diff check exit=0
```

原有链接检查在改后扫到了并行任务的临时副本。原命令退出码 1，首行及按路径汇总如下。

```text
node tests/link-integrity.cjs
Site link and asset integrity failed (63 issue(s)):
link-integrity exit 1 reported 63 in .media2-qa/orig/ 63 elsewhere 0
```

只在单次诊断进程里排除该临时目录后，正式站点 47 页通过。没有修改旧测试或其他任务的文件。

```powershell
@'
const fs = require('node:fs');
const read = fs.readdirSync;
fs.readdirSync = (dir, opts) => read(dir, opts).filter(e => (e.name || e) !== '.media2-qa');
require('./tests/link-integrity.cjs');
'@ | node
```

```text
Site link and asset integrity passed: 47 HTML pages, 14 CSS files, 722 local references and 245 fragment references checked.
```

静态名称和焦点样式判断都是近似检查。未穷举每页后续 Tab、所有弹窗状态或脚本生成的控件，未做读屏器、其他浏览器和人工实机验证。自动检查通过不能证明全站符合 WCAG。

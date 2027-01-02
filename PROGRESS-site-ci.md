# 主页站 CI 核对

只改了 `.github/workflows/site-quality.yml`、`.github/workflows/browser-smoke.yml` 和本报告。没改页面、数据、测试或脚本，没装依赖、没提交。包含 Git 尚未跟踪的文件。

收尾清点共 47 个脚本。41 个测试都有直接步骤，6 个 scripts 中 2 个直接运行、2 个仅检查语法、2 个由测试间接运行。14 个测试、4 个脚本和它们使用的新页面及数据仍未被 Git 跟踪，合入时须一起带上。单独合入 workflow 会找不到文件。

**工作区当前有一处内容未同步。** 新增搜索测试接入前通过，复跑时并行加入了 `works/`，内存生成 259 条，现有索引 258 条。检查正确报出过期，未改写索引。另有两处原有的本地失败，分别与浅克隆和 CRLF 相关。浏览器原有 12 项与新增 9 项均实跑通过。

## 哪些漏了

起步清点 41 个 tests 和 5 个 scripts，6 个 workflow 直接调用了其中 28 个，另有 1 个通过测试调用。下表标“新增”的命令就是补入的位置，改前没有直接步骤。原来漏接且在本地通过的有 6 个静态测试、8 个浏览器测试和 1 个性能检查。另有导出脚本只能做语法检查。盘点过程中并行新增的站点地图生成器也单列在表内。

- 原先的 `unified-search.cjs` 和 `search-browser.cjs` 检查 PCM26。新增的两条 `site-search-*` 才覆盖全站搜索。静态测试核对索引、目标大小写和命中结果，浏览器测试在桌面和窄屏上检查各子站搜索入口。bililive、exesystem、releases 还有通用链接检查，未发现各自的专项交互测试。QQBot 和 AI 另有独立的静态和浏览器检查。
- `scripts/build-search-index.cjs` 现在由 `site-search-integrity.cjs` 调用 `build()`，与已有索引逐项比对。直接运行生成器会覆盖文件，可能掩盖索引过期。`scripts/sync-research-projections.cjs` 早已由 `projection-sync.cjs` 在临时数据上验证。`scripts/preview-research-projections.cjs` 同时有直接步骤和 `projection-preview.cjs` 覆盖。
- `node --check scripts/export-teyvat.cjs` 仅解析 JavaScript。工作区没有原始章节表、剧情全览与原始 JSONL 档案，不能在 CI 无条件执行 `node scripts/export-teyvat.cjs <档案根目录> --check`。已导出的十份数据由 `teyvat-integrity.cjs` 实测。3D 数据、几何和浏览器 WebGL 回退另测。3D 的可选原表参数、PCM26 的外部源文档参数均未传，未验证源档复现。
- `scripts/build-sitemap.cjs` 是写入式生成器，未直接执行 CLI。本机调用 `build()` 只在内存比较排序后的路径，输出 `sitemap routes: generated=43 published=43 equal=true`。未按文件修改时间比对 lastmod，检出后的时间可能变化。
- 浏览器复用同一 job 的 Node 22、`npm install --no-save --no-package-lock playwright@1.56.1`、`npx playwright install --with-deps chromium` 和带就绪检查的静态服务。3D 脚本已有 SwiftShader 参数。性能脚本设 `PERF_RUNS: '3'`，10 种配置共 30 次页面加载，保留多次请求载荷一致性校验。旧、新检查分批耗时约 209 秒、160 秒，job 从 12 分钟调到 18 分钟，额外留出约两倍于本机新增耗时的预算。安装耗时和 Linux 软件渲染速度未实测。
- 两个 workflow 仍覆盖目标为 main 的 PR、main 和 design/teyvat-premium 的 push 以及手动触发。静态 workflow 还覆盖 feat/prerelease-publishing 的 push。保留原有失败即停的行为。表中“线上另跑”对应 `live-pages-smoke.yml` 的 3 条重复调用。Lighthouse 的两个审计不执行这些脚本，两个发布流程也没有调用。

### site-quality.yml · static-quality

| 改动 | 命令 | Step |
|---|---|---|
| 已有 | `node tests/data-integrity.cjs` | Validate PCM26 research knowledge base |
| 已有 | `node tests/actionable-research-tasks.cjs` | Validate actionable research task next steps |
| 已有 | `node tests/unified-search.cjs` | Validate unified research search catalogues |
| 新增 | `node tests/site-search-integrity.cjs` | Check site-wide search index freshness and destinations |
| 新增 | `node --check scripts/build-sitemap.cjs` | Check sitemap generator syntax |
| 新增 | `node tests/pcm26-project-integrity.cjs` | Validate PCM26 project pages |
| 新增 | `node tests/qqbot-integrity.cjs` | Validate QQBot page and homepage links |
| 新增 | `node tests/ai-workflow-integrity.cjs` | Validate AI workflow notes and links |
| 新增 | `node --check scripts/export-teyvat.cjs` | Check Teyvat exporter syntax |
| 新增 | `node tests/teyvat-integrity.cjs` | Validate published Teyvat data and links |
| 新增 | `node tests/teyvat3d-integrity.cjs` | Validate Teyvat 3D chapters and geometry |
| 已有 | `node scripts/preview-research-projections.cjs --check` | Check research projection preview |
| 已有 | `node tests/projection-preview.cjs` | Verify projection preview never writes data |
| 已有 | `node tests/projection-sync.cjs` | Verify projection sync safety and field preservation |
| 已有 | `node tests/data-integrity-fixtures.cjs` | Verify knowledge-base integrity rejects invalid fixtures |
| 已有 | `node tests/research-history-integrity.cjs` | Verify revision history against Git commits |
| 已有 | `node tests/research-detail-page-integrity.cjs` | Verify canonical research records match static detail pages |
| 已有 | `node tests/research-detail-page-fixtures.cjs` | Verify page synchronization rejects stale fixtures |
| 已有 | `node tests/link-integrity.cjs` | Audit every local page, fragment and asset reference |
| 已有 | `node tests/traceability-integrity.cjs` | Validate evidence traceability source chains |
| 已有 | `node tests/function-field-coverage-integrity.cjs` | Validate function-field coverage report |
| 已有 | `node tests/review-graph-closure-integrity.cjs` | Validate graph relationship evidence review |
| 已有 | `node tests/revision-diff-integrity.cjs` | Validate research revision diff audit |
| 已有 | `node tests/v06-evidence-audit.cjs` | Validate v0.6 evidence audit documentation |

### browser-smoke.yml · chromium-smoke

| 改动 | 命令 | Step |
|---|---|---|
| 已有 | `node tests/browser-smoke.cjs` | Exercise desktop and compatibility interactions<br>线上另跑 Exercise the live production site |
| 已有 | `node tests/layout-rhythm-browser.cjs` | Audit homepage section rhythm |
| 已有 | `node tests/navigation-scale-browser.cjs` | Audit desktop navigation scale |
| 已有 | `node tests/night-mode-contrast-browser.cjs` | Audit night-mode project label contrast |
| 新增 | `node tests/home-images-browser.cjs` | Check responsive homepage images and preload reuse |
| 新增 | `node tests/site-search-browser.cjs` | Exercise site-wide search and subsite entry points |
| 新增 | `node tests/qqbot-browser.cjs` | Exercise QQBot navigation and gallery |
| 新增 | `node tests/ds-proxy-browser.cjs` | Exercise the offline ds-proxy demo |
| 新增 | `node tests/ai-workflow-browser.cjs` | Exercise AI workflow navigation and notes |
| 新增 | `node tests/teyvat-browser.cjs` | Exercise Teyvat reading and cross-links |
| 新增 | `node tests/teyvat3d-browser.cjs` | Exercise the Teyvat 3D timeline and WebGL fallback |
| 新增 | `node tests/pcm26-project-browser.cjs` | Exercise PCM26 project pages without JavaScript |
| 已有 | `node tests/traceability-browser.cjs` | Exercise evidence traceability page |
| 已有 | `node tests/function-field-coverage-browser.cjs` | Exercise function-field coverage report |
| 已有 | `node tests/review-graph-closure-browser.cjs` | Exercise graph relationship evidence review |
| 已有 | `node tests/revision-diff-browser.cjs` | Exercise research revision diff audit |
| 已有 | `node tests/search-browser.cjs` | Exercise PCM26 unified search |
| 已有 | `node tests/record-evidence-browser.cjs` | Exercise research record evidence panels<br>线上另跑 Verify all live research record evidence panels |
| 已有 | `node tests/research-navigation-browser.cjs` | Audit archive-to-source navigation paths<br>线上另跑 Verify live archive-to-source navigation |
| 已有 | `node tests/catalog-performance-browser.cjs` | Measure catalog payload and loading budget |
| 新增 | `node scripts/measure-site-perf.cjs` | Measure site performance and check payload consistency |

## 本地复核

用 PowerShell 的 `Get-ChildItem tests,scripts -Recurse -File` 清点，和 6 个 YAML 解析出的 `jobs.*.steps[*].run` 对照，识别 `node` 与 `node --check`，另查 `require` 和子进程调用。逐项和 Git 索引内的原 workflow 比较，检查旧步骤原样保留、触发与权限未改、脚本所属 job、重名及重复执行。路径按 `fs.readdirSync(dir).includes(part)` 逐段精确匹配，含 8 个子站首页、搜索和 3D 资源以及 PCM26 两个项目页。两个工作流的 `git diff --check -- .github/workflows` 无输出。

YAML 解析使用本机 Playwright 1.56.1 自带的解析器，无需安装。可从根目录执行下列命令。

```powershell
node -e "const fs=require('node:fs'),path=require('node:path'),yaml=require(path.join(path.dirname(require.resolve('playwright-core/package.json')),'lib/utilsBundle.js')).yaml;for(const name of fs.readdirSync('.github/workflows').filter(f=>/\.ya?ml$/.test(f))){const w=yaml.parse(fs.readFileSync('.github/workflows/'+name,'utf8'));if(!w.on||!w.jobs)throw Error(name);console.log(name,Object.values(w.jobs).flatMap(j=>j.steps).length,'steps OK')}"
```

下方先列语法检查和解析输出，再列比对摘要。未跑 GitHub Actions、Ubuntu、安装步骤、线上检测、Lighthouse 或发布流程。YAML 解析不能证明 GitHub 端的运行结果。

```text
search: generated=259 published=258 equal=false updated entries=2 under works
works/gallery.js present: true
node --check scripts/build-search-index.cjs exit=0
node --check scripts/build-sitemap.cjs exit=0
node --check scripts/export-teyvat.cjs exit=0
node --check scripts/measure-site-perf.cjs exit=0
node --check scripts/preview-research-projections.cjs exit=0
node --check scripts/sync-research-projections.cjs exit=0
browser-smoke.yml steps=26 direct=21
lighthouse.yml steps=9 direct=0
live-pages-smoke.yml steps=6 direct=3
publish-release.yml steps=2 direct=0
release-notes-sync.yml steps=2 direct=0
site-quality.yml steps=27 direct=24
scripts=47 direct=45 unmatched=2 bad paths=0
scripts/build-search-index.cjs
scripts/sync-research-projections.cjs
site-quality.yml old steps retained=19 new=8 triggers and permissions unchanged
browser-smoke.yml old steps retained=17 new=9 triggers and permissions unchanged
tests direct=41 scripts direct=4 indirect=2 wrong job/duplicate=0
timeout=18 min PERF_RUNS=3
case matches: 47 scripts, 8 subsite index files, 10 search/3D/PCM26 targets
untracked: tests=14 scripts=4
browser-smoke.yml 26 steps OK
lighthouse.yml 9 steps OK
live-pages-smoke.yml 6 steps OK
publish-release.yml 2 steps OK
release-notes-sync.yml 2 steps OK
site-quality.yml 27 steps OK
git diff --check exit=0
```

### 接入前跑了什么

PowerShell 下从仓库根目录执行。下列为命令、退出码、毫秒数和原输出。浏览器指向已有的 Playwright 缓存，用 Python 的 `ThreadingHTTPServer` 加 `SimpleHTTPRequestHandler` 在 127.0.0.1 的空闲端口服务仓库根目录，子进程 `SITE_BASE_URL` 指向该端口。可用 `python -B -m http.server 8765 --bind 127.0.0.1` 和脚本的默认地址复跑。临时目录放在 `.github` 内，旧测试截图写到独立临时目录，清理后没有覆盖已有截图。

```text
node -v
v22.23.4
node tests/ai-workflow-integrity.cjs [0, 94ms] PASS AI workflow: both entries, canonical, sitemap, references and 4 notes.
node tests/pcm26-project-integrity.cjs [0, 87ms] PCM26 project pages passed: routes, IDs, handover rows, verification limits and static markup.
node tests/qqbot-integrity.cjs [0, 120ms] PASS QQBot and homepage: 68 local references, JSON-LD, 3 scripts, 3 screenshots.
node tests/site-search-integrity.cjs [0, 448ms] 站内搜索校验通过，258 条，254 个地址，含新子站增量测试。
node tests/teyvat-integrity.cjs [0, 203ms] 提瓦特校验通过 · 8 卷，50 条任务及 1 行待补，100 段对白，51 条词条，10 份 JSON 共 73221 B，172 处本地引用。
node tests/teyvat3d-integrity.cjs [0, 234ms] Teyvat 3D passed: 8 volumes, 50 entries, 17 meshes, 15504 triangles.
node --check scripts/export-teyvat.cjs [0, 82ms]
static checks: 7 failed: 0

node tests/ds-proxy-browser.cjs [0, 15237ms] PASS ds-proxy: navigation, layout, local demo, keyboard, return link and script-free content.
node tests/site-search-browser.cjs [0, 11697ms] 全站搜索交互通过，覆盖手机、桌面、全部入口、筛选、键盘、直达链接和加载失败。
node tests/home-images-browser.cjs [0, 6958ms] Homepage image selection, preload reuse and shared badge passed at six screen settings.
node tests/qqbot-browser.cjs [0, 17362ms] PASS QQBot: both homepage entries, navigation, image decoding, gallery, keyboard and no-JS fallback.
node tests/ai-workflow-browser.cjs [0, 21834ms] PASS AI workflow: navigation, archive, tool list, keyboard, return trip, night mode and no JS.
node tests/pcm26-project-browser.cjs [0, 14974ms] PCM26 project pages passed without JS: both entries, links, keyboard, rewards and 10 widths.
node tests/teyvat-browser.cjs [0, 8658ms] PASS 提瓦特 · 7 种宽度、按页取数、跨幕阅读、双向词条、筛选、待补、错链和失败重试
node tests/teyvat3d-browser.cjs [0, 21291ms] Teyvat 3D browser checks passed with Chromium 141.0.7390.37.
$env:PERF_RUNS='3'
node scripts/measure-site-perf.cjs [0, 42333ms] / 1440 900 1 3 6 352692 63 240
/ 390 844 2 3 6 352692 61 209
/ 390 844 3 3 6 442842 309 391
/ 1440 900 2 3 6 442842 240 309
/pcm26/ 1440 900 1 3 5 62459 167 167
/pcm26/search/ 1440 900 1 3 5 42063 19 19
/pcm26/workbench/ 1440 900 1 3 2 42277 22 81
/pcm26/review/ 1440 900 1 3 4 44610 19 76
/pcm26/traceability/ 1440 900 1 3 6 51904 22 87
/pcm26/records/phase-40-pak-index/ 1440 900 1 3 4 30015 29 30
browser checks: 9 failed: 0 elapsed: 160347ms
```

性能输出从每行 JSON 摘录 `route width height dpr runs requests bytes dcl load`，后两列为毫秒。最初 Playwright 默认缓存下缺可执行文件。试用系统 Chrome 159 时 `ds-proxy-browser.cjs` 报 `AssertionError [ERR_ASSERTION]: The interactive example should stay offline`，该轮 9 项有 1 项失败。随后通过 `PLAYWRIGHT_BROWSERS_PATH` 指向机器已有的配套缓存，使用脚本原始启动方式得出上表。CI 保留原本固定版本，不使用系统 Chrome。

### 原有步骤与并行改动

原有静态脚本改前共跑 16 项，15 项通过。提取 YAML 内 `Validate the static site` 的 Node 代码用 `node -` 另跑。以下摘录失败首行和本机诊断。

```text
static checks: 16 failed: 1
node tests/research-history-integrity.cjs
Research revision history validation failed:
1. history record phase-25-26-coach-schema: commit does not exist in repository: 32e31f46bad835746e89e4bc12d4a28affcf3783
git rev-parse --is-shallow-repository
true
git rev-list --count HEAD
12
Validate the static site [1] 1. Release workflow must require a manual workflow_dispatch trigger
git ls-files --eol -- .github/workflows/publish-release.yml
i/lf    w/crlf  attr/                  .github/workflows/publish-release.yml
publish-release marker: worktree=false index=true normalized_equal=true
```

原静态 job 的 checkout 已用 `fetch-depth: 0`。内联检查逐字匹配 `on:\n  workflow_dispatch:`，本地 CRLF 工作树不匹配，`git show :.github/workflows/publish-release.yml` 的 LF 内容匹配。没有补拉历史、跳过断言或改换行。完整历史和 Linux 检出有望消除这两项本机差异，未在 Actions 确认。

旧浏览器步骤按上表的 12 条已有命令在本机跑过，汇总输出为 `browser checks: 12 failed: 0 elapsed: 209368ms`。没有访问线上站。

改后第一次全量静态复跑期间，另一路刚加入 `works/`，发现以下变化。没有替其他工作改动索引、数据或页面。

```text
node tests/site-search-integrity.cjs
AssertionError [ERR_ASSERTION]: 索引过期，请运行 node scripts/build-search-index.cjs
search: generated=259 published=258 equal=false updated entries=1 under works
node tests/link-integrity.cjs
Site link and asset integrity failed (1 issue(s)):
1. works/index.html: missing local target (src): ./gallery.js
```

### 改后复跑

静态命令从改后 YAML 中提取，逐个独立执行，失败时继续收集结果。内联检查也单独执行。下面按命令摘录首行或首条错误，末尾总数仅含直接脚本。链接检查复跑已通过。浏览器按 YAML 顺序复跑新增的 9 条，性能采样次数读取自该步骤的 env。

```text
Validate the static site [1] 1. Release workflow must require a manual workflow_dispatch trigger
node tests/data-integrity.cjs [0, 137ms] PCM26 knowledge-base integrity passed: 10 research records, 8 functions, 17 database fields, 15 graph entities, 10 graph relationships, 10 revision-history records and 31 evidence-review items.
node tests/actionable-research-tasks.cjs [0, 107ms] Actionable research task review passed: all six tasks remain open, retain explicit evidence boundaries, and have concrete verification steps.
node tests/unified-search.cjs [0, 151ms] Unified search catalogue checks passed: 4 catalogues, 41 indexed items, unique IDs and navigation targets.
node tests/site-search-integrity.cjs [1, 487ms]
AssertionError [ERR_ASSERTION]: 索引过期，请运行 node scripts/build-search-index.cjs
node --check scripts/build-sitemap.cjs [0, 145ms]
node tests/pcm26-project-integrity.cjs [0, 107ms] PCM26 project pages passed: routes, IDs, handover rows, verification limits and static markup.
node tests/qqbot-integrity.cjs [0, 144ms] PASS QQBot and homepage: 70 local references, JSON-LD, 3 scripts, 3 screenshots.
node tests/ai-workflow-integrity.cjs [0, 108ms] PASS AI workflow: both entries, canonical, sitemap, references and 4 notes.
node --check scripts/export-teyvat.cjs [0, 106ms]
node tests/teyvat-integrity.cjs [0, 252ms] 提瓦特校验通过 · 8 卷，50 条任务及 1 行待补，100 段对白，51 条词条，10 份 JSON 共 73577 B，173 处本地引用。
node tests/teyvat3d-integrity.cjs [0, 238ms] Teyvat 3D passed: 8 volumes, 50 entries, 17 meshes, 15504 triangles.
node scripts/preview-research-projections.cjs --check [0, 81ms] {
  "mode": "read-only",
  "changes": []
}
node tests/projection-preview.cjs [0, 411ms] Projection preview: clean, stale and check-mode cases passed without changing any JSON file.
node tests/projection-sync.cjs [0, 492ms] Projection sync tests passed: preview-only, confirmation gate, allow-listed updates and workspace-field preservation.
node tests/data-integrity-fixtures.cjs [0, 4329ms] PASS reject evidence status escalation
node tests/research-history-integrity.cjs [1, 1567ms]
Research revision history validation failed:
1. history record phase-25-26-coach-schema: commit does not exist in repository: 32e31f46bad835746e89e4bc12d4a28affcf3783
node tests/research-detail-page-integrity.cjs [0, 121ms] Canonical research/detail-page synchronization passed: 10 records; title, ID, summary, evidence and boundary match.
node tests/research-detail-page-fixtures.cjs [0, 843ms] PASS reject canonical summary changed without static page refresh
node tests/link-integrity.cjs [0, 811ms] Site link and asset integrity passed: 46 HTML pages, 12 CSS files, 604 local references and 201 fragment references checked.
node tests/traceability-integrity.cjs [0, 110ms] Evidence traceability integrity passed: 10 source records, 8 functions, 17 fields, 10 graph edges, 6 tasks.
node tests/function-field-coverage-integrity.cjs [0, 196ms] Function-field coverage integrity passed: 4 registered edges, 6 unlinked functions, 13 unlinked fields; no dangling endpoints.
node tests/review-graph-closure-integrity.cjs [0, 104ms] Graph relationship review integrity passed: 10 edges resolve to 10 source records and 15 entities.
node tests/revision-diff-integrity.cjs [0, 107ms] Revision diff integrity passed: 10 records, 2 unique commits, on-demand field and index audit wired.
node tests/v06-evidence-audit.cjs [0, 100ms] v0.6 evidence audit passed: 10 graph edges and 4 function-field edges are represented with resolvable sources.
static checks: 24 failed: 2

node tests/home-images-browser.cjs [0, 7065ms] Homepage image selection, preload reuse and shared badge passed at six screen settings.
node tests/site-search-browser.cjs [0, 9322ms] 全站搜索交互通过，覆盖手机、桌面、全部入口、筛选、键盘、直达链接和加载失败。
node tests/qqbot-browser.cjs [0, 10957ms] PASS QQBot: both homepage entries, navigation, image decoding, gallery, keyboard and no-JS fallback.
node tests/ds-proxy-browser.cjs [0, 15932ms] PASS ds-proxy: navigation, layout, local demo, keyboard, return link and script-free content.
node tests/ai-workflow-browser.cjs [0, 13226ms] PASS AI workflow: navigation, archive, tool list, keyboard, return trip, night mode and no JS.
node tests/teyvat-browser.cjs [0, 6940ms] PASS 提瓦特 · 7 种宽度、按页取数、跨幕阅读、双向词条、筛选、待补、错链和失败重试
node tests/teyvat3d-browser.cjs [0, 18861ms] Teyvat 3D browser checks passed with Chromium 141.0.7390.37.
node tests/pcm26-project-browser.cjs [0, 4430ms] PCM26 project pages passed without JS: both entries, links, keyboard, rewards and 10 widths.
node scripts/measure-site-perf.cjs [0, 37432ms] / 1440 900 1 3 6 352829 48 56
/ 390 844 2 3 6 352829 51 59
/ 390 844 3 3 6 442979 268 334
/ 1440 900 2 3 6 442979 40 47
/pcm26/ 1440 900 1 3 5 62459 141 141
/pcm26/search/ 1440 900 1 3 5 42063 25 25
/pcm26/workbench/ 1440 900 1 3 2 42277 25 90
/pcm26/review/ 1440 900 1 3 4 44610 21 64
/pcm26/traceability/ 1440 900 1 3 6 51904 19 68
/pcm26/records/phase-40-pak-index/ 1440 900 1 3 4 30015 118 118
browser checks: 9 failed: 0 elapsed: 124170ms
```

TASK_DONE

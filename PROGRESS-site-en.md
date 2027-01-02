# 英文首页 · 2027-01-02

站点根就是当前目录。`en/index.html` 对应 `/en/`，本轮在中文首页的 `.site-nav` 里给搜索链接旁边加了一行「中 / EN」。英文页的「中文」指向 `../`。没有改其他中文正文，也没有提交、推送、安装依赖或启动游戏。

英文页从读者想做的事出发。用解雇教练时数据库会发生什么引出 PCM26 研究，把原理、进度和下载分开。工具部分写了怎样从弹幕找到剪辑点、管理直播和群聊、组卷和查证 AI 摘要。最后两个入口分别通向有剧透提示的剧情档案和可以转动的微缩模型，页脚另有个人资料、书签、年表、元素主题、更新志、建站说明和导览。页首已说明详情页为中文。

- 定位和视觉依据是 README、首页及其展示简介。具体例子核对了 `pcm26/records/staff-hire-fire-flow/`、`pcm26/mods/`、`pcm26/phases/`、`releases/`，以及 `bililive/`、`ds-proxy/`、`qqbot/`、`exesystem/`、`ai/`、`teyvat/`、`works/` 等页面。没有把研究目标写成已发布功能。
- `en/style.css` 和 `en/hills.svg` 只给英文页使用。插画、模型截图、图标均取自站内，字体走系统。绝对地址仅用于本站 canonical、社交元数据。正文和导航直接写在 HTML 里。
- `scripts/build-site-guide.cjs` 的原有排除条件增加了 `/en/`。这是语言副本，按默认规则会改写中文 `sitemap.html` 和 `404.html`。XML 地图和搜索索引仍正常收录。并行构建已生成 `/en/` 后，我在定稿时只刷新了搜索索引里变化的两条英文记录，并逐条对照生成器。
- 同时有其他任务在写这个工作区。英文页多了一行站内命令面板引用，支持英文，已保留。实测它会盖住部分页脚链接，我在英文 CSS 里仅在按钮存在时给页脚留出空间。中文页上其他任务添加的面板、PWA 等改动没有回退。

## 怎么核对改动范围

我写首页前先核对当时的文件摘要，写入后立即在内存中去掉新增行再与原字节比较。原文件有 421 个 CRLF，SHA-256 为 `7f7ba16c29b0250ea1f4d67ad52be09e7424557285dffb8ef3fd6a1135bf954b`。下列是写入时和随后复查时的输出节选。并行任务又更新了首页，当前整份文件相对最初快照还包含其他差异。

```text
Header link added, original bytes preserved: true
Guide excludes the alternate homepage: true
English search entries: 4 refreshed: 2 unrelated rows changed: 0
EN html []
EN a11y []
Anchors: 30 local, case and fragment checked. Same-site metadata URLs: 4
English search: /en/ /en/#research /en/#projects /en/#worlds
English sitemap entry matches build.
No duplicate English entry in the Chinese site guide or 404 page.
EN language link: 1 line
Chinese guide exclusion intact: true
```

## 浏览器实测

沿用已有 Playwright 和本机 Chrome。临时目录限制在工作区。用 Node 在回环地址提供静态文件，在浏览器上下文拦截外网请求。英文页检查记录请求本身，外部请求数为零。以下是 PowerShell 入口及原始输出节选。

```text
$env:TEMP = $env:TMP = (Get-Location).Path
$env:MATRIX_CHANNEL = 'chrome'
node tests/site-matrix.cjs
Pages: 15 Cases: 180 Passed: 180 Failed: 0 Dark text checks: 10818
```

改完再跑同一条命令，含英文页的结果如下。

```text
│ 8       │ '/en/'           │ 'ok/ok' │ 'ok/ok' │ 'ok/ok' │ 'ok/ok' │ 'ok/ok' │ 'ok/ok' │
Pages: 17 Cases: 204 Passed: 204 Failed: 0 Dark text checks: 12082
```

冒烟测试用 `node` 从标准输入加载本地静态服务和 Chrome 启动配置，再调用 `require('./tests/browser-smoke.cjs')`，设置 `SITE_BASE_URL` 指向该服务。机器上没有 Playwright 默认的 Chromium 可执行文件。没有改测试脚本。前后各跑一遍，以下输出完全相同。

```text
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
exit 0
```

还在同一启动配置下用 Playwright 分别开关脚本，检查跳转、导航、图片解码、链接 HTTP 状态和锚点。18 个宽度覆盖 320 到 2560 像素，中文头部单独检查 32 个宽度。

```text
Chinese header, widths 32 issues 0
ZH -> EN -> ZH passed, 390px, JS enabled
exit 0
light 18 widths, JS disabled, skip link OK, all images decoded, remote requests 0 HTTP failures 0
30 links, 27 unique destinations, all local, HTTP 200 and fragment IDs checked
EN -> ZH passed with JS disabled, ZH return href checked
dark 18 widths, JS disabled, skip link OK, all images decoded, remote requests 0 HTTP failures 0
320px: links obscured 0
390px: links obscured 0
768px: links obscured 0
1280px: links obscured 0
1440px: links obscured 0
2560px: links obscured 0
English palette control: Open command palette
English landing with JS: remote requests 0 HTTP failures 0 JS errors 0
```

禁用脚本时可以直接打开英文页、使用所有入口并返回中文页。此时中文页原有的 `#introScreen` 会挡住鼠标，点击 EN 超时，日志是 `<div id="introScreen" aria-hidden="true" class="intro-screen">…</div> intercepts pointer events`。没有改开场逻辑。开脚本时已点通中英往返。以上是本机 Chrome 测试，未部署、未用手机实机测试。

## 链接与索引

```powershell
node -e "const s=require('node:fs').readFileSync('en/index.html','utf8'); for(const t of ['html','a11y'])console.log('EN',t,JSON.stringify(require('./scripts/audit-'+t+'.cjs').audit(s)))"
node -e "const j=require('./search-index.json');console.log('English search:',j.filter(x=>x.url.startsWith('/en/')).map(x=>x.url).join(' '))"
node scripts/build-site-guide.cjs --check
node tests/link-integrity.cjs
node tests/site-search-integrity.cjs
```

```text
EN html []
EN a11y []
English search: /en/ /en/#research /en/#projects /en/#worlds
全站导览 8 个板块，48 个页面，404 含 12 个子站。
两页与磁盘一致。
Site link and asset integrity passed: 52 HTML pages, 20 CSS files, 867 local references and 300 fragment references checked.
站内搜索校验通过，844 条，299 个地址，含新子站增量测试。
```

## 同一组 29 项检查

基线 28 项通过。收尾复跑 24 项通过，5 项失败。临时文件放在工作区，未改测试或拉取 Git 历史。

- 研究历史测试在开始和结束时都找不到同两个提交。`git rev-parse --is-shallow-repository` 返回 `true`，`git rev-list --count HEAD` 返回 `12`。
- 两个构建检查都停在 `changelog/check.cjs`，该检查禁止更新志里有脚本，并行改动给更新志加入了命令面板。单跑中文导览一致性、搜索索引和链接检查通过。
- HTML 审计报告 `teyvat/characters.html` 的三个表单控件缺名称。SEO 审计报告同一页缺元数据，以及 `pcm26/flow/index.html` 的 `og:type` 不符合规则。这两页是在基线之后出现的。审计未报告英文页问题。
- 遵守只在中文首页添加语言行的边界，未修改这些页面或放宽校验。并行工作期间出现过缺失的命令面板资源和过期的其他子站搜索记录，末次链接及搜索检查均已通过。

前后有变化的输出分别列在下面。命令后括号是退出码，长异常只摘取定位失败所需的行。

**改动前**

```text
> node scripts/build-site.cjs --check (exit 0)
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
> node tests/build-site.cjs (exit 0)
PASS: --check stopped before running any step. build-site: 缺少脚本 scripts/build-search-index.cjs
PASS: build stopped before running any step. build-site: 缺少脚本 scripts/build-search-index.cjs
PASS: --check left 7 files and their timestamps unchanged.
> node scripts/audit-html.cjs (exit 0)
HTML audit: 48 pages, 0 issues
> node scripts/audit-a11y.cjs (exit 0)
Static a11y: 48 HTML pages, 0 issues
> node scripts/audit-seo.cjs (exit 0)
SEO audit passed: 48 HTML pages, descriptions <= 160 characters, canonical URLs, OG/Twitter images and JSON-LD checked.
> node tests/link-integrity.cjs (exit 0)
Site link and asset integrity passed: 48 HTML pages, 15 CSS files, 762 local references and 266 fragment references checked.
> node tests/qqbot-integrity.cjs (exit 0)
PASS QQBot and homepage: 76 local references, JSON-LD, 4 scripts, 3 screenshots.
> node tests/site-search-integrity.cjs (exit 0)
站内搜索校验通过，288 条，284 个地址，含新子站增量测试。
> node tests/teyvat-integrity.cjs (exit 0)
提瓦特校验通过 · 8 卷，50 条任务及 1 行待补，100 段对白，51 条词条，10 份 JSON 共 73577 B，177 处本地引用。
```

**改动后**

```text
> node scripts/build-site.cjs --check (exit 1)
> node changelog/check.cjs
AssertionError [ERR_ASSERTION]: The input was expected to not match the regular expression /<(?:script|base|iframe)\b/i. Input:
  '  <link rel="stylesheet" href="../assets/command-palette.css"><script src="../assets/command-palette.js" defer></script>\n' +
> node tests/build-site.cjs (exit 1)
  throw new AssertionError(obj);
AssertionError [ERR_ASSERTION]: > node changelog/check.cjs
AssertionError [ERR_ASSERTION]: The input was expected to not match the regular expression /<(?:script|base|iframe)\b/i. Input:
> node scripts/audit-html.cjs (exit 1)
form-name: 3
  teyvat/characters.html:44:11 <input>
  teyvat/characters.html:47:11 <select>
  teyvat/characters.html:48:11 <select>
HTML audit: 52 pages, 3 issues
> node scripts/audit-a11y.cjs (exit 0)
Static a11y: 52 HTML pages, 0 issues
> node scripts/audit-seo.cjs (exit 1)
pcm26/flow/index.html: unexpected og:type
teyvat/characters.html: missing canonical, og:type, og:title, og:description, og:url, og:site_name, og:locale, og:image, og:image:alt, twitter:card, twitter:title, twitter:description, twitter:image, twitter:image:alt
SEO audit failed: 2 of 52 HTML pages with errors.
> node tests/link-integrity.cjs (exit 0)
Site link and asset integrity passed: 52 HTML pages, 20 CSS files, 867 local references and 300 fragment references checked.
> node tests/qqbot-integrity.cjs (exit 0)
PASS QQBot and homepage: 86 local references, JSON-LD, 6 scripts, 3 screenshots.
> node tests/site-search-integrity.cjs (exit 0)
站内搜索校验通过，844 条，299 个地址，含新子站增量测试。
> node tests/teyvat-integrity.cjs (exit 0)
提瓦特校验通过 · 8 卷，50 条任务及 1 行待补，100 段对白，51 条词条，10 份 JSON 共 73577 B，180 处本地引用。
```

**前后相同的检查**

下列命令各跑了两次，只列一次输出。负例测试和重复历史报错仅摘首项。

```text
> node scripts/preview-research-projections.cjs --check (exit 0)
{
  "mode": "read-only",
  "changes": []
}
> node tests/a11y-fixtures.cjs (exit 0)
Static a11y fixtures passed: valid page and 15 negative cases.
> node tests/actionable-research-tasks.cjs (exit 0)
Actionable research task review passed: all six tasks remain open, retain explicit evidence boundaries, and have concrete verification steps.
> node tests/ai-workflow-integrity.cjs (exit 0)
PASS AI workflow: both entries, canonical, sitemap, references and 4 notes.
> node tests/data-integrity.cjs (exit 0)
PCM26 knowledge-base integrity passed: 10 research records, 8 functions, 17 database fields, 15 graph entities, 10 graph relationships, 10 revision-history records and 31 evidence-review items.
> node tests/data-integrity-fixtures.cjs (exit 0)
PASS reject evidence status escalation
> node tests/function-field-coverage-integrity.cjs (exit 0)
Function-field coverage integrity passed: 4 registered edges, 6 unlinked functions, 13 unlinked fields; no dangling endpoints.
> node tests/html-fixtures.cjs (exit 0)
HTML fixtures passed: 30
> node tests/pcm26-project-integrity.cjs (exit 0)
PCM26 project pages passed: routes, IDs, handover rows, verification limits and static markup.
> node tests/projection-preview.cjs (exit 0)
Projection preview: clean, stale and check-mode cases passed without changing any JSON file.
> node tests/projection-sync.cjs (exit 0)
Projection sync tests passed: preview-only, confirmation gate, allow-listed updates and workspace-field preservation.
> node tests/research-detail-page-fixtures.cjs (exit 0)
PASS reject canonical summary changed without static page refresh
PASS reject static evidence changed without canonical index update
PCM26 detail-page negative fixtures passed: 2 invalid states rejected.
> node tests/research-detail-page-integrity.cjs (exit 0)
Canonical research/detail-page synchronization passed: 10 records; title, ID, summary, evidence and boundary match.
> node tests/research-history-integrity.cjs (exit 1)
Research revision history validation failed:
1. history record phase-25-26-coach-schema: commit does not exist in repository: 32e31f46bad835746e89e4bc12d4a28affcf3783
2. history record phase-25-26-coach-schema: commit does not exist in repository: 9427913f8d4f32b3dcf7d41f006e39cd823a796c
> node tests/review-graph-closure-integrity.cjs (exit 0)
Graph relationship review integrity passed: 10 edges resolve to 10 source records and 15 entities.
> node tests/revision-diff-integrity.cjs (exit 0)
Revision diff integrity passed: 10 records, 2 unique commits, on-demand field and index audit wired.
> node tests/teyvat3d-integrity.cjs (exit 0)
Teyvat 3D passed: 8 volumes, 50 entries, 17 meshes, 15504 triangles.
> node tests/traceability-integrity.cjs (exit 0)
Evidence traceability integrity passed: 10 source records, 8 functions, 17 fields, 10 graph edges, 6 tasks.
> node tests/unified-search.cjs (exit 0)
Unified search catalogue checks passed: 4 catalogues, 41 indexed items, unique IDs and navigation targets.
> node tests/v06-evidence-audit.cjs (exit 0)
v0.6 evidence audit passed: 10 graph edges and 4 function-field edges are represented with resolvable sources.
```

TASK_DONE

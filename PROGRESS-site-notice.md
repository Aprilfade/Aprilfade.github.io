# 站点第三方致谢与许可

第一步先对照站点目录和现有生成器。这里的仓库根目录就是发布根，当前没有 site/NOTICE.md、notice/index.html、package.json 或 package-lock.json。工作区已有不少改动和未跟踪子站，保留原样，在现有版本上增量修改。

改动前在仓库根目录运行的检查如下。

```text
> node scripts/audit-html.cjs
unclosed: 0
nesting: 0
duplicate-id: 0
img-size: 0
external-noopener: 0
form-name: 0
iframe-title: 0
viewport-missing: 0
viewport-duplicate: 0
doctype-missing: 0
HTML audit: 48 pages, 0 issues
> node scripts/audit-a11y.cjs
Static a11y: 48 HTML pages, 0 issues
> node scripts/audit-seo.cjs
SEO audit passed: 48 HTML pages, descriptions <= 160 characters, canonical URLs, OG/Twitter images and JSON-LD checked.
> node tests/link-integrity.cjs
Site link and asset integrity passed: 48 HTML pages, 15 CSS files, 762 local references and 266 fragment references checked.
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
```

## 已落地的内容

`node scripts/build-notice.cjs` 由同一份扫描结果写出 `site/NOTICE.md` 和 `notice/index.html`。用 `node scripts/build-notice.cjs --check` 只做比较，缺失或不一致会返回 1。生成时跳过内容相同的文件，避免日常构建无故改变站点地图里的日期。

- 扫描各目录的 package.json、npm 新旧锁和 shrinkwrap，提取常见 Yarn 和 pnpm 锁格式的包名、精确版本。清单不把版本范围当已安装版本。仓库内 node_modules 的元数据只用于对应包，锁定版本不符时不借用其许可。Yarn 和 pnpm 的提取限常规包条目，未实现任意 YAML、别名和工作区别名解析。
- 当前仓库没有应用包清单或锁文件。CI 在两个工作流中固定 Playwright 1.56.1，另有 Lighthouse 12.6.0。初查可用工具时，Node 默认解析到了工作区外的 Playwright 包元数据。生成器限制在仓库内，没有采用外部安装的许可，也没有向网络查询。
- Three.js 0.188.0 和 works/addons 的 r188 扩展各有 MIT 声明，保留版权行和两份 LICENSE 原文链接。扫描脚本里的字体请求、实际图标链接、子站页脚、项目与文档链接和已知资料署名。首页使用 Noto Serif SC，没有认定本地图标来自某一个库。biliLive-tools 的分支在页脚写明 GPL-3.0-only，上游许可单独标为待核。没有把外链当作本站分发的软件，也没有照抄外链的账号、查询参数和个人主页。
- 本轮共 15 项，2 项有 MIT 原文，13 项许可待核。未联网核对任何第三方条款。页面支持关键词、用途、许可证组合筛选和清空，原生折叠区域展示出处。关掉脚本后仍可查看全表和下载 Markdown。
- 在 `colophon/index.html` 的页脚加一个入口。把生成器接在 `scripts/build-site.cjs` 的导览步骤之前，`tests/build-site.cjs` 的只读快照包含两份新输出。将 notice 归入 `scripts/build-site-guide.cjs` 的站点服务。生成导览、404、XML 地图和搜索索引时一并收录了工作区同时新增的页面。搜索生成器沿用 HTML 审计的排除规则，跳过 Playwright 临时目录，防止本地浏览器数据进入索引。
- 新增 `tests/notice-integrity.cjs` 和 `tests/notice-browser.cjs`。前者构造仓库内临时样例并自行清理，后者用已有的 Chrome 和 Playwright 从建站说明点进清单，实测筛选、空结果、重置、展开、窄屏溢出和下载字节一致性。仅测本地页面，未验证上线环境。

## 自检和回归

第一次只读自检在两份文件尚未生成时按预期报错。静态检查发现筛选表单缺少 name，浏览器检查发现共享样式会把 id 为 top 的元素隐藏。已补上表单名并给页首单独命名。最初用模拟域名拦截所有请求时 Chrome 取消了下载，改用仅监听回环地址的测试服务器后验证了文件内容。

```text
> node scripts/build-notice.cjs --check
build-notice: site/NOTICE.md 缺失或过期，请运行 node scripts/build-notice.cjs
> node scripts/build-notice.cjs
已生成 site/NOTICE.md
已生成 notice/index.html
> node scripts/build-site-guide.cjs
全站导览 8 个板块，48 个页面，404 含 12 个子站。
已更新 sitemap.html、404.html
```

下面是收尾复跑的命令和输出。退出码由执行器记录，断言失败只摘录错误行，省去页面全文和堆栈。临时站点测试不含更新志和订阅源，使用真实的 notice、导览、地图、搜索和总构建脚本。

```text
> node scripts/build-notice.cjs --check (exit 0)
site/NOTICE.md 与生成结果一致。
notice/index.html 与生成结果一致。
> node scripts/build-site-guide.cjs (exit 0)
全站导览 8 个板块，48 个页面，404 含 12 个子站。
两页与磁盘一致。
> node scripts/build-sitemap.cjs (exit 0)
sitemap.xml: 49 URLs, scan started 2027-01-02T06:18:31.321Z
> node scripts/build-search-index.cjs (exit 0)
站内搜索：844 条，208776 B，ai / bililive / changelog / colophon / ds-proxy / en / exesystem / 主页 / notice / pcm26 / qqbot / releases / teyvat / works
> node scripts/build-site.cjs --check (exit 1)
> node changelog/check.cjs
AssertionError [ERR_ASSERTION]: The input was expected to not match the regular expression /<(?:script|base|iframe)\b/i. Input:
build-site: changelog/check.cjs 执行失败 (1)
> node tests/build-site.cjs (exit 1)
PASS: --check stopped before running any step. build-site: 缺少脚本 scripts/build-search-index.cjs
PASS: build stopped before running any step. build-site: 缺少脚本 scripts/build-search-index.cjs
  throw new AssertionError(obj);
AssertionError [ERR_ASSERTION]: > node changelog/check.cjs
AssertionError [ERR_ASSERTION]: The input was expected to not match the regular expression /<(?:script|base|iframe)\b/i. Input:
build-site: changelog/check.cjs 执行失败 (1)
> node tests/notice-integrity.cjs (exit 0)
PASS: manifests, local metadata, npm/yarn/pnpm locks, vendor, references and read-only --check.
PASS: fixture build detected a new footer, updated notice before navigation and search, then passed --check.
PASS: 15 entries, 13 licenses pending, both outputs current.
> node tests/site-search-integrity.cjs (exit 0)
站内搜索校验通过，844 条，299 个地址，含新子站增量测试。
> node tests/link-integrity.cjs (exit 0)
Site link and asset integrity passed: 52 HTML pages, 20 CSS files, 867 local references and 300 fragment references checked.
> node scripts/audit-a11y.cjs (exit 0)
Static a11y: 52 HTML pages, 0 issues
> node scripts/audit-html.cjs (exit 1)
unclosed: 0
nesting: 0
duplicate-id: 0
img-size: 0
external-noopener: 0
form-name: 3
  teyvat/characters.html:44:11 <input>
  teyvat/characters.html:47:11 <select>
  teyvat/characters.html:48:11 <select>
iframe-title: 0
viewport-missing: 0
viewport-duplicate: 0
doctype-missing: 0
HTML audit: 52 pages, 3 issues
> node scripts/audit-seo.cjs (exit 1)

pcm26/flow/index.html: unexpected og:type
teyvat/characters.html: missing canonical, og:type, og:title, og:description, og:url, og:site_name, og:locale, og:image, og:image:alt, twitter:card, twitter:title, twitter:description, twitter:image, twitter:image:alt
SEO audit failed: 2 of 52 HTML pages with errors.
```

工作区相对基线新增了其他子站内容。更新志引入了 command-palette.js，和 `changelog/check.cjs` 第 71 行禁止 script 的断言冲突。两项总构建检查在调用 notice 之前就停下了。HTML 和 SEO 剩余报错落在角色页和 PCM26 流程页。本轮没有修改这些页面或放松断言。并行变动也给生成的 notice 模板和页面加了共享命令面板，保留了这部分，已用带面板的页面复测。

在 PowerShell 中设置测试进程的临时目录和浏览器通道。矩阵表格摘录建站说明、notice 两行及汇总，最后又用定向测试检查了页面。

```text
$env:TEMP = (Get-Location).Path
$env:TMP = $env:TEMP
$env:MATRIX_CHANNEL = 'chrome'
node tests/site-matrix.cjs
Site matrix (light/dark)
│ (index) │ page             │ 360px   │ 390px   │ 768px   │ 1024px  │ 1440px  │ 1920px  │
│ 6       │ '/colophon/'     │ 'ok/ok' │ 'ok/ok' │ 'ok/ok' │ 'ok/ok' │ 'ok/ok' │ 'ok/ok' │
│ 10      │ '/notice/'       │ 'ok/ok' │ 'ok/ok' │ 'ok/ok' │ 'ok/ok' │ 'ok/ok' │ 'ok/ok' │
Pages: 17 Cases: 204 Passed: 204 Failed: 0 Dark text checks: 12082
node tests/notice-browser.cjs
PASS: 360px, JS on, filters, empty state, reset and download.
PASS: 1280px, JS on, filters, empty state, reset and download.
PASS: 360px, JS off, static list and license link.
```

以下语法检查均通过，无输出。地图和搜索额外断言检查了 notice 的实际地址。Git 只提示换行转换。

```text
node --check scripts/build-notice.cjs
node --check notice/notice.js
node --check tests/notice-integrity.cjs
node --check tests/notice-browser.cjs
node -e "const fs=require('fs'),assert=require('assert/strict');const xml=fs.readFileSync('sitemap.xml','utf8').replace(/\r\n/g,'\n'); assert.ok(xml===require('./scripts/build-sitemap.cjs').build());assert.ok(xml.includes('/notice/</loc>'));const rows=JSON.parse(fs.readFileSync('search-index.json','utf8'));assert.ok(rows.some(r=>r.url==='/notice/')); console.log('PASS: notice appears in the current sitemap and search index.')"
PASS: notice appears in the current sitemap and search index.
git diff --check -- sitemap.xml
warning: in the working copy of 'sitemap.xml', LF will be replaced by CRLF the next time Git touches it
```

此次仅在工作区交付，未安装依赖、未提交、未推送。

TASK_DONE

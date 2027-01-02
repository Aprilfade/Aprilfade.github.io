# 给主页加「这座站怎么搭的」

工作目录本身就是 Pages 站点根目录。开工时 `colophon/` 和 `meta/` 都空闲，选了和 `changelog/` 同级的 `colophon/`。首页、样式、工作流和 XML 地图等已经有其他改动，导览、404 和搜索索引也已有本地文件。只在首页项目区追加一行，独立页面和专项检查收在新目录里。生成文件先对照磁盘再刷新。

从 README 的预览、部署和发布说明核对了六个工作流，读了三个生成脚本、搜索前端、链接和搜索测试，以及更新志页面和自检。更新志有手写条目和校对脚本。CI 校验索引新鲜度，对 XML 生成脚本做语法检查。两者都不能写成自动发布内容。

## 动手前

第一次 `node tests/link-integrity.cjs` 输出如下，摘录首尾两条。63 条都在并行工作产生的临时副本中。

```text
Site link and asset integrity failed (63 issue(s)):
1. .media2-qa/orig/ai/index.html: missing local target (href): ./notes.css
63. .media2-qa/orig/releases/index.html: missing local target (src): ../
```

未碰该目录或检查器。以下是修改前直接复跑和其他基线的输出。另用 Node 在内存中过滤该临时目录对照过一次，结果与原命令复跑相同。

```text
> node tests/link-integrity.cjs
Site link and asset integrity passed: 47 HTML pages, 14 CSS files, 722 local references and 245 fragment references checked.
> node tests/site-search-integrity.cjs
站内搜索校验通过，281 条，277 个地址，含新子站增量测试。
> node scripts/build-site-guide.cjs --check
全站导览 8 个板块，44 个页面，404 含 10 个子站。
两页与磁盘一致。
> node scripts/audit-seo.cjs
SEO audit passed: 47 HTML pages, descriptions <= 160 characters, canonical URLs, OG/Twitter images and JSON-LD checked.
> node scripts/audit-a11y.cjs
Static a11y: 47 HTML pages, 0 issues
```

`scripts/build-sitemap.cjs` 的 `build()` 返回内容与磁盘逐行比对，已有 44 个网址，无增删。首页尚无入口。Playwright 默认浏览器未安装，使用已有 Chrome，在本目录内隔离临时文件，仅访问回环地址。

```powershell
$env:TEMP=$env:TMP=(Join-Path (Get-Location).Path '.colophon-qa')
$env:MATRIX_CHANNEL='chrome'
node tests/site-matrix.cjs
```

改前浏览器矩阵的汇总行如下。

```text
Pages: 14 Cases: 168 Passed: 168 Failed: 0 Dark text checks: 9965
```

## 这次落在哪些文件

`colophon/index.html` 从首页链接讲起，给出索引生成命令、可点的搜索例子、两张地图的分工、更新志的来源、CI 触发条件、Pages 部署和版本发布的区别。目录列出当前一级子站和维护用的主要目录。`colophon/colophon.css` 接在共享样式后，使用首页的颜色、字体和边框变量。插图是页内 SVG，正文、目录和跳转不需要脚本。

重读首页后在 `#archive` 的更新志入口下面只加了一行。写回后在内存中移除该行与写前文本比较，输出 `only entry inserted: true`。原换行和同仓其他入口保留。

期间仓库新增了整站生成和订阅脚本，已按脚本实际执行顺序更新正文。重读时导览和 404 已由并行改动收录本页，导览归在「站点服务」。没有改共享样式、工作流、生成器和已有测试。核对差异后单独刷新 XML 和搜索索引。XML 只新增本页，索引增加本页与六节，同步了并行修改的微缩图鉴首页关键词，未改图鉴源文件。

```text
> node scripts/build-site-guide.cjs --check
全站导览 8 个板块，45 个页面，404 含 11 个子站。
两页与磁盘一致。
> node scripts/build-sitemap.cjs
sitemap.xml: 45 URLs, scan started 2027-01-02T04:44:06.408Z
> node scripts/build-search-index.cjs
站内搜索：288 条，143627 B，ai / bililive / changelog / colophon / ds-proxy / exesystem / 主页 / pcm26 / qqbot / releases / teyvat / works
```

## 验证中发现的问题

新页初稿跑 `node tests/link-integrity.cjs` 报了两处。删掉模板中误带的相对 RSS 声明，正文改链到真正的更新志订阅文件。路径示例里的引号改用 HTML 实体，避免被扫描器当成新页发出的真实链接。

```text
Site link and asset integrity failed (2 issue(s)):
1. colophon/index.html: missing local target (href): ./feed.xml
2. colophon/index.html: missing local target (href): ./colophon/
```

`node scripts/build-site.cjs --check` 在生成前提示 `build-site: sitemap.xml 已过期，请运行 node scripts/build-site.cjs`。生成后第一次检查 RSS 时得到 `build-site: fs.existsSync is not a function`。重读发现并行版本已补齐这个方法，未修改共享脚本，直接复跑通过。

第一次浏览器检查中，首页共享 CSS 把 `#top` 当成默认隐藏的悬浮按钮。新页初稿的 body 使用了同一个 ID，能读到标题但看不到页面。矩阵还在搜索页遇到一次缺少结果和对比度报错。以下为失败输出节选。

```text
> node colophon/browser.cjs
locator.waitFor: Timeout 10000ms exceeded.
> node tests/site-matrix.cjs
FAIL /search.html 1024 dark missing or hidden #results a
FAIL /search.html 1024 dark contrast 2.41:1 button#submit rgb(18, 47, 39) on rgb(108,152,136)
FAIL /colophon/ 360 light missing or hidden main
Pages: 15 Cases: 180 Passed: 167 Failed: 13 Dark text checks: 9896
```

改之前再次读取，发现页面已改用 `#page-top`。保留这个并行修正，更新两份专项测试的预期并复跑。全程未改首页的回顶按钮。

## 最终复测

下列命令在站点根目录执行，浏览器沿用上面的环境设置。专项浏览器脚本自己启动本地临时服务器，点击首页入口、搜索示例、搜索结果和返回链接。禁用脚本后检查键盘跳转、深链接、站内目标、横向溢出及导航点击区域。

```text
> node colophon/check.cjs
PASS: homepage, 6 sections, 6 workflows, 11 portals, both maps, 404 and 7 search targets.
> node colophon/browser.cjs
PASS: homepage, search result, section and return at 360px.
PASS: homepage, search result, section and return at 1440px.
PASS: no JS, keyboard, 6 anchors, 19 local destinations and 11 widths (320-1920px).
> node tests/link-integrity.cjs
Site link and asset integrity passed: 48 HTML pages, 15 CSS files, 762 local references and 266 fragment references checked.
> node tests/site-search-integrity.cjs
站内搜索校验通过，288 条，284 个地址，含新子站增量测试。
> node scripts/audit-seo.cjs
SEO audit passed: 48 HTML pages, descriptions <= 160 characters, canonical URLs, OG/Twitter images and JSON-LD checked.
> node scripts/audit-a11y.cjs
Static a11y: 48 HTML pages, 0 issues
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
> git diff --check -- index.html sitemap.xml
warning: in the working copy of 'sitemap.xml', LF will be replaced by CRLF the next time Git touches it
diff check exit 0
```

全站矩阵复跑的汇总如下，首页、搜索页和新页在六档宽度的浅色与深色系统设置下均通过。搜索页上次的报错没有复现，未改搜索页代码。

```text
> node tests/site-matrix.cjs
Pages: 15 Cases: 180 Passed: 180 Failed: 0 Dark text checks: 10818
matrix exit 0
```

以上为本地 Chrome 回归。未在实体手机或线上域名验收，未触发远程 Actions，未提交、推送或部署。

TASK_DONE

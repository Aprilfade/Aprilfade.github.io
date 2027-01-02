# 站点健康

页面放在 `/site/health/`。聚合脚本只调用现有五个入口，页面读取同目录的 `health.json`。本轮不改审计规则，也不代修其他页面。

## 写入前看到的结果

网关断开前和续接后，工作区里的站点内容有变化。下面都是改动前在根目录跑的命令，保留摘要行，省略错误栈、原始 HTML 和可能含私人信息的输出。

断开前，共 48 页，五项和站点构建检查均退出 0。

```text
node tests/link-integrity.cjs
Site link and asset integrity passed: 48 HTML pages, 15 CSS files, 762 local references and 266 fragment references checked.
node tests/site-search-integrity.cjs
站内搜索校验通过，288 条，284 个地址，含新子站增量测试。
node scripts/audit-a11y.cjs
Static a11y: 48 HTML pages, 0 issues
node scripts/audit-seo.cjs
SEO audit passed: 48 HTML pages, descriptions <= 160 characters, canonical URLs, OG/Twitter images and JSON-LD checked.
node scripts/audit-html.cjs
HTML audit: 48 pages, 0 issues
node scripts/build-site.cjs --check
站点校验通过。
```

续接后，共 52 页。先用这一组区分现有失败和本轮改动。全站构建检查停在更新志的断言，该页含脚本标签。

```text
node tests/link-integrity.cjs
Site link and asset integrity failed (10 issue(s)):
exit 1
node tests/site-search-integrity.cjs
站内搜索校验通过，844 条，299 个地址，含新子站增量测试。
exit 0
node scripts/audit-a11y.cjs
Static a11y: 52 HTML pages, 0 issues
exit 0
node scripts/audit-seo.cjs
SEO audit failed: 2 of 52 HTML pages with errors.
exit 1
node scripts/audit-html.cjs
form-name: 3
HTML audit: 52 pages, 3 issues
exit 1
node scripts/build-site.cjs --check
build-site: changelog/check.cjs 执行失败 (1)
exit 1
```

未写文件时再跑，链接已经通过。SEO 报在 `pcm26/flow/index.html` 和 `teyvat/characters.html`，表单问题在后者第 44、47、48 行。

```text
node tests/link-integrity.cjs
Site link and asset integrity passed: 52 HTML pages, 20 CSS files, 867 local references and 300 fragment references checked.
node scripts/audit-seo.cjs
SEO audit failed: 2 of 52 HTML pages with errors.
node scripts/audit-html.cjs
HTML audit: 52 pages, 3 issues
node scripts/build-site-guide.cjs --check
全站导览 8 个板块，48 个页面，404 含 12 个子站。
两页与磁盘一致。
```

## 实现和生成

`scripts/build-site-health.cjs` 从仓库根目录用当前 Node 逐个启动五个子进程。即使前一个失败，后面的仍会执行。报告只收录已识别的计数、问题类别、站内文件位置、单项命令和退出码，避免把完整输出或异常栈放到公开页面。脚本成功但有警告或摘要无法识别时计为告警。异常退出、超时或报告明确有问题时计为失败。

`site/health/` 下的 HTML、CSS 和 JS 展示快照、本地时间、状态数量和五张卡片。可以按状态筛选、展开详情、下载 JSON。读取失败会给出重试按钮。生成与检查都独立运行，刷新页面只会重新读快照。

普通模式写入 `site/health/health.json`。`--check` 重新审计，只比对快照内容，校验时间字段格式但忽略运行间的时间差。退出 0 表示快照一致。缺失、无效或过期时退出 1，参数错误退出 2。判断站点是否全通过请看 JSON 的 `status` 和 `summary`。原有五个审计脚本均未改。

写页面前，先验证缺失时不会写文件。这次五项都执行到了。

```text
node scripts/build-site-health.cjs --check
[pass] 链接与资源 · 867 个本地引用，300 个锚点引用
[pass] 搜索索引 · 844 条索引，覆盖 299 个地址
[pass] 无障碍 · 52 个页面，0 处问题
[fail] SEO · 52 个页面，2 页异常
[fail] HTML 规范 · 52 个页面，3 处问题
通过 3，告警 0，失败 2
health.json 缺失、损坏或过期，请运行 node scripts/build-site-health.cjs
exit 1
Test-Path site/health/health.json
False
```

先用原有生成器更新导览。比对旧索引中的记录和内存生成结果，旧记录无变化，只多一条。XML 也只新增了健康页一行。无需修改首页、404 或导览生成规则，入口在全站导览的「更多板块」和站内搜索。下面是生成时的输出。

```text
node scripts/build-site-guide.cjs
全站导览 9 个板块，49 个页面，404 含 12 个子站。
已更新 sitemap.html
node scripts/build-sitemap.cjs
sitemap.xml: 50 URLs, scan started 2027-01-02T06:29:02.230Z
node scripts/build-search-index.cjs
站内搜索：845 条，209352 B，ai / bililive / changelog / colophon / ds-proxy / en / exesystem / 主页 / notice / pcm26 / qqbot / releases / site / teyvat / works
node scripts/build-site-health.cjs
[pass] 链接与资源 · 875 个本地引用，303 个锚点引用
[pass] 搜索索引 · 845 条索引，覆盖 300 个地址
[pass] 无障碍 · 53 个页面，0 处问题
[fail] SEO · 53 个页面，2 页异常
[fail] HTML 规范 · 53 个页面，3 处问题
通过 3，告警 0，失败 2
已生成 site/health/health.json
```

## 自检和浏览器回归

隔离测试使用临时目录下的模拟脚本，结束后清理。可复核前一项失败后继续执行、成功但有警告、输出格式改变、异常中断、隐去原始输出及只读校验行为。真实快照再单独比对。

```powershell
node tests/site-health.cjs
$before=Get-Item site/health/health.json
node scripts/build-site-health.cjs --check
Write-Output "exit $LASTEXITCODE"
$after=Get-Item site/health/health.json
Write-Output "mtime unchanged: $($before.LastWriteTimeUtc -eq $after.LastWriteTimeUtc)"
```

```text
PASS: five audit results, warnings, failures, redaction and read-only checks (missing, current, stale, invalid).
[pass] 链接与资源 · 875 个本地引用，303 个锚点引用
[pass] 搜索索引 · 845 条索引，覆盖 300 个地址
[pass] 无障碍 · 53 个页面，0 处问题
[fail] SEO · 53 个页面，2 页异常
[fail] HTML 规范 · 53 个页面，3 处问题
通过 3，告警 0，失败 2
health.json 与本次审计一致。
exit 0
mtime unchanged: True
```

本机已有 Playwright 和 Chrome。最初导览名称精确匹配超时，改为匹配「站点健康」开头，兼容导览箭头。修正卡片内选择器后，拦截静态文件时下载被取消，改用只监听回环地址的 HTTP 服务，实际下载并逐字段与磁盘 JSON 比对。第一次布局检查出现 `AssertionError layout at 560: cover overlap`，已限制窄屏插图高度。最终运行如下。告警、HTTP 错误和坏数据用浏览器拦截模拟，未改实际快照。

```powershell
$env:TEMP=$PWD.Path; $env:TMP=$PWD.Path; $env:MATRIX_CHANNEL='chrome'
node tests/site-health-browser.cjs
Write-Output "exit $LASTEXITCODE"
```

```text
PASS: guide, live snapshot, filters, keyboard, details, download and layout at 1440/1153/1024/768/560/390/320 px.
PASS: warning fixture, plain text, HTTP error, bad JSON, incomplete report and keyboard retry. No page errors.
exit 0
```

## 与现有检查核对

逐个运行原脚本，保留末行和非零项。新增 1 页、1 个样式文件，SEO 和 HTML 的问题位置与续接后的基线相同。

```text
node tests/link-integrity.cjs
Site link and asset integrity passed: 53 HTML pages, 21 CSS files, 875 local references and 303 fragment references checked.
exit 0
node tests/site-search-integrity.cjs
站内搜索校验通过，845 条，300 个地址，含新子站增量测试。
exit 0
node scripts/audit-a11y.cjs
Static a11y: 53 HTML pages, 0 issues
exit 0
node scripts/audit-seo.cjs
pcm26/flow/index.html: unexpected og:type
teyvat/characters.html: missing canonical, og:type, og:title, og:description, og:url, og:site_name, og:locale, og:image, og:image:alt, twitter:card, twitter:title, twitter:description, twitter:image, twitter:image:alt
SEO audit failed: 2 of 53 HTML pages with errors.
exit 1
node scripts/audit-html.cjs
form-name: 3
  teyvat/characters.html:44:11 <input>
  teyvat/characters.html:47:11 <select>
  teyvat/characters.html:48:11 <select>
HTML audit: 53 pages, 3 issues
exit 1
```

另验新页本身、导览、地图、命令面板和搜索结果。全站构建仍在更新志检查中止，因此单独核对了地图和搜索索引生成器的返回值。

```powershell
node scripts/build-site-guide.cjs --check
node -e "const fs=require('node:fs');const xml=require('./scripts/build-sitemap.cjs').build();console.log('sitemap.xml matches:',xml===fs.readFileSync('sitemap.xml','utf8').replace(/\r\n/g,'\n')); const entries=require('./scripts/build-search-index.cjs').build();console.log('search-index.json matches:',JSON.stringify(entries)===JSON.stringify(require('./search-index.json'))); console.log('health entries:',entries.filter(x=>x.url.includes('/site/health/')).length); for(const n of ['html','a11y'])console.log(n,require('./scripts/audit-'+n+'.cjs').audit(fs.readFileSync('site/health/index.html','utf8')));"
node -e "const idx=require('./search-index.json'); const hits=require('./assets/site-search.js').search(idx,'站点健康');console.log('First search result:',hits[0]?.url, hits[0]?.title);if(hits[0]?.url!=='/site/health/')process.exitCode=1;"
node tests/command-palette-integrity.cjs
node scripts/build-site.cjs --check
```

```text
全站导览 9 个板块，49 个页面，404 含 12 个子站。
两页与磁盘一致。
sitemap.xml matches: true
search-index.json matches: true
health entries: 1
html []
a11y []
First search result: /site/health/ 站点健康 · 伴星不摸鱼
命令面板自检通过，14 个入口，49 个独立页面，含索引别名、参数、锚点、去重和新增工具。
> node changelog/check.cjs
build-site: changelog/check.cjs 执行失败 (1)
exit 1
```

本地浏览器回归已完成。未在实体手机或线上站点验证，未部署、提交或推送。

TASK_DONE

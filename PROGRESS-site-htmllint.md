# 主页站 HTML 体检

网关恢复时目录里多了 colophon/index.html，按当时的 48 页取基线，包括 404 和不收录页。23 页共修了 87 处，复扫为 0。
`scripts/audit-html.cjs` 只用 Node 内置模块，按类别列出文件、行、列和标签。有问题或没找到页面时退出 1。
它检查静态源码中的开闭顺序和常见父子限制，不执行脚本，也不覆盖 HTML 规范的全部内容模型。

- 30 条跨源 HTTP(S) 链接补了 rel="noopener"。bililive 10 条、exesystem 2 条、pcm26 两页 5 条、releases 13 条。保留 href 和 target。
- 7 个 form 和 39 个输入、选择控件补了 name，含独立筛选器。已有 ID 的沿用 ID，保留搜索参数和单选分组。
- works 的 9 张 WebP 按文件头补尺寸，宽 1440，三组高度分别为 972、900、1080。海报和弹窗随选图同步尺寸，CSS 保留原裁切和缩放。
- 未改无障碍语义、head、测试判定或发布流程。下面的检查都在工作区运行，未提交、未推送。

改前退出 1，以下摘录非零类别。改后退出 0。用最终脚本检查移除新增属性的内存副本后，也复现了相同数量。
```
node scripts/audit-html.cjs
img-size: 11
external-noopener: 30
form-name: 46
HTML audit: 48 pages, 87 issues
node --check scripts/audit-html.cjs; node --check tests/html-fixtures.cjs; node --check works/gallery.js
node tests/html-fixtures.cjs
HTML fixtures passed: 30
node scripts/audit-html.cjs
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
```

基线 12 次失败均在 /colophon/，当时矩阵未检测到可见内容。单独打开可见，未改此页，原矩阵复跑全过。原因未确认。
其余测试用 SITE_BASE_URL 指向本机临时静态服务，阻止外网请求。以下摘录命令和输出。
```
$env:TEMP=(Get-Location).Path; $env:TMP=$env:TEMP; $env:MATRIX_CHANNEL='chrome'
node tests/site-matrix.cjs
FAIL /colophon/ 360 light missing or hidden main
Pages: 15 Cases: 180 Passed: 168 Failed: 12 Dark text checks: 9984
node tests/site-matrix.cjs
Pages: 15 Cases: 180 Passed: 180 Failed: 0 Dark text checks: 10819
$env:WORKS_BROWSER='chrome'; node works/browser.cjs
PASS: WebGL fallback, no console errors or external requests
$env:PLAYWRIGHT_CHANNEL='chrome'; node tests/a11y-browser.cjs
Keyboard a11y: 48 pages, 364 forward stops, 15 skip links, 0 failed pages
node -    # Playwright 逐张核对自然尺寸、属性、显示比例和弹窗来源
390px: 9 thumbnail/dialog pairs and 3 posters passed
1440px: 9 thumbnail/dialog pairs and 3 posters passed
```

改前改后 48 页 head 原文的合并 SHA-256 一致，以下检查结果也相同。额外运行的 releases 检查禁止任何 script，与已有的站内搜索脚本冲突，两次均失败，保留原状。
```
node -e "const fs=require('fs'),h=require('crypto').createHash('sha256');for(const f of require('./scripts/audit-html.cjs').htmlFiles())h.update(fs.readFileSync(f,'utf8').match(/<head>[^]*?<\/head>/i)[0]); console.log(h.digest('hex'))"
538fb99a3e62f53bd88160528a50e4832f055c03f3f163833c24d93927cf2252
node scripts/audit-a11y.cjs
Static a11y: 48 HTML pages, 0 issues
node scripts/audit-seo.cjs
SEO audit passed: 48 HTML pages, descriptions <= 160 characters, canonical URLs, OG/Twitter images and JSON-LD checked.
node tests/link-integrity.cjs
Site link and asset integrity passed: 48 HTML pages, 15 CSS files, 762 local references and 266 fragment references checked.
node releases/check.cjs
AssertionError [ERR_ASSERTION]: The input was expected to not match the regular expression /<script\b
```

TASK_DONE

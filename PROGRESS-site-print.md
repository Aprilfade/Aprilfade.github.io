# 主页和子站的打印样式

53 个 HTML 页面各加了一行 `<link rel="stylesheet" … media="print">`。包含首页、PCM26 全部 10 个记录页及索引和表格、提瓦特章节和分幕、更新志、项目页、搜索和站点指南。404 页可能从任意深度的地址打开，所以用了站点根路径，其余按目录层级使用相对路径。

`assets/print.css` 只在打印媒体生效。页面用白底黑字和 16 mm 页边距，隐藏导航、操作控件、弹窗、动画和 3D 展台，保留阅读内容。链接后面印出原始 href，站内相对路径保留原样，跳过纯页内锚点、空地址、脚本和内嵌数据。首页滚动后才出现的内容和更新志折叠细节可直接打印。标题尽量和下文同页，短表尽量整表同页，比一页长的表允许跨页、重复表头并尽量保持行完整。最终分页仍受浏览器、纸张和缩放影响。

首页离线清单要求包括本地样式。`sw.js` 增加了打印文件，同时把缓存从 v1 升到 v2。`tests/ds-proxy-browser.cjs` 的请求清单也只增加了这一个资源，保留了对每个请求及离线交互的断言。

## 从源文件到 PDF

先按当前工作区的内容记录 HTML 摘要。核验时在内存里去掉新增的整行，逐页和原始 SHA-256 比较。所有页面都一致，保留了先前未提交的改动。下面三次打印样式检查依次在建样式前、挂引用前和完成后运行。

```text
node .print-qa/inventory.cjs
Pages 53 print.css false link count 0
node tests/print-integrity.cjs
AssertionError [ERR_ASSERTION]: Missing assets/print.css
node tests/print-integrity.cjs
AssertionError [ERR_ASSERTION]: 404.html needs one print stylesheet in <head>
node tests/print-integrity.cjs
PASS print CSS rules and media="print" links on 53 pages.
node .print-qa/verify.cjs
PASS 53 original HTML files match byte for byte after removing one link each.
```

新增的静态检查复用站点 HTML 清单，校验打印媒体作用域、选择器与声明、每页 head 内唯一的打印引用和实际路径。首次浏览器预览暴露出首页外框包着正文、若干子站把 top 用作 body 的 ID，以及两处装饰元素越界。已缩小隐藏范围，复验要求每页主标题和 main 仍然可见。

本机 Chrome 切换打印媒体，模拟深色模式，检查 672 px 内容宽度下的横向溢出、文字和纸张颜色、浮层、链接显示、标题和表格分页声明。另检查命令面板打开时的首页、收起的更新志正文、字段表和章节表的表头。9 个代表页实际生成了带背景的 A4 PDF 并在内存中统计页数。分幕页使用时间线上的第一条分幕链接。没有做实物打印，也没有逐页人工审版或验证其他浏览器。

```text
node .print-qa/run.cjs finalPreview .print-qa/preview.cjs
index.html OK  width=672 h1=1 rows=0 pages=8
pcm26/records/phase-157-handoff/index.html OK  width=672 h1=1 rows=0 pages=3
pcm26/fields/index.html OK  width=672 h1=1 rows=18 pages=4
teyvat/index.html OK  width=672 h1=1 rows=0 pages=4
teyvat/chapters.html OK  width=672 h1=1 rows=52 pages=4
teyvat/act.html OK  width=672 h1=1 rows=0 pages=1
teyvat/timeline3d.html OK  width=672 h1=1 rows=0 pages=1
works/index.html OK  width=672 h1=1 rows=0 pages=1
changelog/index.html OK  width=672 h1=1 rows=0 pages=7
Print media 53/53; horizontal overflow 0; A4 PDFs 9
```

## 浏览器回归

Playwright 1.56.1 默认 Chromium 在本机缺失，用已安装的 Chrome 159.0.8154.113。没有装包。测试服务只监听本地回环地址，外站域名不解析。断线时第一轮未产出完成记录，恢复后续跑。最初的 Python 静态服务并发时有超时和资源加载问题，复核和最终测试使用本地 Node 服务。补测子站基线时按原始摘要还原测试响应里的 HTML，工作区页面保持原状。

```text
node .print-qa/run.cjs before
tests/site-matrix.cjs exit=0 155s Pages: 17 Cases: 204 Passed: 204 Failed: 0 Dark text checks: 12131
Total 28, passed 21, failed 7
node .print-qa/run.cjs recheck tests/browser-smoke.cjs tests/command-palette-browser.cjs tests/ai-workflow-browser.cjs tests/layout-rhythm-browser.cjs tests/teyvat3d-browser.cjs tests/qqbot-browser.cjs tests/a11y-browser.cjs
Total 7, passed 3, failed 4
node .print-qa/run.cjs original tests/teyvat3d-browser.cjs portals
tests/teyvat3d-browser.cjs exit=0 7s Teyvat 3D browser checks passed with Chromium 159.0.8154.113.
Total 9, passed 6, failed 3
node .print-qa/run.cjs comparison bililive/check.cjs tests/ai-workflow-browser.cjs tests/a11y-browser.cjs tests/qqbot-browser.cjs
Total 4, passed 1, failed 3
```

为了让原有回归通过，另做了以下小改动。除 ds-proxy 的资源清单外，已有浏览器测试均未改动。

| 改打印前可复现的失败 | 处理 |
| --- | --- |
| AI 入口报 `Navigation wraps at 1101`，实测 11 个链接在 1101 和 1120 px 分两行 | `assets/site.css` 让导航间距在窄桌面宽度降到 6 px 左右，两个宽度复测都是一行 |
| 角色页报 `Tab 5: no visible focus indicator on input#query` | `teyvat/characters.css` 去掉输入框强制清除轮廓的声明，沿用已有键盘焦点样式 |
| QQBot 的 `locator('dialog')` 匹配两个弹窗，EXEsystem 的 `locator('dialog button')` 匹配三个按钮 | `assets/command-palette.js` 在已有原生弹窗的页面按需挂载命令面板，关闭时移除并同步 aria-controls |
| 更新志和发布页的返回链接被 `.command-trigger` 遮住 | `assets/command-palette.css` 仅在屏幕上为悬浮入口下方的页脚留出滚动空间 |

首轮还有 `reset should restore the stopped scene`。沿用仓库此前的 CPU 光栅化参数 `--disable-gpu-rasterization --disable-partial-raster --force-color-profile=srgb` 后通过，画布全等比较未改动。挂打印样式后 ds-proxy 报 `Unexpected project resource`，加入确切的本地 CSS 路径后通过。命令面板曾等待搜索弹窗退出超时，最终按 50 ms 的 Playwright 操作间隔复测。

```text
node .print-qa/run.cjs final
tests/a11y-browser.cjs exit=0 43s Keyboard a11y: 53 pages, 404 forward stops, 19 skip links, 0 failed pages
tests/site-matrix.cjs exit=0 126s Pages: 17 Cases: 204 Passed: 204 Failed: 0 Dark text checks: 12133
Total 36, passed 35, failed 1
node .print-qa/run.cjs finalExe exesystem/check.cjs
exesystem/check.cjs exit=0 24s Homepage, gallery, keyboard, resizing and no-script checks passed.
Total 1, passed 1, failed 0
```

EXEsystem 在并发时曾多记录一个站外请求，触发 `exesystem/check.cjs:117` 的空数组断言。未放宽请求断言。单独执行并把操作间隔调到 150 ms 后通过。

## 静态复核

```text
node tests/link-integrity.cjs
Site link and asset integrity passed: 53 HTML pages, 21 CSS files, 875 local references and 303 fragment references checked.
node tests/link-integrity.cjs
Site link and asset integrity passed: 53 HTML pages, 22 CSS files, 928 local references and 303 fragment references checked.
node -r ./.print-qa/original.cjs tests/site-pwa-integrity.cjs
PWA syntax, manifest, icons and request exclusions passed.
Offline shell: 14 files, 659136 bytes.
node tests/site-pwa-integrity.cjs
AssertionError [ERR_ASSERTION]: 离线清单缺少 ./assets/print.css
node tests/site-pwa-integrity.cjs
PWA syntax, manifest, icons and request exclusions passed.
Offline shell: 15 files, 664501 bytes.
node tests/command-palette-integrity.cjs
命令面板自检通过，14 个入口，49 个独立页面，含索引别名、参数、锚点、去重和新增工具。
```

链接检查前后新增 53 个本地引用。命令面板静态检查修改前后输出相同。语法检查 `node --check` 分别对 `sw.js`、`assets/command-palette.js`、`tests/ds-proxy-browser.cjs` 和 `tests/print-integrity.cjs` 运行，均无报错。

还用 `node -r ./.print-qa/original.cjs <文件>` 和 `node <文件>` 比较了以下静态检查。这里对照的是移除打印引用后的原始 HTML。

```text
tests/teyvat-integrity.cjs before=0 after=0
tests/teyvat3d-integrity.cjs before=0 after=0
tests/pcm26-project-integrity.cjs before=0 after=0
tests/research-detail-page-integrity.cjs before=0 after=0
changelog/check.cjs before=1 after=1
colophon/check.cjs before=1 after=1
releases/check.cjs before=1 after=1
```

有四项额外静态检查在基线和改后都未通过。更新志、站点说明、发布页的旧检查分别在第 71、15、32 行禁止 script，页面原来已引入命令面板脚本。三页的浏览器回归均通过。HTML 审计的三个问题均为角色页表单缺少 name，插入 link 后行号顺延一行。保留原正文及这些检查。

```text
node scripts/audit-html.cjs
form-name: 3
  teyvat/characters.html:44:11 <input>
  teyvat/characters.html:47:11 <select>
  teyvat/characters.html:48:11 <select>
HTML audit: 53 pages, 3 issues
node scripts/audit-html.cjs
form-name: 3
  teyvat/characters.html:45:11 <input>
  teyvat/characters.html:48:11 <select>
  teyvat/characters.html:49:11 <select>
HTML audit: 53 pages, 3 issues
```

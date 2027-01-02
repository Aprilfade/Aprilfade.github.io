# 第二轮无障碍复查

A1 补的 9 个控件名称仍在。开始时 47 页，静态无报错，键盘也通过。并行新增 colophon 后按 48 页重新取基线。以下为本轮改动，未改 head 元数据、图片地址、审计规则或测试。

## 改了什么
- colophon/index.html 的 body 与首页回顶按钮共用 top，命中隐藏样式，整页看不见也无法 Tab。改用 page-top，同步两个页内链接，保留原有跳转。
- pcm26/workbench/index.html 的 6 个日期框在焦点移到内置日历按钮时失去外框。用 :focus-within 保留 2px 焦点线。
- index.html 的社交链接和 pcm26/checkpoint/index.html 的研究档案导航补了地标名称。
- teyvat/story.js 在缺失或无效任务编号时把现有提示标为一级标题。正常剧情和已有一级标题的词条页保持原样。
- 首页 6 个罗马数字按钮、3 个项目按钮、剧情目录 50 个定位链接、时间线 8 个地区按钮和作品页 3 个下载链接，让读出名称包含可见文字，并保留区分信息。涉及 index.html、teyvat/story.js、teyvat/timeline3d/app.js、works/index.html。
- works/index.html 的复位按钮用 aria-labelledby 同时引用现有比例和按钮自身名称。缩放后比例随界面更新。

## 仍需判断
33 页仍无跳转链接，均有唯一 main 地标。检查标题或正文之前的可见停靠点，未发现可直接跳到正文的页内链接。读屏器可按地标导航，纯键盘仍需逐个 Tab。增加链接需要新元素，改用现有链接会挤掉原功能，本轮不动。

- PCM26 除 mods、phases 外 28 页中，27 页的重复页头在正文前，宜在模板加跳转。checkpoint 的导航在 main 内，应以正文卡片为目标。
- 404.html、search.html、sitemap.html 只有 1 至 2 个前置停靠点，搜索页还会自动聚焦。需决定是否增加一步 Tab。
- teyvat/timeline3d.html 和 works/index.html 页头还有视图或作品切换，需先确定跳到标题、展台还是首个操作控件。

## 实测记录

本地 Playwright 1.56.1 用已装 Chrome。下列为等效命令与输出，预览和测试由同一个 Node 进程启动。标准回归在 1366 × 900、减少动态效果下每页最多往返 8 次，验证跳转链接的 Enter 与后续 Tab。

```text
node scripts/audit-a11y.cjs
Static a11y: 47 HTML pages, 0 issues
Static a11y: 48 HTML pages, 0 issues
node tests/a11y-fixtures.cjs
Static a11y fixtures passed: valid page and 15 negative cases.
python -u -m http.server 18765 --bind 127.0.0.1
$env:SITE_BASE_URL='http://127.0.0.1:18765/'
$env:PLAYWRIGHT_CHANNEL='chrome'
node tests/a11y-browser.cjs
Keyboard a11y: 47 pages, 356 forward stops, 14 skip links, 0 failed pages
Keyboard a11y: 48 pages, 356 forward stops, 14 skip links, 1 failed pages
/colophon/ Tab 1: lost focus before the final control
Keyboard a11y: 48 pages, 364 forward stops, 15 skip links, 0 failed pages
```

48 页静态、规则样例、剧情数据和链接检查改前改后输出相同。链接检查首次扫到并行媒体临时副本，报 63 项，副本移走后原命令通过。Node 写入前逐项反向替换并比对，写入后读回验证。

```text
Round trip: 7/7, unchanged head metadata and img tags
node tests/teyvat-integrity.cjs
提瓦特校验通过 · 8 卷，50 条任务及 1 行待补，100 段对白，51 条词条，10 份 JSON 共 73577 B，177 处本地引用。
node tests/link-integrity.cjs
Site link and asset integrity passed: 48 HTML pages, 15 CSS files, 762 local references and 266 fragment references checked.
git diff --check -- index.html pcm26/checkpoint/index.html pcm26/workbench/index.html
diff exit=0
```

一次性 Playwright 脚本按行检查焦点，允许日期分段在同一输入框内前进。AI 页和 phases 的换行链接均有可见焦点。初次复测预览断开，换本地端口 19631 重跑。每组依次列出改前和改后结果。

```text
node .a11y2-check.cjs full label
Tab {"stops":1541,"after8":1184,"failures":7,"dateSegments":18}
Tab {"stops":1575,"after8":1211,"failures":0,"dateSegments":18}
node .a11y2-check.cjs target
Label in name (home,chapters,timeline,works): 0/9 (9 exposed), 0/50 (50 exposed), 0/8 (8 exposed), 0/3 (1 exposed)
Label in name (home,chapters,timeline,works): 9/9 (9 exposed), 50/50 (50 exposed), 8/8 (8 exposed), 3/3 (1 exposed)
Scale + action: 100%=false, 125%=false, 100%=false
Scale + action: 100%=true, 125%=true, 100%=true
H1 no-id,bad-id,valid,unknown term: 0/0/1/1
H1 no-id,bad-id,valid,unknown term: 1/1/1/1
Colophon top/fit desktop,mobile: hidden/hidden
Colophon top/fit desktop,mobile: ok/ok
```

改后 48 页均有唯一正文地标和一级标题，29 个导航地标都有名称。复位按钮单查 aria-label 仍不含数字，按浏览器实际名称核对通过。未穷举全部弹窗，未做读屏器、其他浏览器或实机验证。

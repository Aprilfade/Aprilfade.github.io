# 主页更新志

工作目录本身是主页站根目录。开始时首页已有其他改动，微缩作品入口在项目区。只在这里增加一行，页面和测试都放在 `changelog/`。站点地图、搜索索引、公共样式和其他子站留给原来的工作线。

## 动手前

在站点根目录运行，Node v22.23.4。以下是当时的实际输出，其他工作线还在改站点。

```text
> node -e "const fs=require('fs');console.log('changelog/ exists:',fs.existsSync('changelog'),'homepage links:',(fs.readFileSync('index.html','utf8').match(/href=.\.\/changelog\//g)||[]).length)"
changelog/ exists: false homepage links: 0
> node tests/link-integrity.cjs
Site link and asset integrity passed: 46 HTML pages, 12 CSS files, 604 local references and 201 fragment references checked.
```

已有 Playwright 1.56.1 和 Chromium 141.0.7390.37。测试用本机 Python 的 ThreadingHTTPServer 从站点根目录提供文件，监听 127.0.0.1 随机端口，SITE_BASE_URL 指向该服务。运行时把临时文件和浏览器截图隔离在 `changelog/.audit/`，Chromium 只解析本机地址。没有修改原测试。下文命令按站点根目录写。

```text
> node tests/browser-smoke.cjs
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
```

## 日期怎么取

- CHANGELOG.md 有四条带日期的版本。v0.6.0 是 2026-12-20，v0.5.0、v0.4.0 和 v0.2.0 是 2026-12-19。同一天按版本号降序。五份 RELEASE_NOTES 补充功能细节。
- v0.3.0 和 v0.2.1 在 CHANGELOG.md 标了待正式发布。另列这两条，不补日期或声称已发布。
- PROGRESS-site-skeleton.md 明确记录了 2027-01-01 生成的地图，日期只对应这次生成。其余子站按主题整理。资料快照、项目版本的发布日期、交接时间都不拿来推断子站上线日。

## 页面和入口

新增 `changelog/index.html` 和 `changelog/changelog.css`。18 条记录各有分类、标题锚点、原生 details 展开区、文档名和相关站内链接。公共变量来自 `assets/site.css`，插图用页内 SVG。进度文件在工作区尚未纳入 Git，页面只标出处文件名，避免公开链接依赖这些文件。Node 自检需要保留这些来源文件的工作区。

写首页前重读了项目区，在卡片网格前加一行。写入脚本在内存里去掉这一行，和写入前刚读到的内容作了比较。

```text
> node  (写入脚本中的 assert.equal(saved.replace(line,''),before))
PASS: one line added under #archive, removing it restores the exact pre-edit homepage.
```

新页第一次回归发现，主页样式把 `#top` 当作默认隐藏的回顶按钮。把子站页首改为 `#journal-top` 后，触屏、键盘和禁用脚本的回归通过。原始失败摘录如下。

```text
> node changelog/browser.cjs
locator.click: Timeout 10000ms exceeded.
  - waiting for locator('.contents a[href="#projects"]')
    - element is not visible
```

桌面样式还会给页脚链接加第二个箭头，并把字号压到 10px。更新志单独取消了这个箭头，链接沿用本页的页脚字号。浏览器用例现在会检查字号、重复箭头和回顶位置。

## 复查

`check.cjs` 按版本读取 CHANGELOG.md 的对应段落。版本号、发布日、同日顺序、发布日期缺失时的分组、来源文件名、分类和事项关键词都要对上。项目记录另对照 12 篇 PROGRESS 文档。摘要是手工整理的，脚本核对选定事实，不能替代逐句阅读。

```text
> node --check changelog/check.cjs
> node --check changelog/browser.cjs
> node changelog/check.cjs
PASS: 18 entries (5 dated), 6 versions, source notes, homepage entry and 52 local references.
> node tests/link-integrity.cjs
Site link and asset integrity passed: 47 HTML pages, 13 CSS files, 681 local references and 229 fragment references checked.
> git diff --check -- index.html
```

两次语法检查和 git diff --check 都没有输出。站点总数是并行工作区的快照。

浏览器在本机静态服务上运行。需要手动复查时，在站点根目录用 `python -B -m http.server 8765 --bind 127.0.0.1` 开服务，另开终端运行下面的 Node 命令。机器上已有的 Playwright 需要能找到 Chromium。原站冒烟脚本默认往当前目录的 artifacts 写截图，这次是在独立临时目录里运行的。

```text
> node changelog/browser.cjs
PASS: homepage round trips and disclosures at 320, 390, 768 and 1440px.
PASS: no JS, keyboard, deep link, all 18 details and 21 destinations.
PASS: local resources and expanded layout at 11 widths from 320 to 1920px.
> node tests/browser-smoke.cjs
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
```

另用内存副本试了 15 个反例，没把测试数据写到站点或来源文件里。在 UTF-8 PowerShell 中执行的命令和输出如下。

```powershell
@'
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const check = require.resolve('./changelog/check.cjs'), read = fs.readFileSync;
const page = 'changelog/index.html';
const cases = [
  [page,'2026-12-20','2026-12-19'],
  [page,'>2026-12-20<','>2026-12-19<'],
  [page,'>v0.3.0<','>v0.3.0 2026-12-19<'],
  [page,'>v0.2.1<','>v0.2.0<'],
  [page,'连续 14 天','连续 114 天'],
  [page,'PROGRESS-site-qqbot.md','PROGRESS-site-works.md'],
  [page,'href="#versions"','href="#absent"'],
  [page,'href="../teyvat/"','href="../absent/"'],
  [page,'href="../works/"','href="//invalid/"'],
  [page,'id="live"','id="ai"'],
  [page,'<details>','<div>'],
  ['index.html','./changelog/','./'],
  ['CHANGELOG.md','2026-12-20','2026-12-19'],
  ['RELEASE_NOTES_v0.4.0.md','2026-12-19','2026-12-20'],
  ['PROGRESS-site-works.md','回到全景','返回'],
];
for (const [file,from,to] of cases) {
  delete require.cache[check];
  let changed = false;
  fs.readFileSync = (name,...args) => {
    const original = read(name,...args);
    if (name !== path.resolve(file)) return original;
    const modified = original.replace(from,to);
    changed = modified !== original;
    return modified;
  };
  try { assert.throws(() => require(check), {code:'ERR_ASSERTION'}, from); assert.ok(changed); }
  finally { fs.readFileSync = read; }
}
console.log('PASS: rejected ' + cases.length + ' in-memory changes to entries, links and source documents.');
'@ | node
```

```text
PASS: rejected 15 in-memory changes to entries, links and source documents.
```

清理临时目录的命令曾长时间没有返回，停止后重新核对文件名，用 PowerShell 逐个清掉本轮的 12 张截图和浏览器日志，再移除空目录。本机测试服务已随测试退出。清理后重新执行两项静态检查，输出与上面一致。

```text
> Test-Path -LiteralPath 'changelog/.audit'
False
> git diff --unified=0 -- index.html | Where-Object {$_ -match '^[+-].*changelog/'}
+      <nav class="section-sub" aria-label="站点更新"><a href="./changelog/">更新志 · 版本与子站动态 <span aria-hidden="true">↗</span></a></nav>
> git status --short --untracked-files=all -- changelog index.html PROGRESS-site-changelog.md
 M index.html
?? PROGRESS-site-changelog.md
?? changelog/browser.cjs
?? changelog/changelog.css
?? changelog/check.cjs
?? changelog/index.html
```

改动留在工作区，没有提交、推送或部署。只验证了本地 Chromium，未验证线上环境和真实手机。

# PCM26 发布 / 下载

页面在 [releases/](./releases/)，首页主导航的站名下方有「发布 / 下载」入口。新链接占原导航中的一行，手机上不用展开菜单。页面只依赖本地 HTML、CSS 和插画，不用 JavaScript。

## 版本怎么选

按只读项目的 HANDOVER.md 第 2 节保留指定版本。README.md 和子项目的说明有后续进展，单独列出，避免混用两版汉化的统计口径。五项都属于 [Aprilfade/pcm2026-zh](https://github.com/Aprilfade/pcm2026-zh)。

| 项目 | 页面内容 | 文档依据 |
| --- | --- | --- |
| 汉化 | v0.8.6-preview，5435/5563，链接到 Releases 列表 | HANDOVER.md、CHANGELOG.md。README.md 和 docs/RELEASE_NOTES.md 另记 v0.8.7-preview |
| 派蒙助手 | v2.11，链接到 Releases 列表 | HANDOVER.md、README.md、paimon-assistant/README.md |
| nego-mod | v1.3.0，标签 nego-v1.3.0。另列 nego-v1.4.0 | HANDOVER.md、nego-mod/RELEASE_NOTES.md、README.md |
| challenge-mod | v2.0.0，标签 challenge-v2.0.0 | HANDOVER.md、RELEASE_NOTES.md、challenge-mod/CHANGELOG.md、README.md |
| supermod | 发布规划中，只给仓库入口 | HANDOVER.md 记为规划中，supermod/CHANGELOG.md 已记本地 v0.1.0，尚未发布 GitHub Release |

没有填写发布日期或拼安装包直链。汉化和派蒙助手的版本号有记录，文档没有明确给出这两个包的 Release 标签。谈判 Mod 旧版截图所在的路径也没有当作下载地址。链接核对以只读资料为准，未在线验证 GitHub 文件可用性。

## 检查结果

- `releases/check.cjs` 的独立检查和带资料目录的检查均通过。后者逐行对照 HANDOVER.md，另查 8 份文档。用内存副本模拟了 13 种错误，包括错版、错标签、覆盖数混淆、假直链、凭空加日期、未发布项目出现下载按钮及来源变化，均被拦下。
- `releases/browser.cjs` 通过。Chromium 从 6 种宽度的首页进入并返回，另查了 320 至 1920 像素之间的 13 种宽度，覆盖触屏、键盘、禁用脚本、插画加载、按钮大小和横向溢出。
- 并行工作在导航旁和发布页加了站内搜索，已保留。合入后再次跑通发布页浏览器自检、首页冒烟和桌面导航检查。全站链接检查通过，复核时共 43 页、558 处本地引用、192 处锚点。数量会随并行工作变化。
- 既有浏览器回归共 19 项通过，含工作流的 12 项，以及首页图片、PCM26 项目页、QQBot、鱼鱼猫场控、AI 工具、提瓦特和 3D 时间线。目录性能检查在隔离目录补齐索引副本后通过。
- 既有静态工作流的 16 条 Node 命令中，15 条完整通过。另有 5 项子站静态检查通过。当前是浅克隆，改动前后均缺少 `32e31f46` 和 `9427913f`，完整提交历史核对未通过。只对 `research-history-integrity.cjs` 设置 `PCM26_HISTORY_SKIP_GIT=1` 后，历史索引检查通过。
- 工作流内嵌检查在 Windows 工作区因 CRLF 未匹配发布工作流的手动触发条件。隔离副本仅将 `publish-release.yml` 转为 LF，确认与 Git 中的文件一致后，原检查通过。未改工作流和既有测试。
- `git diff --check -- index.html` 通过。临时服务器、截图、测试副本及本轮临时日志已清理。没有提交或推送。

## 如何复查

在站点根目录运行，第二条才需要只读资料目录。

```powershell
node releases/check.cjs
node releases/check.cjs 'D:/Desktop/work/pcm2026-汉化'
node tests/link-integrity.cjs
```

浏览器检查使用站点已有的 Playwright 和 Chromium。先在站点根目录启动本地服务，再在另一终端运行检查。也可以用 `SITE_BASE_URL` 指向已经启动的本地服务。

```powershell
python -m http.server 8765 --bind 127.0.0.1
# 另一终端
$env:PLAYWRIGHT_BROWSERS_PATH = "$HOME/AppData/Local/ms-playwright"
node releases/browser.cjs
```

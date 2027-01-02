# 主页小修

## 访客能看到什么

- “工具”里的 biliLive-tools 现在写着“我的录播切片仓库”，指向 [Aprilfade/biliLive-tools](https://github.com/Aprilfade/biliLive-tools)。入口由 `assets/site.js` 的分组配置生成，主页没有第二份静态链接。
- “AI 工具与自动化”沿用原有卡片。点“展开工具清单”可读四条用途，点“阅读项目档案”也能看到同一份清单。条目只在 `index.html` 写一次，弹窗复用列表项，原有工作原则保留。

## 每条用途的出处

以下行号都按改动前的 `43d39ee`，可用 `git show 43d39ee:文件路径` 核对。

| 名称 | 写进主页的用途 | 原有记录 |
| --- | --- | --- |
| Codex | 改代码并验证结果 | `index.html` 第 223 行的标签，`assets/site.js` 第 462 行写明分析、修改与验证 |
| DeepSeek API | 梳理长篇研究资料 | 同一张卡片和档案中的“长上下文研究”，另有 `assets/site.js` 第 69 行的 DeepSeek 常用入口 |
| ds-proxy | 自动回复直播间弹幕 | `index.html` 第 246–250 行的鱼鱼猫代理介绍 |
| EXEsystem | 用 AI 批改试卷 | `index.html` 第 240–244 行的在线考试项目介绍 |

前两项是开发和研究工具，后两项只写项目已公开的功能。README 第 12 行概述了 AI 项目，CHANGELOG 没有补充具体工具。检索仓库及浅克隆中可见的 17 个提交，找不到 Pirten 的使用记录，也无法确认 Codex 用的是 CLI，因此沿用 Codex 原名。

## 检查结果

- `node --check assets/site.js` 和两份代码文件的 `git diff --check` 通过。用 Python HTMLParser 核对 AI 卡片的标签嵌套、唯一 ID、四条用途和一个档案按钮，均通过。
- Site Quality 的静态检查在改前和改后都卡在发布工作流的换行。脚本按 LF 匹配，Windows 检出的是 CRLF。只在内存里把 `publish-release.yml` 按 LF 读取，确认与 Git 索引一致后，原检查通过。没有改工作流。
- `node tests/link-integrity.cjs` 改前曾报 PCM26 的 phases、mods 和站点地图共 4 项。对应目录补齐后通过，检查了 34 个 HTML、5 个 CSS、451 个本地引用和 154 个片段。收尾时另有并行新增的两个 `./teyvat/` 入口缺目标页，未改这些链接。
- 对本地静态服务运行 Playwright 1.56.1 与 Chromium 141。按 `browser-smoke.yml` 的 12 个脚本加 `tests/home-images-browser.cjs`，13 项均有通过结果。最终文案复跑时，目录性能脚本在隔离目录下找不到数据，改从仓库根目录运行后通过。回归结果对应运行当时的工作区，之后并行新增的导航不在本轮验收范围。
- 浏览器中只有一个 biliLive-tools 入口。按 Enter 打开新标签，拦截到的地址与目标逐字相同，`opener` 为空且没有来源信息。网络代理无法连接 GitHub，未核实远端 HTTP 状态。
- 日夜各测 34 个宽度，覆盖 320–3840px。新说明和四条用途均为单行，入口高度与原版相同。724–731px 下项目名原有的省略仍在，实测宽度差 1–3px。没有调整公共样式。
- 触控与键盘检查覆盖展开、收起、弹窗内容一致、关闭和焦点返回。禁用 JavaScript 时，320px 和 1440px 下键盘仍可展开清单。鼠标会被开场遮罩挡住，原版也能复现。

## 改动范围

先检查了 Git 状态。只改主页 AI 卡片和 `assets/site.js` 的工具入口、AI 弹窗。写入时逐处核对，收尾时在内存中排除本轮补丁和同时新增的导航、项目链接后，两份文件与写入前逐字节一致。保留了已有图片适配、QQBot 以及并行的 ds-proxy 和提瓦特入口。没有改其他页面、公共样式、测试或暂存区，未提交、未推送。自测用的本地服务已关闭，隔离目录和截图已清理。

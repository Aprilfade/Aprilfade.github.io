# EXEsystem 项目页

[打开项目页](exesystem/index.html) · [查看自检](exesystem/check.cjs)

首页「正在进行的冒险」下方的项目导航新增「EXEsystem · 在线考试」。原有精选仓库卡仍直达 GitHub。写入后从内存中的首页副本去掉这个链接，与写入前的文件逐字节一致。没有动顶部导航、公共样式、站点地图或原来的测试。

页面用二次函数练习说明组卷、批改与复习。桌面上选功能切换截图，手机上图文依次展开。点图可以放大，按 Esc 关闭后焦点回到原图。关闭脚本也能阅读全部介绍并打开原图。架构图用 HTML 和 CSS 绘制，小屏上改为纵向排列。

## 资料核对

- 以项目根目录 `CHANGELOG.md` 的已发布记录为准。v3.09 发布于 2026-03-13，重点是安全加固和性能优化。v3.06 发布于 2026-03-06，加入按成绩推荐课程和课程搜索。未将计划中的功能写入介绍。
- `README.md` 的项目简介、核心特性和技术架构用于核对师生角色、主观题评分与反馈、错题本、复习时间、知识点掌握度和前后端技术。
- `docs-site/docs/index.md`、`guide/system-architecture.md` 第 2、4、5 节与 `guide/deployment-guide.md` 核对题型、组卷、考试、批改分支、课程学习和部署方式。图标沿用了文档站标志里的书本和铅笔意象。

## 截图来源

源仓库的 `docs/screenshots/` 只有截图说明与占位文件。按说明用 Playwright 和 Chromium 在本地渲染原项目 Vue 组件，截取对应区域。用演示数据代替后台响应，批改意见按数学示例手写。没有使用账号、连接考试后台或调用 AI 服务。

| 图片 | 前端视图 | PNG 字节 | 无损 WebP 字节 |
| --- | --- | ---: | ---: |
| dashboard.webp | StudentDashboard.vue 快捷入口 | 194407 | 98148 |
| paper.webp | AiPaperGenerator.vue 组卷表单 | 51443 | 16656 |
| grading.webp | AiPractice.vue 批改结果 | 83316 | 26898 |
| review.webp | SmartReview.vue 复习题和解析 | 101317 | 37564 |

四张图从 430,483 字节降至 179,266 字节，减少约 58.4%。每张解码后与对应 PNG 逐像素比对一致。独立渲染组卷表单时，难度滑杆宽度为零。仅在截图环境将滑杆所在行设为全宽。源仓库只读。

## 自检方法与结果

在站点根目录运行 `node exesystem/check.cjs`。只需 Node 即可检查首页入口、项目信息、链接、图片尺寸和 WebP 数据块，扫描发布文件中常见的本地路径和凭证格式。再运行 `node tests/link-integrity.cjs` 检查全站链接和资源。

需要浏览器检查时，沿用站内 Playwright 与 Chromium。启动静态服务，把环境变量 `SITE_BASE_URL` 设为以斜杠结尾的站点根地址，再运行同一个自检脚本。

- 子站静态检查和全站链接检查通过。子站浏览器检查覆盖 320、375、390、768、800、801、1024、1280、1600 和 1920 像素。首页往返、图像解码、图文对应、指针和键盘切换、大图关闭与焦点、页面宽度、架构文字及无脚本访问均通过。单独的无脚本页面使用 360 像素宽度。
- `browser-smoke.yml` 的 12 项浏览器回归全部通过，另跑的 `home-images-browser.cjs`、`qqbot-browser.cjs`、`ds-proxy-browser.cjs` 也都有通过结果。ds-proxy 的主导航点击曾超时，调大本地静态服务的请求队列后，保留新入口复跑原脚本通过。未修改共享测试或页面来规避断言。
- `site-quality.yml` 的 16 条 Node 命令有 15 条通过。`research-history-integrity.cjs` 在当前浅克隆中找不到 `32e31f4` 和 `9427913`，产生 20 条缺失记录。该脚本和对应历史数据与 HEAD 一致，未改仓库历史。
- 同一工作流末尾的内联静态检查按 LF 匹配发布工作流，Windows 检出的 CRLF 会触发手动发布检查。仅在内存里转为 LF，确认内容与 HEAD 一致后原检查通过。未改工作流文件。

## 命令和输出摘录

改前和改后各运行一次全站链接检查。两次之间有其他子站同时加入，数量差包含并行改动。

```text
> node tests/link-integrity.cjs
Site link and asset integrity passed: 38 HTML pages, 6 CSS files, 499 local references and 164 fragment references checked.

> node tests/link-integrity.cjs
Site link and asset integrity passed: 43 HTML pages, 11 CSS files, 558 local references and 192 fragment references checked.

> node exesystem/check.cjs
EXEsystem content, links and four lossless WebP files passed.
Homepage, gallery, keyboard, resizing and no-script checks passed.

> node tests/browser-smoke.cjs
PASS: desktop layout and interactions
PASS: compact-mobile layout and interactions
PASS: forced-colors mode preserves high-contrast keyboard focus

> node tests/ds-proxy-browser.cjs
PASS ds-proxy: navigation, layout, local demo, keyboard, return link and script-free content.

> git rev-parse --is-shallow-repository
true
> node tests/research-history-integrity.cjs
Research revision history validation failed:
1. history record phase-25-26-coach-schema: commit does not exist in repository: 32e31f46bad835746e89e4bc12d4a28affcf3783
2. history record phase-25-26-coach-schema: commit does not exist in repository: 9427913f8d4f32b3dcf7d41f006e39cd823a796c
```

工作流内联检查首次输出 `Release workflow must require a manual workflow_dispatch trigger`，按上文处理换行后输出 `Static quality gate passed: inline JS, CSS structure, IDs, fragments, ARIA, image metadata, external-link safety and SEO metadata.`。另跑了 `node --check exesystem/preview.js` 和 `git diff --check -- index.html`，均无报错。

验证仅在本地进行。临时截图、渲染脚本和测试日志已清理。未提交、未推送。

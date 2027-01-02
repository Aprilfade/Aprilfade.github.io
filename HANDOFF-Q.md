# Q 路交接 · 提瓦特纪行

## 1. 从哪儿进去

首页主导航和冒险记录都能进 [提瓦特](teyvat/index.html)。可按卷跳转、查章节、逐幕阅读、从人物和世界观词条回看剧情。原来的 GitHub 仓库外链还在。

## 2. 数据到哪里

按 2026-12-05 快照，8 卷共 50 条可读任务，包含前置引导。第七章第三至六幕只保留一个待补行。100 段对白经原文和署名核对，7 幕只列经过。词条筛成 32 个人物、19 条世界观。10 份 JSON 共 73,221 B。

## 3. 合并要带哪些文件

保留 teyvat 下四个新 HTML、story.css、story.js、horizon.svg 和 data 目录，另有导出脚本与两项专项测试。首页、主站样式、站点地图和导航顺序测试中有其他人并行的改动，合并时按现有内容保留。微缩时间线沿用同一份 catalog.json 和 act.html?id=，其页面、模型、依赖和测试由 R 路维护，详见 [R 路交接](HANDOFF-R.md)。

## 4. 怎么确认还能用

先跑 `node tests/teyvat-integrity.cjs` 和 `node tests/link-integrity.cjs`。本地静态服务启动后跑 `node tests/teyvat-browser.cjs`。本轮 18 个浏览器脚本都通过，额外逐个走过 101 个详情页。源档比对和复跑命令见 [进度报告](PROGRESS-site-teyvat.md)。

## 5. 留意两项限制

当前浅克隆缺两笔历史提交。发布工作流在本机的 CRLF 换行也使字面匹配失败。历史元数据和只在内存里统一换行后的复核通过。没有改源档、提交、推送或部署。

HANDOFF_READY

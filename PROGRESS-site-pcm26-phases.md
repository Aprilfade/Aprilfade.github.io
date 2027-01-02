# PCM26 阶段进度与原生 Mod 机制

在子站顶部新增 [PHASE · 项目进度](pcm26/phases/index.html) 和 [原生 Mod 机制](pcm26/mods/index.html)。两页互链，目录、折叠说明、奖金算例在关闭 JavaScript 后仍可用。示意图为本次绘制，没有用游戏截图或外部素材。

## 本轮改动

- `pcm26/index.html` 只调整顶部导航。两个内联脚本与基线 `43d39ee` 一致。未改原有 JS、数据、研究卡片或统计。
- 新增 `pcm26/phases/index.html`、`pcm26/mods/index.html`。仅这两页使用 `pcm26/assets/project-notes.css`、`ride-profile.svg` 和 `vm-routes.svg`。
- `sitemap.xml` 中本轮只加上述两个地址，未填推测的更新时间。共享文件中还有其他工作，保留原状。
- 自检为 `tests/pcm26-project-integrity.cjs`、`tests/pcm26-project-browser.cjs`。未改工作流、其他测试、历史页或审阅页。未提交、未推送。

## 资料怎样取舍

只读核对 `D:/Desktop/work/pcm2026-汉化` 的文档、标准预设及结算逻辑。页面写到的实机结果来自项目记录，本轮没有运行游戏、操作存档、重新构建 Mod 或在线确认 Release。

| 问题 | 页面处理 | 主要依据 |
| --- | --- | --- |
| 交接时有哪些版本 | 2027-01-01 04:25 是交接时间。汉化 v0.8.6-preview、助手 v2.11、nego-mod v1.3.0、challenge-mod v2.0.0、supermod 规划分行展示。 | HANDOVER.md §2、§4，README.md |
| 汉化覆盖率为何有两个总数 | 交接和 LOC 表列 5435/5563，约 97.7%。构建清单统计 5560 条，含 5435 条译文和 125 条保留原文。没有推测差额原因。v0.8.7-preview 的游戏内显示待验证。 | AGENTS.md，CHANGELOG.md 的 v0.8.4、v0.8.5、v0.8.7 条目 |
| 计划做到哪里 | 分开列出研究编号和开发计划 A–G。A 有摘要，B、G 有单独的实现记录。没有给 C–F 补完成日期。 | HANDOVER.md §7.1，docs/HANDOVER_RESEARCH_REREAD_20270101.md，docs/RESEARCH_DIGEST_ALL.md |
| 游戏何时加载脚本 | 研究报告 40、53、135 记录文件位置、接口加载与外部函数注册。157 只列交接。后来实测纠正了早期对 Mod/Default 加载时机的判断。 | build/PDB_Phase*_Report.md，build/CODEX_HANDOFF_Phase157.md，docs/NATIVE_RESEARCH_DIGEST.md §0 |
| 两个独立包与融合包 | 两个独立包会覆盖同一份 PCM.cxe。v0.1.0 融合包默认组合为 nego v1.4.0 和 challenge v2.0.0，仅确认本地打包。五模块包签约成功，默认双模块包的签约收尾仍需复验。 | 两个独立 Mod 的 README、发布说明和更新日志，supermod/README.md，docs/SUPERMOD_USAGE.md、SUPERMOD_ACCEPTANCE.md |
| 只读到哪一步 | 查询工资、成绩和原生界面实验只读。脚本能保存报价、签约、发通知、改预算，游戏保存后这些状态会保留。独立谈判与未发布的实验谈判桌分别说明。 | nego-mod/README.md，native-ui/README.md，challenge-mod/README.md 和 build_challenge_mod.py |
| 奖金算例 | 标准预设的车队赛段胜门槛为 3、5、10，单档 40、80、200 万，累计 40、120、320 万。只有九项合计为零才触发该预设的 50 万罚金。 | challenge-mod/presets/standard.json 的 wins 和 penalty，build_challenge_mod.py |

## 验证

使用 Node 22.23.4、Playwright 1.56.1、无头 Chromium 141.0.7390.37。

- 新增静态自检通过。不传目录即可检查站内结构、版本快照与状态。传入只读项目目录后，额外核对 14 份文档里的关键字、日期和标准预设金额。自动核对只覆盖选定事实，版本含义与适用范围另做了人工对读。
- 新增浏览器自检通过。禁用 JS，检查两个入口、跨页往返、目录定位、表格语义、图片、键盘展开、鼠标选档与方向键切换。检查宽度为 320、390、480、481、760、761、900、901、1280、1440 像素。
- 既有浏览器回归 13 项通过，包含 browser-smoke、首页图片、布局、导航、对比度、PCM26 搜索、证据、图谱、修订、溯源、字段覆盖、研究导航及目录性能。最后再次运行新增浏览器自检、研究导航和搜索均通过。
- 既有 site-quality 工作流中 16 个独立 Node 检查通过，其中历史检查只验索引。改动前确认当前副本是浅克隆，缺少 `32e31f46`、`9427913f`，完整历史检查无法核对这两个提交。仅对 `research-history-integrity.cjs` 设置了 `PCM26_HISTORY_SKIP_GIT=1`。
- 链接检查在 `43d39ee` 干净副本通过，29 页、394 处本地引用、99 个锚点。仅叠加本轮文件及两条 sitemap 地址后也通过，31 页、427 处本地引用、129 个锚点。隔离复跑数据、统一搜索、详情同步和新增静态检查均通过。共享目录的其他页面在并行更新，链接数会变化。
- `git diff --check -- pcm26/index.html sitemap.xml` 通过。

## 复查命令

在站点根目录执行。第二条需要能读到本地资料目录，包含 build 下的原始研究报告。

```powershell
node tests/pcm26-project-integrity.cjs
node tests/pcm26-project-integrity.cjs 'D:/Desktop/work/pcm2026-汉化'
node tests/link-integrity.cjs
python -m http.server 8765 --bind 127.0.0.1
```

保持静态服务运行，在另一终端执行以下命令。本轮用同一个 Node 父进程启动 Python 服务和测试，监听回环地址的临时端口，结束时关闭服务。

```powershell
$env:PLAYWRIGHT_BROWSERS_PATH="$HOME/AppData/Local/ms-playwright"
$env:SITE_BASE_URL='http://127.0.0.1:8765/'
node tests/pcm26-project-browser.cjs
node tests/research-navigation-browser.cjs
node tests/search-browser.cjs
```

## 最终复查

临时服务已关闭，截图、测试副本和本轮临时目录已清理。并行更新期间短暂缺失的主页链接目标及样式已补齐。清理后重新运行全站链接检查通过，共 38 个 HTML 页面、6 个 CSS 文件、499 处本地引用和 164 个锚点。

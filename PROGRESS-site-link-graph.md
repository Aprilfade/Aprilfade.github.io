# 链接图谱

本轮只新增图谱相关文件。工作区原有未提交内容保留，未安装依赖。以下命令从站点根目录执行。

## 改动前的站点

先核对 Node 版本、原有工作区状态和计划写入的位置。工作区已有 187 条状态记录，因此扫描以磁盘上的站点页面为准，包含未跟踪的页面。

```powershell
node --version
v22.23.4
git status --short --untracked-files=normal | Measure-Object | Select-Object -ExpandProperty Count
187
@('scripts/build-links-graph.cjs','links-graph.json','links-graph.html','PROGRESS-site-link-graph.md') | ForEach-Object { "$_ $(Test-Path -LiteralPath $_)" }
scripts/build-links-graph.cjs False
links-graph.json False
links-graph.html False
PROGRESS-site-link-graph.md False
```

在生成器写入之前，新增了独立校验脚本。它让离线 Chrome 用 DOMParser 解析源文件，不执行站点脚本。当前站的页面链接使用目录或 HTML 文件路径。860 个锚点中有 615 次跨页内链引用，同一对页面的同向链接合并后有 420 条。404 页面本身存在，也有入链。

```text
node tests/links-graph.cjs --baseline
{"anchors":860,"references":615,"pages":53,"edges":420,"brokenLinks":0,"orphans":0}
Chrome offline: 0 browser errors, 0 non-file requests.
```

## 怎样生成和阅读

运行 `node scripts/build-links-graph.cjs`。脚本只用 Node 内置模块，从 `scripts/links-graph.html.in` 生成根目录的 `links-graph.html`，同时写出 `links-graph.json`。双击 HTML 就能看图，单独复制这一份文件也能用。数据和 SVG 力导向布局都在文件内。图谱本身不参与扫描，也没有给其他页面加入口。

图中节点大小按入度变化。可搜索标题或路径，按入度或出度降序查看，选中节点可看箭头和来源、目标列表。异常页签列出缺失目标与孤岛。死链用红色虚线连接到红色缺失节点，孤岛用红色实心节点表示。缩放、平移和导出 JSON 都在本地完成。

扫描口径如下。

- 递归读取站点的 `.html` 和 `.htm` 文件，包括 404 页。沿用站点 HTML 审计的排除范围，跳过隐藏目录、测试、工具、依赖、临时文件、浏览器配置目录和构建产物。
- 看静态 HTML 里的 `a[href]` 和 `area[href]`，识别相对路径、根路径、本站绝对地址和 `base`。目录与 `index.html` 归并。查询串和片段不区分页面。忽略外站、非页面资源、自链、注释、脚本与模板里的伪链接。未执行原站 JavaScript，未检查动态插入的导航、锚点 ID、资源完整性或线上 HTTP 状态。
- `nodes[].id` 是站内路径，`inDegree` 和 `outDegree` 统计不同的来源和目标。每个 `source` 与 `target` 组合对应一条有向边，`edges[].count` 保留引用次数。找不到目标页面的边标为 `broken`，按来源与目标组合计死链，出度包含这类边。缺失目标有独立的 `missing` 节点，方便查到所有引用来源，不计入实际页面数和孤岛数。真实页面入度为零时标为 `orphan`。

## 实测经过

生成期间工作区出现了新页面 `/works/catalog.html`。复核时站点有 54 页、625 次跨页引用、427 条有向边。初次打开页面时 Chrome 报告 `Error: <text> attribute y: Expected length, "NaN".`，标签绘制早于位置计算。已让标签等到布局尺寸可用再绘制，并调整斥力和边缘留白。网关中断后复跑浏览器测试已通过。

本轮结束时，**实际站点共 54 个 HTML 页面，427 条去重有向内链，死链 0 条，孤岛 0 页**。这两个零来自实际扫描，下面的异常样例只用来校验标红与定位逻辑。自带的 HTML 审计还曾在第 175 行对搜索框给出 `form-name`，已在模板中补齐 `name="q"`，复查输出为空数组。

### 最后一次复查

两个 Node 语法检查无输出。连续两次重建后，分别比较两个文件的 SHA-256，结果均相同。使用本机已有的 Playwright 和 Chrome，在离线环境直接打开 `file://` 页面。对照脚本重新用浏览器解析了源 HTML，逐一核对路径、边、重复引用次数、入度、出度和孤岛标志。

执行的命令如下。

```powershell
node --check scripts/build-links-graph.cjs
node --check tests/links-graph.cjs
node scripts/build-links-graph.cjs
$before = (Get-FileHash -Algorithm SHA256 -LiteralPath links-graph.json,links-graph.html).Hash
node scripts/build-links-graph.cjs
$after = (Get-FileHash -Algorithm SHA256 -LiteralPath links-graph.json,links-graph.html).Hash
"JSON SHA256 equal: $($before[0] -eq $after[0])"
"HTML SHA256 equal: $($before[1] -eq $after[1])"
$after
node -e "const {audit}=require('./scripts/audit-html.cjs');console.log(audit(require('node:fs').readFileSync('links-graph.html','utf8')))"
node tests/links-graph.cjs
```

终端输出如下，两个哈希依次对应 JSON 和 HTML。

```text
{"pages":54,"edges":427,"brokenLinks":0,"orphans":0}
{"pages":54,"edges":427,"brokenLinks":0,"orphans":0}
JSON SHA256 equal: True
HTML SHA256 equal: True
B38F970D8A0EDAACAC289A13A1F77195A5318F7F696CB15F981247DC9D8368D0
C2A5C1BDF71CD2C67BF6A9116355C3730BED8035DE8C125AF8E4CC37D51E7527
[]
{"anchors":870,"references":625,"pages":54,"edges":427,"brokenLinks":0,"orphans":0}
All paths, edges, reference counts, degrees and orphan flags match.
file:// SVG at 1440, 1024, 390 and 320 px: all nodes in bounds, no overlaps or horizontal overflow.
Search, sort, selection, directions, zoom, labels and byte-identical JSON export passed.
Fixture: 2 red broken edges, 1 red missing target, 1 red orphan, both sources listed.
Chrome offline: 0 browser errors, 0 non-file requests.
```

异常样例在临时目录中构造了三个真实页面。其中两个页面指向同一缺失目标，另一个页面只有自链。实际检查了两条红色虚线、两个红色节点和缺失目标的两个来源。还覆盖了同站绝对地址、相对地址、目录别名、重复链接、注释、模板、脚本、查询参数、片段和嵌入数据中的结束标签。窗口宽度测试在桌面 Chrome 中完成，未做真机或其他浏览器测试。

检查结束后清理了本轮截图与网关中断留下的临时浏览器目录。仅交付这六个新文件，没有修改已有页面，未提交、未推送。

```text
node -e "console.log('QA leftovers:',require('node:fs').readdirSync('.').filter(s => s.startsWith('.links-')).length)"
QA leftovers: 0
git status --short -- scripts/build-links-graph.cjs scripts/links-graph.html.in tests/links-graph.cjs links-graph.html links-graph.json PROGRESS-site-link-graph.md
?? PROGRESS-site-link-graph.md
?? links-graph.html
?? links-graph.json
?? scripts/build-links-graph.cjs
?? scripts/links-graph.html.in
?? tests/links-graph.cjs
```

TASK_DONE

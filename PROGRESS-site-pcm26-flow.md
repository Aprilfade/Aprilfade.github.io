# PCM26 校验与发布流程

改动前先核对汉化仓库的 `README.md`、`docs/BUILD.md`、`docs/VALIDATION.md`、`docs/RELEASING.md`、`docs/RELEASE_NOTES.md`，以及两个 Release 脚本。只读文档和源码，未执行其中的构建或发布命令。

- 汉化包按 README 的 `v0.8.7-preview`、Steam Build `27476508` 讲解。发布指南的 tag 与上传示例仍是 `v0.7.0-preview`，需分开标注。验证记录中前者的游戏内显示仍待验证。
- `supermod/README.md`、`docs/SUPERMOD_USAGE.md`、`docs/SUPERMOD_ACCEPTANCE.md` 确认超级 Mod 走独立的构建与打包流程，`v0.1.0` 仅有本地包。195 项是仓库验收记录里的单测数。
- 站点已有未提交改动。修改前 `pcm26/index.html` 的 SHA256 为 `5D913DC75A615428681489326435498E2DC1126E9555A4B9FE87A80F1AC91157`，文件使用 CRLF。

## 改动前

```text
> Test-Path -LiteralPath 'pcm26/flow/index.html'
False
> node tests/link-integrity.cjs
Site link and asset integrity passed: 48 HTML pages, 15 CSS files, 762 local references and 266 fragment references checked.
> node tests/pcm26-project-integrity.cjs
PCM26 project pages passed: routes, IDs, handover rows, verification limits and static markup.
> node tests/data-integrity.cjs
PCM26 knowledge-base integrity passed: 10 research records, 8 functions, 17 database fields, 15 graph entities, 10 graph relationships, 10 revision-history records and 31 evidence-review items.
> node tests/site-search-integrity.cjs
站内搜索校验通过，288 条，284 个地址，含新子站增量测试。
> node scripts/build-site.cjs --check
> node changelog/check.cjs
PASS: 18 entries (5 dated), 6 versions, source notes, homepage entry and 54 local references.
> node scripts/build-site-guide.cjs --check
全站导览 8 个板块，45 个页面，404 含 11 个子站。
两页与磁盘一致。
sitemap.xml 与生成结果一致。
search-index.json 与生成结果一致。
changelog/feed.xml 与生成结果一致。
releases/feed.xml 与生成结果一致。
站点校验通过。
```

## 页面和入口

新页在 [pcm26/flow/index.html](pcm26/flow/index.html)。流程图的 8 个节点都能跳到对应说明。先改译文或模组、准备环境并跑单测，再按产物分开。汉化包要过原版 DLL 和 14 项资源的 SHA256、构建回读、打包、隔离安装与卸载。上传脚本只建草稿，最后一步由发布者核对并公开。超级 Mod 用自己的脚本装配和打包，到本地 ZIP 为止。

[flow.css](pcm26/flow/flow.css) 复用 `pcm26/assets/project-notes.css` 的样式变量、页头和通用布局。窄屏上两条分支分列向下读。图、折叠说明和锚点无需 JavaScript。

在 `pcm26/index.html` 的「原生 Mod 机制」之后插入一行 `<a href="flow/">校验与发布流程</a>`。写入时去掉新增行，与落笔前的内存副本逐字节核对。起始哈希仅标记最初的工作区，期间另有并行改动。

```text
> node -   （写入导航时的内联检查）
PCM26 archive: added one CRLF navigation line; all other bytes unchanged.
> node -   （本页链接和文档核对）
Flow links passed: archive entry, 24 targets, 15 fragments, 11 unique IDs, Article and static markup.
Source audit passed: 11 command blocks (only the two build paths normalized), release versions, verification status and test count.
exit=0
```

按页面顺序提取 `pre > code`，还原 HTML 转义，与 BUILD、README、RELEASING 和 supermod/README 的文本逐块比对。仅把 `--game` 和 `--oodle` 的路径替换成占位符。另核对版本、验证状态和测试数。汉化仓库全程只读，未执行其单测、资源校验、构建、打包、安装、上传或发布，未实机验证。

## 本机浏览器

使用已有的 Playwright 1.56.1。随包 Chromium 不在本机，通过 Node 启动器指定 `channel: 'chrome'`，用本机无头 Chrome 测试。临时静态服务只监听回环地址。下列两个已有测试由启动器载入，测试文件没有改动。新页另用内联脚本检查。

```text
> node tests/pcm26-project-browser.cjs   （改动前后各一次）
PCM26 project pages passed without JS: both entries, links, keyboard, rewards and 10 widths.
exit=0
> node tests/research-navigation-browser.cjs
Research navigation audit passed: archive links all 10 records; homepage → search → record → function/field → source record → archive.
exit=0
> node -   （新页关闭 JS，展开全部命令，测溢出、节点重叠和键盘跳转）
Flow layout passed: no overflow or node overlap at 320, 360, 390, 480, 481, 760, 761, 900, 901, 1024, 1050, 1051, 1280, 1440px.
Flow browser passed: JS disabled, archive round trip, 2 disclosures, 8 keyboard links and returns at 320 and 1440px, 11 command blocks, zero failed requests.
exit=0
```

初次自检的临时服务器只开放了 `pcm26/`，入口页还要读 `assets/`。补上静态资源目录后复测，请求失败数为零。临时检查目录已清理。

## 搜索和导览

工作区的并行生成已将新页纳入站点地图和搜索索引。把环境准备移到单测之前后，搜索校验提示索引过期。用现有生成器在内存中逐条比较，确认只有本页两条摘要变化，才同步 `search-index.json`。未改站点地图和生成脚本。

```text
> node tests/site-search-integrity.cjs
AssertionError [ERR_ASSERTION]: 索引过期，请运行 node scripts/build-search-index.cjs
> node -   （调用 require('./scripts/build-search-index.cjs').build() 并核对差异）
Search entries updated: 2 /pcm26/flow/#test, /pcm26/flow/#build
Other entries unchanged: 835
exit=0
> node tests/site-search-integrity.cjs
站内搜索校验通过，844 条，299 个地址，含新子站增量测试。
> node scripts/build-site-guide.cjs --check
全站导览 8 个板块，48 个页面，404 含 12 个子站。
两页与磁盘一致。
> node -e "const fs=require('node:fs'); const source=fs.readFileSync('sitemap.xml','utf8').replace(/\r\n/g,'\n'); console.log('XML matches generator:',require('./scripts/build-sitemap.cjs').build()===source);"
XML matches generator: true
```

## 收尾复查

全站链接检查中途遇到并行写入的英文入口、命令面板资源还未落盘，另一次碰到临时测试目录被移走。未修改那些页面。以下为复跑结果，计数包含工作区其他页面。

```text
> node tests/link-integrity.cjs
Site link and asset integrity passed: 52 HTML pages, 20 CSS files, 867 local references and 300 fragment references checked.
links exit 0
> node tests/pcm26-project-integrity.cjs
PCM26 project pages passed: routes, IDs, handover rows, verification limits and static markup.
> node tests/data-integrity.cjs
PCM26 knowledge-base integrity passed: 10 research records, 8 functions, 17 database fields, 15 graph entities, 10 graph relationships, 10 revision-history records and 31 evidence-review items.
> node tests/site-search-integrity.cjs
站内搜索校验通过，844 条，299 个地址，含新子站增量测试。
search exit 0
> git diff --check -- pcm26/index.html
diff-check exit 0
```

**全站生成检查未通过。** 改动前通过的 `changelog/check.cjs` 禁止更新志出现脚本。并行修改后的 `changelog/index.html` 加载了 `../assets/command-palette.js`，检查在这里退出，后续步骤未由这条命令执行。单独跑过上面的导览、站点地图和搜索检查。我保留了更新志及其测试原样。

```text
> node scripts/build-site.cjs --check
> node changelog/check.cjs
AssertionError [ERR_ASSERTION]: The input was expected to not match the regular expression /<(?:script|base|iframe)\b/i. Input:
build-site: changelog/check.cjs 执行失败 (1)
site-check exit 1
```

上面只摘录错误行，略去断言回显的整页 HTML。

<details>
<summary>复查命令与流程图节点的 PowerShell 脚本</summary>

在站点根目录执行，`$docRoot` 指向汉化仓库根目录。脚本只读文件，不执行页面里展示的命令。

```powershell
$page = Get-Content -LiteralPath pcm26/flow/index.html -Raw -Encoding UTF8
$blocks = [regex]::Matches($page, '<pre><code>([\s\S]*?)</code></pre>')
$docs = 'docs/BUILD.md','docs/BUILD.md','README.md','docs/BUILD.md','README.md','README.md','docs/RELEASING.md','docs/RELEASING.md','docs/RELEASING.md','supermod/README.md','supermod/README.md'
if ($blocks.Count -ne $docs.Count) { throw 'Command count changed' }
for ($i=0; $i -lt $docs.Count; $i++) {
  $doc = Get-Content -LiteralPath (Join-Path $docRoot $docs[$i]) -Raw -Encoding UTF8
  $code = [Net.WebUtility]::HtmlDecode($blocks[$i].Groups[1].Value)
  $paths = '(--game|--oodle) "[^"]+"'
  $expected = ($doc.Replace("`r","") -replace $paths,'$1 "<path>"')
  if (!$expected.Contains(($code.Replace("`r","") -replace $paths,'$1 "<path>"'))) { throw "Mismatch in block $i" }
}
Write-Output "Matched $($blocks.Count) command blocks."
$ids = [regex]::Matches($page, 'id="([^"]+)"') | ForEach-Object { $_.Groups[1].Value }
$nodes = [regex]::Matches($page, '<a href="#([^"]+)"><span>')
foreach ($node in $nodes) { if ($ids -notcontains $node.Groups[1].Value) { throw 'Unknown target' } }
Write-Output "Resolved $($nodes.Count) flow nodes."
```

```text
Matched 11 command blocks.
Resolved 8 flow nodes.
```

</details>

本轮未提交、未推送，改动留在工作区。

TASK_DONE

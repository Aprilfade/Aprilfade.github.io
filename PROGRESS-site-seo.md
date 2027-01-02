# 全站分享卡片和搜索元数据

现场是多人并行的工作区。页面范围以本地发布目录为准，包括未跟踪的新页面。每页写入前重读，已有标题和描述与搜索索引、研究记录共用，能保留的直接沿用。只改 HTML 的 head 内容。

## 改之前

Node v22.23.4。扫描到 47 页，47 个标题、46 个描述，缺描述的是 404。32 页有 canonical，13 页有 OG 标题，只有首页有 Twitter 卡片。首页已有 WebSite，QQBot 已有 SoftwareApplication，EXEsystem 已有 SoftwareSourceCode。站点地图生成器返回 44 个地址，排除了 404、全站导览和需要参数的单幕阅读页，SEO 检查也会覆盖这三页。

下面是根目录执行的离线测试。只保留结果行和退出码，失败时不粘贴断言里的整页 HTML。EXEsystem 只跑静态测试，未提供 SITE_BASE_URL。

```text
node tests/site-search-integrity.cjs
站内搜索校验通过，281 条，277 个地址，含新子站增量测试。
exit 0
node tests/pcm26-project-integrity.cjs
PCM26 project pages passed: routes, IDs, handover rows, verification limits and static markup.
exit 0
node tests/qqbot-integrity.cjs
PASS QQBot and homepage: 73 local references, JSON-LD, 4 scripts, 3 screenshots.
exit 0
node tests/ai-workflow-integrity.cjs
PASS AI workflow: both entries, canonical, sitemap, references and 4 notes.
exit 0
node tests/teyvat-integrity.cjs
提瓦特校验通过 · 8 卷，50 条任务及 1 行待补，100 段对白，51 条词条，10 份 JSON 共 73577 B，177 处本地引用。
exit 0
node tests/teyvat3d-integrity.cjs
Teyvat 3D passed: 8 volumes, 50 entries, 17 meshes, 15504 triangles.
exit 0
node tests/research-detail-page-integrity.cjs
Canonical research/detail-page synchronization passed: 10 records; title, ID, summary, evidence and boundary match.
exit 0
node tests/link-integrity.cjs
Site link and asset integrity passed: 47 HTML pages, 13 CSS files, 681 local references and 229 fragment references checked.
exit 0
node changelog/check.cjs
PASS: 18 entries (5 dated), 6 versions, source notes, homepage entry and 52 local references.
exit 0
node bililive/check.cjs
PASS biliLive-tools project entry, sources, benchmarks and public text
exit 0
node exesystem/check.cjs
EXEsystem content, links and four lossless WebP files passed.
exit 0
node releases/check.cjs
node:assert:883
AssertionError [ERR_ASSERTION]: The input was expected to not match the regular expression /<script\b|\bdownload\b|\b20\d\d[-年/]\d{1,2}[-月/]|file:\/\/|[a-z]:[\\/](?!\/)/i. Input:
exit 1
```

发布页已有 site-search-entry.js，和 releases/check.cjs 中禁止所有 script 的断言冲突。单独核对过，命中的是 head 里的这个标签。


## 校验先跑一遍

新增 scripts/audit-seo.cjs 后，在页面改动前运行。下面摘录 404、AI 笔记和合计，首页通过。原有部分页面已经有 JSON-LD，脚本也要求应用实体带有本页地址。

```text
node --check scripts/audit-seo.cjs
exit 0
node scripts/audit-seo.cjs
404.html: missing description, canonical, og:type, og:title, og:description, og:url, og:site_name, og:locale, og:image, og:image:alt, twitter:card, twitter:title, twitter:description, twitter:image, twitter:image:alt
ai/index.html: missing og:site_name, og:locale, og:image:alt, twitter:card, twitter:title, twitter:description, twitter:image, twitter:image:alt; missing or incomplete JSON-LD Article
SEO audit failed: 46 of 47 HTML pages with errors.
exit 1
```

中断续做时基线已完成，接下来分组处理页面，每次写入都重新读取现有文件。


## 写入和测试衔接

首页原有字段完整，保留原样。另 46 页在读到最新内容后只插入缺少的字段，保留原有标题、描述、robots 和页面脚本。404 增补了描述。提瓦特单幕页的 canonical 取静态文件地址，不包含某一幕的参数。大图卡片使用 biliLive-tools、EXEsystem、QQBot 和作品集的原图，其余沿用头像。EXEsystem 同时声明 SoftwareSourceCode 和 SoftwareApplication。

分批运行 PowerShell 的 `@' … '@ | node -`，调用临时内存中的 processBatch。对每个文件用 Buffer.equals 二次比较写前内容，确认没有并行改动才写入。读回后比对从文件开头到 `<head>` 结束，以及从 `</head>` 到文件末尾的两个字节段。输出如下。

```text
Root: 3 written, 3 byte-identical outside <head>.
Projects: 4 written, 4 byte-identical outside <head>.
Notes and directories: 4 written, 4 byte-identical outside <head>.
Teyvat: 5 written, 5 byte-identical outside <head>.
PCM26 articles: 7 written, 7 byte-identical outside <head>.
PCM26 records: 10 written, 10 byte-identical outside <head>.
PCM26 indexes: 13 written, 13 byte-identical outside <head>.
```

原有四处测试首次遇到新标签时的结果如下。

```text
node tests/pcm26-project-integrity.cjs
AssertionError [ERR_ASSERTION]: The input was expected to not match the regular expression /<script\b|(?:src|href)="[^"]*\.json"|\b[A-Z]:[\\/]|file:\/\//i. Input:
exit 1
node tests/ai-workflow-integrity.cjs
SyntaxError: Unexpected token ':'
exit 1
node tests/teyvat-integrity.cjs
AssertionError [ERR_ASSERTION]: 应使用相对路径 https://aprilfade.github.io/teyvat/
exit 1
node changelog/check.cjs
AssertionError [ERR_ASSERTION]: Only relative links allowed
exit 1
```

现在 AI 和 PCM26 项目测试单独解析 Article，继续检查普通脚本。提瓦特和更新志测试单独断言当前页的绝对 canonical，只从相对路径检查里排除该标签。站点质量工作流在 sitemap 脚本语法检查后运行 SEO 校验，沿用 Node 22。

```text
node tests/pcm26-project-integrity.cjs
PCM26 project pages passed: routes, IDs, handover rows, verification limits and static markup.
exit 0
node tests/ai-workflow-integrity.cjs
PASS AI workflow: both entries, canonical, sitemap, references and 4 notes.
exit 0
node tests/teyvat-integrity.cjs
提瓦特校验通过 · 8 卷，50 条任务及 1 行待补，100 段对白，51 条词条，10 份 JSON 共 73577 B，177 处本地引用。
exit 0
node changelog/check.cjs
PASS: 18 entries (5 dated), 6 versions, source notes, homepage entry and 52 local references.
exit 0
```


## 最后复核

脚本从仓库根目录递归找公开 HTML，不依赖 sitemap 是否已更新。普通摘要、OG 摘要、Twitter 摘要分别限 160 个 Unicode 字符。图片要求本站 HTTPS 绝对 URL、本地文件存在、非空且大小写准确。规范地址按站点地图的目录规则检查，首页保留 WebSite，4 个项目核对 SoftwareApplication，AI 笔记、7 个 PCM26 专题和 10 个研究记录核对 Article。

```text
node --check scripts/audit-seo.cjs
syntax exit 0
node scripts/audit-seo.cjs
SEO audit passed: 47 HTML pages, descriptions <= 160 characters, canonical URLs, OG/Twitter images and JSON-LD checked.
audit exit 0
git diff --check -- .github/workflows/site-quality.yml 'pcm26/**/index.html' 'pcm26/index.html'
diff-check exit 0
```

checkpoint 原本是单行文件，第一次 git diff --check 提醒下一次 Git 操作会转换换行符。重新读取后仅把新增的 head 行改成相邻文件所用的 CRLF，得到以下结果。上面是重跑后的输出。

```text
checkpoint: 32 new head lines use CRLF; prefix, styles and body byte-identical.
```

用 `node -` 在 vm.Script 中运行原脚本，内存替换 ai/index.html 的读取结果，不写入页面。覆盖标题缺失、空描述、重复和错址 canonical、缺图、文件名大小写、注释及正文中的假标签、无效卡片、JSON-LD 语法和类型、三类描述各 161 字符及 160 字符的边界。

```text
PASS 16 in-memory SEO fixtures: 15 rejected, 160 Unicode code points accepted.
```

另把 Article 的 headline 改成数字 42，首次测试发现错误类型会中断扫描。改为先判断字符串类型，再按字段报错。前后的真实输出如下。

```text
unexpected exception: item[(intermediate value)(intermediate value)(intermediate value)]?.trim is not a function

ai/index.html: missing or incomplete JSON-LD Article
SEO audit failed: 1 of 47 HTML pages with errors.
exit 1
```

用 `python -B -` 的标准库 HTMLParser 独立解析 head，比较标题、地址、三类描述、卡片图片和 schema。另用 `node -` 读取 WebP 头部核对四张主图的像素尺寸。

```text
47 unique canonicals, 47 unique titles, 44 sitemap URLs, maximum description 82
noindex: ['404.html', 'sitemap.html']
images: {'avatar.jpg': 43, 'dashboard.webp': 1, 'dusk.webp': 1, 'main.webp': 1, 'panel.webp': 1}
cards: {'summary': 43, 'summary_large_image': 4}
schema: {'Article': 18, 'Person': 1, 'SoftwareApplication': 4, 'SoftwareSourceCode': 1, 'WebSite': 1}
bililive/dusk.webp 1440x900 metadata 1440x900
exesystem/images/dashboard.webp 1374x798 metadata 1374x798
qqbot/assets/panel.webp 1424x400 metadata 1424x400
works/shots/main.webp 1440x972 metadata 1440x972
```

用 `node -` 从 .github/workflows/site-quality.yml 读取并核对新增步骤只出现一次。取出原有 Validate the static site 的内嵌 Node 代码，在内存中按 Linux 检出时的 LF 运行。未触发远程 CI。

```text
SEO workflow step: run: node scripts/audit-seo.cjs
Static quality gate passed: inline JS, CSS structure, IDs, fragments, ARIA, image metadata, external-link safety and SEO metadata.
```

再跑项目和搜索检查。前面四项调整过的测试复跑仍通过，其余输出如下。

```text
node tests/site-search-integrity.cjs
站内搜索校验通过，281 条，277 个地址，含新子站增量测试。
exit 0
node tests/qqbot-integrity.cjs
PASS QQBot and homepage: 73 local references, JSON-LD, 4 scripts, 3 screenshots.
exit 0
node tests/teyvat3d-integrity.cjs
Teyvat 3D passed: 8 volumes, 50 entries, 17 meshes, 15504 triangles.
exit 0
node tests/research-detail-page-integrity.cjs
Canonical research/detail-page synchronization passed: 10 records; title, ID, summary, evidence and boundary match.
exit 0
node bililive/check.cjs
PASS biliLive-tools project entry, sources, benchmarks and public text
exit 0
node exesystem/check.cjs
EXEsystem content, links and four lossless WebP files passed.
exit 0
node releases/check.cjs
AssertionError [ERR_ASSERTION]: The input was expected to not match the regular expression /<script\b|\bdownload\b|\b20\d\d[-年/]\d{1,2}[-月/]|file:\/\/|[a-z]:[\\/](?!\/)/i. Input:
exit 1
```

## 两处未通过的既有检查

发布页在改动前后都命中了禁用脚本的规则，复核只找到原来的 `<script src="../assets/site-search-entry.js" defer>`。保留现有搜索入口和发布页测试。

链接检查在基线之后扫入了并行工作区的隐藏备份，63 条全部来自 .media2-qa/orig/。直接执行和按目录统计的输出如下。

```text
node tests/link-integrity.cjs
Site link and asset integrity failed (63 issue(s)):
link exit 1
direct exit 1 issues 63 hidden QA copies 63
```

下面的复核只在当前 Node 进程里跳过这个目录，保留原检查和备份。公开页面全部通过。

```powershell
@'
const fs=require('node:fs'),path=require('node:path');
const dir=fs.readdirSync;
fs.readdirSync=function(folder,...args){
  const entries=dir.call(this,folder,...args);
  if(path.resolve(folder)!==process.cwd())return entries;
  return entries.filter(x=>x.name!=='.media2-qa');
};
require('./tests/link-integrity.cjs');
'@ | node -
```

```text
Site link and asset integrity passed: 47 HTML pages, 14 CSS files, 722 local references and 245 fragment references checked.
```

没有改正文、html 的 lang、搜索索引、站点地图或图片。未联网抓取，也未验证发布后的搜索收录与分享平台实际预览。未提交或推送。

TASK_DONE

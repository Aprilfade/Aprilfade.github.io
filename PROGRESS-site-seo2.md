# 全站 SEO 复查

在当前工作区直接运行，包含未跟踪的公开 HTML、404 和 noindex 页。Node 版本来自 `node --version`，输出为 `v22.23.4`。

## 改动前

运行 `node scripts/audit-seo.cjs`，再用 `"exit=$LASTEXITCODE"` 记录退出码。

```text
pcm26/flow/index.html: unexpected og:type
teyvat/characters.html: missing canonical, og:type, og:title, og:description, og:url, og:site_name, og:locale, og:image, og:image:alt, twitter:card, twitter:title, twitter:description, twitter:image, twitter:image:alt
SEO audit failed: 2 of 53 HTML pages with errors.
exit=1
```

流程页已有 `og:type=article` 和 `Article` 结构化数据。旧脚本的文章路径表缺了这条路由，按普通网页检查。角色页只有标题和描述，缺 canonical、8 个 Open Graph 字段和 5 个 Twitter 字段。

另用 `node` 从标准输入读入一次性统计脚本，借用 `scripts/audit-html.cjs` 的 `htmlFiles()` 枚举文件，按现站的标签写法计数。标题与描述分别去首尾空白、合并空白、转小写后去重。max 是最长原始描述的 Unicode 码点数，tags 是 canonical 和 og:image 的合计。blocks 和 invalid 来自逐段 JSON.parse。

```text
{
  pages: 53,
  titles: 53,
  descriptions: 53,
  max: 155,
  tags: 104,
  blocks: 24,
  invalid: 0
}
```

## 加上六项检查后，修站前

`node --check scripts/audit-seo.cjs` 无输出，退出码 0。再运行 `node scripts/audit-seo.cjs`。

```text
pcm26/flow/index.html: unexpected og:type
teyvat/characters.html: missing canonical, og:type, og:title, og:description, og:url, og:site_name, og:locale, og:image, og:image:alt, twitter:card, twitter:title, twitter:description, twitter:image, twitter:image:alt
SEO checks: duplicateTitles=0, duplicateDescriptions=0, longDescriptions=0, brokenOgImages=0, brokenCanonicals=0, invalidJsonLd=0
SEO audit failed: 2 of 53 HTML pages with errors.
exit=1
```

六项计数都为零。缺标签由原有必填规则报告，不重复算作链接失效。正文和页头的 JSON-LD 都逐段解析，正文里的数据不能替代页头要求的实体。标题和普通描述分别按解码、Unicode NFC 规范化、合并空白、忽略大小写后的文本分组，每组重复计一次，组内每页都报出另一页的路径。160 字符上限按解码后的 Unicode 码点计算，不折叠中间空白，同时检查 OG 和 Twitter 描述。

用 `node tests/seo-fixtures.cjs` 对隔离小站运行同一个命令行脚本。旧版、补完六项后各跑了一次，摘录如下。

```text
duplicate title (exit 0): SEO audit passed: 2 HTML pages, descriptions <= 160 characters, canonical URLs, OG/Twitter images and JSON-LD checked.
duplicate description (exit 0): SEO audit passed: 2 HTML pages, descriptions <= 160 characters, canonical URLs, OG/Twitter images and JSON-LD checked.
missing canonical target (exit 1): about.html: canonical must be https://aprilfade.github.io/about.html
bad body JSON-LD (exit 0): SEO audit passed: 2 HTML pages, descriptions <= 160 characters, canonical URLs, OG/Twitter images and JSON-LD checked.
SEO fixtures: 8 passed, 7 failed.
exit=1
```

```text
SEO fixtures: 12 passed, 3 failed.
AssertionError [ERR_ASSERTION]: required flow schema, required flow type, valid flow article
exit=1
```

旧脚本已经会拦截超长描述、缺图、页头损坏的 JSON-LD 和错误的本页地址。新脚本额外区分目标页缺失与指错已存在的页面，按扫描到的实际 HTML 路径匹配目录首页和独立文件。第二次只剩流程页分类相关的三个用例未通过。

## 53 页的两处修复

`teyvat/characters.html` 的页头补了 14 项。canonical 和 og:url 指向本页，卡片沿用原题、原描述及同栏目使用的站内头像。再次运行 `node scripts/audit-seo.cjs` 得到下面的结果。

```text
SEO checks: duplicateTitles=0, duplicateDescriptions=0, longDescriptions=0, brokenOgImages=0, brokenCanonicals=0, invalidJsonLd=0
pcm26/flow/index.html: unexpected og:type
SEO audit failed: 1 of 53 HTML pages with errors.
exit=1
```

把 `pcm26/flow/` 加入 `scripts/audit-seo.cjs` 的文章路由表，与 phases、mods 使用同一规则。流程页仍须给出 `og:type=article` 和完整的 Article，逐项检查 headline、url 和 @type。未修改流程页内容。依次运行 `node scripts/audit-seo.cjs` 和 `node tests/seo-fixtures.cjs`。

```text
SEO checks: duplicateTitles=0, duplicateDescriptions=0, longDescriptions=0, brokenOgImages=0, brokenCanonicals=0, invalidJsonLd=0
SEO audit passed: 53 HTML pages, descriptions <= 160 characters, canonical URLs, OG/Twitter images and JSON-LD checked.
exit=0
SEO fixtures: 15 passed, 0 failed.
exit=0
```

## 边界复测

将隔离测试从 15 个扩为 20 个。第一次运行 `node tests/seo-fixtures.cjs` 暴露两个问题。带查询参数和片段的 canonical 误报文件缺失，截断在文件末尾的 JSON-LD 漏报。摘录如下。

```text
noncanonical query (exit 1): SEO checks: duplicateTitles=0, duplicateDescriptions=0, longDescriptions=0, brokenOgImages=0, brokenCanonicals=1, invalidJsonLd=0
truncated JSON-LD (exit 0): SEO checks: duplicateTitles=0, duplicateDescriptions=0, longDescriptions=0, brokenOgImages=0, brokenCanonicals=0, invalidJsonLd=0
SEO fixtures: 18 passed, 2 failed.
AssertionError [ERR_ASSERTION]: noncanonical query, truncated JSON-LD
exit=1
```

现在按 URL 的来源与路径查文件，另用完整地址校验是否严格指回本页。即使目标存在，带额外参数的地址仍不合格。JSON-LD 没有结束标签时也解析到文件末尾。图片继续检查站内路径、大小写、格式后缀、普通文件和非空大小。

`node --check scripts/audit-seo.cjs` 和 `node --check tests/seo-fixtures.cjs` 均无输出，退出码均为 0。再次运行 `node tests/seo-fixtures.cjs`，其中 Broken fixture 是故意同时触发六项的隔离小站，子进程必须返回 1，整套测试返回 0。

```text
Broken fixture (exit 1): SEO checks: duplicateTitles=1, duplicateDescriptions=1, longDescriptions=1, brokenOgImages=1, brokenCanonicals=1, invalidJsonLd=1
SEO fixtures: 20 passed, 0 failed.
exit=0
```

## 复测时新增的两页

工作区随后出现 `works/catalog.html` 和 `links-graph.html`。目录页通过。图谱页有 noindex，仍按原范围纳入检查。`node scripts/audit-seo.cjs` 在 55 页上的首次结果如下。

```text
links-graph.html: missing description, canonical, og:type, og:title, og:description, og:url, og:site_name, og:locale, og:image, og:image:alt, twitter:card, twitter:title, twitter:description, twitter:image, twitter:image:alt
SEO audit failed: 1 of 55 HTML pages with errors.
SEO checks: duplicateTitles=0, duplicateDescriptions=0, longDescriptions=0, brokenOgImages=0, brokenCanonicals=0, invalidJsonLd=0
exit=1
```

在 `scripts/links-graph.html.in` 和 `links-graph.html` 的同一位置补了 15 项，含描述、canonical 和分享字段。保留 noindex，未改图谱数据。用下面的只读命令复核模板和现有数据生成的页面与落盘文件逐字一致。

```powershell
node -e "const fs = require('node:fs'), {render}=require('./scripts/build-links-graph.cjs'); const html=fs.readFileSync('links-graph.html','utf8'); const out=render(JSON.parse(fs.readFileSync('links-graph.json','utf8'))); console.log('render matches HTML:',out===html, 'description:',out.includes('name=\x22description\x22'),'canonical:',out.includes('rel=\x22canonical\x22'),'noindex:',out.includes('content=\x22noindex\x22'));if(out!==html)process.exitCode=1"
```

```text
render matches HTML: true description: false canonical: false noindex: true
exit=0
render matches HTML: true description: true canonical: true noindex: true
exit=0
```

## 最终结果

| 运行阶段 | HTML 总页数 | SEO 失败页 | 退出码 |
| --- | ---: | ---: | ---: |
| 原脚本 | 53 | 2 | 1 |
| 六项检查就绪，尚未修复 | 53 | 2 | 1 |
| 补齐角色页 | 53 | 1 | 1 |
| 流程页按文章校验 | 53 | 0 | 0 |
| 新增两页后 | 55 | 1 | 1 |
| 补齐图谱模板和生成页 | 55 | 0 | 0 |

`node scripts/audit-seo.cjs` 和开头同一条独立统计命令的输出如下。55 页各有唯一的标题和描述，最长描述 155 个码点，55 组 canonical 和 og:image 均有效，24 段 JSON-LD 都能解析。

```text
SEO checks: duplicateTitles=0, duplicateDescriptions=0, longDescriptions=0, brokenOgImages=0, brokenCanonicals=0, invalidJsonLd=0
SEO audit passed: 55 HTML pages, descriptions <= 160 characters, canonical URLs, OG/Twitter images and JSON-LD checked.
exit=0
{
  pages: 55,
  titles: 55,
  descriptions: 55,
  max: 155,
  tags: 110,
  blocks: 24,
  invalid: 0
}
```

## 交叉检查

`node tests/pcm26-project-integrity.cjs` 和 `node tests/teyvat-integrity.cjs` 改动前后均通过，两轮输出相同。

```text
PCM26 project pages passed: routes, IDs, handover rows, verification limits and static markup.
exit=0
提瓦特校验通过 · 8 卷，50 条任务及 1 行待补，100 段对白，51 条词条，10 份 JSON 共 73577 B，184 处本地引用。
exit=0
```

用 `node` 从标准输入读入断言，对两页分别核对 canonical、og:url、两张卡片的标题、描述和图片，并比对图谱模板渲染结果与发布页的页头。另把当前内容与本轮开头读取的内容逐字比对，角色页去掉新增的 14 行后与原文一致，流程页未变。

```text
Graph SEO markup identical, noindex retained. Full render matches: false
teyvat/characters.html canonical, og:url and both cards agree with the page.
links-graph.html canonical, og:url and both cards agree with the page.
exit=0
```

图谱第一次整页比对通过后，工作区的模板又出现绘图尺寸判断和节点坐标改动。中途复查时整页比对返回 false，页头和内嵌数据相同。保留这些并行改动，未重写绘图代码或图谱 JSON。

收尾时重新运行上面的 `render` 比对命令，模板和生成页已恢复逐字一致。复跑 `node scripts/audit-seo.cjs` 和 `node tests/seo-fixtures.cjs`，两条命令均退出 0。

```text
render matches HTML: true description: true canonical: true noindex: true
exit=0
SEO audit passed: 55 HTML pages, descriptions <= 160 characters, canonical URLs, OG/Twitter images and JSON-LD checked.
exit=0
SEO fixtures: 20 passed, 0 failed.
exit=0
```

额外运行了 `node scripts/audit-html.cjs`。以下是原站与新增图谱后各自的前后对照。HTML 审计均退出 1，原有表单缺少 name 的数量在同一批页面上没有变化。新增页头使行号顺延，表单不在本轮 SEO 修改范围内。

```text
form-name: 3
  teyvat/characters.html:45:11 <input>
  teyvat/characters.html:48:11 <select>
  teyvat/characters.html:49:11 <select>
HTML audit: 53 pages, 3 issues
form-name: 3
  teyvat/characters.html:59:11 <input>
  teyvat/characters.html:62:11 <select>
  teyvat/characters.html:63:11 <select>
HTML audit: 53 pages, 3 issues
form-name: 4
  links-graph.html:160:9 <input>
  teyvat/characters.html:59:11 <input>
  teyvat/characters.html:62:11 <select>
  teyvat/characters.html:63:11 <select>
HTML audit: 55 pages, 4 issues
form-name: 4
  links-graph.html:175:9 <input>
  teyvat/characters.html:59:11 <input>
  teyvat/characters.html:62:11 <select>
  teyvat/characters.html:63:11 <select>
HTML audit: 55 pages, 4 issues
```

验证限于本地静态 HTML 和 Node 脚本，未验证线上抓取或实际分享预览。未安装依赖，未提交或推送。

TASK_DONE

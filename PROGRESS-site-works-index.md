# works 作品目录

原来的 `/works/` 已有三维展台。首页、快捷命令和旧链接都在用这个地址，展台也按网址里的片段选中模型。因此给总目录单独留出 `/works/catalog.html`，保留展台地址。

## 展台里有哪些作品

按 `works/index.html` 的 `button[data-work]` 和 `article[data-model]` 顺序配对，和 `works/gallery.js` 的选择逻辑一致。标题和英文名取自 h2 与 .english，说明压缩自 .story，封面用 .shots 中的第一张，参数来自 dl。花信里的麦浪、晴风只有季相截图，没有独立选项和模型。

| 作品和展台地址 | 一句说明 | GLB 模型 | 三角面 | 网格 | 材质 |
| --- | --- | --- | ---: | ---: | ---: |
| [风栖屿 · Windrest](/works/#windrest) | 沿草甸石径走向红瓦风车，四张青绿的帆在木架间微微鼓起。 | windrest.glb | 41,297 | 88 | 79 |
| [花信 · Windrest Isle · Blossom](/works/#blossom) | 溪水穿过木桥落进云里，岛上换了青瓦、五叶风车和粉色树冠。 | blossom.glb | 50,922 | 31 | 6 |
| [公路车 · VETTA STRADA 26](/works/#strada) | 顺着红色车架看过去，链条从牙盘绕向后轮，咬合在飞轮上。 | strada-26.glb | 242,322 | 80 | 17 |

从站点根目录执行。抽取命令的最后一列以 MiB 为单位，`works/check.mjs` 另行解析了三份 GLB 核对数字。

```text
> node -e "const s=require('node:fs').readFileSync('works/index.html','utf8'), keys=[...s.matchAll(/<button data-work=\x22([^\x22]+)/g)].map(m=>m[1]); for (const [i,[a]] of [...s.matchAll(/<article [^>]+>[\s\S]*?<\/article>/g)].entries()) console.log('#'+keys[i],a.match(/<h2>(.+?)<\/h2>/)[1],a.match(/lang=\x22en\x22>([^<]+)/)[1],a.match(/models\/[\w-]+\.glb/)[0],a.match(/shots\/[\w-]+\.webp/)[0], ...[...a.matchAll(/<dt>(.+?)<\/dt><dd>([^<]+)/g)].map(m=>m[1]+m[2].trim()))"
#windrest 风栖屿 Windrest models/windrest.glb shots/main.webp 三角面41,297 网格88 材质79 模型大小2.52
#blossom 花信 Windrest Isle · Blossom models/blossom.glb shots/blossom.webp 三角面50,922 网格31 材质6 模型大小4.14
#strada 公路车 VETTA STRADA 26 models/strada-26.glb shots/strada.webp 三角面242,322 网格80 材质17 模型大小3.52

> node works/check.mjs
models/windrest.glb 2643636 bytes, 41297 triangles, 88 meshes, 79 materials
models/blossom.glb 4341076 bytes, 50922 triangles, 31 meshes, 6 materials
models/strada-26.glb 3690452 bytes, 242322 triangles, 80 meshes, 17 materials
PASS: one homepage link, three embedded GLBs, nine WebP shots, local resources and imports only.
```

## 动手前

工作区已有未提交修改和未跟踪文件。先核对现有展台、导览及索引，以下保留命令和输出。搜索结果使用站点自己的 search 函数，限定 works 板块。

```text
> node -e "const fs=require('node:fs'), idx=require('./search-index.json'), {search}=require('./assets/site-search.js'); console.log('works files:',fs.readdirSync('works').filter(f=>f.endsWith('.html')).join(', ')); for(const f of ['sitemap.html','sitemap.xml']) console.log(f, (fs.readFileSync(f,'utf8').match(/\/works\/(?:[\w.-]+\.html)?/g)||[]).join(' ')); console.log('index:',idx.length,idx.filter(x=>x.site==='works').map(x=>x.url).join(' ')); for(const q of ['作品目录','风栖屿','花信','公路车']) console.log(q,search(idx,q,'works').map(x=>x.url).join(' ')||'none')"
works files: index.html
sitemap.html /works/
sitemap.xml /works/
index: 845 /works/
作品目录 none
风栖屿 /works/
花信 /works/
公路车 /works/

> node scripts/build-site-guide.cjs --check
全站导览 9 个板块，49 个页面，404 含 12 个子站。
两页与磁盘一致。

> node -e "const fs=require('node:fs'), xml=require('./scripts/build-sitemap.cjs').build(), prev=fs.readFileSync('sitemap.xml','utf8').replaceAll('\r',''), strip=x=>x.replace(/<lastmod>[^<]+/g,''); console.log('sitemap.xml:',(prev.match(/<url>/g)||[]).length,'on disk,',(xml.match(/<url>/g)||[]).length,'generated, exact:',xml===prev,'same routes and priorities:',strip(xml)===strip(prev));console.log('search-index.json exact:', fs.readFileSync('search-index.json','utf8').replaceAll('\r','')===JSON.stringify(require('./scripts/build-search-index.cjs').build())+'\n')"
sitemap.xml: 50 on disk, 50 generated, exact: true same routes and priorities: true
search-index.json exact: true

> node tests/site-search-integrity.cjs
站内搜索校验通过，845 条，300 个地址，含新子站增量测试。

> node tests/command-palette-integrity.cjs
命令面板自检通过，14 个入口，49 个独立页面，含索引别名、参数、锚点、去重和新增工具。

> node tests/print-integrity.cjs
PASS print CSS rules and media="print" links on 53 pages.
```

全站构建校验停在更新志的脚本禁用断言。该页已有命令面板脚本。下方校验命令只摘出运行步骤和报错，省略断言回显的整份 HTML。另两项审计在改动前已有报错。

```text
> node -e "const r=require('node:child_process').spawnSync(process.execPath,['scripts/build-site.cjs','--check'],{encoding:'utf8'}); console.log((r.stdout+r.stderr).split(/\r?\n/).filter(s=>/^> node|^AssertionError|^build-site:/.test(s)).join('\n')); process.exitCode=r.status"
> node scripts/build-feeds.cjs --check
> node changelog/check.cjs
AssertionError [ERR_ASSERTION]: The input was expected to not match the regular expression /<(?:script|base|iframe)\b/i. Input:
build-site: changelog/check.cjs 执行失败 (1)
[exit 1]

> rg -n '<script\b|script\|base' changelog/index.html changelog/check.cjs
changelog/check.cjs:71:assert.doesNotMatch(html, /<(?:script|base|iframe)\b/i);
changelog/index.html:26:  <link rel="stylesheet" href="../assets/command-palette.css"><script src="../assets/command-palette.js" defer></script>

> node scripts/audit-seo.cjs
pcm26/flow/index.html: unexpected og:type
teyvat/characters.html: missing canonical, og:type, og:title, og:description, og:url, og:site_name, og:locale, og:image, og:image:alt, twitter:card, twitter:title, twitter:description, twitter:image, twitter:image:alt
SEO audit failed: 2 of 53 HTML pages with errors.
[exit 1]

> node scripts/audit-html.cjs
unclosed: 0
nesting: 0
duplicate-id: 0
img-size: 0
external-noopener: 0
form-name: 3
  teyvat/characters.html:45:11 <input>
  teyvat/characters.html:48:11 <select>
  teyvat/characters.html:49:11 <select>
iframe-title: 0
viewport-missing: 0
viewport-duplicate: 0
doctype-missing: 0
HTML audit: 53 pages, 3 issues
[exit 1]

> node scripts/audit-a11y.cjs
Static a11y: 53 HTML pages, 0 issues
```

## 目录和入口

新增 [作品目录](works/catalog.html) 与 `works/catalog.css`。从现有展台一次性抽取卡片，写成静态 HTML。以后新增作品时要同步更新目录，`works/check.mjs` 会核对数量、顺序、锚点、中英文标题、封面和模型参数。目录不请求三维模型。复用站内搜索和全站导览的公共样式、命令面板、打印样式与 `teyvat-mode` 设置。

首页的“微缩作品”和展台页头都加了入口。三个切换按钮沿用原片段名并补了对应的 id，静态链接检查也能识别。直接双击目录时会把目录链接补齐为 index.html。展台用延迟加载的普通脚本处理选择，直接打开文件时可看说明和截图。站内搜索、GLB 交互按站点用法通过 HTTP 验收。

## 索引生成和搜索

第一遍导览脚本更新了 sitemap.html，XML 脚本收录 51 个地址。首次生成搜索索引时，工作区多出了链接图。原脚本把 links-graph.json 的 54 条节点记录指到了首页，第一次全站搜“作品目录”也跳到了首页。以下是当时的命令和关键输出。

```text
> node scripts/build-site-guide.cjs
全站导览 9 个板块，50 个页面，404 含 12 个子站。
已更新 sitemap.html

> node scripts/build-search-index.cjs
站内搜索：903 条，217587 B，ai / bililive / changelog / colophon / ds-proxy / en / exesystem / 主页 / notice / pcm26 / qqbot / releases / site / teyvat / works

> node tests/site-search-integrity.cjs
AssertionError [ERR_ASSERTION]: 重复记录 /

> node --require ./.works-qa/local.cjs .works-qa/matrix.cjs
作品目录 => /
Expected values to be strictly equal:
+ actual - expected

+ '/'
- '/works/catalog.html'
```

在 `scripts/build-search-index.cjs` 的扫描条件里精确排除根目录的 `links-graph.json`，在 `tests/site-search-integrity.cjs` 补了同名输入和首条结果检查。生成物均由原脚本写入。最后一次执行结果如下。

```text
> node scripts/build-site-guide.cjs
> node scripts/build-sitemap.cjs
> node scripts/build-search-index.cjs
> node tests/site-search-integrity.cjs
> node tests/command-palette-integrity.cjs
> node -e "const i=require('./search-index.json'),s=require('./assets/site-search.js').search;for(const q of ['作品目录','风栖屿','花信','公路车','微缩图鉴','工作台'])console.log(q,s(i,q)[0].url)"
全站导览 9 个板块，50 个页面，404 含 12 个子站。
两页与磁盘一致。
sitemap.xml: 51 URLs, scan started 2027-01-02T10:26:11.708Z
站内搜索：849 条，210561 B，ai / bililive / changelog / colophon / ds-proxy / en / exesystem / 主页 / notice / pcm26 / qqbot / releases / site / teyvat / works
站内搜索校验通过，849 条，304 个地址，含新子站增量测试。
命令面板自检通过，14 个入口，50 个独立页面，含索引别名、参数、锚点、去重和新增工具。
作品目录 /works/catalog.html
风栖屿 /works/catalog.html#windrest
花信 /works/catalog.html#blossom
公路车 /works/catalog.html#strada
微缩图鉴 /works/
工作台 /pcm26/workbench/
```

## 复查和浏览器实测

下方用生成函数在内存中复算，对照磁盘和开工前保存在 .works-qa 的搜索索引。原 845 条内容及顺序均未变化，新增总目录和三张作品卡片。全站导览、XML、搜索、命令面板、模型、SEO、静态无障碍均通过。

工作区还有并行改动。这轮没有修改其他页面的审计问题。最终 HTML 审计的 4 项表单名称问题来自 links-graph.html 和 teyvat/characters.html。打印校验停在链接图缺少打印样式，全站构建校验仍停在更新志原有断言。SEO 复查时全站已通过。

```text
> node scripts/build-site-guide.cjs --check
> node -e "const fs=require('node:fs'),xml=require('./scripts/build-sitemap.cjs').build(),idx=require('./scripts/build-search-index.cjs').build();for(const [f,val] of [['sitemap.xml',xml],['search-index.json',JSON.stringify(idx)+'\n']])console.log(f,'exact:',fs.readFileSync(f,'utf8').replaceAll('\r','')===val);const prev=require('./.works-qa/search-index.json');console.log('Non-catalog entries identical:',JSON.stringify(idx.filter(x=>!x.url.startsWith('/works/catalog.html')))===JSON.stringify(prev)); for(const f of ['sitemap.html','sitemap.xml']) console.log(f, (fs.readFileSync(f,'utf8').match(/\/works\/(?:[\w.-]+\.html)?/g)||[]).join(' ')); console.log('works entries:',idx.filter(x=>x.site==='works').map(x=>x.url).join(' '))"
> node works/check.mjs
> node scripts/audit-seo.cjs
> node scripts/audit-html.cjs
> node scripts/audit-a11y.cjs
> node -e "for(const args of [['tests/print-integrity.cjs'],['scripts/build-site.cjs','--check']]){const r=require('node:child_process').spawnSync(process.execPath,args,{encoding:'utf8'}); console.log('node',...args,'exit',r.status); console.log((r.stdout+r.stderr).split(/\r?\n/).filter(s=>/^> node|^AssertionError|^build-site:|^PASS/.test(s)).join('\n'))}"
> node .works-qa/file.cjs
全站导览 9 个板块，50 个页面，404 含 12 个子站。
两页与磁盘一致。
sitemap.xml exact: true
search-index.json exact: true
Non-catalog entries identical: true
sitemap.html /works/ /works/catalog.html
sitemap.xml /works/ /works/catalog.html
works entries: /works/catalog.html /works/catalog.html#windrest /works/catalog.html#blossom /works/catalog.html#strada /works/
PASS: catalog links, titles, previews and model parameters match the gallery.
models/windrest.glb 2643636 bytes, 41297 triangles, 88 meshes, 79 materials
models/blossom.glb 4341076 bytes, 50922 triangles, 31 meshes, 6 materials
models/strada-26.glb 3690452 bytes, 242322 triangles, 80 meshes, 17 materials
PASS: homepage links, three embedded GLBs, nine WebP shots, local resources and imports only.
SEO checks: duplicateTitles=0, duplicateDescriptions=0, longDescriptions=0, brokenOgImages=0, brokenCanonicals=0, invalidJsonLd=0
SEO audit passed: 55 HTML pages, descriptions <= 160 characters, canonical URLs, OG/Twitter images and JSON-LD checked.
unclosed: 0
nesting: 0
duplicate-id: 0
img-size: 0
external-noopener: 0
form-name: 4
  links-graph.html:175:9 <input>
  teyvat/characters.html:59:11 <input>
  teyvat/characters.html:62:11 <select>
  teyvat/characters.html:63:11 <select>
iframe-title: 0
viewport-missing: 0
viewport-duplicate: 0
doctype-missing: 0
HTML audit: 55 pages, 4 issues
Static a11y: 55 HTML pages, 0 issues
node tests/print-integrity.cjs exit 1
AssertionError [ERR_ASSERTION]: links-graph.html needs one print stylesheet in <head>
node scripts/build-site.cjs --check exit 1
> node scripts/build-feeds.cjs --check
> node changelog/check.cjs
AssertionError [ERR_ASSERTION]: The input was expected to not match the regular expression /<(?:script|base|iframe)\b/i. Input:
build-site: changelog/check.cjs 执行失败 (1)
file: all 5 anchor destinations are files
file: #windrest 风栖屿 3 images decoded, returned to catalog
file: #blossom 花信 3 images decoded, returned to catalog
file: #strada 公路车 3 images decoded, returned to catalog
```

最初单独启动的本机服务超时，先用本地文件响应 Playwright 请求定位问题。最终用 Node 在 127.0.0.1 随机端口启动静态服务，用已装的 Chrome 实际访问，未使用替代响应。移除备份目录里的临时 HTML 后重新检查全站链接。深浅主题各测 13 个宽度，检查卡片边界、文字对比度和保存的主题优先级。逐项点开首页、目录、搜索和三件作品，核对加载的 GLB、展台返回链接和搜索首条结果。

```text
> node tests/link-integrity.cjs
> node .works-qa/http.cjs .works-qa/matrix.cjs works/browser.cjs
Site link and asset integrity passed: 55 HTML pages, 23 CSS files, 950 local references and 310 fragment references checked.
> node .works-qa/matrix.cjs
links: /#archive /search.html /works/#windrest /works/#blossom /works/#strada
light 320/375/390/600/659/660/760/768/959/960/1024/1280/1440 px, no overflow, min text contrast 6.40
dark 320/375/390/600/659/660/760/768/959/960/1024/1280/1440 px, no overflow, min text contrast 8.31
saved night system light => dark
saved day system dark => light
PASS: home anchor, guide entry, previews only
作品目录 => /works/catalog.html
风栖屿 => /works/catalog.html#windrest
花信 => /works/catalog.html#blossom
公路车 => /works/catalog.html#strada
PASS: no page errors or HTTP errors, 3 cards readable without JS
exit 0
> node works/browser.cjs
PASS: homepage project link opens works/
PASS: responsive dark catalog, three previews, each selected GLB, gallery return and search result
PASS: windrest render, drag, wheel, reset, keyboard, presets and three screenshots
PASS: blossom render, drag, wheel, reset, keyboard, presets and three screenshots
PASS: strada render, drag, wheel, reset, keyboard, presets and three screenshots
PASS: on-demand models, history, deep link, single-touch rotation, reset, pinch and 390px / 320px layouts
PASS: poster, byte progress with and without totals, cancellation, failed parse and retry
PASS: late geometry and material disposal, selected model unchanged
PASS: WebGL fallback, no console errors or external requests
exit 0
HTTP 200: index.html search-index.json search.html sitemap.html works/catalog.html works/index.html works/models/blossom.glb works/models/strada-26.glb works/models/windrest.glb
```

浏览器基线与回归都跑了 `works/browser.cjs`。基线通过原有三件作品交互、移动布局、进度、取消和 WebGL 回退检查。上面是增加目录用例后的完整输出。临时抽取脚本、备份、测试服务和额外宽度探针放在 .works-qa，验收后清理。保留的浏览器用例可在站点根目录开本地静态服务后运行，例如一个终端执行 `python -B -m http.server 8765 --bind 127.0.0.1`，另一个执行 `$env:WORKS_BROWSER='chrome'; node works/browser.cjs`。未在实体手机或线上站点验证。未安装依赖，未提交或推送。

TASK_DONE


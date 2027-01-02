# 站点语言检查 · 2027-01-02

运行 `node scripts/audit-i18n.cjs` 可复查全站。55 页的语言检查由 57 项问题降到 0，`node tests/i18n-fixtures.cjs` 的 32 个用例全部通过。CI 在静态检查任务中依次执行这两项，先跑用例，再扫全站。

新增译页放在原路径前加 `en/` 的位置。例如 `en/guide/index.html` 与 `guide/index.html` 配对。英文页需有中文原页，中文单语页不会被要求链接到英文首页。两种语言都使用 `dir="ltr"`。只要一边用了页头语言声明，两边都应声明自己和对方。两边都没有页头语言声明时，可用带 hreflang 或 rel="alternate" 的语言切换链接互指。订阅链接不参与配对。

断线续查时工作区已有多项改动，没找到这次检查的脚本或进度文件。下列基线取自当时的工作区。英文版目前只有首页，两个首页都有切换入口。英文首页已声明两个语言版本，中文首页的 alternate 原先只有 RSS。55 页的 lang 都符合目录规则，全部缺少 dir。

改动前在 PowerShell 运行以下只读检查。只输出站内路径。

```powershell
@'
const fs = require('node:fs');
const files = require('./scripts/audit-html.cjs').htmlFiles();
const roots = new Map();
for (const file of files) {
  const html = fs.readFileSync(file, 'utf8');
  const tag = html.match(/<html\b[^>]*>/i)?.[0];
  roots.set(tag, (roots.get(tag) || 0) + 1);
  for (const m of html.matchAll(/<(link|a)\b[^>]*\bhreflang\s*=\s*["']([^"']*)["'][^>]*>/gi)) {
    const url = new URL(m[0].match(/\shref="([^"]+)"/)?.[1], 'https://example.org/' + file);
    console.log(file, m[1], m[2], url.pathname);
  }
}
console.log(files.length, 'pages', Object.fromEntries(roots));
console.log('English:', files.filter(f => f.startsWith('en/')).join(', '));
'@ | node
```

```text
en/index.html link zh-CN /
en/index.html link en /en/
en/index.html a zh-CN /search.html
en/index.html a zh-CN /
en/index.html a zh-CN /pcm26/
index.html a en /en/
55 pages {
  '<html lang="zh-CN">': 53,
  '<html lang="en">': 1,
  '<html lang="zh-CN" data-mode="night">': 1
}
English: en/index.html
```

下面是改动前的回归检查。HTML 检查报告了三处表单字段缺 name，站点构建检查停在更新志禁止 script 的断言。署名页和生成器在改动前已相差 67 个字符。先记录这些结果，修复语言问题后再逐项对照。

```powershell
@'
const fs = require('node:fs');
const read = f => fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n');
const graph = require('./scripts/build-links-graph.cjs');
console.log('links-graph template matches:', graph.render(JSON.parse(read('links-graph.json'))) === read('links-graph.html'));
const notice = require('./scripts/build-notice.cjs').build()['notice/index.html'];
const actual = read('notice/index.html');
console.log('notice template matches:', notice === actual, 'length delta:', notice.length - actual.length);
console.log('notice root matches:', notice.match(/<html[^>]*>/)[0] === actual.match(/<html[^>]*>/)[0]);
console.log('sitemap matches:', require('./scripts/build-sitemap.cjs').build() === read('sitemap.xml'));
const index = require('./scripts/build-search-index.cjs').build();
console.log('search index matches:', JSON.stringify(index) + '\n' === read('search-index.json'));
const yaml = read('.github/workflows/site-quality.yml');
console.log('i18n fixtures in CI:', yaml.includes('node tests/i18n-fixtures.cjs'));
console.log('i18n audit in CI:', yaml.includes('node scripts/audit-i18n.cjs'));
'@ | node
node tests/html-fixtures.cjs
node tests/a11y-fixtures.cjs
node scripts/audit-html.cjs
node scripts/audit-a11y.cjs
node scripts/audit-seo.cjs
node scripts/build-site.cjs --check 2>&1 | Select-String '^(> node |AssertionError |build-site:|[a-z/]+\.xml:)'
"build-site exit = $LASTEXITCODE"
node tests/perf-budget.cjs 2>&1 | Select-String 'PASS|FAIL|exceed|over budget|^ERROR' | Select-Object -Last 5
"perf-budget exit = $LASTEXITCODE"
```

```text
links-graph template matches: true
notice template matches: false length delta: -67
notice root matches: true
sitemap matches: true
search index matches: true
i18n fixtures in CI: false
i18n audit in CI: false
HTML fixtures passed: 30
Static a11y fixtures passed: valid page and 15 negative cases.
unclosed: 0
nesting: 0
duplicate-id: 0
img-size: 0
external-noopener: 0
form-name: 3
  teyvat/characters.html:59:11 <input>
  teyvat/characters.html:62:11 <select>
  teyvat/characters.html:63:11 <select>
iframe-title: 0
viewport-missing: 0
viewport-duplicate: 0
doctype-missing: 0
HTML audit: 55 pages, 3 issues
Static a11y: 55 HTML pages, 0 issues
SEO checks: duplicateTitles=0, duplicateDescriptions=0, longDescriptions=0, brokenOgImages=0, brokenCanonicals=0, invalidJsonLd=0
SEO audit passed: 55 HTML pages, descriptions <= 160 characters, canonical URLs, OG/Twitter images and JSON-LD checked.

> node scripts/build-feeds.cjs --check
feed.xml: 26 items, up to date
changelog/feed.xml: 18 items, up to date
releases/feed.xml: 5 items, up to date
> node changelog/check.cjs
AssertionError [ERR_ASSERTION]: The input was expected to not match the regular expression /<(?:script|base|iframe)\b/i
. Input:
build-site: changelog/check.cjs 执行失败 (1)
build-site exit = 1
PASS performance budget: 55 pages, 0 issues
perf-budget exit = 0
```

另取 55 页、两个模板、两个已有检查脚本和 CI 文件的内容指纹，用于核实批量修复有没有改到无关的文本或换行。对照命令在收尾记录中给出。改动前输出为 `60 normalized files ed915b86580775b64391cab2558583968eebc19dee67d2e9920935314a2d24cc`。

新脚本沿用 HTML 检查的公开页面清单和无障碍检查的解析器。修页面前先直接运行它。完整的 57 条里，55 条缺书写方向，另两条是中文首页缺少自引用和指向英文版的页头声明。

```powershell
node scripts/audit-i18n.cjs
"i18n exit = $LASTEXITCODE"
```

```text
404.html:2 html-dir expected ltr
ai/index.html:2 html-dir expected ltr
bililive/index.html:2 html-dir expected ltr
changelog/index.html:2 html-dir expected ltr
colophon/index.html:2 html-dir expected ltr
ds-proxy/index.html:2 html-dir expected ltr
en/index.html:2 html-dir expected ltr
exesystem/index.html:2 html-dir expected ltr
index.html:2 html-dir expected ltr
links-graph.html:2 html-dir expected ltr
notice/index.html:2 html-dir expected ltr
pcm26/checkpoint/index.html:1 html-dir expected ltr
pcm26/cross-references/index.html:1 html-dir expected ltr
pcm26/database/index.html:2 html-dir expected ltr
pcm26/fields/index.html:1 html-dir expected ltr
pcm26/flow/index.html:2 html-dir expected ltr
pcm26/functions/index.html:1 html-dir expected ltr
pcm26/graph/index.html:1 html-dir expected ltr
pcm26/gui/index.html:2 html-dir expected ltr
pcm26/history/index.html:1 html-dir expected ltr
pcm26/index.html:2 html-dir expected ltr
pcm26/issues/index.html:1 html-dir expected ltr
pcm26/mods/index.html:2 html-dir expected ltr
pcm26/phases/index.html:2 html-dir expected ltr
pcm26/progress/index.html:1 html-dir expected ltr
pcm26/records/gui-script-data-binding/index.html:2 html-dir expected ltr
pcm26/records/phase-110-method-table-scan/index.html:2 html-dir expected ltr
pcm26/records/phase-130-vm-stack-count/index.html:2 html-dir expected ltr
pcm26/records/phase-135-join-registration/index.html:2 html-dir expected ltr
pcm26/records/phase-157-handoff/index.html:2 html-dir expected ltr
pcm26/records/phase-25-26-coach-schema/index.html:2 html-dir expected ltr
pcm26/records/phase-40-pak-index/index.html:2 html-dir expected ltr
pcm26/records/phase-53-vm-loader/index.html:2 html-dir expected ltr
pcm26/records/phase-91-addinterface/index.html:2 html-dir expected ltr
pcm26/records/staff-hire-fire-flow/index.html:2 html-dir expected ltr
pcm26/review/index.html:1 html-dir expected ltr
pcm26/search/index.html:2 html-dir expected ltr
pcm26/staff/index.html:2 html-dir expected ltr
pcm26/timeline/index.html:1 html-dir expected ltr
pcm26/traceability/index.html:2 html-dir expected ltr
pcm26/vm/index.html:2 html-dir expected ltr
pcm26/workbench/index.html:1 html-dir expected ltr
qqbot/index.html:2 html-dir expected ltr
releases/index.html:2 html-dir expected ltr
search.html:2 html-dir expected ltr
site/health/index.html:2 html-dir expected ltr
sitemap.html:2 html-dir expected ltr
teyvat/act.html:2 html-dir expected ltr
teyvat/chapters.html:2 html-dir expected ltr
teyvat/characters.html:2 html-dir expected ltr
teyvat/entries.html:2 html-dir expected ltr
teyvat/index.html:2 html-dir expected ltr
teyvat/timeline3d.html:2 html-dir expected ltr
works/catalog.html:2 html-dir expected ltr
works/index.html:2 html-dir expected ltr
index.html:3 missing-alternate zh-CN -> index.html
index.html:3 missing-alternate en -> en/index.html
i18n audit: 55 pages, 1 English, 57 issues
i18n exit = 1
```

用于核对改动范围的命令如下。

```powershell
@'
const fs = require('node:fs');
const { createHash } = require('node:crypto');
const pages = require('./scripts/audit-html.cjs').htmlFiles();
const files = [...pages, 'scripts/build-notice.cjs', 'scripts/links-graph.html.in',
  'scripts/audit-html.cjs', 'scripts/audit-a11y.cjs', '.github/workflows/site-quality.yml'];
const hash = createHash('sha256');
for (const file of files) {
  let s = fs.readFileSync(file, 'utf8');
  if (file === 'index.html') s = s.replace(/^<link rel="alternate" hreflang="(?:zh-CN|en)" href="\.\/(?:en\/)?">\r?\n/gm, '');
  if (file.endsWith('.yml')) s = s.replace(/^      - name: Test language metadata and audit all public HTML pages\r?\n        run: \|\r?\n          node tests\/i18n-fixtures\.cjs\r?\n          node scripts\/audit-i18n\.cjs\r?\n/m, '');
  if (/audit-(?:html|a11y)\.cjs$/.test(file)) s = s.replace(/htmlFiles, (?:parse|origin) \};/, 'htmlFiles };');
  else s = s.replace(/(<html lang="(?:zh-CN|en)") dir="ltr"/, '$1');
  hash.update(file).update(s);
}
console.log(files.length, 'normalized files', hash.digest('hex'));
'@ | node
```

```text
60 normalized files ed915b86580775b64391cab2558583968eebc19dee67d2e9920935314a2d24cc
```

已给 55 页根标签补上 `dir="ltr"`，保留原有 lang 和其他属性。中文首页沿用英文首页的相对路径写法，在 RSS 链接前加了两条语言声明。同步修改 `scripts/links-graph.html.in` 和 `scripts/build-notice.cjs`，防止下次生成丢失方向。两个既有审计脚本各多导出一个成员，分别提供当前站点 origin 和已有解析器 parse。

在 `.github/workflows/site-quality.yml` 的静态检查里加入用例和全站扫描。第一轮输出如下，最后一行来自上面的文件指纹命令。

```powershell
node --check scripts/audit-i18n.cjs
node --check tests/i18n-fixtures.cjs
node tests/i18n-fixtures.cjs
"fixtures exit = $LASTEXITCODE"
node scripts/audit-i18n.cjs
"i18n exit = $LASTEXITCODE"
# 然后复跑上面的文件指纹命令
```

```text
i18n fixtures passed: 23
fixtures exit = 0
i18n audit: 55 pages, 1 English, 0 issues
i18n exit = 0
60 normalized files 620f97c484dbeb8b18f99e71ca67ebd002b5c8194ac3570ebd7104c1e8db4255
```

文件指纹与基线不同。复查时发现同一工作区的首页动态区块、署名生成逻辑和构建流程也在变化，新增了 `scripts/build-news.cjs`。不回退这些变化，不能用这组指纹证明所有文件都只有本次改动。改用单独核对标签、导航、生成结果和 CI 入口的方式继续验收。

补测普通站外链接时，最初把站外法语链接误报为站内语言冲突。现在普通站外锚点不参与配对，也不能代替站内回链。站外地址如果被用作页头的中英文版本，仍会报错。增加的用例还覆盖了嵌套目录、.htm、base、只有 RSS、搜索页链接冒充译页等情况。修正前后分别运行了以下检查。

```powershell
node tests/i18n-fixtures.cjs 2>&1 | Select-String '^(AssertionError |\+ |\- |i18n fixtures passed:)'
"fixtures exit = $LASTEXITCODE"
```

```text

AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
+ actual - expected
+ [
+   'index.html:anchor-hreflang'
+ ]
- []
fixtures exit = 1
```

```powershell
node tests/i18n-fixtures.cjs 2>&1 | Select-String '^(AssertionError |\+ |\- |i18n fixtures passed:)'
"fixtures exit = $LASTEXITCODE"
node scripts/audit-i18n.cjs
"i18n exit = $LASTEXITCODE"
```

```text

i18n fixtures passed: 32
fixtures exit = 0
i18n audit: 55 pages, 1 English, 0 issues
i18n exit = 0
```

两个语言方向的可见切换入口和页头声明都在。另在内存里分别破坏真实页面的 lang、dir、回链和自引用，检查脚本都能报出对应文件和行号，没有写坏页面。

```powershell
@'
const fs = require('node:fs');
const assert = require('node:assert/strict');
const { audit } = require('./scripts/audit-i18n.cjs');
const { htmlFiles } = require('./scripts/audit-html.cjs');
const { parse, htmlFiles: all } = require('./scripts/audit-a11y.cjs');
const read = file => fs.readFileSync(file, 'utf8');
assert.deepEqual(htmlFiles(), all());
const pages = new Map(htmlFiles().map(f => [f, read(f)]));
const zh = 'index.html', en = 'en/index.html';
for (const [file, lang, href] of [[zh, 'en', './en/'], [en, 'zh-CN', '../']]) {
  const links = parse(pages.get(file)).filter(n => n.attrs.hreflang === lang && n.attrs.href === href);
  assert.ok(links.some(n => n.name === 'a' && !n.hidden));
  assert.ok(links.some(n => n.name === 'link' && n.attrs.rel === 'alternate'));
  console.log(file, 'visible switch and alternate:', href);
}
function test(file, before, after, rule) {
  const changed = new Map(pages);
  assert.ok(pages.get(file).includes(before));
  changed.set(file, pages.get(file).replace(before, after));
  const hit = audit(changed).find(i => i.file === file && i.rule === rule);
  assert.ok(hit, file + ' ' + rule);
  console.log(file + ':' + hit.line, hit.rule);
}
test(en, 'lang="en"', 'lang="zh-CN"', 'html-lang');
test('pcm26/gui/index.html', ' dir="ltr"', '', 'html-dir');
test('404.html', ' lang="zh-CN"', '', 'html-lang');
test(zh, '<link rel="alternate" hreflang="en" href="./en/">', '', 'missing-alternate');
test(en, 'hreflang="zh-CN" href="../"', 'hreflang="zh-CN" href="../search.html"', 'alternate-href');
test(en, '<link rel="alternate" hreflang="en" href="./">', '', 'missing-alternate');
assert.deepEqual(audit(pages), []);
console.log('Unmodified pages:', pages.size, 'OK');
'@ | node
```

```text
index.html visible switch and alternate: ./en/
en/index.html visible switch and alternate: ../
en/index.html:2 html-lang
pcm26/gui/index.html:2 html-dir
404.html:2 html-lang
index.html:3 missing-alternate
en/index.html:9 alternate-href
en/index.html:3 missing-alternate
Unmodified pages: 55 OK
```

最后复跑文首两段 PowerShell 基线命令，依次得到以下输出。全站清单、两边首页的目标、生成模板及 CI 入口均符合预期。署名页、更新志和构建检查在当前工作区已通过。本次没有修改更新志的断言或构建顺序。通用 HTML 审计仍报告基线中的三个 form-name 问题，未改动这些表单。
```text
en/index.html link zh-CN /
en/index.html link en /en/
en/index.html a zh-CN /search.html
en/index.html a zh-CN /
en/index.html a zh-CN /pcm26/
index.html link zh-CN /
index.html link en /en/
index.html a en /en/
55 pages {
  '<html lang="zh-CN" dir="ltr">': 53,
  '<html lang="en" dir="ltr">': 1,
  '<html lang="zh-CN" dir="ltr" data-mode="night">': 1
}
English: en/index.html
links-graph template matches: true
notice template matches: true length delta: 0
notice root matches: true
sitemap matches: true
search index matches: true
i18n fixtures in CI: true
i18n audit in CI: true
HTML fixtures passed: 30
Static a11y fixtures passed: valid page and 15 negative cases.
unclosed: 0
nesting: 0
duplicate-id: 0
img-size: 0
external-noopener: 0
form-name: 3
  teyvat/characters.html:59:11 <input>
  teyvat/characters.html:62:11 <select>
  teyvat/characters.html:63:11 <select>
iframe-title: 0
viewport-missing: 0
viewport-duplicate: 0
doctype-missing: 0
HTML audit: 55 pages, 3 issues
Static a11y: 55 HTML pages, 0 issues
SEO checks: duplicateTitles=0, duplicateDescriptions=0, longDescriptions=0, brokenOgImages=0, brokenCanonicals=0, invalidJsonLd=0
SEO audit passed: 55 HTML pages, descriptions <= 160 characters, canonical URLs, OG/Twitter images and JSON-LD checked.

> node scripts/build-feeds.cjs --check
feed.xml: 26 items, up to date
changelog/feed.xml: 18 items, up to date
releases/feed.xml: 5 items, up to date
> node scripts/build-news.cjs --check
> node changelog/check.cjs
> node scripts/build-notice.cjs --check
> node scripts/build-site-guide.cjs --check
build-site exit = 0
PASS performance budget: 55 pages, 0 issues
perf-budget exit = 0
```

最后按 CI 的顺序运行用例和扫描，核对工作流中的缩进和命令。另从 tests 子目录重跑，确认脚本定位的是站点根目录。

```powershell
node --check scripts/audit-i18n.cjs
"lint syntax exit = $LASTEXITCODE"
node --check tests/i18n-fixtures.cjs
"test syntax exit = $LASTEXITCODE"
node tests/i18n-fixtures.cjs
"fixtures exit = $LASTEXITCODE"
node scripts/audit-i18n.cjs
"i18n exit = $LASTEXITCODE"
git diff --check -- '*.html' .github/workflows/site-quality.yml 2>&1 | Select-String 'whitespace|blank line|conflict marker' | Select-Object -First 5
"git diff --check exit = $LASTEXITCODE"
@'
const fs = require('node:fs'), assert = require('node:assert/strict');
const read = f => fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n');
const ci = read('.github/workflows/site-quality.yml');
assert.match(ci, /^      - name: Test language metadata and audit all public HTML pages\n        run: \|\n          node tests\/i18n-fixtures\.cjs\n          node scripts\/audit-i18n\.cjs\n      - name:/m);
for (const file of ['scripts/audit-i18n.cjs', 'tests/i18n-fixtures.cjs']) {
  assert.doesNotMatch(read(file), /[ \t]+$/m);
  assert.ok(read(file).endsWith('\n'));
}
console.log('CI step and new script whitespace OK');
'@ | node
```

```text
lint syntax exit = 0
test syntax exit = 0
i18n fixtures passed: 32
fixtures exit = 0
i18n audit: 55 pages, 1 English, 0 issues
i18n exit = 0
git diff --check exit = 0
CI step and new script whitespace OK
```

```powershell
Push-Location tests
try {
  node i18n-fixtures.cjs
  "fixtures from tests exit = $LASTEXITCODE"
  node ../scripts/audit-i18n.cjs
  "scan from tests exit = $LASTEXITCODE"
} finally {
  Pop-Location
}
node scripts/build-site.cjs --check 2>&1 | Select-String '^(> node |AssertionError |build-site:|[a-z/]+\.xml:|站点校验通过)'
"build-site exit = $LASTEXITCODE"
```

```text
i18n fixtures passed: 32
fixtures from tests exit = 0
i18n audit: 55 pages, 1 English, 0 issues
scan from tests exit = 0

> node scripts/build-feeds.cjs --check
feed.xml: 26 items, up to date
changelog/feed.xml: 18 items, up to date
releases/feed.xml: 5 items, up to date
> node scripts/build-news.cjs --check
> node changelog/check.cjs
> node scripts/build-notice.cjs --check
> node scripts/build-site-guide.cjs --check
站点校验通过。
build-site exit = 0
```

以上为本地静态验证，未触发远程 CI，未在浏览器或实机验证。没有安装依赖、提交或推送。

TASK_DONE

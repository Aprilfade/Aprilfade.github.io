# 主页站 RSS 订阅

在站点根目录运行 `node scripts/build-feeds.cjs`，会从现有页面重建 `changelog/feed.xml` 和 `releases/feed.xml`。只用 Node 内置模块。下次更新页面内容后需再跑一次，未接入部署流程。

首页 head 只加两条 alternate。两个栏目各加一条 alternate 和一个带内联 SVG 的「订阅 RSS」链接，沿用现有页头样式。写入后去掉新增片段做 SHA-256 比对，三个 HTML 与动手前一致。稍后首页又多了一行 colophon 导航，比对时排除该行仍吻合，保留了并行改动。未改 CSS、测试和站内搜索，未提交或推送。

更新志按页面顺序收录 18 条，5 条有日期。发布页按 5 张卡片收录，含明确标注「发布规划中」的 supermod。两条后续版本说明并入对应摘要，版本变化会改变 GUID。链接直达原文锚点。派蒙助手 v2.11 的发布包日期来自站内 `pcm26/phases/index.html` 同名同版本行。该页可缺省。仅有年月日时按 UTC 零点编码，其余缺日期的条目省略 RSS 可选的 pubDate。

## 改前记录

三个页面原先均无 RSS 链接，两个目录均无 feed.xml。以下为本机命令与输出节选。

```text
node --version
v22.23.4
node changelog/check.cjs
PASS: 18 entries (5 dated), 6 versions, source notes, homepage entry and 52 local references.
node tests/link-integrity.cjs
Site link and asset integrity failed (63 issue(s)):
node releases/check.cjs
AssertionError [ERR_ASSERTION]: The input was expected to not match the regular expression /<script\b|\bdownload\b|\b20\d\d[-年/]\d{1,2}[-月/]|file:\/\/|[a-z]:[\\/](?!\/)/i. Input:
```

63 项均在并行任务的 `.media2-qa/orig/` 备份下。中途又遇到 colophon 页面尚未写完，最后直接重跑原链接检查已通过。发布页检查第 32 行禁止任何 script，改前改后均因原有 site-search-entry.js 退出 1。仅在内存里去掉该标签复核其余断言，输出 `Release cards, versions, tags and homepage entry passed.`，原检查仍未通过。

## 生成和复核

以下 PowerShell 命令在站点根目录执行。两次生成的文件哈希相同。另用内存样例确认实体转义、换版后日期不沿用、拒绝无效日期，以及缺少进度表时仍能生成。未联网，未做浏览器或真实阅读器实机验证。

```powershell
node --check scripts/build-feeds.cjs
node scripts/build-feeds.cjs
@'
from pathlib import Path
from email.utils import parsedate_to_datetime
import re, xml.etree.ElementTree as ET
ids=set()
for d,n in [('changelog',18),('releases',5)]:
    s=Path(d+'/index.html').read_text(encoding='utf-8')
    base=re.search(r'rel="canonical" href="(https://[^"]+/)"',s)[1]
    r=ET.parse(d+'/feed.xml').getroot()
    assert r.tag=='rss' and r.get('version')=='2.0' and len(r.findall('channel'))==1
    c=r.find('channel')
    assert c.findtext('title') and c.findtext('description') and c.findtext('link')==base
    assert c.find('{http://www.w3.org/2005/Atom}link[@rel="self"]').get('href')==base+'feed.xml'
    items=c.findall('item')
    assert len(items)==n and [i.findtext('link') for i in items]==[base+'#'+a for a in re.findall('<article id="([^"]+)"',s)]
    for i in items:
        assert all(i.findtext(k) for k in ('title','description','guid')) and i.findtext('guid') not in ids
        ids.add(i.findtext('guid'))
        if i.find('pubDate') is not None: assert parsedate_to_datetime(i.findtext('pubDate')).tzinfo
    print(d,'RSS 2.0 OK',n,'items,',len(c.findall('item/pubDate')),'dated')
print(len(ids),'unique GUIDs')
'@ | python -B -
node changelog/check.cjs
node tests/link-integrity.cjs
```

```text
changelog/feed.xml: 18 items
releases/feed.xml: 5 items
changelog RSS 2.0 OK 18 items, 5 dated
releases RSS 2.0 OK 5 items, 1 dated
23 unique GUIDs
PASS: 18 entries (5 dated), 6 versions, source notes, homepage entry and 54 local references.
Site link and asset integrity passed: 48 HTML pages, 15 CSS files, 762 local references and 266 fragment references checked.
```

## 2027-01-02 补全全站订阅

上面是分栏 RSS 的历史记录。这次要补根目录的 `feed.xml`，保留已有订阅地址。改前首页能发现两个分栏，更新志页能发现本栏。从图鉴的 `gallery.js` 确认，作品链接用按钮的 `data-work` 作片段，按钮和模型按相同顺序对应。

改前在站点根目录执行，长报错仅摘录首个断言及退出状态。

```powershell
node --version
node -e "const fs=require('node:fs'); for (const name of ['feed.xml','changelog/feed.xml','releases/feed.xml']) { if(!fs.existsSync(name)) {console.log(name,'missing'); continue;}const xml=fs.readFileSync(name,'utf8'); console.log(name, xml.split('<item>').length-1,'items,',xml.split('<pubDate>').length-1,'dates'); }"
node tests/link-integrity.cjs
node scripts/build-site.cjs --check 2>&1 | Select-String '^>|^AssertionError|^build-site:'
"exit=$LASTEXITCODE"
node scripts/build-notice.cjs --check
node scripts/build-site-guide.cjs --check
```

```text
v22.23.4
feed.xml missing
changelog/feed.xml 18 items, 5 dates
releases/feed.xml 5 items, 1 dates
Site link and asset integrity passed: 53 HTML pages, 22 CSS files, 928 local references and 303 fragment references checked.
> node changelog/check.cjs
AssertionError [ERR_ASSERTION]: The input was expected to not match the regular expression /<(?:script|base|iframe)\b/i. Input:
build-site: changelog/check.cjs 执行失败 (1)
exit=1
site/NOTICE.md 与生成结果一致。
build-notice: notice/index.html 缺失或过期，请运行 node scripts/build-notice.cjs
全站导览 9 个板块，49 个页面，404 含 12 个子站。
两页与磁盘一致。
```

更新志已有命令面板脚本，校验仍禁止任何脚本。公告页比生成器多一行打印样式。两处都早于本轮，保留其他任务的工作区内容。

## 现在如何订阅和更新

首页和更新志页的 `<head>` 各增加一条指向根目录 `feed.xml` 的 RSS 2.0 声明，保留分栏入口。脚本从首页 canonical 和标题取得频道信息，从更新志 18 篇文章、发布页 5 张卡片、图鉴 3 件作品生成 26 条，按时间降序排列。发布页的规划状态保留在标题里，版本变化会改变 GUID。分栏仍只用原文明确给出的日期，两个原文件的内容都没有变化。

全站源有 5 条更新志自带日期，1 条匹配到同版本发布包日期。其余 20 条的摘要会注明使用页面更新日，取自 `sitemap.xml` 的 `lastmod`。地图缺页时沿用站点地图生成器的 UTC 文件修改日，可能随重新检出变化。页面更新日也可能随页面其他内容的修改而改变。所有日期用 UTC 零点表示。

`scripts/build-site.cjs` 改为直接调用订阅脚本，去掉原来的虚拟机写入拦截。检查模式先比对 RSS，首次构建会在检查更新志链接前补齐缺失文件，正常生成在站点地图之后执行。`docs/MAINTENANCE.md` 同步订阅步骤，`tests/build-site.cjs` 把根目录订阅加入只读检查。`tests/build-feeds.cjs` 在独立临时目录逐一修改三个来源并还原，验证两种过期检查、XML 转义、重复生成、订阅发现和失败时不写入。

第一次生成之前的过期检查、随后生成和验证的输出如下。语法检查成功时无输出。

```powershell
node scripts/build-site.cjs --check
"exit=$LASTEXITCODE"
node scripts/build-feeds.cjs
node --check scripts/build-feeds.cjs
node --check scripts/build-site.cjs
node --check tests/build-site.cjs
node --check tests/build-feeds.cjs
node tests/build-feeds.cjs
node scripts/build-feeds.cjs --check
node scripts/build-site.cjs --check 2>&1 | ForEach-Object { $_.ToString() } | Select-String '^>|^\S*feed.xml:|^AssertionError|^build-site:|^站点校验通过'
"exit=$LASTEXITCODE"
```

```text
> node scripts/build-feeds.cjs --check
build-feeds: feed.xml 缺失或过期，请运行 node scripts/build-feeds.cjs
build-site: scripts/build-feeds.cjs 执行失败 (1)
exit=1
feed.xml: 26 items
changelog/feed.xml: 18 items
releases/feed.xml: 5 items
PASS: missing feeds rejected, clean generation matches all three files, repeat and check are read-only.
PASS: changelog edit detected by both checks, escaped on rebuild and reversible.
PASS: releases edit detected by both checks, escaped on rebuild and reversible.
PASS: works edit detected by both checks, escaped on rebuild and reversible.
PASS: invalid dates and missing gallery tabs rejected before any writes.
feed.xml: 26 items, up to date
changelog/feed.xml: 18 items, up to date
releases/feed.xml: 5 items, up to date
> node scripts/build-feeds.cjs --check
feed.xml: 26 items, up to date
changelog/feed.xml: 18 items, up to date
releases/feed.xml: 5 items, up to date
> node changelog/check.cjs
AssertionError [ERR_ASSERTION]: The input was expected to not match the regular expression /<(?:script|base|iframe)\b/i. Input:
build-site: changelog/check.cjs 执行失败 (1)
exit=1
```

全站入口确实能查出缺少或过期的订阅。三份订阅同步时，当前工作区仍在下一项更新志校验退出。运行 `node tests/build-site.cjs` 的两项缺脚本测试通过，随后也停在同一断言，退出码为 1。未绕过工作区校验，也未运行会覆盖其他任务生成物的全站写入命令。

## 订阅解析与链接核对

生成器和回归测试都只依赖 Node 内置模块。另用本机 Python 标准库作为独立 XML 解析器，对比页面条目和订阅链接的完整集合，检查日期顺序、GUID、频道自链接及两处发现入口。

```powershell
$OutputEncoding = [System.Text.UTF8Encoding]::new($false)
@'
from pathlib import Path
from urllib.parse import urlsplit, urljoin, unquote
from email.utils import parsedate_to_datetime
import re, xml.etree.ElementTree as ET

read = lambda file: Path(file).read_text(encoding='utf-8')
home = re.search('<link rel="canonical" href="([^"]+)"',read('index.html'))[1]
for d in ('','changelog/'):
    head = read(d+'index.html').split('</head>')[0]
    links = re.findall('<link rel="alternate" type="application/rss\\+xml"[^>]+href="([^"]+)"',head)
    assert [urljoin(home+d,x) for x in links].count(home+'feed.xml') == 1
print('Discovery OK on home and changelog')
expected = set()
for d in ('changelog','releases','works'):
    src = read(d+'/index.html')
    keys = re.findall('<button data-work="([^"]+)"' if d=='works' else '<article id="([^"]+)"',src)
    assert len(keys)==len(set(keys))==src.count('<article ')
    expected.update(home+d+'/#'+x for x in keys)
for d in ('','changelog/','releases/'):
    root=ET.parse(d+'feed.xml').getroot()
    assert root.tag=='rss' and root.get('version')=='2.0' and len(root.findall('channel'))==1
    c=root.find('channel')
    assert c.findtext('link')==home+d and c.findtext('title') and c.findtext('description')
    assert c.find('{http://www.w3.org/2005/Atom}link').get('href')==home+d+'feed.xml'
    items=c.findall('item')
    assert len({i.findtext('guid') for i in items})==len(items)
    urls=[i.findtext('link') for i in items]
    assert len(set(urls))==len(items) and set(urls)=={x for x in expected if x.startswith(home+d)}
    times=[]
    for i in items:
        assert all(i.findtext(k,'').strip() for k in ('title','description','guid'))
        u=urlsplit(i.findtext('link'))
        assert u.fragment and Path(u.path.strip('/'),'index.html').is_file()
        if not d or i.find('pubDate') is not None:
            dt=parsedate_to_datetime(i.findtext('pubDate'))
            assert dt.tzinfo
            times.append(dt)
    if not d:
        assert times==sorted(times,reverse=True)
        print('Dated by page lastmod:',sum('采用页面更新日' in i.findtext('description') for i in items))
    print(d+'feed.xml: RSS 2.0 OK,',len(items),'unique links/IDs,',len(times),'dates')
'@ | python -B -
```

```text
Discovery OK on home and changelog
Dated by page lastmod: 20
feed.xml: RSS 2.0 OK, 26 unique links/IDs, 26 dates
changelog/feed.xml: RSS 2.0 OK, 18 unique links/IDs, 5 dates
releases/feed.xml: RSS 2.0 OK, 5 unique links/IDs, 1 dates
```

## 在独立副本里走一次站点构建

临时目录只复制构建入口和所需材料。仅在副本里去掉冲突的命令面板脚本，让构建器自行生成公告、地图、搜索和 RSS。修改第一件作品的摘要后，全站检查退出 1，重建能读到新摘要，再检查通过。以下是副本结果，工作区全站状态见上文。

<details>
<summary>展开 PowerShell 复验命令和输出</summary>

```powershell
$OutputEncoding = [System.Text.UTF8Encoding]::new($false)
@'
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const dir = fs.mkdtempSync(path.resolve('tests/.feed-site-'));
function put(file, contents) {
  const dest = path.resolve(dir, file);
  assert.ok(dest.startsWith(dir + path.sep));
  fs.mkdirSync(path.dirname(dest), {recursive:true});
  if (contents === undefined) fs.copyFileSync(file, dest);
  else fs.writeFileSync(dest, contents);
}
function run(check, stale = false) {
  const args = ['scripts/build-site.cjs', ...(check ? ['--check'] : [])];
  const r = require('node:child_process').spawnSync(process.execPath, args, {cwd:dir, encoding:'utf8'});
  console.log(args.join(' '), 'exit='+r.status);
  console.log((r.stdout+r.stderr).split(/\r?\n/).filter(l=>/^(?:PASS:|feed\.xml:|build-feeds:|build-site:|AssertionError|站点)/.test(l)).join('\n'));
  assert.equal(r.status, stale ? 1 : 0);
  if (stale) assert.match(r.stderr,/build-feeds: feed\.xml /);
}
try {
  for(const name of ['site','feeds','notice','site-guide','sitemap','search-index']) put('scripts/build-'+name+'.cjs');
  for(const name of ['changelog/check.cjs','404.html','works/index.html','releases/index.html','pcm26/phases/index.html']) put(name);
  const page = fs.readFileSync('changelog/index.html','utf8')
    .replace('<script src="../assets/command-palette.js" defer></script>','');
  put('changelog/index.html',page);
  for(const [,note] of page.matchAll(/<code>([\w.-]+\.md)<\/code>/g)) put(note);
  for(const [,link] of page.matchAll(/(?:href|src)="(\.\.?\/[^"#]*)/g)) {
    if(!link.endsWith('feed.xml')) put(path.join('changelog',link,link.endsWith('/')?'index.html':''));
  }
  run(false);
  run(true);
  put('works/index.html',fs.readFileSync('works/index.html','utf8').replace('<p class="story">','$&RSS-TEST '));
  run(true,true);
  run(false);
  assert.ok(fs.readFileSync(path.join(dir,'feed.xml'),'utf8').includes('RSS-TEST '));
  run(true);
} finally {
  assert.equal(path.dirname(dir),path.resolve('tests'));
  fs.rmSync(dir,{recursive:true,force:true});
}
'@ | node
```

```text
scripts/build-site.cjs exit=0
feed.xml: 26 items
PASS: 18 entries (5 dated), 6 versions, source notes, homepage entry and 57 local references.
feed.xml: 26 items
站点生成完成。
scripts/build-site.cjs --check exit=0
feed.xml: 26 items, up to date
PASS: 18 entries (5 dated), 6 versions, source notes, homepage entry and 57 local references.
站点校验通过。
scripts/build-site.cjs --check exit=1
build-feeds: feed.xml 缺失或过期，请运行 node scripts/build-feeds.cjs
build-site: scripts/build-feeds.cjs 执行失败 (1)
scripts/build-site.cjs exit=0
PASS: 18 entries (5 dated), 6 versions, source notes, homepage entry and 57 local references.
feed.xml: 26 items
站点生成完成。
scripts/build-site.cjs --check exit=0
feed.xml: 26 items, up to date
PASS: 18 entries (5 dated), 6 versions, source notes, homepage entry and 57 local references.
站点校验通过。
```

</details>

## 并行改动和最后一次核对

加入链接后立即在内存里去掉各自新增的一行，以下 SHA-256 前 16 位与动手前一致。稍后首页和作品页又被并行任务修改，未把它们还原。最后重复上面的 XML 检查，两个入口和 26 条记录仍然通过。两份分栏文件哈希也与基线一致。没有写入作品页、发布页、公告页或站点地图。

```powershell
node -e "const fs=require('node:fs');for (const name of ['index.html','changelog/index.html']) { const t=fs.readFileSync(name,'utf8').replace(/^.*<link rel=.alternate.*href=.(?:\.\.?\/)feed\.xml.>\r?\n/m,''); console.log(name, require('node:crypto').createHash('sha256').update(t).digest('hex').slice(0,16));}"
rg -n "全站更新 RSS" index.html changelog/index.html
git diff --check -- index.html
"diff exit=$LASTEXITCODE"
```
```text
index.html 1d60877d460afedd
changelog/index.html bd9b282cbcf6da6a
index.html:24:<link rel="alternate" type="application/rss+xml" title="全站更新 RSS" href="./feed.xml">
changelog/index.html:9:  <link rel="alternate" type="application/rss+xml" title="全站更新 RSS" href="../feed.xml">
diff exit=0
```

最初写完订阅时，`node tests/link-integrity.cjs` 输出如下。

```text
Site link and asset integrity passed: 53 HTML pages, 22 CSS files, 930 local references and 303 fragment references checked.
```

后来工作区新增作品目录和临时检查页，全站链接检查最后报 4 项，具体见下。3 个作品片段在图鉴里依靠脚本选中作品，没有同名静态 ID。为确认订阅跳转，在内存中给实际 `works/gallery.js` 提供最小 DOM，逐个传入 RSS 链接并断言只显示对应作品。只验证了选择逻辑，未启动三维渲染或浏览器，未联网、未验证线上阅读器，未提交或推送。

<details>
<summary>作品跳转验证和最后一次检查</summary>

```powershell
@'
const fs=require('node:fs'), assert=require('node:assert/strict'), vm=require('node:vm');
const read=f=>fs.readFileSync(f,'utf8'), html=read('works/index.html');
const rows=[...read('feed.xml').matchAll(/<item>\s*<title>([^<]+)<\/title>\s*<link>([^<]+\/works\/#[^<]+)<\/link>/g)];
const tabs=[...html.matchAll(/<button\b[^>]*data-work="([^"]+)"/g)].map(m=>({dataset:{work:m[1]},setAttribute(){}}));
assert.equal(rows.length,tabs.length);
for(const [,title,url] of rows){
  const stub={getAttribute(){},setAttribute(){},removeAttribute(){},classList:{remove(){}},dataset:{}};
  const articles=[...html.matchAll(/<article\b[^>]*data-model="([^"]+)"[^>]*>[\s\S]*?<h2>([^<]+)<\/h2>/g)]
    .map(m=>({dataset:{model:m[1]},title:m[2],querySelector:q=>q==='h2'?{textContent:m[2]}:stub}));
  const document={addEventListener(){},querySelector:()=>stub,
    querySelectorAll:q=>({'[data-work]':tabs,'[data-model]':articles})[q]||[]};
  const location=new URL(url);
  vm.runInNewContext(read('works/gallery.js'),{location,document,window:{addEventListener(){}},AbortController});
  assert.deepEqual(articles.filter(a=>!a.hidden).map(a=>a.title),[title]);
  assert.equal('#'+stub.dataset.work,location.hash);
  console.log('PASS',location.hash,title);
}
'@ | node
"gallery exit=$LASTEXITCODE"
node scripts/build-feeds.cjs --check
node tests/link-integrity.cjs 2>&1 | ForEach-Object { $_.ToString() } | Select-Object -First 10
"exit=$LASTEXITCODE"
```

```text
PASS #windrest 风栖屿
PASS #blossom 花信
PASS #strada 公路车
gallery exit=0
feed.xml: 26 items, up to date
changelog/feed.xml: 18 items, up to date
releases/feed.xml: 5 items, up to date
Site link and asset integrity failed (4 issue(s)):
1. .works-qa/sitemap.html: missing local target (href): ./assets/print.css
2. works/catalog.html: missing fragment #windrest in ./#windrest
3. works/catalog.html: missing fragment #blossom in ./#blossom
4. works/catalog.html: missing fragment #strada in ./#strada
exit=1
```

</details>

TASK_DONE

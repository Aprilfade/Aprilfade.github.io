# 站点性能预算 · 2027-01-02

用 Node v22.23.4 检查了 55 页，全部通过。逐页冷加载累加为 9,472,323 B，gzip 估算 3,829,859 B，共 338 个请求。跨页共享资源会重复计入，合计值只用来核对本次扫描。

| 页面 | 原始 B | gzip 估算 B | 请求 | 单资源最大 B | 最大资源 |
|---|---:|---:|---:|---:|---|
| `works/index.html` | 3,329,852 | 1,380,015 | 25 | 1,500,994 | `assets/vendor/three-0.188.0/three.core.js` |
| `teyvat/timeline3d.html` | 2,244,633 | 459,906 | 12 | 1,500,994 | `assets/vendor/three-0.188.0/three.core.js` |
| `index.html` | 540,536 | 320,105 | 15 | 176,051 | `assets/site.css` |
| `works/catalog.html` | 349,898 | 320,838 | 11 | 104,588 | `works/shots/main.webp` |
| `links-graph.html` | 69,703 | 13,846 | 1 | 69,703 | `links-graph.html` |
| `404.html` | 22,318 | 10,322 | 5 | 5,619 | `assets/site-search.css` |

最大的是作品页。作品页和 3D 时间线都计入了按需导入的 Three.js，单个 three.core.js 为 1,500,994 B。

## 日常使用

运行 `node tests/perf-budget.cjs` 查看逐页表格。新增的 `tests/perf-budget.cjs` 只用 Node 内置模块和仓库现有的 HTML 文件枚举函数，覆盖 .html、.htm、404 和非索引页，跳过测试、临时目录和浏览器产物。

在 `tests/perf-budget.json` 里找到相对路径，只修改确认要调整的字段。rawBytes、gzipBytes、largestBytes 的初始上限均按实测字节数乘 1.05 向上取整，requests 以实测请求数为上限。等于上限可通过。新增页面时运行 `node tests/perf-budget.cjs --suggest`，复制对应行并核对 JSON 逗号。删除或改名时同步清理旧键。命令只打印建议，正常检查也不会回写预算。缺项、无效数字、遗留页面、资源缺失或超标都会失败。

HTML 本身计一次。每页按解析后的本地 URL 去重，保留查询串，忽略片段。包括图标、预加载、响应式图片全部候选、懒加载图、打印样式、CSS 的 url 和 @import、JS 字面量模块导入和本站的脚本加载写法。HTML、CSS、JS 和 SVG 各自用 gzip 级别 6 压缩再相加，二进制图片按原始大小计入。最大资源按原始字节比较。

这里统计静态可识别的资源总量。实际浏览器会选择图片、缓存或延后部分请求。未执行页面脚本，未计外站、内嵌数据的额外请求、请求头、运行时拼出的地址、JSON 数据、模型和服务工作线程预缓存。未做浏览器或实机流量验证。

## 全站实测

```powershell
node tests/perf-budget.cjs
```

```
page                                                    raw(B)   gzip(B)  req    max(B)  largest (raw)
404.html                                                 22318     10322    5      5619  assets/site-search.css
ai/index.html                                            58928     23726    9     11661  assets/site-search.js
bililive/index.html                                     141720    101347   11     53522  bililive/dusk.webp
changelog/index.html                                    234120     58863    8    176051  assets/site.css
colophon/index.html                                     229766     58695    8    176051  assets/site.css
ds-proxy/index.html                                      68334     26943   10     12802  ds-proxy/index.html
en/index.html                                           341783    306116   13    116184  assets/lumine.webp
exesystem/index.html                                    210709    164581   14     62136  exesystem/images/dashboard.webp
index.html                                              540536    320105   15    176051  assets/site.css
links-graph.html                                         69703     13846    1     69703  links-graph.html
notice/index.html                                       229951     57134   10    176051  assets/site.css
pcm26/checkpoint/index.html                              11743      4754    3      4737  assets/print.css
pcm26/cross-references/index.html                        21462      8058    3     13159  pcm26/cross-references/index.html
pcm26/database/index.html                                14170      5824    3      5867  pcm26/database/index.html
pcm26/fields/index.html                                  25879      7802    3     17576  pcm26/fields/index.html
pcm26/flow/index.html                                    34299     11876    4     15147  pcm26/flow/index.html
pcm26/functions/index.html                               21099      7983    3     12796  pcm26/functions/index.html
pcm26/graph/index.html                                   18784      7120    3     10481  pcm26/graph/index.html
pcm26/gui/index.html                                     14144      5805    3      5841  pcm26/gui/index.html
pcm26/history/index.html                                 21698      8867    3     13395  pcm26/history/index.html
pcm26/index.html                                         70508     24529    6     35373  pcm26/index.html
pcm26/issues/index.html                                  15483      6290    3      7180  pcm26/issues/index.html
pcm26/mods/index.html                                    34204     12854    4     17661  pcm26/mods/index.html
pcm26/phases/index.html                                  33907     11799    4     16513  pcm26/phases/index.html
pcm26/progress/index.html                                20034      7017    3     11731  pcm26/progress/index.html
pcm26/records/gui-script-data-binding/index.html         21475      8706    4      9493  pcm26/records/gui-script-data-binding/index.html
pcm26/records/phase-110-method-table-scan/index.html     20380      8451    4      8398  pcm26/records/phase-110-method-table-scan/index.html
pcm26/records/phase-130-vm-stack-count/index.html        21563      9000    4      9581  pcm26/records/phase-130-vm-stack-count/index.html
pcm26/records/phase-135-join-registration/index.html     20561      8483    4      8579  pcm26/records/phase-135-join-registration/index.html
pcm26/records/phase-157-handoff/index.html               19465      8129    4      7483  pcm26/records/phase-157-handoff/index.html
pcm26/records/phase-25-26-coach-schema/index.html        22292      8867    4     10310  pcm26/records/phase-25-26-coach-schema/index.html
pcm26/records/phase-40-pak-index/index.html              20075      8345    4      8093  pcm26/records/phase-40-pak-index/index.html
pcm26/records/phase-53-vm-loader/index.html              20356      8411    4      8374  pcm26/records/phase-53-vm-loader/index.html
pcm26/records/phase-91-addinterface/index.html           20487      8503    4      8505  pcm26/records/phase-91-addinterface/index.html
pcm26/records/staff-hire-fire-flow/index.html            22888      9012    4     10906  pcm26/records/staff-hire-fire-flow/index.html
pcm26/review/index.html                                  18710      7557    3     10407  pcm26/review/index.html
pcm26/search/index.html                                  19054      7685    3     10751  pcm26/search/index.html
pcm26/staff/index.html                                   14312      5965    3      6009  pcm26/staff/index.html
pcm26/timeline/index.html                                18438      6590    3     10135  pcm26/timeline/index.html
pcm26/traceability/index.html                            22773      8779    3     14470  pcm26/traceability/index.html
pcm26/vm/index.html                                      14167      5824    3      5864  pcm26/vm/index.html
pcm26/workbench/index.html                               42356     14006    3     34053  pcm26/workbench/index.html
qqbot/index.html                                         97378     54752   13     14228  qqbot/index.html
releases/index.html                                      55230     21795    9     11661  assets/site-search.js
search.html                                              29358     12655    5     11661  assets/site-search.js
site/health/index.html                                  199851     48006    6    176051  assets/site.css
sitemap.html                                             34743     13486    6     14433  sitemap.html
teyvat/act.html                                          47709     18562    7     13662  teyvat/story.css
teyvat/chapters.html                                     47968     18675    7     13662  teyvat/story.css
teyvat/characters.html                                   47687     19531    7     13026  teyvat/characters.mjs
teyvat/entries.html                                      47964     18667    7     13662  teyvat/story.css
teyvat/index.html                                        75418     28402   10     13662  teyvat/story.css
teyvat/timeline3d.html                                 2244633    459906   12   1500994  assets/vendor/three-0.188.0/three.core.js
works/catalog.html                                      349898    320838   11    104588  works/shots/main.webp
works/index.html                                       3329852   1380015   25   1500994  assets/vendor/three-0.188.0/three.core.js
PASS performance budget: 55 pages, 0 issues
```

退出码 0。额外检查均独立执行，未更改任何页面或资源。

## 故意压低一项预算

只在该 Node 进程内把首页请求上限从 15 改为 14。标准输出的常规表格已隐藏，以下保留错误输出和 Node 退出码。磁盘上的上限仍为 15。

```powershell
node -e "require('./tests/perf-budget.json')['index.html'].requests = 14; require('./tests/perf-budget.cjs')" 1>$null
Write-Output "exit=$LASTEXITCODE"
```

```
FAIL index.html requests: 15 > 14 (+1)
Performance budget: 55 pages, 1 issues
exit=1
```

<details>
<summary>补测四项同时超标、缺页、漏配和无效阈值</summary>

这次补测时新出现的 links-graph.html 还没有录入预算，因而一并报出。

```powershell
node -e "const b=require('./tests/perf-budget.json'); Object.assign(b['index.html'],{rawBytes:1,gzipBytes:1,requests:1,largestBytes:1}); delete b['404.html']; b['search.html'].requests=-1; b['deleted.html']={}; require('./tests/perf-budget.cjs')" 1>$null
Write-Output "exit=$LASTEXITCODE"
```

```
FAIL deleted.html has a budget but no HTML page
FAIL 404.html missing budget (see --suggest)
FAIL index.html rawBytes: 540536 > 1 (+540535)
FAIL index.html gzipBytes: 320105 > 1 (+320104)
FAIL index.html requests: 15 > 1 (+14)
FAIL index.html largestBytes: 176051 > 1 (+176050) (assets/site.css)
FAIL links-graph.html missing budget (see --suggest)
FAIL search.html invalid limit for requests
Performance budget: 55 pages, 8 issues
exit=1
```

</details>

## 页面清单与独立复核

开工时有 53 页。检查期间工作区另有页面更新，先后出现 works/catalog.html 和 links-graph.html，404 页也新增了脚本引用。我只新增了检查脚本、阈值表和本报告，没有改动 HTML、CSS、站点 JS 或图片。初次见到新页面时检查按预期报漏配。待引用文件齐全后，用最新的 55 页实测值定下这次基线。

```powershell
@'
const fs = require('node:fs'), { createHash } = require('node:crypto');
const pages = require('./scripts/audit-html.cjs').htmlFiles();
const hash = createHash('sha256');
let total = 0;
for (const page of pages) {
  const data = fs.readFileSync(page);
  total += data.length;
  hash.update(page).update(data);
}
console.log('pages=%d htmlBytes=%d sha256=%s', pages.length, total, hash.digest('hex'));
'@ | node -
```

```
pages=53 htmlBytes=600966 sha256=bf2050c384816226907b4fe46148932dc1fc92df62b9041c5ba4e8448671d6cc
pages=55 htmlBytes=678911 sha256=746580545da16aaacfa9d6b5ade3ccf7bb462f9933f8b907e22ac78d8a96d0bb
```

以上两行是同一命令在改动前和收尾时的输出。以下复核对照 HTML 清单和建议表，并用手列的 15 个文件单独复算首页，四项及最大资源路径均匹配。

```
PASS coverage. Suggested limit changes: 0
PASS pages and budgets: 55 sum(raw,gzip,requests): 9472323 3829859 338
PASS independent inventory: index.html 540536 320105 15 176051 assets/site.css
```

<details>
<summary>复核命令</summary>

```powershell
@'
const assert = require('node:assert/strict'), fs = require('node:fs');
const {spawnSync} = require('node:child_process');
const args = ['tests/perf-budget.cjs'];
const run = (...extra) => spawnSync(process.execPath, [...args,...extra], {encoding:'utf8', windowsHide:true});
const check = run(), suggestion = run('--suggest');
assert.equal(check.status,0,check.stderr);
assert.equal(suggestion.status,0,suggestion.stderr);
const limits = require('./tests/perf-budget.json'), proposed = JSON.parse(suggestion.stdout);
assert.deepEqual(Object.keys(proposed),Object.keys(limits));
const changes = Object.keys(limits).filter(k => JSON.stringify(limits[k])!==JSON.stringify(proposed[k]));
console.log('PASS coverage. Suggested limit changes:',changes.length,...changes);
const rows = check.stdout.trim().split(/\r?\n/).slice(1,-1).map(x => x.trim().split(/\s+/));
assert.deepEqual(rows.map(r => r[0]),require('./scripts/audit-html.cjs').htmlFiles());
const files = ['index.html','favicon.png','avatar.jpg','sw.js',...['lumine.webp','lumine-561.webp',
  'paimon-badge.webp','site.css','print.css','site.js','site-enhancements.js','pwa-register.js',
  'command-palette.css','command-palette.js','site-search.js'].map(f => 'assets/'+f)];
let raw = 0, gzip = 0, max = 0, largest;
for (const file of files) {
  const data = fs.readFileSync(file);
  raw += data.length;
  gzip += /\.(html|css|js)$/.test(file) ? require('node:zlib').gzipSync(data).length : data.length;
  if (data.length>max) { max=data.length; largest=file; }
}
const home = rows.find(r=>r[0]==='index.html');
assert.deepEqual(home.slice(1),[raw,gzip,files.length,max,largest].map(String));
const totals = [1,2,3].map(i=>rows.reduce((a,r)=>a+Number(r[i]),0));
console.log('PASS pages and budgets:', rows.length, 'sum(raw,gzip,requests):', ...totals);
console.log('PASS independent inventory:',...home);
'@ | node -
```

</details>

## 解析边界

小样例发现 @import url(...) 可能漏算，也发现 JS 字符串里举例的 import 可能被误算。修正后用隔离样例验证了两种 CSS 导入、循环依赖、相对路径、图片候选和重复 URL、不同查询串、片段、模块导入、注释与字符串、外站及内嵌图片。四个阈值恰等于预期值时通过。最后仅移除临时样例中的一份 CSS，检查指出具体页面和缺失的文件，退出码 1。样例目录已清理。

```
page           raw(B)   gzip(B)  req    max(B)  largest (raw)
p/index.htm      1994      1876   14      1024  res/lg.webp
PASS performance budget: 1 pages, 0 issues
FAIL p/index.htm: missing or unsafe resource res/sub/b.css
Performance budget: 1 pages, 1 issues exit=1
```

<details>
<summary>隔离样例命令</summary>

```powershell
@'
const fs = require('node:fs'), path = require('node:path'), zlib = require('node:zlib');
const assert = require('node:assert/strict'), {spawnSync} = require('node:child_process');
const dir = fs.mkdtempSync(path.resolve('tests', '.perf-fixture-'));
const entries = {
  'p/index.htm': `<base href="/res/"><link rel=stylesheet href='a.css'>
    <img src="sm.png#x" srcset="sm.png 1x, lg.webp 2x">
    <source srcset="data:image/png;base64,AAAA 1x, /res/lg.webp 2x">
    <img src="sm.png?v=1"><img src="sm.png?v=1#sprite">
    <link rel="preload" as="image" href="lg.webp">
    <!-- <img src="gone.jpg"> --><img src="//outside.invalid/file.png">
    <script type=module src="js/a.js"></script><script>import('./js/b.mjs')</script>
    <style>i {background:url('sm.png')}</style><div style="background:url(inline.svg)"></div>`,
  'res/a.css': '@import url(sub/b.css); @import "c.css"; /* url(skip.svg) */',
  'res/sub/b.css': '@import "../a.css"; p{background:url(../sm.png)}',
  'res/c.css': 'a{background:url("file%20name.jpg")}',
  'res/js/a.js': 'import "./b.mjs"; import("./c.js"); image.src="sm.png";',
  'res/js/b.mjs': 'export {x} from "./a.js"; // import("./no.js")',
  'res/js/c.js': `/* import("./no.js") */ const doc = "import('./skip.js')"; const host="https://outside.invalid"; import("./d.js");`,
  'res/js/d.js': 'export const x = new URL("../hero.png", import.meta.url);',
  'res/hero.png': 'xyz',
  'res/sm.png': 'abc', 'res/lg.webp': '0'.repeat(1024),
  'res/file name.jpg': 'def', 'res/inline.svg': '<svg/>'
};
function run(...args) {
  return spawnSync(process.execPath, ['tests/perf-budget.cjs', ...args],
    {cwd: dir, encoding: 'utf8', windowsHide: true});
}
try {
  for (const file of ['scripts/audit-html.cjs','tests/perf-budget.cjs',...Object.keys(entries)]) {
    fs.mkdirSync(path.dirname(path.join(dir,file)), {recursive:true});
    fs.writeFileSync(path.join(dir,file), entries[file] ?? fs.readFileSync(file));
  }
  let rawBytes = 0, gzipBytes = 0;
  for (const [file, body] of Object.entries(entries)) {
    rawBytes += body.length;
    gzipBytes += /\.(png|webp|jpg)$/.test(file) ? body.length : zlib.gzipSync(body).length;
  }
  const limits = {rawBytes:rawBytes+3,gzipBytes:gzipBytes+3,requests:Object.keys(entries).length+1,largestBytes:1024};
  fs.writeFileSync(path.join(dir,'tests/perf-budget.json'), JSON.stringify({'p/index.htm':limits}));
  const pass = run();
  if (pass.status) {console.log(pass.stderr.trim());process.exitCode=1;} else {
  assert.deepEqual(pass.stdout.trim().split('\n')[1].trim().split(/\s+/),
    ['p/index.htm',...Object.values(limits).map(String),'res/lg.webp']);
  console.log(pass.stdout.trim());
  }
  fs.unlinkSync(path.join(dir,'res/sub/b.css'));
  const missing = run('--suggest');
  assert.equal(missing.status,1);
  assert.match(missing.stderr,/p\/index\.htm.*res\/sub\/b\.css/);
  assert.equal(missing.stdout,'');
  console.log(missing.stderr.trim(), 'exit='+missing.status);
} finally {
  if (path.dirname(fs.realpathSync(dir)) === path.resolve('tests') && path.basename(dir).startsWith('.perf-fixture-'))
    fs.rmSync(dir,{recursive:true,force:true});
}
'@ | node -
```

</details>

<details>
<summary>既有 HTML 审计的单独记录</summary>

前后分别运行了以下命令。两次退出码均为 1，表单命名问题留在页面侧，不影响性能预算的退出码。

```powershell
node scripts/audit-html.cjs
```

```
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
```

```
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
```

</details>

未安装依赖，未联网，未提交或推送。

TASK_DONE

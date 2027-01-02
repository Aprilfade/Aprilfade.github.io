# 角色档案移入提瓦特纪行

当前目录已是主页站根目录。下文的 `$source` 指用户指定的 teyvat-archive 根目录，只读。目录位置不写入报告。沿用已装的 Node 22.23.4、Playwright 1.56.1 和本机 Chrome。

## 动手前

```powershell
node tests/teyvat-integrity.cjs
node tests/teyvat3d-integrity.cjs
```

```text
提瓦特校验通过 · 8 卷，50 条任务及 1 行待补，100 段对白，51 条词条，10 份 JSON 共 73577 B，177 处本地引用。
Teyvat 3D passed: 8 volumes, 50 entries, 17 meshes, 15504 triangles.
```

以下命令核对源文件和主线基线。主线摘要只略过新增的那行导航，包含原四页、原样式、原脚本的其余内容和十份 JSON。

```powershell
$OutputEncoding = [Console]::OutputEncoding
@'
const fs = require('node:fs'), path = require('node:path'), hash = require('node:crypto').createHash('sha256');
const files = ['act.html','chapters.html','entries.html','index.html','story.css','story.js', ...fs.readdirSync('teyvat/data').sort().map(f=>'data/'+f)];
for(const name of files) {
  let raw=fs.readFileSync('teyvat/'+name);
  if(name==='story.js') raw=Buffer.from(raw.toString().replace(/^.*characters\.html.*\r?\n/m, ''));
  hash.update(raw);
}
console.log('story files (excluding characters nav):', files.length,hash.digest('hex'));
const source=path.join(process.argv[2],'site/public/characters.json');
const bytes=fs.readFileSync(source);
const {people,tasks}=JSON.parse(bytes);
const {acts}=require('./teyvat/data/catalog.json');
console.log('characters.json',bytes.length, require('node:crypto').createHash('sha256').update(bytes).digest('hex'));
console.log('profiles',people.length,'tasks',Object.keys(tasks).length,'appearances',people.reduce((n,p)=>n+p.tasks.length,0),'voices',people.reduce((n,p)=>n+Object.keys(p.quotes).length,0),'related',people.reduce((n,p)=>n+p.related.length,0));
console.log('main tasks',Object.values(tasks).filter(t=>t.group.includes('魔神任务')).length,'of',acts.length,'main appearances',people.flatMap(p=>p.tasks).filter(id=>acts.some(a=>a.id===id)).length);
console.log('character files',fs.readdirSync('teyvat').filter(f=>f.includes('char')));
'@ | node - $source
```

```text
story files (excluding characters nav): 16 212cef73d48703486d835f0eb3705587e4aad1bacb2233ff08e322642b27e19a
characters.json 367110 bf7ab423a3eaaee75601d73d6297929d16734d65ffbad8e38d1a61c9364e422d
profiles 140 tasks 413 appearances 1559 voices 1018 related 305
main tasks 41 of 50 main appearances 340
character files []
```

原主线浏览器用例也已在改动前通过。下方记录复跑方法和输出。

## 从哪进，数据怎么来

主线长线、章节总表、单幕和词条的共用页眉新增[角色档案](teyvat/characters.html)。对现有文件只在 `teyvat/story.js` 加了一行导航。320 像素宽时，原导航行再放四个字只余 2 像素，因此入口和返回主页一起放在页眉第一排。浏览主线时不会请求角色 JSON。

从[捕风的异乡人](teyvat/act.html?id=399)点角色档案会带上任务 ID，打开[本幕署名和角色详情](teyvat/characters.html?act=399#57)。点角色切换详情，点主线记录回单幕，点“首条主线署名”回总表对应行。地区、元素、身份可以检索或筛选。手机用“角色名录”打开列表。保留 YV1 的数字 ID 和片段链接，含同名旅行者的不同档案。

沿用源仓 `site/public/` 里的 characters.html、characters.css、characters.mjs 和 characters-sky.svg，改为本站相对链接。角色页只取一份原始 characters.json 和已有的 data/catalog.json。筛选、换角色、看两人的共同任务都在页内完成。源站的年表和词条路由没有带进来。非主线任务保留原题名、类别和版本，本站没有对应正文，未生成阅读链接。

按 YV1 的任务对话署名统计。50 条主线中 41 条能匹配，另外 9 条保留回原幕的入口并提示无匹配，未署名不代表没有出场。关系分别标明语音、词条关联和共同署名。源站有 6 对同名旅行者，另有 2 个火元素词条，保留全部 14 个 ID。

`teyvat/export-characters.cjs` 校验角色、任务和关系引用，按 ID 核对主线任务及标题。导出按原字节写入，只读校验用 `--check`。目标与主线 data/ 分开，保留原数据目录的 10 个文件。

```powershell
node --check teyvat/export-characters.cjs
node teyvat/export-characters.cjs "$source"
if ($LASTEXITCODE -eq 0) { node teyvat/export-characters.cjs "$source" --check }
```

```text
EXPORT 367110 B bf7ab423a3eaaee75601d73d6297929d16734d65ffbad8e38d1a61c9364e422d
140 份档案， 413 条任务， 1559 次出场， 1018 条语音， 305 条词条关联
41/50 条主线有角色署名， 340 处主线出场
CHECK 367110 B bf7ab423a3eaaee75601d73d6297929d16734d65ffbad8e38d1a61c9364e422d
140 份档案， 413 条任务， 1559 次出场， 1018 条语音， 305 条词条关联
41/50 条主线有角色署名， 340 处主线出场
```

## 主线文件复核

工作期间 `teyvat/index.html` 出现了另一项工作的命令面板引用。一度报 `teyvat/index.html → ../assets/command-palette.css 缺少文件或大小写不符`，浏览器也报过 404。保留这行和对应资源，等资源就位后在临时静态服务中放行这两份文件，原测试通过。下方只在内存中排除命令面板行和本轮导航行，再对照改动前 16 个文件的摘要。实际主线测试直接用磁盘现状。四条语法检查均无输出。

```powershell
node --check teyvat/characters.mjs
node --check teyvat/export-characters.cjs
node --check teyvat/characters-browser.cjs
node --check teyvat/story.js
node teyvat/export-characters.cjs "$source" --check
node tests/teyvat-integrity.cjs
node tests/teyvat3d-integrity.cjs
$OutputEncoding = [Console]::OutputEncoding
@'
const fs = require('node:fs'), hash = require('node:crypto').createHash('sha256');
const files = ['act.html','chapters.html','entries.html','index.html','story.css','story.js', ...fs.readdirSync('teyvat/data').sort().map(f=>'data/'+f)];
for (const name of files) {
  let raw = fs.readFileSync('teyvat/'+name);
  if (name === 'story.js' || name === 'index.html') {
    const pattern = name === 'story.js' ? /^.*characters\.html.*\r?\n/gm : /^.*command-palette\.css.*\r?\n/gm;
    console.log(name, 'excluded lines', (raw.toString().match(pattern)||[]).length);
    raw = Buffer.from(raw.toString().replace(pattern,''));
  }
  hash.update(raw);
}
const digest = hash.digest('hex');
require('node:assert/strict').equal(digest,'212cef73d48703486d835f0eb3705587e4aad1bacb2233ff08e322642b27e19a');
console.log('PASS',files.length,'story files',digest);
'@ | node -
```

```text
CHECK 367110 B bf7ab423a3eaaee75601d73d6297929d16734d65ffbad8e38d1a61c9364e422d
140 份档案， 413 条任务， 1559 次出场， 1018 条语音， 305 条词条关联
41/50 条主线有角色署名， 340 处主线出场
提瓦特校验通过 · 8 卷，50 条任务及 1 行待补，100 段对白，51 条词条，10 份 JSON 共 73577 B，180 处本地引用。
Teyvat 3D passed: 8 volumes, 50 entries, 17 meshes, 15504 triangles.
index.html excluded lines 1
story.js excluded lines 1
PASS 16 story files 212cef73d48703486d835f0eb3705587e4aad1bacb2233ff08e322642b27e19a
```

## 浏览器复测

本机没有 Playwright 默认浏览器，沿用已装 Chrome，用回环地址模拟部署在 /archive/ 下。下面的启动器在内存中运行，浏览器临时目录在子站内，结束后清理。改前用同样方式单跑 `tests/teyvat-browser.cjs`，输出与复测第二行相同。

```powershell
$OutputEncoding = [Console]::OutputEncoding
$runner = @'
const fs = require('node:fs'), path = require('node:path'), http = require('node:http');
const dir = fs.mkdtempSync(path.resolve('teyvat/.char-test-'));
process.env.TMP = process.env.TEMP = process.env.TMPDIR = dir;
process.env.TEYVAT3D_SHOTS = '0';
const { chromium } = require('playwright');
const launch = chromium.launch.bind(chromium);
chromium.launch = (options = {}) => launch({...options, channel:'chrome', args:[
  ...(options.args || []),'--disable-gpu-compositing','--use-angle=swiftshader','--force-color-profile=srgb',
  '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'
]});
const types = {'.js':'text/javascript','.mjs':'text/javascript','.html':'text/html','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png'};
const server = http.createServer((req,res)=>{
  let name = new URL(req.url,'http://localhost').pathname.replace(/^\/archive\//,'');
  if(name.endsWith('/')) name += 'index.html';
  if(!/^(?:teyvat\/(?!\.)[\w./-]+|assets\/(?:vendor\/three-0\.188\.0\/three\.[\w.]+\.js|site-search-entry\.js|command-palette\.(?:js|css))|favicon\.png)$/.test(name) || name.includes('..') || !fs.existsSync(name)) {
    res.writeHead(404); res.end(); return;
  }
  res.setHeader('Content-Type',types[path.extname(name)]||'application/octet-stream');
  fs.createReadStream(name).pipe(res);
});
server.listen(0,'127.0.0.1',()=>{
  process.env.SITE_BASE_URL = 'http://127.0.0.1:'+server.address().port+'/archive/';
  server.unref();
  require('./'+process.argv[2]);
});
process.on('exit',()=>{
  server.close();
  fs.rmSync(dir,{recursive:true,force:true,maxRetries:5});
});
'@
foreach ($test in 'tests/teyvat3d-browser.cjs','tests/teyvat-browser.cjs','teyvat/characters-browser.cjs') {
  $runner | node - $test
  if ($LASTEXITCODE -ne 0) { throw $test }
}
```

```text
Teyvat 3D browser checks passed with Chromium 159.0.8154.113.
PASS 提瓦特 · 7 种宽度、按页取数、跨幕阅读、双向词条、筛选、待补、错链和失败重试
PASS profiles, appearances, story links, voices, related 140 1559 340 1018 305
PASS 13 widths, 50 casts, navigation, filters, shared tasks, retry and no-JS link
```

首次用例把旅行者检索结果预期写成 12，实测 `14 !== 12`。核对源文件后改为比较对应的完整 ID 集合。跨过 800 像素时曾报 `DIV.traits` 溢出，调整了详情标题区和图标间距，测试等待名录在抽屉和侧栏之间切换完再量尺寸。首次 3D 回归报 `WebGL scene did not load`，临时服务漏掉了已有的本地 Three.js 模块。补齐服务映射后通过，未改原用例或 3D 文件。

新增的 `teyvat/characters-browser.cjs` 在 320 像素下逐份比对角色详情、任务标题与链接、关系语音及共同署名数，在全部 50 条主线中逐条核对署名名单。还点过名录和关系跳转、前进路径和浏览器返回、章节定位、共同任务筛选、无效链接和失败重试。禁用脚本时可打开原始 JSON。手机为浏览器模拟尺寸，未用真机，未运行游戏，未部署到线上。

```powershell
Remove-Item -LiteralPath 'teyvat/.char-nav.png','teyvat/.char-phone.png','teyvat/.char-tiny.png','teyvat/.char-wide.png'
"Temporary files left: $(@(Get-ChildItem -Force -LiteralPath 'teyvat' -Filter '.char-*').Count)"
```

```text
Temporary files left: 0
```

未修改源仓，未安装依赖，未提交或推送。

TASK_DONE

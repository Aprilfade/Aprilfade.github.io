# 第七章的缺页与微缩时间线

只读核对了用户指定的 teyvat-archive，快照日期为 2026-12-05。当前工作目录已经是站点根目录，子站在 `teyvat/`。下文的 `$source` 代表这个档案根目录，`$tableFile` 是其中的 `原神/剧情线/主线章节总表.md`。

## 这四幕能查到什么

《主线章节总表》把第七章第三至六幕合成一行，至冬，版本范围 7.1–7.2，词条 ID 为「—」。全览和第八卷底稿都说明没有可引用的原文。任务频道共 1,134 条，魔神任务 50 条。第七章仅 509511「无神怜爱的雪国」和 509534「死魂灵的夜曲」有独立任务。其余任务里提到三至五幕的地方是前置条件或体验建议，区域频道的「系列任务」也只列名称。没有这四幕的独立任务 ID、任务经过、逐句对白、梗概或收尾线索。

《主线剧情合集》有分 P 索引。档案中没有视频或字幕文件。以下只作视频目录，版本沿用总表范围，不拆分推断。

| 分 P | 幕次 | 标题 | 时长 |
| --- | --- | --- | --- |
| P60 | 第三幕 | 白夜似梦初醒 | 1:53:10 |
| P61 | 第四幕 | 往冥府的安魂歌 | 2:06:25 |
| P62 | 第五幕 | 坏灭肇始之时 | 1:03:06 |
| P63 | 第六幕 | 寄自彼岸的昨日 | 3:55:26 |

## 改前输出

```text
node scripts/export-teyvat.cjs $source --check
2026-12-05 50 条主线任务， 51 条人物和世界观笔记， 10 个文件
node tests/teyvat-integrity.cjs
提瓦特校验通过 · 8 卷，50 条任务及 1 行待补，100 段对白，51 条词条，10 份 JSON 共 73221 B，172 处本地引用。
node tests/teyvat3d-integrity.cjs $tableFile
Source table matched, including the pending row.
Teyvat 3D passed: 8 volumes, 50 entries, 17 meshes, 15504 triangles.
node tests/link-integrity.cjs
Site link and asset integrity passed: 43 HTML pages, 11 CSS files, 558 local references and 192 fragment references checked.
```

第二次跑全站静态脚本时，站点其他页面仍在变化。链接检查当时报 `1. 404.html: missing local target (href): /sitemap.html`。浅克隆下历史校验缺少 32e31f4、9427913，改前已复现。

## 交付的页面

[章节总表](teyvat/chapters.html#act-508783)的任务名仍打开正文，旁边的「3D 定位」会选中[微缩时间线中的同一条任务](teyvat/timeline3d.html#act-508783)，滚到对应按钮并高亮。单幕页也能定位。时间线弹窗里点「章节总表定位」回到对应行，翻到上一条或下一条时两个出口都跟着变。按任务 ID 找卷，间章和空月之歌第十幕的两条记录各有自己的位置。直接打开、刷新、同页切换片段、无 WebGL 时都能定位。旧的地区链接保留。

导出脚本从视频索引提取四条记录，单放在 `catalog.json` 的 `pendingVideos`。它们只在待补说明里显示，可按标题或分 P 在总表搜到。保留一行待补，没有给视频分配观测枢 ID、剧情正文、词条关联或阅读链接。目录增加 356 B。八卷正文和词条文件没有内容变动。

实际改动在 `scripts/export-teyvat.cjs`、`teyvat/data/catalog.json`、`teyvat/story.js`、`teyvat/story.css`、`teyvat/timeline3d.html`、`teyvat/timeline3d/app.js`、`teyvat/timeline3d/style.css` 和这份报告。没改首页入口、测试文件或源库，未提交、推送或发布。未联网查更新，未实机验证。

## 导出和源档复查

在站点根目录用 Node 22.23.4 运行。先在内存保存 10 份原文件，再执行导出，比对新旧文件和目录原有字段。三个 `node --check` 都没有输出。

```text
node --check scripts/export-teyvat.cjs
node --check teyvat/story.js
node --check teyvat/timeline3d/app.js
node scripts/export-teyvat.cjs $source
2026-12-05 50 条主线任务， 51 条人物和世界观笔记， 10 个文件
changed files: catalog.json unchanged catalog fields: date, volumes, acts, pending
node scripts/export-teyvat.cjs $source --check
2026-12-05 50 条主线任务， 51 条人物和世界观笔记， 10 个文件
node tests/teyvat-integrity.cjs
提瓦特校验通过 · 8 卷，50 条任务及 1 行待补，100 段对白，51 条词条，10 份 JSON 共 73577 B，173 处本地引用。
node tests/teyvat3d-integrity.cjs $tableFile
Source table matched, including the pending row.
Teyvat 3D passed: 8 volumes, 50 entries, 17 meshes, 15504 triangles.
```

独立核对用列分割读取视频表，逐项比较分 P、章幕、标题和时长。也核对了魔神任务 ID 全集和其他任务中提到四个标题的 44 行。

```powershell
[Console]::InputEncoding = [Console]::OutputEncoding = $OutputEncoding = [Text.UTF8Encoding]::new($false)
@'
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const root = path.join(process.argv[2],'原神');
const read = file=>fs.readFileSync(path.join(root,file),'utf8').split(/\r?\n/);
const {acts,pending,pendingVideos} = require('./teyvat/data/catalog.json');
const data = read('数据/观测枢/任务/全量.jsonl').filter(Boolean).map(JSON.parse);
const main = data.filter(t=>t.group.includes('魔神任务'));
assert.deepEqual(acts.map(a=>a.id).sort(),main.map(t=>t.content_id).sort());
const videos = read('来源/【原神】主线剧情合集（BV1G44y1t7EY）.md').filter(line=>/^\| P6[0123] /.test(line)).map(line=>line.split('|').slice(1,-1).map(s=>s.trim()));
assert.deepEqual(pendingVideos.map(v=>[v.part,pending.chapter+' · '+v.act,v.title,v.duration]),videos);
assert.ok(pendingVideos.every(v=>!v.id && !data.some(t=>t.title.includes(v.title))));
const hits = data.flatMap(t=>t.sections.flatMap(s=>s.text.split('\n').filter(l=>pendingVideos.some(v=>l.includes(v.title)))));
assert.ok(hits.every(l=>/^(特殊限制|前置任务)：/.test(l)));
console.log(data.length,'tasks,',main.length,'main IDs matched,',videos.length,'video rows × 4 fields matched,',hits.length,'prerequisite lines, zero standalone tasks for P60–P63.');
'@ | node - $source
```

```text
1134 tasks, 50 main IDs matched, 4 video rows × 4 fields matched, 44 prerequisite lines, zero standalone tasks for P60–P63.
```

## 页面和全站回归

用本机回环地址上的临时 Node 静态服务托管站点根目录。Playwright 1.56.1 找不到默认浏览器，改用已装的 Chrome。改前 Chrome 默认合成方式下 3D 复位截图报 `reset should restore the stopped scene`。固定 SwiftShader、sRGB、关闭 GPU 合成后两张截图差异为 0 像素，改前和改后均用这组设置通过。没有改测试断言。测试临时文件和截图隔离在 `teyvat/` 下，已清理。

以下是两项提瓦特浏览器脚本改前和改后相同的输出。复跑时可把 `SITE_BASE_URL` 设为本地站点根地址，在有配套 Chromium 的环境直接运行。此次用 Node 内存启动器指定 Chrome，命令附在后面。

```text
node tests/teyvat-browser.cjs
PASS 提瓦特 · 7 种宽度、按页取数、跨幕阅读、双向词条、筛选、待补、错链和失败重试
node tests/teyvat3d-browser.cjs
Teyvat 3D browser checks passed with Chromium 159.0.8154.113.
```

额外用 Playwright 逐条检查了双向链接、焦点、视口、弹窗翻页、待补行和降级目录。第一次模拟禁用 WebGL 只换了片段，初始化脚本没有重新运行，刷新后验证通过。宽度从 320 到 1440 像素，共 11 档。

```text
PASS 50 pairs from chapter table, 4 searchable video entries, no pending links, 320px deep link and reload
PASS 508783 → 509511 → table → act → 3D → 508783 across volumes
PASS all 50 act hashes, volumes, focus, viewport, dialog destinations
PASS all 50 table targets, filter reset, interlude 3539, region transition
PASS WebGL fallback, invalid fragment, zero page/network errors or external requests
PASS flat mode 7 widths
PASS chapters.html#act-508783 11 widths
PASS act.html?id=509534 11 widths []
PASS ./#v8 11 widths []
PASS timeline3d.html#act-508783 11 widths []
```

<details>
<summary>本地双向定位检查命令，先启动静态服务并设置 SITE_BASE_URL</summary>

```powershell
[Console]::InputEncoding = [Console]::OutputEncoding = $OutputEncoding = [Text.UTF8Encoding]::new($false)
@'
const site=process.env.SITE_BASE_URL;
const {chromium}=require('playwright');
const launchChromium=chromium.launch.bind(chromium);
chromium.launch=(options={})=>launchChromium({...options,channel:'chrome',args:[...(options.args||[]),'--disable-gpu-compositing','--use-angle=swiftshader','--force-color-profile=srgb','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1']});
(async()=>{
const assert=require('node:assert/strict');
const catalog=require('./teyvat/data/catalog.json');
const chapters=require('./teyvat/timeline3d/chapters.js').mapChapters(require('./teyvat/timeline3d/chapters.json'),catalog);
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']});
try{
  const page=await browser.newPage({reducedMotion:'reduce',viewport:{width:320,height:660}});
  page.setDefaultTimeout(12000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('request',r=>{if(!r.url().startsWith(site))errors.push('external request')});
  page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+new URL(r.url()).pathname)});
  const base=site+'teyvat/';
  const ready=()=>page.locator('#status[hidden]').waitFor({state:'attached'});
  const ready3d=()=>page.waitForSelector('#stage.ready');
  const focused=async(sel,id)=>{
    const values=await page.locator(sel+'[aria-current="location"]').evaluateAll(nodes=>nodes.map(node=>{
      const r=node.getBoundingClientRect();
      return [node.id,node.contains(document.activeElement),r.top>=-1&&r.bottom<=innerHeight+1,document.documentElement.scrollWidth<=innerWidth+1];
    }));
    assert.deepEqual(values,[['act-'+id,true,true,true]],id+' '+JSON.stringify(values));
  };
  const check3d=async(id)=>{
    const chapter=chapters.find(c=>c.acts.some(a=>a.id===id));
    assert.equal(await page.getAttribute('#journal','data-chapter'),chapter.id,id);
    assert.equal(await page.getAttribute('.region[aria-pressed=true]','data-id'),chapter.id);
    assert.equal(new URL(page.url()).hash,'#act-'+id);
    await focused('#acts button',id);
  };
  await page.goto(base+'chapters.html');
  await ready();
  const pairs=await page.locator('tbody tr[id]').evaluateAll(rows=>rows.map(r=>[r.id,...Array.from(r.querySelectorAll('a'),a=>a.getAttribute('href'))]));
  assert.deepEqual(pairs,catalog.acts.map(a=>['act-'+a.id,'./act.html?id='+a.id,'./timeline3d.html#act-'+a.id]));
  assert.equal(await page.locator('tbody .muted a,.notice a').count(),0);
  for (const v of catalog.pendingVideos){
    await page.fill('input',v.title);
    assert.equal(await page.locator('tbody tr').count(),1);
    const line=await page.locator('.videos li').filter({hasText:v.title}).textContent();
    for(const k of ['act','part','duration'])assert.ok(line.includes(v[k]));
  }
  await page.click('.tools button');
  await page.locator('#act-508783 .locate').click();
  await ready3d();
  await check3d('508783');
  await page.reload(); await ready3d(); await check3d('508783');
  console.log('PASS 50 pairs from chapter table, 4 searchable video entries, no pending links, 320px deep link and reload');
  await page.locator('#act-508783').click();
  await page.click('#later');
  assert.equal(await page.textContent('#actId'),'509511');
  await page.click('#locateAct');
  await ready(); await focused('tbody tr','509511');
  await page.locator('#act-509511 a').first().click();
  await ready();
  assert.equal(await page.getAttribute('.prose .meta a:last-child','href'),'./timeline3d.html#act-509511');
  await page.locator('.prose .meta a:last-child').click();
  await ready3d(); await check3d('509511');
  await page.keyboard.press('Enter'); await page.waitForSelector('dialog[open]');
  await page.click('#earlier'); await page.keyboard.press('Escape');
  await page.waitForFunction(()=>location.hash==='#act-508783');await check3d('508783');
  console.log('PASS 508783 → 509511 → table → act → 3D → 508783 across volumes');
  await page.setViewportSize({width:1280,height:760});
  await page.mouse.move(0,0);
  for(const {id} of catalog.acts) {
    await page.evaluate(id=>{location.hash='act-'+id},id);
    await page.waitForFunction(id=>document.querySelector('#acts [aria-current]')?.id==='act-'+id,id);
    await check3d(id);
    const links=await page.evaluate(id=>{
      document.getElementById('act-'+id).click();
      const result=['readAct','locateAct'].map(k=>document.getElementById(k).getAttribute('href'));
      document.querySelector('dialog').close();
      return result;
    },id);
    assert.deepEqual(links,['./act.html?id='+id,'./chapters.html#act-'+id]);
    await page.waitForFunction(()=>document.activeElement?.matches('#acts [aria-current]'));
  }
  console.log('PASS all 50 act hashes, volumes, focus, viewport, dialog destinations');
  await page.goto(base+'chapters.html#act-508772'); await ready();
  for(const {id} of catalog.acts) {
    await page.evaluate(id=>{location.hash='act-'+id},id);
    await page.waitForFunction(id=>document.querySelector('tbody [aria-current]')?.id==='act-'+id,id);
    await focused('tbody tr',id);
  }
  await page.selectOption('select','间章');
  assert.equal(new URL(page.url()).hash,'');
  assert.equal(await page.locator('tbody [aria-current]').count(),0);
  await page.reload(); await ready();
  assert.equal(await page.locator('tbody tr').count(),4);
  await page.locator('#act-3539 .locate').click();await ready3d();await check3d('3539');
  await page.click('#next');
  assert.equal(new URL(page.url()).hash,'#sumeru');
  assert.equal(await page.locator('#acts [aria-current]').count(),0);
  console.log('PASS all 50 table targets, filter reset, interlude 3539, region transition');
  await page.addInitScript(()=>{ const get=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t,...args){return t==='webgl2'?null:get.call(this,t,...args)}; });
  await page.setViewportSize({width:320,height:568});
  await page.goto(base+'timeline3d.html#act-508772'); await page.reload();
  await page.waitForSelector('#stage.flat');await check3d('508772');
  await page.goto(base+'timeline3d.html#act-invalid');
  await page.waitForFunction(()=>location.hash==='#mondstadt');
  assert.equal(await page.locator('#acts [aria-current]').count(),0);
  assert.deepEqual(errors,[]);
  console.log('PASS WebGL fallback, invalid fragment, zero page/network errors or external requests');
}finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
'@ | node -
```

</details>

全站按 `Get-ChildItem tests -Filter '*.cjs'` 枚举，逐个用 Node 运行。含收尾复跑，21 个非浏览器脚本中 20 个通过，20 个浏览器脚本中 19 个通过。另跑了工作流中的投影预览。浏览器脚本沿用上面的启动参数，带截图的脚本在隔离目录运行。站内搜索测试创建临时副本的位置也重定向到隔离目录。首次临时服务没有正确处理根路径，修正服务后重跑了整组。全站链接中途还遇到 `works/index.html: missing local target (src): ./gallery.js`，在文件就位后原命令通过。

```text
node scripts/preview-research-projections.cjs --check
{
  "mode": "read-only",
  "changes": []
}
node tests/link-integrity.cjs
Site link and asset integrity passed: 46 HTML pages, 12 CSS files, 604 local references and 201 fragment references checked.
Browser scripts: 20 Failed: 1 ds-proxy-browser.cjs
```

回归中有三项报错，收尾复跑后仍有两项未通过。下面摘录原始输出。

- `node tests/research-history-integrity.cjs` 改前改后都缺少两个 Git 对象。用脚本自带开关只复核了元数据，跳过模式的成功提示不能证明提交存在。
- `node tests/site-search-integrity.cjs` 改前通过，回归时根搜索索引与主页、works 内容不同。内存重算比对中提瓦特 121 条全相同。没有写范围外的全站索引。收尾时全站索引已同步，复跑该脚本通过。
- `node tests/ds-proxy-browser.cjs` 在本机 Chrome 下把 `#demo` 跳转时重复请求的本地图标记为网络活动。单独复现时等初始加载结束，先只点锚点，再操作控件，后者没有新增请求。原断言保留，仍计失败。

```text
git rev-parse --is-shallow-repository
true
node tests/research-history-integrity.cjs
Research revision history validation failed:
1. history record phase-25-26-coach-schema: commit does not exist in repository: 32e31f46bad835746e89e4bc12d4a28affcf3783
2. history record phase-25-26-coach-schema: commit does not exist in repository: 9427913f8d4f32b3dcf7d41f006e39cd823a796c
$env:PCM26_HISTORY_SKIP_GIT='1'
node tests/research-history-integrity.cjs
Research revision history validated: 10 records; all listed commits exist and modify their cited detail pages.

node tests/site-search-integrity.cjs
AssertionError [ERR_ASSERTION]: 索引过期，请运行 node scripts/build-search-index.cjs
Search index differences: 主页, works
Teyvat search entries: 121 match: true

node tests/ds-proxy-browser.cjs
AssertionError [ERR_ASSERTION]: The interactive example should stay offline
initial page other /favicon.png
fragment only other /favicon.png
diagnostic complete
```

复核搜索差异只在内存生成索引。

```powershell
[Console]::InputEncoding = [Console]::OutputEncoding = $OutputEncoding = [Text.UTF8Encoding]::new($false)
@'
const {build}=require('./scripts/build-search-index.cjs');
const live=build(),index=require('./search-index.json');
const select=(list,site)=>list.filter(t=>t.site===site);
const sites=new Set([...live,...index].map(t=>t.site));
console.log('Search index differences:',[...sites].filter(s=>JSON.stringify(select(live,s))!==JSON.stringify(select(index,s))).join(', ')||'none');
console.log('Teyvat search entries:',select(live,'teyvat').length,'match:',JSON.stringify(select(live,'teyvat'))===JSON.stringify(select(index,'teyvat')));
'@ | node -
```

收尾再次复查的输出如下。

```text
node tests/site-search-integrity.cjs
站内搜索校验通过，258 条，254 个地址，含新子站增量测试。
Search index differences: none
Teyvat search entries: 121 match: true
Site link and asset integrity passed: 46 HTML pages, 12 CSS files, 604 local references and 201 fragment references checked.
```

TASK_DONE

'use strict';
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const base=new URL('/',process.env.SITE_BASE_URL||'http://127.0.0.1:8765/').toString();
const records=JSON.parse(fs.readFileSync('pcm26/data/research-index.json','utf8')).records;
const tasks=JSON.parse(fs.readFileSync('pcm26/data/research-tasks.json','utf8')).tasks;
(async()=>{
 const browser=await chromium.launch({headless:true});
 try{
  const page=await browser.newPage({viewport:{width:1440,height:900}});
  page.setDefaultTimeout(10000);
  page.setDefaultNavigationTimeout(20000);
  const errors=[];page.on('pageerror',error=>errors.push(error.message));
  for(const record of records){
   // These are static GitHub Pages documents. Waiting for networkidle adds no
   // evidence to the assertions and can hang on unrelated persistent requests.
   const response=await page.goto(new URL('pcm26/records/'+encodeURIComponent(record.id)+'/',base).toString(),{waitUntil:'domcontentloaded',timeout:20000});
   assert.equal(response&&response.status(),200,'record page should load: '+record.id);
   const panel=page.locator('[data-record-evidence-panel]');
   await panel.waitFor({state:'visible',timeout:10000});
   await panel.locator('.evidence-panel-grid').waitFor({state:'visible',timeout:10000});
   assert.equal(await panel.locator('.badge').innerText(),({
    verified:'直接证据 · VERIFIED',
    partial:'部分闭环 · PARTIAL',
    'bounded-negative':'有界阴性 · BOUNDED NEGATIVE',
    handoff:'研究交接 · HANDOFF'
   })[record.status],'evidence status must match authoritative research index: '+record.id);
   assert.ok((await panel.innerText()).includes(record.boundary),'boundary must be visible: '+record.id);
   assert.ok((await panel.innerText()).includes(record.evidence||'索引中尚未登记证据摘要。'),'evidence summary must be visible: '+record.id);
   const task=tasks.find(item=>item.recordId===record.id);
   if(task){
    assert.ok((await panel.innerText()).includes(task.title),'task title must be visible: '+record.id);
    assert.ok((await panel.locator('a[href*="/workbench/#"]').count())===1,'linked task must be reachable: '+record.id);
    if(task.nextStep.startsWith('由研究者根据原始报告')){
     assert.match(await panel.innerText(),/尚未登记具体技术操作/,'generic task prompt must not be presented as a concrete next step: '+record.id);
    }
   }else{
    assert.match(await panel.innerText(),/当前没有为该记录建立独立验证任务/,'missing task must be explicit: '+record.id);
   }
   const desktopLayout=await panel.locator('.evidence-panel-grid').evaluate(el=>({display:getComputedStyle(el).display,columns:getComputedStyle(el).gridTemplateColumns,viewport:innerWidth}));
   assert.equal(desktopLayout.display,'grid','evidence panel should use CSS grid: '+record.id);
   assert.equal(desktopLayout.columns.trim().split(/\s+/).length,3,'desktop should use three evidence cards: '+record.id+'; actual '+JSON.stringify(desktopLayout));
   await page.setViewportSize({width:390,height:844});
   const mobileLayout=await panel.locator('.evidence-panel-grid').evaluate(el=>({display:getComputedStyle(el).display,columns:getComputedStyle(el).gridTemplateColumns,viewport:innerWidth}));
   assert.equal(mobileLayout.columns.trim().split(/\s+/).length,1,'narrow viewport should stack evidence cards: '+record.id+'; actual '+JSON.stringify(mobileLayout));
   const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>document.documentElement.clientWidth);
   assert.equal(overflow,false,'record page should not overflow horizontally: '+record.id);
   await page.setViewportSize({width:1440,height:900});
  }
  assert.equal(errors.length,0,'uncaught browser errors: '+errors.join('; '));
  console.log('Research record evidence browser tests passed: all '+records.length+' records, authoritative status/boundary/evidence, task links, no-task state and desktop/mobile layout.');
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exit(1)});

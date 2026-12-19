'use strict';
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const base=new URL('/',process.env.SITE_BASE_URL||'http://127.0.0.1:8765/').toString();
const fixtures={
 '../data/research-index.json':{records:[
  {id:'phase-staff-hire',title:'HireStaff 员工招聘流程',summary:'记录 HireStaff 的招聘与合同流程',status:'verified',evidence:'runtime',boundary:'HireStaff',phase:['Phase 25'],keywords:['员工','招聘']},
  {id:'phase-gui-data',title:'GUI DataItem 当前选择',summary:'GUI component data binding',status:'partial',evidence:'runtime',boundary:'生命周期未闭环',phase:['Phase 91'],keywords:['GUI']}
 ]},
 '../data/function-index.json':{functions:[
  {id:'GM2_CGameProcess_Staff::HireStaff',summary:'Native staff recruitment lifecycle',status:'verified',category:'Staff',evidence:'PDB',boundary:'HireStaff',record:'phase-staff-hire',phase:['Phase 25'],keywords:['recruitment']}
 ]},
 '../data/database-field-index.json':{fields:[
  {id:'0x803',table:'DYN_coach',column:'fkIDteam',label:'教练所属车队',evidence:'Foreign key to DYN_team',status:'verified',valueType:'integer',record:'phase-staff-hire',boundary:'coach team relation'}
 ]},
 '../data/research-tasks.json':{tasks:[
  {id:'task-contract-entry',title:'验证玩家主动解约入口',description:'查明员工合同终止的玩家操作入口',sourceStatus:'partial',recordId:'phase-staff-hire',status:'todo',priority:'high',owner:'',dueDate:'',nextStep:'Trace contract ending and HireStaff calls',phase:['Phase 157'],references:[]}
 ]}
};
(async()=>{
 const browser=await chromium.launch({headless:true}),page=await browser.newPage({viewport:{width:1440,height:900}}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 try{
  for(const [path,data] of Object.entries(fixtures))await page.route('**/'+path.slice(3),route=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(data)}));
  const response=await page.goto(new URL('pcm26/search/?q=HireStaff',base).toString(),{waitUntil:'networkidle'});
  assert.equal(response&&response.ok(),true,'search page should load');
  await page.locator('.result').first().waitFor();
  assert.equal(await page.locator('.result').count(),3,'search should span records, functions and tasks');
  assert.match(await page.locator('.result').first().locator('h2').innerText(),/GM2_CGameProcess_Staff::HireStaff/,'exact function identifier should rank ahead of broader record matches');
  assert.ok((await page.locator('#count').innerText()).includes('3 / 5'));
  await page.goto(new URL('pcm26/search/?q=0x803&kind=field',base).toString(),{waitUntil:'networkidle'});
  assert.equal(await page.locator('.result').count(),1,'kind query parameter should initialize field filter');
  assert.equal(await page.locator('[data-kind=field]').getAttribute('aria-pressed'),'true');
  assert.match(await page.locator('.result').first().innerText(),/fkIDteam/);
  await page.locator('[data-kind=all]').click();
  const query=page.locator('#query');
  await query.fill('"contract ending"');
  assert.equal(await page.locator('.result').count(),1,'quoted phrase should be searched as one phrase');
  assert.ok(new URL(page.url()).searchParams.get('q')==='"contract ending"','query should be reflected in URL');
  await query.fill('no-such-entry-xyz');
  assert.equal(await page.locator('.result').count(),0,'unmatched query should show empty state');
  assert.match(await page.locator('#results').innerText(),/没有找到匹配结果/);
  await page.keyboard.press('Escape');
  assert.equal(await query.inputValue(),'','Escape should clear the focused query');
  await page.locator('h1').click();
  await page.keyboard.press('/');
  assert.equal(await query.evaluate(el=>document.activeElement===el),true,'slash should focus search from page content');
  await page.keyboard.press('Control+k');
  assert.equal(await query.evaluate(el=>document.activeElement===el),true,'Ctrl+K should focus search');
  await query.fill('ＨｉｒｅＳｔａｆｆ');
  assert.equal(await page.locator('.result').count(),3,'NFKC normalization should match full-width Latin input');
  await page.locator('[data-kind=record]').click();
  assert.equal(await page.locator('.result').count(),1,'type buttons should filter result set');
  assert.equal(new URL(page.url()).searchParams.get('kind'),'record','selected type should persist in URL');
  assert.equal(errors.length,0,'uncaught browser errors: '+errors.join('; '));
  console.log('PCM26 search browser tests passed: cross-catalog search, relevance ranking, quoted phrases, URL state, type filters, NFKC normalization and keyboard shortcuts.');
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exit(1)});

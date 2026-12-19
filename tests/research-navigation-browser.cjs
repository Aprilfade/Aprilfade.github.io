'use strict';
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const base=new URL('/',process.env.SITE_BASE_URL||'http://127.0.0.1:8765/').toString();
const records=JSON.parse(fs.readFileSync('pcm26/data/research-index.json','utf8')).records;
(async()=>{
 const browser=await chromium.launch({headless:true});
 try{
  const page=await browser.newPage({viewport:{width:1440,height:900}}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(new URL('pcm26/',base).toString(),{waitUntil:'networkidle'});
  const recordLinks=page.locator('a[href^="records/"]');
  assert.equal(await recordLinks.count(),records.length,'archive should link all indexed research records');
  for(const record of records){
   const href='records/'+encodeURIComponent(record.id)+'/';
   const response=await page.request.get(new URL('pcm26/'+href,base).toString());
   assert.equal(response.status(),200,'every archive record link should resolve: '+record.id);
  }
  await page.locator('a[href="search/"]').first().click();
  await page.waitForURL('**/pcm26/search/');
  const query=page.locator('#query');
  await query.fill('phase-25-26-coach-schema');
  const recordLink=page.locator('.result a[href="../records/phase-25-26-coach-schema/"]');
  await recordLink.click();
  await page.waitForURL('**/pcm26/records/phase-25-26-coach-schema/');
  assert.equal(await page.locator('h1').innerText(),'员工数据写入与数据库关系');
  await page.locator('a[href="../../functions/#fn-ConvertToStaff"]').last().click();
  await page.waitForURL('**/pcm26/functions/#fn-ConvertToStaff');
  assert.equal(await page.locator('#fn-ConvertToStaff').count(),1,'record-to-function link should resolve to a real anchor');
  await page.goto(new URL('pcm26/records/phase-25-26-coach-schema/',base).toString(),{waitUntil:'networkidle'});
  await page.locator('a[href="../../fields/#field-0x801"]').last().click();
  await page.waitForURL('**/pcm26/fields/#field-0x801');
  assert.equal(await page.locator('#field-0x801').count(),1,'record-to-field link should resolve to a real anchor');
  await page.locator('#field-0x801 a[href="../records/phase-25-26-coach-schema/"]').click();
  await page.waitForURL('**/pcm26/records/phase-25-26-coach-schema/');
  await page.locator('a[href="../../"]').first().click();
  await page.waitForURL('**/pcm26/');
  assert.equal(errors.length,0,'uncaught browser errors: '+errors.join('; '));
  console.log('Research navigation audit passed: archive links all '+records.length+' records; homepage → search → record → function/field → source record → archive.');
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exit(1)});

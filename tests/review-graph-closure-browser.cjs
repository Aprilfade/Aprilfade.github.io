'use strict';
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const base=new URL('/',process.env.SITE_BASE_URL||'http://127.0.0.1:8765/');

(async()=>{
 const browser=await chromium.launch({headless:true});
 const page=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce'}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 try{
  const r=await page.goto(new URL('pcm26/review/',base).toString(),{waitUntil:'networkidle'});
  assert.equal(r&&r.ok(),true);
  const items=page.locator('.item:visible'),edges=page.locator('.item[data-type="graph_relationship"]');
  const type=page.locator('#type'),status=page.locator('#status'),search=page.locator('#search');
  await edges.first().waitFor();
  assert.equal(await edges.count(),10);
  assert.equal(await page.locator('#relationships').textContent(),'10');
  assert.ok(await page.locator('.item[data-record="gui-script-data-binding"]').count()>=1);
  await type.selectOption('graph_relationship');
  assert.equal(await items.count(),10);
  await status.selectOption('unresolved');
  assert.equal(await items.count(),4,'graph-only unresolved filter should show four partial edges');
  await type.selectOption('all');
  assert.equal(await items.count(),14,'all-type unresolved filter should include 9 existing partial/1 bounded-negative plus 4 partial graph edges');
  assert.ok(await page.locator('.item[data-type="graph_relationship"][data-status="partial"] a[href="../graph/#relation-rel-getthis-component"]').count());
  await status.selectOption('all');
  await search.fill('rel-getthis-component');
  assert.equal(await items.count(),1);

  await search.fill('  pHaSe 26  ');
  assert.equal(await items.count(),4,'Phase 26 should find the record and three edges tagged with a second phase');
  assert.equal(await items.locator('.meta').filter({hasText:'Phase 25 / Phase 26'}).count(),4);
  await type.selectOption('graph_relationship');
  assert.equal(await items.count(),3);
  await status.selectOption('unresolved');
  assert.equal(await items.count(),0);
  assert.match(await page.locator('#items .empty').innerText(),/没有符合条件/);
  assert.match(await page.locator('#meta').innerText(),/显示 0 \/ 41/);
  await search.fill('Phase 135');
  assert.equal(await items.count(),1);
  assert.equal(await items.locator('h2 a').getAttribute('href'),'../graph/#relation-rel-join-db');
  await search.fill('');
  await type.selectOption('all');
  await status.selectOption('all');
  assert.equal(await items.count(),41);

  for(const width of [320,360]){
   await page.setViewportSize({width,height:800});
   const layout=await page.evaluate(()=>({
    pageWidth:document.documentElement.scrollWidth,
    overflowing:[...document.querySelectorAll('.toolbar,.item,.box,.item h2')].filter(el=>el.scrollWidth>el.clientWidth+1).map(el=>el.className||el.tagName)
   }));
   assert.equal(layout.pageWidth,width,'review page should fit the viewport');
   assert.deepEqual(layout.overflowing,[],'review controls and identifiers should fit at '+width+'px');
  }
  await page.route('**/data/evidence-review.json',route=>route.fulfill({status:503}));
  await page.reload({waitUntil:'networkidle'});
  assert.match(await page.locator('#meta').innerText(),/HTTP 503/);
  await search.fill('Phase 26');
  await type.selectOption('function');
  assert.match(await page.locator('#meta').innerText(),/HTTP 503/,'filters must not hide a failed review request');
  assert.match(await page.locator('#items').innerText(),/无法读取/);
  assert.equal(errors.length,0,'uncaught browser errors: '+errors.join('; '));
  console.log('Graph relationship evidence review browser smoke passed: 10 edges, unresolved priority, links, Phase filters, empty/error states and narrow layouts.');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});

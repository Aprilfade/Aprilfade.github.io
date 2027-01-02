'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const base=new URL('/',process.env.SITE_BASE_URL||'http://127.0.0.1:8765/').toString();
(async()=>{const browser=await chromium.launch({headless:true}),page=await browser.newPage({viewport:{width:1440,height:900}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
try{
await page.route('https://api.github.com/repos/Aprilfade/Aprilfade.github.io/commits/*',route=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({sha:'a'.repeat(40),parents:[{sha:'b'.repeat(40)}],files:[{filename:'pcm26/data/research-index.json',status:'modified',additions:1,deletions:1},{filename:'pcm26/data/evidence-review.json',status:'modified',additions:1,deletions:1},{filename:'pcm26/records/demo/index.html',status:'modified',additions:2,deletions:1}]})}));
await page.route('https://raw.githubusercontent.com/Aprilfade/Aprilfade.github.io/**',route=>{const url=route.request().url(),before=url.includes('/'+'b'.repeat(40)+'/'),path=url.split('/').pop();let body={records:[{id:'sample',status:before?'partial':'verified',boundary:'scope'}]};if(path==='evidence-review.json')body={items:[{id:'record:sample',status:before?'partial':'verified'}]};return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(body)})});
const response=await page.goto(new URL('pcm26/history/',base).toString(),{waitUntil:'networkidle'});assert.equal(response&&response.ok(),true);await page.locator('.revision [data-compare-sha]').first().waitFor();assert.ok(await page.locator('[data-compare-sha]').count()>0);
const button=page.locator('[data-compare-sha]').first();await button.click();const panel=page.locator('.diff-panel').first();await panel.waitFor({state:'visible'});await page.waitForFunction(()=>document.querySelector('.diff-panel:not([hidden])')?.innerText.includes('records[0].status'));
const content=await panel.innerText();assert.ok(content.includes('records[0].status'),'must show field-level array/object path');assert.ok(content.includes('同一提交中有更新'),'must show associated derived index touched in same commit');assert.ok(content.includes('evidence-review.json'));assert.ok(content.includes('− "partial"'));assert.ok(content.includes('+ "verified"'));
await button.click();assert.equal(await panel.isHidden(),true,'comparison panel should collapse on repeat click');

// One commit can change several record pages. Each occurrence owns its own panel.
const sha=await button.getAttribute('data-compare-sha');
const sameCommit=page.locator('[data-compare-sha="'+sha+'"]');
assert.ok(await sameCommit.count()>1,'history fixture should include a shared commit');
const other=page.locator('.record').filter({has:sameCommit}).nth(1);
await other.locator('summary').click();
const otherButton=other.locator(sameCommit),otherPanel=other.locator('.revision').filter({has:sameCommit}).locator('.diff-panel');
await otherButton.press('Enter');
assert.equal(await otherPanel.isVisible(),true,'Enter should expand the comparison in the selected record');
assert.equal(await otherButton.getAttribute('aria-controls'),await otherPanel.getAttribute('id'));
assert.equal(await otherButton.getAttribute('aria-expanded'),'true');
assert.equal(await panel.isHidden(),true,'another record with the same SHA must stay collapsed');
await otherPanel.getByText('records[0].status',{exact:true}).waitFor();
assert.equal(await otherButton.evaluate(el=>el===document.activeElement),true,'keyboard focus should stay on the compare button');
await button.click();
await panel.getByText('records[0].status',{exact:true}).waitFor();
await otherButton.press('Space');
assert.equal(await otherPanel.isHidden(),true,'Space should collapse just this comparison');
assert.equal(await otherButton.getAttribute('aria-expanded'),'false');
assert.equal(await panel.isVisible(),true,'collapsing a shared SHA should leave the other comparison open');
const ids=await page.locator('.diff-panel').evaluateAll(nodes=>nodes.map(n=>n.id));
assert.ok(ids.every(Boolean),'all panels should have an ID');
assert.equal(new Set(ids).size,ids.length,'comparison panels must not duplicate DOM IDs');

// Hold one response to exercise repeated activation and retry without timing sleeps.
let release;
const pending=new Promise(resolve=>{release=resolve});
await page.route('https://api.github.com/**',async route=>{
 await pending;
 await route.fulfill({status:503});
},{times:1});
await otherButton.press('Enter');
await page.keyboard.press('Enter');
assert.equal(await otherPanel.isVisible(),true,'repeated Enter must not toggle a pending comparison');
release();
await otherPanel.locator('.diff-error').waitFor();
assert.equal(await otherButton.isEnabled(),true,'a failed comparison must allow retry');
await otherButton.press('Space');
await otherButton.press('Enter');
await otherPanel.getByText('records[0].status',{exact:true}).waitFor();
assert.equal(await panel.isVisible(),true,'retry must leave the first comparison open');

await page.route('**/data/research-history.json',route=>route.fulfill({status:503}));
await page.reload({waitUntil:'networkidle'});
assert.match(await page.locator('#historyMeta').innerText(),/HTTP 503/);
await page.locator('#historySearch').fill('phase');
await page.locator('#historySort').selectOption('title');
assert.match(await page.locator('#historyMeta').innerText(),/HTTP 503/,'sorting must not hide a failed history request');
assert.match(await page.locator('#historyRecords').innerText(),/请稍后重试/);
assert.equal(errors.length,0,'uncaught errors: '+errors.join('; '));
console.log('Revision diff browser smoke passed: field changes, index sync, independent panels for a shared SHA, keyboard focus, retry and error state.');
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exit(1)});

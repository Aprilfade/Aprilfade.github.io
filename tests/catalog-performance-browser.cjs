'use strict';
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const base=new URL('/',process.env.SITE_BASE_URL||'http://127.0.0.1:8765/').toString();
const indexFiles=['research-index.json','function-index.json','database-field-index.json','research-tasks.json'];
const budget=100*1024;
(async()=>{
 const sizes=Object.fromEntries(indexFiles.map(name=>[name,fs.statSync(path.join('pcm26/data',name)).size]));
 const total=Object.values(sizes).reduce((sum,size)=>sum+size,0);
 assert.ok(total<=budget,'combined search catalog must remain below 100 KiB raw: '+total);
 const browser=await chromium.launch({headless:true});
 try{
  const page=await browser.newPage({viewport:{width:1440,height:900}}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  const searchResponses=[];
  page.on('response',async response=>{
   if(new URL(response.url()).pathname.includes('/pcm26/data/')){
    const body=await response.body().catch(()=>Buffer.alloc(0));
    searchResponses.push({url:response.url(),status:response.status(),bytes:body.length});
   }
  });
  const start=Date.now();
  await page.goto(new URL('pcm26/search/',base).toString(),{waitUntil:'networkidle'});
  await page.waitForFunction(()=>document.querySelector('#count')?.textContent.startsWith('显示'));
  const elapsed=Date.now()-start;
  const resources=await page.evaluate(()=>performance.getEntriesByType('resource').filter(entry=>entry.name.includes('/pcm26/data/')).map(entry=>({name:new URL(entry.name).pathname,duration:Math.round(entry.duration)})));
  assert.equal(searchResponses.length,4,'search should fetch exactly four catalog JSON files');
  assert.ok(searchResponses.every(x=>x.status===200),'all search catalog requests should succeed');
  assert.deepEqual(searchResponses.map(x=>x.bytes).sort((a,b)=>a-b),Object.values(sizes).sort((a,b)=>a-b),'browser payload sizes should match repository files');
  assert.ok(resources.length===4&&resources.every(x=>x.duration<5000),'all catalog resources should finish within 5 seconds on the CI local server');
  assert.ok(elapsed<10000,'search page should become usable within 10 seconds on the CI local server');
  const searchRegistrations=await page.evaluate(()=>navigator.serviceWorker?.getRegistrations().then(items=>items.length)||0);
  assert.equal(searchRegistrations,0,'no service worker is installed; offline caching remains intentionally deferred');
  const workbenchResponses=[];
  page.on('response',async response=>{
   if(new URL(response.url()).pathname.endsWith('/pcm26/data/research-tasks.json')){
    const body=await response.body().catch(()=>Buffer.alloc(0));
    workbenchResponses.push({status:response.status(),bytes:body.length});
   }
  });
  const workbenchStart=Date.now();
  await page.goto(new URL('pcm26/workbench/',base).toString(),{waitUntil:'networkidle'});
  await page.waitForFunction(()=>document.querySelector('#total')?.textContent!=='—');
  const workbenchElapsed=Date.now()-workbenchStart;
  assert.equal(workbenchResponses.length,1,'workbench should fetch its task index once');
  assert.equal(workbenchResponses[0].status,200,'workbench task index should load');
  assert.equal(workbenchResponses[0].bytes,sizes['research-tasks.json'],'workbench task payload should match tracked file');
  assert.ok(workbenchElapsed<10000,'workbench should become usable within 10 seconds on the CI local server');
  assert.equal(errors.length,0,'uncaught browser errors: '+errors.join('; '));
  console.log('Catalog performance budget passed. Raw index sizes: '+JSON.stringify(sizes)+'. Combined search payload: '+total+' bytes / '+budget+' bytes. Search usable: '+elapsed+' ms; resource timings: '+JSON.stringify(resources)+'. Workbench usable: '+workbenchElapsed+' ms. Offline service-worker caching remains deferred.');
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exit(1)});

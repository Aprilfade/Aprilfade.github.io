'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=process.cwd();
const indexes=[
 'pcm26/data/evidence-review.json',
 'pcm26/data/research-history.json',
 'pcm26/data/research-tasks.json',
 'pcm26/data/research-index.json',
 'pcm26/data/database-field-index.json',
 'pcm26/data/research-graph.json',
 'pcm26/data/function-index.json',
 'pcm26/data/function-field-links.json'
];
const sizes=indexes.map(file=>({file,bytes:fs.statSync(path.join(root,file)).size}));
const total=sizes.reduce((sum,item)=>sum+item.bytes,0);
assert.ok(total<=100000,'authoritative index payload exceeds 100 KB budget: '+total);
assert.ok(Math.max(...sizes.map(item=>item.bytes))<=25000,'a single index exceeds 25 KB budget');
for(const item of sizes)JSON.parse(fs.readFileSync(path.join(root,item.file),'utf8'));
const tree=fs.readdirSync(root,{recursive:true}).map(String);
const offlineAssets=tree.filter(file=>['service-worker.js','serviceworker.js','sw.js','manifest.json'].includes(path.basename(file).toLowerCase()));
assert.deepEqual(offlineAssets,[],'offline assets require an explicit freshness/cache policy');
console.log('PCM26 index budget passed: '+total+' bytes across '+sizes.length+' valid JSON indexes; largest '+Math.max(...sizes.map(item=>item.bytes))+' bytes; no unplanned offline assets.');

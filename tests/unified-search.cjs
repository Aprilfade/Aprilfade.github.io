'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=process.cwd();
const read=name=>JSON.parse(fs.readFileSync(path.join(root,'pcm26/data',name),'utf8'));
const page=fs.readFileSync(path.join(root,'pcm26/search/index.html'),'utf8');
const archive=fs.readFileSync(path.join(root,'pcm26/index.html'),'utf8');
const workbench=fs.readFileSync(path.join(root,'pcm26/workbench/index.html'),'utf8');
const sources=[
  {type:'record',items:read('research-index.json').records,required:['id','title','summary','status'],href:'../records/'},
  {type:'function',items:read('function-index.json').functions,required:['id','summary','status'],href:'../functions/#fn-'},
  {type:'field',items:read('database-field-index.json').fields,required:['id','table','column','label','status'],href:'../fields/#field-'},
  {type:'task',items:read('research-tasks.json').tasks,required:['id','title','description','recordId','status'],href:'../workbench/#'}
];
let total=0;
for(const source of sources){
  assert.ok(Array.isArray(source.items),source.type+' index must be an array');
  const ids=new Set();
  for(const item of source.items){
    for(const key of source.required)assert.ok(item[key]!==undefined&&item[key]!==null,source.type+' missing '+key);
    assert.ok(!ids.has(item.id),source.type+' duplicate ID '+item.id);ids.add(item.id);
    total++;
  }
  assert.ok(page.includes(source.href),'search page must link '+source.type+' results');
}
assert.match(page,/Promise\.all\(/,'catalogues should load concurrently');
assert.match(page,/escapeHtml|const esc=/,'rendered content must be HTML escaped');
assert.match(page,/\.every\(token=>x\.text\.includes\(token\)\)/,'multi-token query must use AND matching');
assert.match(page,/URLSearchParams\(location\.search\)/,'query parameter should initialize search');
assert.ok(archive.includes('href="search/"'),'archive entry point must link to unified search');
assert.ok(workbench.includes('href="../search/"'),'workbench must link to unified search');
console.log('Unified search catalogue checks passed: '+sources.length+' catalogues, '+total+' indexed items, unique IDs and navigation targets.');

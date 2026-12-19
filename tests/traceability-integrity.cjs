'use strict';
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const read=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
const records=read('pcm26/data/research-index.json').records;
const functions=read('pcm26/data/function-index.json').functions;
const fields=read('pcm26/data/database-field-index.json').fields;
const graph=read('pcm26/data/research-graph.json').relationships;
const tasks=read('pcm26/data/research-tasks.json').tasks;
const page=fs.readFileSync(path.join(root,'pcm26/traceability/index.html'),'utf8');
const ids=new Set(records.map(x=>x.id));
const fail=[];
const unique=(arr,label)=>{const seen=new Set();for(const x of arr){if(seen.has(x))fail.push(label+' duplicate: '+x);seen.add(x)}};
unique(records.map(x=>x.id),'research record');
for(const [label,items,key] of [['function',functions,'record'],['field',fields,'record'],['graph relationship',graph,'record'],['task',tasks,'recordId']]){
 for(const item of items)if(!ids.has(item[key]))fail.push(label+' '+item.id+' has unresolved source record '+item[key]);
}
for(const [label,needle] of [['research index','research-index.json'],['function index','function-index.json'],['field index','database-field-index.json'],['evidence graph','research-graph.json'],['task index','research-tasks.json']]){
 if(!page.includes(needle))fail.push('Traceability page does not load '+label);
}
if(!page.includes('id="source-\'+esc(r.id)'))fail.push('Traceability page must generate a stable source anchor from each record ID');
if(!page.includes('x.record===r.id')||!page.includes('x.recordId===r.id'))fail.push('Traceability associations must match exact record IDs');
if(!page.includes('来源记录 ID：')||!page.includes('不代表关系不存在'))fail.push('Traceability page must expose source IDs and absence boundary');
if(fail.length){console.error(fail.join('\n'));process.exit(1)}
console.log('Evidence traceability integrity passed: '+records.length+' source records, '+functions.length+' functions, '+fields.length+' fields, '+graph.length+' graph edges, '+tasks.length+' tasks.');

'use strict';
// Explicit, allow-listed projection sync. Default is preview; writes require --apply --confirm.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const dataDir = process.env.PCM26_DATA_DIR || path.join(process.cwd(),'pcm26','data');
const read = name => JSON.parse(fs.readFileSync(path.join(dataDir,name),'utf8'));
const records = new Map(read('research-index.json').records.map(x=>[x.id,x]));
const functions = new Map(read('function-index.json').functions.map(x=>[x.id,x]));
const fields = new Map(read('database-field-index.json').fields.map(x=>[x.id,x]));
const reviewFile = path.join(dataDir,'evidence-review.json');
const taskFile = path.join(dataDir,'research-tasks.json');
const review = JSON.parse(fs.readFileSync(reviewFile,'utf8'));
const tasks = JSON.parse(fs.readFileSync(taskFile,'utf8'));
const changes = [];
const set = (file,item,key,value) => {
  if (JSON.stringify(item[key] ?? null) !== JSON.stringify(value ?? null)) {
    changes.push({file,id:item.id,field:key,from:item[key] ?? null,to:value ?? null});
    item[key] = value;
  }
};
for (const item of review.items) {
  let source, values;
  if (item.type === 'research_record') {
    source = records.get(item.record || item.id.replace('record:',''));
    if (source) values = {label:source.title,status:source.status,summary:source.summary,evidence:source.evidence,boundary:source.boundary,phase:source.phase};
  } else if (item.type === 'function') {
    source = functions.get(item.label);
    if (source) values = {status:source.status,summary:source.summary,evidence:source.evidence,boundary:source.boundary,record:source.record,phase:source.phase};
  } else if (item.type === 'database_field') {
    source = fields.get(item.id.replace('field:',''));
    if (source) values = {label:source.id+' · '+source.table+'.'+source.column,summary:source.label,status:source.status,evidence:source.evidence,boundary:source.boundary,record:source.record};
  }
  if (!source) throw new Error('Missing or unsupported review source: '+item.id);
  for (const [key,value] of Object.entries(values)) set('evidence-review.json',item,key,value);
}
for (const task of tasks.tasks) {
  const source = records.get(task.recordId);
  if (!source) throw new Error('Missing task source: '+task.id);
  for (const [key,value] of Object.entries({sourceStatus:source.status,description:source.boundary,phase:source.phase})) set('research-tasks.json',task,key,value);
}
console.log(JSON.stringify({mode:process.argv.includes('--apply')?'apply-preview':'preview',changes},null,2));
if (!process.argv.includes('--apply')) process.exit(0);
if (!process.argv.includes('--confirm')) {
  console.error('Refusing to write: pass both --apply and --confirm after reviewing the diff.');
  process.exit(2);
}
if (!changes.length) { console.log('No projection changes required.'); process.exit(0); }
const targets = [
  {file:reviewFile,content:JSON.stringify(review,null,2)+'\n'},
  {file:taskFile,content:JSON.stringify(tasks,null,2)+'\n'}
];
const backups = targets.map(t=>fs.readFileSync(t.file));
const staged = [];
try {
  for (const target of targets) {
    const temp = path.join(dataDir,'.'+path.basename(target.file)+'.'+process.pid+'.tmp');
    fs.writeFileSync(temp,target.content,{flag:'wx'});
    staged.push({target,temp});
  }
  for (const item of staged) fs.renameSync(item.temp,item.target.file);
  console.log('Updated only allow-listed projection fields in evidence-review.json and research-tasks.json.');
} catch (error) {
  for (let i=0;i<targets.length;i++) fs.writeFileSync(targets[i].file,backups[i]);
  for (const item of staged) if (fs.existsSync(item.temp)) fs.unlinkSync(item.temp);
  throw error;
}

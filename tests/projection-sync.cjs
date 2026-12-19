'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const {spawnSync}=require('node:child_process');
const root=process.cwd(),temp=fs.mkdtempSync(path.join(os.tmpdir(),'pcm26-sync-'));
try {
  const dir=path.join(temp,'data');fs.mkdirSync(dir);
  for(const name of ['research-index.json','function-index.json','database-field-index.json','evidence-review.json','research-tasks.json'])
    fs.copyFileSync(path.join(root,'pcm26/data',name),path.join(dir,name));
  const file=name=>path.join(dir,name);
  const read=name=>JSON.parse(fs.readFileSync(file(name),'utf8'));
  const write=(name,data)=>fs.writeFileSync(file(name),JSON.stringify(data,null,2)+'\n');
  const env={...process.env,PCM26_DATA_DIR:dir};
  const run=(...args)=>spawnSync(process.execPath,[path.join(root,'scripts/sync-research-projections.cjs'),...args],{cwd:root,env,encoding:'utf8'});
  let tasks=read('research-tasks.json');tasks.tasks[0].description='stale boundary';tasks.tasks[0].status='in_progress';tasks.tasks[0].owner='researcher';tasks.tasks[0].dueDate='2027-01-15';write('research-tasks.json',tasks);
  let review=read('evidence-review.json');review.items[0].summary='stale summary';write('evidence-review.json',review);
  const beforeTasks=fs.readFileSync(file('research-tasks.json'),'utf8'),beforeReview=fs.readFileSync(file('evidence-review.json'),'utf8');
  let result=run();assert.equal(result.status,0,result.stderr);assert.match(result.stdout,/stale boundary/);
  assert.equal(fs.readFileSync(file('research-tasks.json'),'utf8'),beforeTasks);
  assert.equal(fs.readFileSync(file('evidence-review.json'),'utf8'),beforeReview);
  result=run('--apply');assert.equal(result.status,2);assert.equal(fs.readFileSync(file('research-tasks.json'),'utf8'),beforeTasks);
  result=run('--apply','--confirm');assert.equal(result.status,0,result.stderr);
  tasks=read('research-tasks.json');assert.notEqual(tasks.tasks[0].description,'stale boundary');
  assert.equal(tasks.tasks[0].status,'in_progress');assert.equal(tasks.tasks[0].owner,'researcher');assert.equal(tasks.tasks[0].dueDate,'2027-01-15');
  review=read('evidence-review.json');assert.notEqual(review.items[0].summary,'stale summary');
  result=run();assert.equal(result.status,0,result.stderr);assert.match(result.stdout,/"changes": \[\]/);
  console.log('Projection sync tests passed: preview-only, confirmation gate, allow-listed updates and workspace-field preservation.');
} finally {fs.rmSync(temp,{recursive:true,force:true});}

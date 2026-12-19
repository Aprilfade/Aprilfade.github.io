'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const tasks=JSON.parse(fs.readFileSync('pcm26/data/research-tasks.json','utf8')).tasks;
const expected={
 'research-phase-25-26-coach-schema':['0x805','0x806','FireStaff','不能仅凭 selector'],
 'research-phase-53-vm-loader':['vOpenChunk','0x47EA98','不从常量存在'],
 'research-phase-110-method-table-scan':['LEA','+0xC','有界阴性'],
 'research-phase-130-vm-stack-count':['0x6F7EFB','r9','0x6F7EBF','Partial'],
 'research-staff-hire-fire-flow':['ManageContractEnding','三处','玩家主动解约','FinancialOperationWithDate'],
 'research-gui-script-data-binding':['AddInterface','GetDataFromInterface','生命周期','原生 GUI']
};
assert.equal(tasks.length,6,'expected six open research validation tasks');
for(const [id,phrases] of Object.entries(expected)){
 const task=tasks.find(item=>item.id===id);
 assert.ok(task,'missing task '+id);
 assert.equal(task.status,'open','task status must remain open: '+id);
 assert.ok(task.nextStep&&!task.nextStep.startsWith('由研究者根据原始报告'),'task must have a concrete next verification action: '+id);
 for(const phrase of phrases)assert.ok(task.nextStep.includes(phrase),'missing evidence-bound phrase '+phrase+' in '+id);
}
console.log('Actionable research task review passed: all six tasks remain open, retain explicit evidence boundaries, and have concrete verification steps.');

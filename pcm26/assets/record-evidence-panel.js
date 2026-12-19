'use strict';
(()=>{
 const root=document.querySelector('[data-record-evidence-panel]');
 if(!root)return;
 const recordId=root.dataset.recordId||location.pathname.split('/').filter(Boolean).pop();
 const esc=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
 const statusLabels={verified:'直接证据 · VERIFIED',partial:'部分闭环 · PARTIAL', 'bounded-negative':'有界阴性 · BOUNDED NEGATIVE',handoff:'研究交接 · HANDOFF'};
 const taskLabels={open:'待处理',in_progress:'进行中',blocked:'受阻',done:'已完成'};
 const genericNext='由研究者根据原始报告、反汇编或运行时证据补充下一步验证方案；当前不自动推断未记录的技术步骤。';
 async function load(){
  const [recordResponse,taskResponse]=await Promise.all([
   fetch('../../data/research-index.json'),
   fetch('../../data/research-tasks.json')
  ]);
  if(!recordResponse.ok||!taskResponse.ok)throw new Error('研究索引或任务索引不可用');
  const [recordIndex,taskIndex]=await Promise.all([recordResponse.json(),taskResponse.json()]);
  const record=(recordIndex.records||[]).find(item=>item.id===recordId);
  if(!record)throw new Error('研究记录 ID 未在权威索引中找到：'+recordId);
  const task=(taskIndex.tasks||[]).find(item=>item.recordId===recordId);
  const refs=task?.references||[];
  const refHtml=refs.length?'<ul class="evidence-ref-list">'+refs.map(ref=>{
   const href=ref.type==='function'?'../../functions/#fn-'+encodeURIComponent(ref.id):ref.type==='field'?'../../fields/#field-'+encodeURIComponent(ref.id):ref.type==='record'?'../'+encodeURIComponent(ref.id)+'/':'';
   return '<li>'+(href?'<a href="'+esc(href)+'">'+esc(ref.label||ref.id)+'</a>':esc(ref.label||ref.id))+'</li>';
  }).join('')+'</ul>':'<p class="muted">当前没有登记可直接跳转的函数或字段引用。</p>';
  const next=task?.nextStep||'当前没有为该记录建立独立验证任务。请先依据上方证据边界确定是否需要新增任务。';
  const isGeneric=next===genericNext;
  root.innerHTML='<div class="evidence-panel-grid">'+
   '<article class="evidence-panel-card"><h3>证据状态</h3><p><span class="badge '+esc(record.status)+'">'+esc(statusLabels[record.status]||record.status)+'</span></p><p>'+esc(record.evidence||'索引中尚未登记证据摘要。')+'</p></article>'+
   '<article class="evidence-panel-card evidence-boundary"><h3>结论边界</h3><p>'+esc(record.boundary||'索引中尚未登记明确边界。')+'</p><p class="muted">状态定义：Verified 只覆盖已观察证据；Partial 表示尚有未闭环问题；Bounded negative 只描述限定搜索范围；Handoff 不计作技术成果。</p></article>'+
   '<article class="evidence-panel-card"><h3>下一步验证</h3>'+
    (task?'<p><strong>'+esc(task.title)+'</strong></p><p class="muted">任务状态：'+esc(taskLabels[task.status]||task.status||'未设置')+' · 证据状态与任务状态相互独立。</p><p>'+(isGeneric?'<span class="muted">尚未登记具体技术操作：</span>':'')+esc(next)+'</p><p><a href="../../workbench/#'+encodeURIComponent(task.id)+'">打开工作台任务 ↗</a></p>':'<p>'+esc(next)+'</p><p><a href="../../workbench/">打开研究任务工作台 ↗</a></p>')+
   '</article></div>'+
   '<details class="evidence-ref-details"><summary>任务关联引用（'+refs.length+'）</summary>'+refHtml+'</details>';
 }
 load().catch(error=>{root.innerHTML='<p class="callout" role="alert">证据面板加载失败：'+esc(error.message)+'。原始研究记录正文仍可阅读。</p>'});
})();
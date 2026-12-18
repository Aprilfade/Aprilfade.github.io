(function(){
 const desktop=matchMedia('(min-width: 641px)');
 let scheduled=false;
 const loadFont=()=>{
  scheduled=false;
  if(!desktop.matches||document.hidden||document.getElementById('optionalSerifFont'))return;
  const link=document.createElement('link');
  link.id='optionalSerifFont';
  link.rel='stylesheet';
  link.media='(min-width: 641px)';
  link.href='https://fonts.loli.net/css2?family=Noto+Serif+SC:wght@400;500;600;700&display=swap';
  document.head.appendChild(link);
 };
 const scheduleFont=()=>{
  if(!desktop.matches||scheduled||document.getElementById('optionalSerifFont'))return;
  scheduled=true;
  if('requestIdleCallback' in window)requestIdleCallback(loadFont,{timeout:3000});
  else setTimeout(loadFont,1200);
 };
 if(document.readyState==='complete')scheduleFont();
 else window.addEventListener('load',scheduleFont,{once:true});
 if(desktop.addEventListener)desktop.addEventListener('change',scheduleFont);
 else if(desktop.addListener)desktop.addListener(scheduleFont);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)scheduleFont()});
})();
;
/* =========================================================================
   配置区 —— 只需要改这一段
   ========================================================================= */
const CONFIG = {

  name: "伴星不摸鱼",
  en:   "PAIMON & LUMINE",

  bio:  "B站主播 · 经常摸鱼 · 牛群 902146376",

  tags: ["B站主播", "直播摸鱼", "牛群 902146376"],

  socials: [
    { icon: "📺", name: "B站空间", url: "https://space.bilibili.com/277755428" },
    { icon: "🔴", name: "直播间",   url: "https://live.bilibili.com/1868172701?broadcast_type=0&is_room_feed=1&spm_id_from=333.1387.to_liveroom.0.click&live_from=86002" },
    { icon: "🐙", name: "GitHub",   url: "https://github.com/Aprilfade" }
  ],

  /* 派蒙点击时说的话（彩蛋，可改） */
  paimonLines: [
    "应急食品参见！",
    "派蒙才不是应急食品！",
    "旅行者，今天也在摸鱼吗？",
    "牛群在等你哦～",
    "派蒙觉得这个网站很不错！"
  ],

  groups: [
    {
      title: "我的",
      items: [
        { icon: "📺", name: "B站空间", desc: "UID 277755428", url: "https://space.bilibili.com/277755428" },
        { icon: "🔴", name: "直播间",  desc: "1868172701",      url: "https://live.bilibili.com/1868172701?broadcast_type=0&is_room_feed=1&spm_id_from=333.1387.to_liveroom.0.click&live_from=86002" },
        { icon: "🐙", name: "GitHub", desc: "代码与项目",      url: "https://github.com/Aprilfade" },
        { icon: "💬", name: "牛群",    desc: "QQ 902146376",   url: "https://qm.qq.com/q/OmrpWdLpey" }
      ]
    },
    {
      title: "常用",
      items: [
        { icon: "🎬", name: "B站直播",  desc: "首页与推荐",  url: "https://live.bilibili.com/" },
        { icon: "📺", name: "B站首页",  desc: "视频与动态",  url: "https://www.bilibili.com/" },
        { icon: "🤖", name: "DeepSeek", desc: "对话与工具",  url: "https://www.deepseek.com/harness/?utm_source=Ai138.com/" }
      ]
    },
    {
      title: "工具",
      items: [
        { icon: "🎞️", name: "biliLive-tools", desc: "录播与切片",     url: "https://github.com/renmu123/biliLive-tools" },
        { icon: "🔧", name: "OBS Studio",     desc: "推流软件",       url: "https://obsproject.com/" },
        { icon: "🖥️", name: "Sunshine",       desc: "游戏串流服务端", url: "https://github.com/LizardByte/Sunshine" },
        { icon: "🌐", name: "GitHub Pages",   desc: "本页托管",       url: "https://docs.github.com/pages" }
      ]
    }
  ],

  footerLeft: "© " + new Date().getFullYear() + " 伴星不摸鱼 · 派蒙与荧"
};
window.PAIMON_LINES = CONFIG.paimonLines;

/* =========================================================================
   渲染逻辑
   ========================================================================= */
(function () {
  const $ = (id) => document.getElementById(id);
  const GEM = '<svg viewBox="0 0 28 40" aria-hidden="true"><use href="#ic-gem"/></svg>';

  $("name").textContent = CONFIG.name;
  $("en").textContent = CONFIG.en || "";
  $("bio").textContent = CONFIG.bio || "";

  const tagsEl = $("tags");
  (CONFIG.tags || []).forEach(t => {
    const s = document.createElement("span");
    s.className = "tag";
    s.textContent = t;
    tagsEl.appendChild(s);
  });

  const socialsEl = $("socials");
  (CONFIG.socials || []).forEach(s => {
    if (!isSafeExternalUrl(s.url)) return;
    const a = document.createElement("a");
    a.className = "social";
    a.href = s.url;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    a.innerHTML = `<span aria-hidden="true">${escapeHtml(s.icon || "")}</span><span>${escapeHtml(s.name || "")}</span>`;
    socialsEl.appendChild(a);
  });

  const groupsEl = $("groups");
  (CONFIG.groups || []).forEach(g => {
    const section = document.createElement("section");
    section.className = "group";

    const h = document.createElement("h2");
    h.className = "group-title";
    h.innerHTML = GEM + `<span>${escapeHtml(g.title)}</span>`;
    section.appendChild(h);

    const grid = document.createElement("div");
    grid.className = "links";

    (g.items || []).forEach(it => {
      if (!isSafeExternalUrl(it.url)) return;
      const a = document.createElement("a");
      a.className = "link";
      a.href = it.url;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      a.innerHTML = `
        <div class="link-icon" aria-hidden="true">${escapeHtml(it.icon || "🔗")}</div>
        <div class="link-body">
          <div class="link-name">${escapeHtml(it.name)}</div>
          <div class="link-desc">${escapeHtml(it.desc || "")}</div>
        </div>
        <div class="link-arrow" aria-hidden="true">✦</div>`;
      grid.appendChild(a);
    });

    section.appendChild(grid);
    groupsEl.appendChild(section);
  });

  $("footerLeft").textContent = CONFIG.footerLeft || "";

  /* 派蒙交互统一由增强脚本处理 */

  /* 回到顶部 */
  const topBtn = $("top");
  let topFrame = 0;
  const syncTop = () => {
    if (topFrame) return;
    topFrame = requestAnimationFrame(() => {
      topFrame = 0;
      topBtn.classList.toggle("show", window.scrollY > 420);
    });
  };
  window.addEventListener("scroll", syncTop, { passive: true });
  window.addEventListener("pageshow", syncTop);
  syncTop();
  topBtn.addEventListener("click", () => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: 0, behavior: reduce ? "instant" : "smooth" });
  });

  function isSafeExternalUrl(value) {
    try {
      const url = new URL(value);
      return url.protocol === "https:" && !url.username && !url.password;
    } catch (e) { return false; }
  }

  function escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, c => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[c]));
  }
})();
;
(function(){
  const button=document.getElementById('visualModeToggle');
  if(!button)return;
  const storageKey='teyvat-visual-mode';
  const label=button.querySelector('span');
  const apply=enabled=>{
    document.body.dataset.visualMode=enabled?'ultra':'standard';
    button.setAttribute('aria-pressed',String(enabled));

    label.textContent=enabled?'极致视觉：开启':'极致视觉：关闭';
    try{localStorage.setItem(storageKey,enabled?'ultra':'standard')}catch(error){}
    document.dispatchEvent(new CustomEvent('teyvat:visual-mode-change',{detail:{enabled}}));
  };
  let enabled=false;
  try{enabled=localStorage.getItem(storageKey)==='ultra'}catch(error){}
  apply(enabled);
  button.addEventListener('click',()=>apply(button.getAttribute('aria-pressed')!=='true'));
})();
;
(function(){
  const field=document.getElementById('starfield');
  if(field){
    const motionPreference=window.matchMedia('(prefers-reduced-motion: reduce)');
    const renderStars=()=>{
      if(motionPreference.matches||document.hidden||!field.isConnected){
        field.replaceChildren();
        return;
      }
      const fragment=document.createDocumentFragment();
      const total=document.body.dataset.visualMode==='ultra'?88:24;
      for(let i=0;i<total;i++){
        const star=document.createElement('i');star.className='star';
        star.style.left=(Math.random()*100)+'%';
        star.style.top=(35+Math.random()*65)+'%';
        star.style.setProperty('--duration',(9+Math.random()*12)+'s');
        star.style.setProperty('--delay',(-Math.random()*18)+'s');
        star.style.setProperty('--drift',((Math.random()-.5)*90)+'px');
        fragment.appendChild(star);
      }
      field.replaceChildren(fragment);
    };
    let pending=null;
    const idleSupported=typeof window.requestIdleCallback==='function'&&typeof window.cancelIdleCallback==='function';
    const cancelStars=()=>{
      if(pending===null)return;
      if(idleSupported)window.cancelIdleCallback(pending);
      else clearTimeout(pending);
      pending=null;
    };
    const scheduleStars=()=>{
      cancelStars();
      if(motionPreference.matches||document.hidden){
        field.replaceChildren();
        return;
      }
      const total=document.body.dataset.visualMode==='ultra'?88:24;
      if(field.childElementCount===total)return;
      const run=()=>{pending=null;renderStars()};
      pending=idleSupported?window.requestIdleCallback(run,{timeout:1200}):setTimeout(run,120);
    };
    scheduleStars();
    document.addEventListener('teyvat:visual-mode-change',scheduleStars);
    document.addEventListener('visibilitychange',scheduleStars);
    if(typeof motionPreference.addEventListener==='function')motionPreference.addEventListener('change',scheduleStars);
    else if(typeof motionPreference.addListener==='function')motionPreference.addListener(scheduleStars);
  }
  document.querySelectorAll('.premium-section,.group').forEach(el=>el.classList.add('reveal'));
  const revealItems=[...document.querySelectorAll('.reveal')];
  if('IntersectionObserver' in window){
    const io=new IntersectionObserver(entries=>entries.forEach(e=>{
      if(e.isIntersecting){e.target.classList.add('visible');io.unobserve(e.target);}
    }),{threshold:.08});
    revealItems.forEach(el=>io.observe(el));
  }else{
    revealItems.forEach(el=>el.classList.add('visible'));
  }
  const buttons=[...document.querySelectorAll('.element-btn')];
  const elementNames={anemo:'风 · ANEMO',hydro:'水 · HYDRO',electro:'雷 · ELECTRO',pyro:'火 · PYRO',geo:'岩 · GEO',dendro:'草 · DENDRO',cryo:'冰 · CRYO'};
  const profileElement=document.getElementById('profileElement');
  let activeElement='anemo';
  try{activeElement=localStorage.getItem('teyvat-element')||'anemo'}catch(e){}
  if(!Object.prototype.hasOwnProperty.call(elementNames,activeElement))activeElement='anemo';
  const applyElement=()=>{
    document.body.dataset.element=activeElement;
    buttons.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.theme===activeElement)));
    if(profileElement)profileElement.textContent=elementNames[activeElement];
  };
  applyElement();
  buttons.forEach(btn=>btn.addEventListener('click',()=>{
    activeElement=btn.dataset.theme;
    applyElement();
    try{localStorage.setItem('teyvat-element',activeElement)}catch(e){}
  }));
  window.addEventListener('storage',event=>{
    if(event.key!=='teyvat-element'||!event.newValue)return;
    if(Object.prototype.hasOwnProperty.call(elementNames,event.newValue)){
      activeElement=event.newValue;
      applyElement();
    }
  });
})();
;
(function(){
  const paimon=document.getElementById('paimon');
  const bubble=document.getElementById('bubble');
  if(!paimon||!bubble)return;
  let lineIndex=0;
  const defaultLines=window.PAIMON_LINES||['旅行者，今天也要继续冒险哦！','派蒙才不是应急食品！','要不要去下一个传送锚点？'];
  const contextual={
   home:['旅行者，欢迎回到起点！今天也要元气满满哦。','荧就在那边！我们一起出发吧！'],
   profile:['这就是旅行者的档案！派蒙觉得六枚星星都很厉害。','要不要点亮一枚命之座，看看新的探索方向？'],
   groups:['这里有好多传送锚点！派蒙已经帮你标记好啦。','准备好去外面的世界看看了吗？'],
   archive:['这些都是正在进行的冒险委托！','PCM26 听起来很复杂，不过派蒙会努力看懂的！'],
   chronicle:['哇，已经留下这么多研究足迹了！','每一个 Phase 都留下了可供复查的研究记录呢。'],
   elements:['风、水、雷、火、岩、草、冰！这次派蒙记全啦！','旅行者现在和哪种元素最有共鸣呢？']
  };
  let currentSection='home';
  window.setPaimonSection=id=>{if(id===currentSection||!Object.prototype.hasOwnProperty.call(contextual,id))return;currentSection=id;lineIndex=0};
  document.addEventListener('teyvat:section',event=>{
    const id=event.detail&&event.detail.id;
    if(id&&Object.prototype.hasOwnProperty.call(contextual,id))window.setPaimonSection(id);
  });
  window.getPaimonReply=()=>{const lines=linesForSection();return lines.length?lines[lineIndex++%lines.length]:defaultLines[0]};
  const linesForSection=()=>contextual[currentSection]||defaultLines;
  const speak=()=>{
    const lines=linesForSection();
    if(lines.length)bubble.textContent=lines[lineIndex++%lines.length];
    bubble.classList.add('show');
    paimon.setAttribute('aria-expanded','true');
    clearTimeout(window.paimonHideTimer);
    window.paimonHideTimer=setTimeout(()=>{bubble.classList.remove('show');paimon.setAttribute('aria-expanded','false')},4200);
  };
  paimon.addEventListener('keydown',e=>{
    if(e.key==='Enter'||e.key===' '){e.preventDefault();paimon.click();}
  });
  paimon.addEventListener('click',speak);
})();
;
(function(){
 const btn=document.getElementById('modeToggle');if(!btn)return;
 let mode='day';
 try{
  const saved=localStorage.getItem('teyvat-mode');
  mode=['day','night'].includes(saved)?saved:(window.matchMedia('(prefers-color-scheme: dark)').matches?'night':'day');
 }catch(e){mode=window.matchMedia('(prefers-color-scheme: dark)').matches?'night':'day'}
 const apply=m=>{
  const isNight=m==='night';
  document.body.dataset.mode=isNight?'night':'day';
  document.documentElement.style.colorScheme=isNight?'dark':'light';
  const themeColor=document.getElementById('themeColorMeta');
  if(themeColor)themeColor.setAttribute('content',isNight?'#172724':'#f6f0e1');
  btn.setAttribute('aria-pressed',String(isNight));
  const label=btn.querySelector('span');if(label)label.textContent=m==='night'?'切换白昼':'切换夜晚';
  const icon=btn.querySelector('svg');if(icon)icon.innerHTML=m==='night'?'<path d="M20.5 14.5A8.5 8.5 0 019.5 3.5 8.5 8.5 0 1020.5 14.5z"/>':'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"/>';
 };
 apply(mode);btn.addEventListener('click',()=>{mode=document.body.dataset.mode==='night'?'day':'night';apply(mode);try{localStorage.setItem('teyvat-mode',mode)}catch(e){}});
 window.addEventListener('storage',event=>{
  if(event.key!=='teyvat-mode'||!['day','night'].includes(event.newValue))return;
  mode=event.newValue;apply(mode);
 });
})();
;
(function(){
 const screen=document.getElementById('introScreen');if(!screen)return;
 let seen=false;try{seen=sessionStorage.getItem('teyvat-intro-seen')==='1'}catch(e){}
 const reduce=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
 let dismissed=false;
 const dismiss=()=>{
  if(dismissed)return;
  dismissed=true;
  screen.classList.add('is-leaving');
  setTimeout(()=>screen.remove(),250);
 };
 if(seen||reduce){screen.remove();return}
 try{sessionStorage.setItem('teyvat-intro-seen','1')}catch(e){}
 const skip=document.querySelector('.skip-to-content');
 if(skip)skip.addEventListener('click',dismiss,{once:true});
 // Any keyboard or pointer interaction can bypass the decorative intro immediately.
 document.addEventListener('keydown',()=>{if(!dismissed)dismiss()},{once:true});
 screen.addEventListener('pointerdown',dismiss,{once:true});
 // Decorative welcome must not wait for fonts, images or other network resources.
 requestAnimationFrame(()=>setTimeout(dismiss,250));
 setTimeout(dismiss,500);
})();
;
(function(){
 const nodes=[...document.querySelectorAll('.constellation-node')];
 const caption=document.getElementById('constellationCaption');
 nodes.forEach(node=>node.addEventListener('click',()=>{
   nodes.forEach(n=>n.setAttribute('aria-pressed',String(n===node)));
   if(caption)caption.textContent=node.dataset.caption||'';
 }));
 document.querySelectorAll('.timeline-toggle').forEach(button=>button.addEventListener('click',()=>{
   const item=button.closest('.timeline-item');if(!item)return;
   const open=item.classList.toggle('is-open');
   button.setAttribute('aria-expanded',String(open));
   const details=item.querySelector('.timeline-more');
   if(details){
    if(!open&&details.contains(document.activeElement))button.focus({preventScroll:true});
    details.setAttribute('aria-hidden',String(!open));
    details.inert=!open;
   }
   button.textContent=open?'收起研究细节':'查看研究细节';
 }));
 const names={anemo:'风 · ANEMO',hydro:'水 · HYDRO',electro:'雷 · ELECTRO',pyro:'火 · PYRO',geo:'岩 · GEO',dendro:'草 · DENDRO',cryo:'冰 · CRYO'};
 const output=document.getElementById('profileElement');
 const sync=()=>{const key=document.body.dataset.element||'anemo';if(output)output.textContent=names[key]||names.anemo};
 document.querySelectorAll('.element-btn').forEach(btn=>btn.addEventListener('click',sync));
 sync();
})();
;
(function(){
 const modal=document.getElementById('codexModal');
 if(!modal)return;
 const panel=modal.querySelector('.codex-panel');
 const closeButton=modal.querySelector('.codex-close');
 const title=document.getElementById('codexTitle');
 const lead=document.getElementById('codexLead');
 const content=document.getElementById('codexContent');
 const tags=document.getElementById('codexTags');
 const kicker=document.getElementById('codexKicker');
 const projects={
  research:{title:'PCM26 逆向研究',kicker:'RESEARCH ARCHIVE · GAME SYSTEMS',lead:'以可验证的静态与运行时证据，逐步还原 Pro Cycling Manager 2026 的底层机制。',html:`<h4>研究范围</h4><ul><li>PDB 符号、C++ 类结构与关键调用链。</li><li>Staff / Contract 业务流程与数据库字段关系。</li><li>PCM.cxe 脚本虚拟机、外部函数注册与 GUI 数据绑定。</li><li>PAK 资源索引、数据库文件与脚本加载路径。</li></ul><h4>已验证的技术成果</h4>
<ul>
<li><strong>符号与类型：</strong>已匹配游戏 DLL / PDB，确认 PDB 含 84,132 个符号与 267,037 个类型记录。</li>
<li><strong>员工业务链：</strong>已定位 <code>GM2_CGameProcess_Staff</code> 的 <code>HireStaff</code>、<code>FireStaff</code>、<code>ConvertToStaff</code> 与合同到期处理路径；区分员工数据写入、财务操作及新闻通知的调用职责。</li>
<li><strong>数据库关系：</strong>已确认 DYN_coach、DYN_scout、DYN_contract_cyclist、contract_offer 等表，并追踪教练与车手 trainer 外键关系。</li>
<li><strong>脚本虚拟机：</strong>已解析 PAK v11 中 PCM.cxe 的加载与解压路径，确认 VM 初始化、外部函数链接及 GUI 脚本调用约定。</li>
<li><strong>GUI 数据绑定：</strong>已确认 GetThis / GetData 的组件数据路径，AddInterface 的双数组扩容职责，以及 FireStaff / HireStaff 外部函数入口。</li>
</ul>
<h4>关键证据索引</h4>
<ul>
<li><strong>运行时对象链：</strong><code>s_poGame</code> 指向 <code>Game_Cycling</code>；游戏对象偏移 <code>+0xB08</code> 可达 Career / ProCyclist GameManager；管理器 <code>+0x1FE0</code> 为 Staff process，<code>+0x2000</code> 为 Contract process。该布局来自当前研究版本的运行时验证。</li>
<li><strong>数据库表标识：</strong><code>0x8FF</code> = <code>DYN_coach</code>、<code>0x24FF</code> = <code>DYN_scout</code>、<code>0x9FF</code> = <code>DYN_contract_cyclist</code>、<code>0xAFF</code> = <code>contract_offer</code>。字段 ID 按表索引与列索引编码，不应脱离对应版本解释。</li>
<li><strong>员工流程职责：</strong><code>HireStaff</code> 执行招聘写入与财务流程；<code>FireStaff</code> 更新员工归属并清理车手 trainer 关联；合同到期管理函数 <code>ManageContractEnding</code> 的相关调用路径另行处理财务操作与新闻通知；<code>ConvertToStaff</code> 创建教练或侦察员记录并复制相关车手资料。</li>
<li><strong>脚本外部函数：</strong>当前 <code>PCM.cxe</code> 样本中，外部函数索引 <code>1055</code> 对应 <code>GameManager_FireStaff</code>，<code>1056</code> 对应 <code>GameManager_HireStaff</code>；GUI API 中已确认 <code>GetThis</code>、<code>GetData</code>、<code>AddInterface</code> 的注册索引分别为 <code>482</code>、<code>366</code>、<code>351</code>。</li>
</ul>
<h4>Phase 索引 · 已整理的研究节点</h4>
<div class="codex-phase-index">
 <div><strong>25–26</strong><span>员工转换写入、coach 字段与关系验证</span><em>数据库 / Staff</em></div>
 <div><strong>40</strong><span>PAK v11 索引、PCM.cxe 与数据库资源定位</span><em>资源 / VM</em></div>
 <div><strong>53</strong><span>VM 根结构与 0x20 / 0x30 / 0x40 chunk 加载路径</span><em>虚拟机</em></div>
 <div><strong>91</strong><span>AddInterface 双数组扩容，确认其不是对象工厂</span><em>GUI 容器</em></div>
 <div><strong>110</strong><span>方法表访问特征扫描阴性，保留有界结论</span><em>静态分析</em></div>
 <div><strong>130</strong><span>栈槽类型分支与 count 写入位置；指针身份未闭环</span><em>VM 栈</em></div>
 <div><strong>135</strong><span>Join / Join_iListFind / Join_iGet 注册点与实现入口</span><em>数据库 API</em></div>
 <div><strong>157</strong><span>研究交接断点；仅作为交接标记，不作为新发现</span><em>交接节点</em></div>
</div>
<h4>证据等级与使用规则</h4>
<ul>
 <li><strong>直接验证：</strong>有反汇编、PDB、数据库结构或已记录运行时观察支持，可描述为当前样本中的已确认事实。</li>
 <li><strong>交叉印证：</strong>由多个独立路径互相支持；仍需注明适用的游戏构建、脚本或数据版本。</li>
 <li><strong>待验证：</strong>仅有线索、尚未闭环的指针身份、字段语义或调用入口，不升级为确定结论。</li>
 <li><strong>阴性结果：</strong>必须同时写明扫描特征与范围；未命中不等于目标机制不存在。</li>
</ul>
<h4>尚未解决的问题</h4>
<ul>
 <li>玩家主动终止员工合同的脚本触发点与完整原生调用链。</li>
 <li>FireStaff 包装函数第二参数在各调用场景中的业务语义，以及调用方如何决定该值。</li>
 <li>Phase 130 栈槽中 type 5 解引用后的对象身份与完整类型流转。</li>
 <li>coach 表中尚未命名的 0x805 / 0x806 字段语义。</li>
 <li>原生 GUI 扩展的实际可行边界，以及能否安全承载新增员工管理流程。</li>
</ul>
<h4>下一步研究路线</h4>
<ol>
 <li>沿脚本与 GUI 事件向上追踪玩家主动解约入口，闭合触发条件、参数来源与原生包装函数。</li>
 <li>继续恢复合同流程与 FireStaff 参数语义，区分主动操作、到期处理和其他调用方。</li>
 <li>回到 Phase 130 的类型流转，补齐栈槽指针身份；对 0x805 / 0x806 做字段交叉验证。</li>
 <li>在证据闭环后再评估原生 GUI 扩展方案，并独立验证 Mod 构建与游戏内加载。</li>
</ol>
<h4>研究边界</h4>
<p>上述偏移、表 ID 与外部函数索引均绑定当前研究的 PCM26 构建及脚本资源版本，不应视为跨版本稳定 ABI。静态研究与游戏内 Mod 实现是不同阶段：已定位机制不代表已经实现功能。PAK / PCM.cxe 资源定位已闭环，无需重复解包；后续研究应从现有证据和最新交接报告继续。所有分析遵循只读研究边界，不修改游戏存档或原始数据库。</p>`,tags:['PDB / DLL','C++ RE','SCRIPT VM','DATABASE','GUI']},
  mod:{title:'PCM26 新机制 Mod',kicker:'DEVELOPMENT ARCHIVE · MODDING',lead:'以尽可能贴近原生游戏的方式，扩展车队管理与员工管理体验。',html:`<h4>首发目标</h4><ul><li>员工招聘与候选人管理。</li><li>员工能力与岗位系统。</li><li>员工合同、续约与终止流程。</li><li>优先探索原生 GUI 扩展，保留辅助方案作为备选。</li></ul><h4>开发阶段与验收顺序</h4>
<ol>
 <li><strong>机制闭环：</strong>确认招聘、解雇、合同到期与玩家主动解约的完整业务链及数据约束。</li>
 <li><strong>数据模型：</strong>定义员工档案、能力、岗位、合同状态与财务记录之间的关系。</li>
 <li><strong>界面验证：</strong>优先验证原生 GUI 能否安全扩展；无法满足时再评估辅助界面。</li>
 <li><strong>构建接入：</strong>确认官方 Mod Template、Cook / PAK 产物与 PCM26 实际加载链路。</li>
 <li><strong>游戏内验收：</strong>使用独立测试存档验证招聘、能力编辑、续约、解约与数据一致性。</li>
</ol>
<h4>当前明确边界</h4>
<ul>
 <li>逆向已确认若干员工机制入口，但尚不等于已交付可运行 Mod。</li>
 <li>UE 5.6 模板已接入编辑器；此前 DLC Cook 遇到未 Cook 的 Interchange Engine 资源引用，PAK 成功打包仍需解决。</li>
 <li>任何员工报价或合同草案，在没有游戏内提交链路前都只能作为外部草案，不得宣称已经写回游戏。</li>
</ul>
<h4>技术路线</h4><p>基于 Unreal Engine 5.6 官方 Mod Template 研究资源打包与游戏接入，同时结合逆向结果验证原生机制可扩展性。优先推进只读证据闭环，再逐步进入独立测试存档验证。</p>`,tags:['UNREAL ENGINE 5.6','GAME MODDING','NATIVE UI','STAFF / CONTRACT']},
  ai:{title:'AI 工具与自动化',kicker:'EXPLORATION ARCHIVE · AI WORKFLOW',lead:'围绕代码研究与开发工作流，组合不同模型和工具提升探索效率。',html:'<h4>关注方向</h4><ul><li>Codex 辅助代码分析、修改与验证。</li><li>DeepSeek API 在长上下文研究中的协作。</li><li>重复性研究步骤的自动化与结果整理。</li><li>关注成本、效率与可复现性之间的平衡。</li></ul><h4>工作原则</h4><p>保留证据来源，区分已验证结论与待验证假设，让研究过程可以持续交接和复查。</p>',tags:['CODEX','DEEPSEEK API','AUTOMATION','RESEARCH WORKFLOW']}
 };
 let previous=null;
 let backgroundState=[];
 const isOpen=()=>modal.classList.contains('is-open');
 const focusables=()=>[...modal.querySelectorAll('a[href],area[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),iframe,[tabindex]:not([tabindex="-1"]),[contenteditable="true"]')]
  .filter(el=>!el.disabled&&!el.inert&&el.getAttribute('aria-hidden')!=='true'&&el.getClientRects().length);
 modal.inert=true;
 const open=(key,trigger)=>{
  const data=projects[key];if(!data)return;
  if(!isOpen())previous=trigger&&trigger.isConnected?trigger:document.activeElement;
  title.textContent=data.title;lead.textContent=data.lead;kicker.textContent=data.kicker;
  content.innerHTML=data.html;
  tags.replaceChildren(...data.tags.map(t=>{const s=document.createElement('span');s.textContent=t;return s}));
  if(!isOpen()){
   const siblings=[];
   for(let branch=modal;branch.parentElement;branch=branch.parentElement){
    const parent=branch.parentElement;
    siblings.push(...[...parent.children].filter(el=>el!==branch&&!['SCRIPT','STYLE','LINK','META','TEMPLATE'].includes(el.tagName)));
    if(parent===document.body)break;
   }
   backgroundState=siblings.map(el=>({el,inert:el.inert,ariaHidden:el.getAttribute('aria-hidden')}));
  }
  modal.inert=false;
  modal.classList.add('is-open');modal.setAttribute('aria-hidden','false');
  document.body.classList.add('modal-open');closeButton.focus();
  backgroundState.forEach(({el})=>{el.inert=true;el.setAttribute('aria-hidden','true')});
 };
 const close=()=>{
  if(!isOpen())return;
  modal.classList.remove('is-open');modal.setAttribute('aria-hidden','true');
  modal.inert=true;
  document.body.classList.remove('modal-open');
  backgroundState.forEach(({el,inert,ariaHidden})=>{
   el.inert=inert;
   if(ariaHidden===null)el.removeAttribute('aria-hidden');else el.setAttribute('aria-hidden',ariaHidden);
  });
  backgroundState=[];
  const restoreTarget=previous;
  previous=null;
  if(restoreTarget&&restoreTarget.isConnected&&typeof restoreTarget.focus==='function'){
   requestAnimationFrame(()=>{
    if(restoreTarget.isConnected&&!restoreTarget.closest('[inert]')&&restoreTarget.getAttribute('aria-hidden')!=='true'){
     restoreTarget.focus({preventScroll:true});
    }
   });
  }
 };
 document.querySelectorAll('[data-project]').forEach(btn=>btn.addEventListener('click',()=>open(btn.dataset.project,btn)));
 closeButton.addEventListener('click',close);
 modal.addEventListener('click',e=>{if(e.target===modal)close()});
 document.addEventListener('focusin',e=>{
  if(isOpen()&&!modal.contains(e.target))closeButton.focus();
 });
 document.addEventListener('keydown',e=>{
  if(!isOpen())return;
  if(e.key==='Escape'){e.preventDefault();close();return}
  if(e.key==='Tab'){
   const items=focusables();
   if(!items.length){e.preventDefault();panel.focus();return}
   const first=items[0],last=items[items.length-1];
   if(e.shiftKey&&(document.activeElement===first||!modal.contains(document.activeElement))){e.preventDefault();last.focus()}
   else if(!e.shiftKey&&(document.activeElement===last||!modal.contains(document.activeElement))){e.preventDefault();first.focus()}
  }
 });
})();
;
(function(){
 const load=()=>{
  if(document.querySelector('script[data-teyvat-enhancements]'))return;
  const script=document.createElement('script');
  script.src='./assets/site-enhancements.js';
  script.async=true;
  script.dataset.teyvatEnhancements='true';
  document.head.appendChild(script);
 };
 if(typeof window.requestIdleCallback==='function')window.requestIdleCallback(load,{timeout:1800});
 else window.addEventListener('load',()=>setTimeout(load,900),{once:true});
})();
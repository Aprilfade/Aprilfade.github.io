/* =========================================================================
   配置区 —— 只需要改这一段
   ========================================================================= */
const CONFIG = {

  name: "伴星不摸鱼",
  en:   "PAIMON & LUMINE",

  bio:  "B站主播，写代码、玩游戏，也经常摸鱼。",

  tags: ["游戏汉化", "直播工具", "牛群"],

  socials: [
    { icon: "📺", name: "B站空间", url: "https://space.bilibili.com/277755428" },
    { icon: "🔴", name: "直播间",   url: "https://live.bilibili.com/1868172701" },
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
        { icon: "📺", name: "B站空间", desc: "投稿与动态", url: "https://space.bilibili.com/277755428" },
        { icon: "🔴", name: "直播间",  desc: "观看直播",      url: "https://live.bilibili.com/1868172701" },
        { icon: "🐙", name: "GitHub", desc: "代码与项目",      url: "https://github.com/Aprilfade" },
        { icon: "💬", name: "牛群",    desc: "加入 QQ 群",   url: "https://qm.qq.com/q/OmrpWdLpey" }
      ]
    },
    {
      title: "常用",
      items: [
        { icon: "🎬", name: "B站直播",  desc: "首页与推荐",  url: "https://live.bilibili.com/" },
        { icon: "📺", name: "B站首页",  desc: "视频与动态",  url: "https://www.bilibili.com/" },
        { icon: "🤖", name: "DeepSeek", desc: "对话与工具",  url: "https://www.deepseek.com/harness/" }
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
  if (!$("en").textContent.trim()) $("en").textContent = CONFIG.en || "";
  if (!$("bio").textContent.trim()) $("bio").textContent = CONFIG.bio || "";

  const tagsEl = $("tags");
  if (!tagsEl.children.length) (CONFIG.tags || []).forEach(t => {
    const s = document.createElement("span");
    s.className = "tag";
    s.textContent = t;
    tagsEl.appendChild(s);
  });

  const socialsEl = $("socials");
  if (!socialsEl.children.length) (CONFIG.socials || []).forEach(s => {
    if (!isSafeExternalUrl(s.url)) return;
    const a = document.createElement("a");
    a.className = "social";
    a.href = s.url;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    a.innerHTML = `<span aria-hidden="true">${escapeHtml(s.icon || "")}</span><span>${escapeHtml(s.name || "")}</span>`;
    socialsEl.appendChild(a);
  });

  const heroImage = document.querySelector('.lumine');
  const heroFallback = document.getElementById('heroArtFallback');
  const markHeroImageFailure = () => {
    heroImage?.setAttribute('data-load-error', 'true');
    if (heroFallback) heroFallback.hidden = false;
  };
  let heroLoadTimer = 0;
  const clearHeroLoadTimer = () => {
    if (!heroLoadTimer) return;
    window.clearTimeout(heroLoadTimer);
    heroLoadTimer = 0;
  };
  const markHeroImageTimeout = () => {
    if (!heroImage || heroImage.complete || heroImage.naturalWidth > 0) return;
    heroImage.setAttribute('data-load-timeout', 'true');
    markHeroImageFailure();
  };
heroImage?.addEventListener('load', () => {
  clearHeroLoadTimer();
  heroImage.removeAttribute('data-load-timeout');
  heroImage.removeAttribute('data-load-error');
  if (heroFallback) heroFallback.hidden = true;
}, { once: true });
  heroImage?.addEventListener('error', () => {
    clearHeroLoadTimer();
    markHeroImageFailure();
  }, { once: true });
  if (heroImage?.complete && heroImage.naturalWidth === 0) {
    markHeroImageFailure();
  } else if (heroImage) {
    // Give a stalled eager image a bounded, honest fallback while keeping its reserved geometry.
    heroLoadTimer = window.setTimeout(markHeroImageTimeout, 4000);
  }

  const groupsEl = $("groups");
  const groupsFragment = document.createDocumentFragment();
  (CONFIG.groups || []).forEach((g, groupIndex) => {
    const section = document.createElement("section");
    section.className = "group " + (groupIndex === 0 ? "group-primary" : "group-secondary");
    section.dataset.groupIndex = String(groupIndex);
    section.setAttribute("aria-label", g.title + "链接");

    const h = document.createElement("h2");
    h.className = "group-title";
    const itemCount = (g.items || []).filter(item => isSafeExternalUrl(item.url)).length;
    h.innerHTML = GEM + `<span>${escapeHtml(g.title)}</span><small class="group-count">${itemCount} 个入口</small>`;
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
    groupsFragment.appendChild(section);
  });
// Leave the static links available until their replacements are ready.
const focusedLink = groupsEl.contains(document.activeElement) && document.activeElement.href;
groupsEl.replaceChildren(groupsFragment);
if (focusedLink) [...groupsEl.querySelectorAll('a')].find(a => a.href === focusedLink)?.focus();

  // 跨过分栏断点时保留可见的键盘焦点。用户已滚离目录时不拉回页面。
  if ("IntersectionObserver" in window && window.CSS && CSS.supports("selector(:focus-visible)")) {
    const trackKeyboardFocus = ({ target: link }) => {
      if (!link.matches("a.link:focus-visible, .waypoint-link:focus-visible, .region-choice:focus-visible")) return;
      let wasVisible = false;
      const observer = new IntersectionObserver(entries => {
        wasVisible = entries[entries.length - 1].intersectionRatio === 1;
      }, { threshold: 1 });
      observer.observe(link);
      const keepInView = () => {
        if (!wasVisible || !link.matches(":focus-visible")) return;
        const { top, bottom } = link.getBoundingClientRect();
        const style = getComputedStyle(link);
        const ring = parseFloat(style.outlineWidth) + parseFloat(style.outlineOffset);
        if (top < ring || bottom + ring > window.innerHeight) {
          link.scrollIntoView({ block: "center", inline: "nearest", behavior: "instant" });
        }
      };
      window.addEventListener("resize", keepInView);
      link.addEventListener("blur", () => {
        observer.disconnect();
        window.removeEventListener("resize", keepInView);
      }, { once: true });
    };
    groupsEl.addEventListener("focusin", trackKeyboardFocus);
    $("waypointPanel")?.addEventListener("focusin", trackKeyboardFocus);
  }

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
  topBtn.addEventListener("click", event => {
    if (event.detail === 0) document.querySelector(".skip-to-content")?.focus({ preventScroll: true });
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
  const apply=(enabled,persist=false)=>{
    document.body.dataset.visualMode=enabled?'ultra':'standard';
    button.setAttribute('aria-pressed',String(enabled));

    label.textContent=enabled?'极致视觉：开启':'极致视觉：关闭';
    if(persist)try{localStorage.setItem(storageKey,enabled?'ultra':'standard')}catch(error){}
    document.dispatchEvent(new CustomEvent('teyvat:visual-mode-change',{detail:{enabled}}));
  };
  let enabled=false;
  try{enabled=localStorage.getItem(storageKey)==='ultra'}catch(error){}
  apply(enabled);
  button.addEventListener('click',()=>apply(button.getAttribute('aria-pressed')!=='true',true));
  // Follow revocations without turning on costly effects in an already open tab.
  window.addEventListener('storage',event=>{
    if(event.key!==null&&event.key!==storageKey)return;
    if(button.getAttribute('aria-pressed')!=='true')return;
    try{
      if(event.storageArea===localStorage&&localStorage.getItem(storageKey)!=='ultra')apply(false);
    }catch(error){}
  });
})();
;
(function(){
  const revealItems=[...document.querySelectorAll('.reveal,.premium-section,.group')];
  const revealObserver='IntersectionObserver' in window?new IntersectionObserver(entries=>entries.forEach(e=>{
    if(e.isIntersecting){e.target.classList.add('visible');revealObserver.unobserve(e.target);}
  }),{threshold:.08}):null;
  // Yield between small batches so initial enhancement work cannot monopolize
  // the main thread on throttled mobile devices.
  let revealIndex=0;
  const scheduleRevealBatch=()=>{
    const run=deadline=>{
      let processed=0;
      while(revealIndex<revealItems.length&&processed<6&&(deadline.didTimeout||deadline.timeRemaining()>3)){
        const el=revealItems[revealIndex++];
        el.classList.add('reveal');
        if(revealObserver)revealObserver.observe(el);
        else el.classList.add('visible');
        processed++;
      }
      if(revealIndex<revealItems.length){
        if(typeof window.requestIdleCallback==='function')window.requestIdleCallback(run,{timeout:900});
        else setTimeout(()=>run({didTimeout:true,timeRemaining:()=>0}),16);
      }
    };
    if(typeof window.requestIdleCallback==='function')window.requestIdleCallback(run,{timeout:900});
    else setTimeout(()=>run({didTimeout:true,timeRemaining:()=>0}),0);
  };
  scheduleRevealBatch();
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
  const regionalContextual={
   liyue:['旅行者，璃月的山海与港口都值得慢慢探索！','听说璃月有很多美食，派蒙已经开始期待啦！'],
   inazuma:['稻妻的雷樱和岛屿风景真特别！','旅行者，记得留意稻妻各处的故事哦。'],
   sumeru:['须弥的雨林和沙漠里藏着好多知识！','这次要不要和派蒙一起寻找新的智慧？'],
   fontaine:['枫丹的水边风景真漂亮，感觉空气里都是艺术！','旅行者，枫丹的庭审和歌剧听起来都好热闹！'],
   natlan:['纳塔的火山与伙伴们都充满活力！','旅行者，派蒙想看看纳塔还有哪些惊喜！'],
   snezhnaya:['至冬的雪景一定很壮观，记得做好保暖！','等到了至冬，派蒙要先找一杯热饮！']
  };
  let currentSection='home';
  let currentRegion=document.body.dataset.region||'mondstadt';
  window.setPaimonSection=id=>{if(id===currentSection||!Object.prototype.hasOwnProperty.call(contextual,id))return;currentSection=id;lineIndex=0};
  document.addEventListener('teyvat:section',event=>{
    const id=event.detail&&event.detail.id;
    if(id&&Object.prototype.hasOwnProperty.call(contextual,id))window.setPaimonSection(id);
  });
  window.getPaimonReply=()=>{const lines=linesForSection();return lines.length?lines[lineIndex++%lines.length]:defaultLines[0]};
  const linesForSection=()=>{
    const region=document.body.dataset.region||'mondstadt';
    if(region!==currentRegion){currentRegion=region;lineIndex=0}
    return regionalContextual[region]||contextual[currentSection]||defaultLines;
  };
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
  const buttons=[...document.querySelectorAll('.element-btn')];
  const toggle=document.getElementById('modeToggle');
  const select=document.getElementById('modePreference');
  if(!buttons.length||!toggle||!select)return;
  const elementKey='teyvat-element', modeKey='teyvat-mode';
  const system=matchMedia('(prefers-color-scheme: dark)');
  let storage;
  try{storage=window.localStorage}catch{}
  const read=key=>{try{return storage?.getItem(key)}catch{return null}};
  const save=(key,value)=>{
    try{
      if(value===null)storage.removeItem(key);
      else storage.setItem(key,value);
    }catch{
      document.getElementById('themeNotice').textContent='偏好未保存，刷新后可能重置。';
    }
  };
  const applyElement=value=>{
    const active=buttons.find(b=>b.dataset.theme===value)||buttons[0];
    const element=active.dataset.theme;
    document.body.dataset.element=element;
    buttons.forEach(b=>b.setAttribute('aria-pressed',String(b===active)));
    const name=active.textContent.trim()+' · '+element.toUpperCase();
    document.getElementById('profileElement').textContent=name;
    document.getElementById('elementName').textContent=name;
  };
  buttons.forEach((button,index)=>{
    button.addEventListener('click',()=>{
      applyElement(button.dataset.theme);
      save(elementKey,button===buttons[0]?null:button.dataset.theme);
    });
    button.addEventListener('keydown',event=>{
      if(event.altKey||event.ctrlKey||event.metaKey||event.shiftKey)return;
      const moves={ArrowRight:1,ArrowDown:1,ArrowLeft:-1,ArrowUp:-1};
      let target;
      if(event.key==='Home')target=buttons[0];
      else if(event.key==='End')target=buttons.at(-1);
      else if(event.key in moves)target=buttons[(index+moves[event.key]+buttons.length)%buttons.length];
      else return;
      event.preventDefault();
      target.focus();
      target.click();
    });
  });
  const applyMode=value=>{
    select.value=value==='day'||value==='night'?value:'system';
    select.options[0].textContent=system.matches?'跟随系统 · 夜晚':'跟随系统 · 白昼';
    const night=select.value==='system'?system.matches:select.value==='night';
    document.body.dataset.mode=night?'night':'day';
    document.documentElement.style.colorScheme=night?'dark':'light';
    document.getElementById('themeColorMeta').content=night?'#263b35':'#f6f0e1';
    toggle.setAttribute('aria-pressed',String(night));
    const label=toggle.querySelector('span');if(label)label.textContent=night?'切换白昼':'切换夜晚';
    const icon=toggle.querySelector('svg');if(icon)icon.innerHTML=night?'<path d="M20.5 14.5A8.5 8.5 0 019.5 3.5 8.5 8.5 0 1020.5 14.5z"/>':'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"/>';
  };
  const chooseMode=value=>{
    applyMode(value);
    save(modeKey,select.value==='system'?null:select.value);
  };
  toggle.addEventListener('click',()=>chooseMode(document.body.dataset.mode==='night'?'day':'night'));
  select.addEventListener('change',()=>chooseMode(select.value));
  system.addEventListener('change',()=>applyMode(select.value));
  applyElement(read(elementKey));
  applyMode(read(modeKey));
  window.addEventListener('storage',event=>{
    if(!storage||event.storageArea!==storage)return;
    if(event.key===null||event.key===elementKey)applyElement(read(elementKey));
    if(event.key===null||event.key===modeKey)applyMode(read(modeKey));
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
  if(seen||reduce||location.hash||performance.getEntriesByType('paint').length){screen.remove();return}
  screen.hidden=false;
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
 // Static records are readable until their disclosure buttons have handlers.
 document.querySelectorAll('.timeline-toggle').forEach(button=>{
   const details=document.getElementById(button.getAttribute('aria-controls'));
   if(!details)return;
   details.inert=true;
   details.setAttribute('aria-hidden','true');
   const label=button.textContent;
   button.addEventListener('click',()=>{
     const item=button.closest('.timeline-item');if(!item)return;
     const open=item.classList.toggle('is-open');
     button.setAttribute('aria-expanded',String(open));
     if(!open&&details.contains(document.activeElement))button.focus({preventScroll:true});
     details.setAttribute('aria-hidden',String(!open));
     details.inert=!open;
     button.textContent=open?'收起研究细节':label;
   });
 });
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
   research:{title:'PCM26 逆向研究',kicker:'研究手记',lead:'以可验证的静态与运行时证据，逐步还原 Pro Cycling Manager 2026 的底层机制。',html:`<h3>研究范围</h3><ul><li>PDB 符号、C++ 类结构与关键调用链</li><li>Staff / Contract 业务流程与数据库字段关系</li><li>PCM.cxe 脚本虚拟机、外部函数注册与 GUI 数据绑定</li><li>PAK 资源索引、数据库文件与脚本加载路径</li></ul><h3>已验证的技术成果</h3><ul><li><strong>符号与类型</strong> 已匹配游戏 DLL / PDB，确认 PDB 中的符号与类型记录。</li><li><strong>员工业务链</strong> 已定位 <code>GM2_CGameProcess_Staff</code>、<code>HireStaff</code>、<code>FireStaff</code>、<code>ConvertToStaff</code> 与合同到期处理路径。</li><li><strong>数据库关系</strong> 已确认 DYN_coach、DYN_scout、DYN_contract_cyclist、contract_offer 等表及 trainer 外键关系。</li><li><strong>脚本虚拟机</strong> 已解出 PAK v11 与 PCM.cxe 的加载路径，确认 VM 初始化、外部函数链接及 GUI 调用约定。</li><li><strong>GUI 数据绑定</strong> 已确认 GetThis / GetData 的组件数据路径、AddInterface 扩容职责与 FireStaff / HireStaff 入口。</li></ul><h3>研究边界</h3><p>上述偏移、表 ID 与外部函数索引均绑定当前研究的 PCM26 构建及脚本资源版本，不应视为跨版本稳定 ABI。尚未闭合的字段语义、玩家主动解约入口及原生 GUI 扩展可行性，仍作为待验证事项。</p>`,tags:['PDB / DLL','C++ RE','SCRIPT VM','DATABASE','GUI']},
   mod:{title:'PCM26 新机制 Mod',kicker:'Mod 目标',lead:'以尽可能贴近原生游戏的方式，扩展车队管理与员工管理体验。',html:'<h3>机制目标</h3><ul><li>员工招聘与猎人管理</li><li>员工能力与岗位系统</li><li>员工合同、续约与终止流程</li><li>优先探索原生 GUI 扩展，保留辅助方案作为备选</li></ul><h3>技术路线</h3><p>基于 Unreal Engine 5.6 官方 Mod Template 研究资源打包与游戏接入，同时结合逆向结果验证原生机制可扩展性。</p>',tags:['UNREAL ENGINE 5.6','GAME MODDING','NATIVE UI','STAFF / CONTRACT']},
   ai:{title:'AI 工具与自动化',kicker:'工具笔记',lead:'围绕代码研究与开发工作流，组合不同模型和工具提升探索效率。',html:'<h3>关注方向</h3><ul><li>Codex 辅助代码分析、修改与验证</li><li>DeepSeek API 在长上下文研究中的协作</li><li>重复性研究步骤的自动化与结果整理</li><li>关注成本、效率与可复现性之间的平衡</li></ul><h3>工作原则</h3><p>保留证据来源，区分已验证结论与待验证假设，让研究过程可以持续交接和复查。</p>',tags:['CODEX','DEEPSEEK API','AUTOMATION','RESEARCH WORKFLOW']}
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
  const card=trigger.closest('.archive-card');
  title.textContent=data.title;lead.textContent=data.lead;
  kicker.textContent=data.kicker+' · '+card.querySelector('.project-state').textContent;
  content.innerHTML=data.html;
  const link=card.querySelector('.archive-detail-link');
  if(link)content.prepend(link.cloneNode(true));
  panel.scrollTop=0;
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
  modal.classList.remove('is-open');
  modal.inert=true;
  document.body.classList.remove('modal-open');
  backgroundState.forEach(({el,inert,ariaHidden})=>{
   el.inert=inert;
   if(ariaHidden===null)el.removeAttribute('aria-hidden');else el.setAttribute('aria-hidden',ariaHidden);
  });
  backgroundState=[];
  const restoreTarget=previous;
  previous=null;
  if(restoreTarget?.isConnected&&!restoreTarget.closest('[inert],[aria-hidden="true"]')){
   restoreTarget.focus({preventScroll:true});
   // A resize can move the original card outside the viewport while reading.
   const box=restoreTarget.getBoundingClientRect();
   const style=getComputedStyle(restoreTarget);
   const ring=parseFloat(style.outlineWidth)+parseFloat(style.outlineOffset);
   if(box.top<ring||box.bottom+ring>innerHeight||box.left<ring||box.right+ring>innerWidth){
    restoreTarget.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});
   }
  }
  modal.setAttribute('aria-hidden','true');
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

/* Keep first mobile navigation and waypoint intent available while optional enhancements load. */
(function(){
 const toggle=document.getElementById('navMenuToggle');
 const nav=document.getElementById('primaryNavLinks');
 if(!toggle||!nav)return;
 const mobile=window.matchMedia('(max-width: 640px)');
 const icon=toggle.querySelector('.nav-menu-icon');
 const links=[...nav.querySelectorAll('a[href]')];
 const isOpen=()=>toggle.getAttribute('aria-expanded')==='true';
 const setExpanded=open=>{
  const expanded=Boolean(open&&mobile.matches);
  nav.classList.toggle('is-open',expanded);
  nav.setAttribute('aria-hidden',String(!expanded&&mobile.matches));
  nav.inert=Boolean(!expanded&&mobile.matches);
  toggle.setAttribute('aria-expanded',String(expanded));
  toggle.setAttribute('aria-label',expanded?'关闭探索目录':'打开探索目录');
   if(icon)icon.textContent=expanded?'✕':'☰';
 };
 const close=returnFocus=>{
  setExpanded(false);
  if(returnFocus&&mobile.matches)toggle.focus();
 };
 setExpanded(false);
 toggle.addEventListener('click',()=>setExpanded(!isOpen()));
 toggle.addEventListener('keydown',event=>{
  if(event.key==='ArrowDown'&&mobile.matches&&!isOpen()){
   event.preventDefault();
   setExpanded(true);
   if(links[0])links[0].focus();
  }
 });
 links.forEach(link=>link.addEventListener('click',()=>{
  if(!mobile.matches)return;
  close(false);
  const hash=link.getAttribute('href');
  const target=hash&&hash.startsWith('#')?document.getElementById(hash.slice(1)):null;
  const destination=target&&(target.matches('h1,h2,h3,[tabindex]')?target:target.querySelector('h1,h2,h3'));
  if(destination){
   if(!destination.hasAttribute('tabindex'))destination.setAttribute('tabindex','-1');
   destination.focus({preventScroll:true});
  }
 }));
 nav.addEventListener('focusout',event=>{
  if(mobile.matches&&isOpen()&&!nav.contains(event.relatedTarget)&&event.relatedTarget!==toggle)close(false);
 });
 document.addEventListener('keydown',event=>{if(event.key==='Escape'&&isOpen())close(true)});
 document.addEventListener('click',event=>{
  if(mobile.matches&&isOpen()&&!nav.contains(event.target)&&!toggle.contains(event.target))close(false);
 });
 // CSS can hide the focused control before the media query change is delivered.
 const actions=toggle.parentElement;
 const supportsFocusVisible=window.CSS&&CSS.supports('selector(:focus-visible)');
 const keyboardTarget=el=>supportsFocusVisible&&(el===toggle||links.includes(el))&&el.matches(':focus-visible')?el:null;
 let compact=mobile.matches;
 let keyboardFocus=keyboardTarget(document.activeElement);
 let returnLink=null;
 const remember=event=>{keyboardFocus=keyboardTarget(event.target)};
 const clear=()=>{keyboardFocus=null;returnLink=null};
 actions.addEventListener('focusin',remember);
 actions.addEventListener('keydown',remember);
 actions.addEventListener('pointerdown',clear);
 actions.addEventListener('focusout',event=>{
  if(event.relatedTarget||compact===mobile.matches)clear();
 });
 mobile.addEventListener('change',()=>{
  compact=mobile.matches;
  const active=document.activeElement;
  const from=active===document.body||active===keyboardFocus?keyboardFocus:null;
  setExpanded(false);
  if(compact&&links.includes(from)){
   toggle.focus({preventScroll:true});
   returnLink=from;
  }else if(!compact&&from===toggle){
   (returnLink||links[0])?.focus({preventScroll:true});
  }
 });
})();
;
(function(){
 const trigger=document.getElementById('waypointTrigger');
 const panel=document.getElementById('waypointPanel');
 if(!trigger||!panel)return;
 const close=returnFocus=>{
  panel.classList.remove('is-open');
  panel.setAttribute('aria-hidden','true');
  trigger.setAttribute('aria-expanded','false');
  if(returnFocus)trigger.focus();
 };
 trigger.addEventListener('click',()=>{
  const open=!panel.classList.contains('is-open');
  panel.classList.toggle('is-open',open);
  panel.setAttribute('aria-hidden',String(!open));
  trigger.setAttribute('aria-expanded',String(open));
  if(open)panel.querySelector('.waypoint-link')?.scrollIntoView({block:'nearest',behavior:'instant'});
 });
 panel.querySelectorAll('[data-waypoint]').forEach(link=>link.addEventListener('click',()=>{
  const target=document.getElementById(link.dataset.waypoint);
  const destination=target&&(target.matches('h1,h2,h3')?target:target.querySelector('h1,h2,h3')||target);
  if(destination){
   if(!destination.hasAttribute('tabindex'))destination.setAttribute('tabindex','-1');
   destination.focus({preventScroll:true});
  }
  close();
 }));
 const escape=e=>{if(e.key==='Escape'&&panel.classList.contains('is-open'))close(true)};
 trigger.addEventListener('keydown',escape);
 panel.addEventListener('keydown',escape);
 const targets=[...document.querySelectorAll('[data-waypoint]')].map(link=>({link,el:document.getElementById(link.dataset.waypoint)})).filter(x=>x.el);
 const setActive=id=>{
  targets.forEach(({link})=>{if(link.dataset.waypoint===id)link.setAttribute('aria-current','location');else link.removeAttribute('aria-current')});
 };
 // The page's primary section tracker is the single source of truth.
 // This avoids two observers racing and giving Paimon/navigation different sections.
 document.addEventListener('teyvat:section',event=>{
  const id=event.detail&&event.detail.id;
  if(id&&targets.some(({el})=>el.id===id))setActive(id);
 });
 if(window.currentTeyvatSection)setActive(window.currentTeyvatSection);

})();
;
// Bind search and detail links before the optional bundle can be delayed or lost.
(function(){
 const search=document.getElementById('chronicleSearch');
 const filters=[...document.querySelectorAll('[data-filter]')];
 const items=[...document.querySelectorAll('.timeline-item')];
 const count=document.getElementById('chronicleCount');
 const timeline=document.querySelector('#chronicle .timeline');
 if(!search||!timeline)return;
 // A tap near the bottom can focus the field while its privacy notice is offscreen.
 const privacy=document.getElementById('searchPrivacy');
 let revealSearch;
 if(privacy){
  const viewport=window.visualViewport;
  const height=()=>viewport?.height??window.innerHeight;
  let previousHeight=height(),previousTop=viewport?.offsetTop??0;
  revealSearch=()=>requestAnimationFrame(()=>{
   if(document.activeElement!==search)return;
   const top=viewport?.offsetTop??0;
   const start=search.getBoundingClientRect().top;
   const end=privacy.getBoundingClientRect().bottom;
   const space=height();
   if(start>=top&&end<=top+space)return;
   // Prefer the field if the viewport cannot fit both.
   const inset=Math.max(0,(space-(end-start))/2);
   window.scrollBy({top:start-top-inset,behavior:'instant'});
  });
  search.addEventListener('focus',revealSearch);
  // Tab can leave a filter below the keyboard even when it fits the layout viewport.
  const revealFilter=button=>requestAnimationFrame(()=>{
   if(document.activeElement!==button||!button.matches(':focus-visible'))return;
   if(viewport?.scale!==1||viewport.height>=window.innerHeight)return;
   const rect=button.getBoundingClientRect(),top=viewport.offsetTop,bottom=top+viewport.height;
   // Keep the focus outline clear of the nearer edge.
   if(rect.bottom>bottom)window.scrollBy({top:Math.ceil(rect.bottom-bottom)+6,behavior:'instant'});
   else if(rect.top<top)window.scrollBy({top:Math.floor(rect.top-top)-6,behavior:'instant'});
  });
  filters.forEach(button=>button.addEventListener('focus',()=>revealFilter(button)));
  const checkViewport=()=>{
   const next=height(),top=viewport?.offsetTop??0;
   // A keyboard pan can move either edge inward even as the viewport grows.
   const shifted=viewport?.scale===1&&(top>previousTop||top+next<previousTop+previousHeight);
   if(next<previousHeight||shifted){
    const active=document.activeElement;
    if(active===search)revealSearch();
    else if(filters.includes(active))revealFilter(active);
   }
   previousHeight=next;
   previousTop=top;
  };
  (viewport||window).addEventListener('resize',checkViewport);
  viewport?.addEventListener('scroll',checkViewport,{passive:true});
 }
 const empty=document.createElement('div');
 empty.className='chronicle-empty';
 empty.textContent='没有符合条件的研究记录。';
 const reset=document.createElement('button');
 reset.type='button';
 reset.textContent='显示全部记录';
 empty.append(reset);
 timeline.after(empty);
 const status=document.createElement('span');
 status.className='chronicle-sr-only';
 status.setAttribute('role','status');
 status.setAttribute('aria-atomic','true');
 if(count)count.after(status);

 let category='all',composing=false,announceTimer,historyTimer;
 const selected=()=>filters.find(button=>button.dataset.filter===category);
 // A category change during IME composition may only reuse the committed query.
 const searchText=()=>composing?(new URLSearchParams(location.search).get('research')||''):search.value;
 const update=()=>{
  const terms=searchText().normalize('NFKC').trim().toLowerCase().split(/\s+/).filter(Boolean);
  let visible=0;
  filters.forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.filter===category)));
  items.forEach(item=>{
   const cats=(item.dataset.categories||'').split(/\s+/);
   const text=((item.dataset.search||'')+' '+item.textContent).normalize('NFKC').toLowerCase();
   const show=(category==='all'||cats.includes(category))&&terms.every(term=>text.includes(term));
   if(!show&&item.contains(document.activeElement))search.focus({preventScroll:true});
   item.hidden=!show;
   if(show)visible++;
  });
  const message='显示 '+visible+' / '+items.length+' 条研究记录';
  if(count&&count.textContent!==message)count.textContent=message;
  empty.classList.toggle('is-visible',visible===0);
  clearTimeout(announceTimer);
  if(status.textContent!==message)announceTimer=setTimeout(()=>{status.textContent=message},300);
 };

 // Keep filters in the URL, and the return point only in this history entry.
 const position=homeFocus=>({homeFocus,homeY:window.scrollY});
 const remember=focus=>history.replaceState({...history.state,...position(focus)},'');
 const commit=focus=>{
  clearTimeout(historyTimer);
  const url=new URL(location.href);
  const query=searchText().trim();
  if(query)url.searchParams.set('research',query);
  else url.searchParams.delete('research');
  if(category!=='all')url.searchParams.set('topic',category);
  else url.searchParams.delete('topic');
  url.hash='chronicle';
  if(url.href===location.href)return;
  remember(focus);
  history.pushState(position(focus),'',url);
 };
 const edit=()=>{
  update();
  clearTimeout(historyTimer);
  historyTimer=setTimeout(()=>commit('search'),500);
 };
 filters.forEach(button=>{
  // A tap can end composition by moving focus before the filter click.
  button.addEventListener('mousedown',event=>{
   if(event.button===0&&composing&&document.activeElement===search)event.preventDefault();
  });
  button.addEventListener('click',()=>{
   if(button.dataset.filter===category)return;
   category=button.dataset.filter;
   update();
   commit('filter');
  });
 });
 reset.addEventListener('click',()=>{
  composing=false;
  search.value='';
  category='all';
  update();
  search.focus();
  commit('search');
 });
 const startComposition=()=>{composing=true;clearTimeout(historyTimer)};
 search.addEventListener('compositionstart',startComposition);
 search.addEventListener('compositionend',()=>{composing=false;edit()});
 // Chromium can clear a search field on Escape without sending compositionend.
 search.addEventListener('search',event=>{
  if(!composing||!event.isTrusted||search.value!=='')return;
  composing=false;
  update();
  if(new URLSearchParams(location.search).has('research'))commit('search');
 });
 search.addEventListener('input',event=>{
  if(event.isComposing)startComposition();
  else if(!composing)edit();
 });
 document.addEventListener('keydown',event=>{
  if(composing||event.isComposing||event.keyCode===229||event.defaultPrevented||document.body.classList.contains('modal-open'))return;
  const target=event.target;
  const editing=target instanceof HTMLElement&&(target.isContentEditable||/^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));
  if(event.key==='/'&&!editing&&!event.ctrlKey&&!event.metaKey&&!event.altKey){
   event.preventDefault();
   search.focus({preventScroll:true});
   search.scrollIntoView({block:'center',behavior:'instant'});
  }
  if(event.key==='Escape'&&target===search&&search.value){
   event.preventDefault();
   search.value='';
   update();
   commit('search');
  }
 });

 const evidence=document.querySelector('.contract-evidence');
 const notes=document.querySelector('.archive-heading a');
 const restore=event=>{
  clearTimeout(historyTimer);
  composing=false;
  const url=new URL(location.href);
  const target=document.getElementById(url.hash.slice(1));
  category=url.searchParams.get('topic');
  if(!selected())category='all';
  search.value=url.searchParams.get('research')||'';
  update();
  const focus=event?.state?.homeFocus;
  const previous={search,filter:selected(),evidence,notes};
  if(Object.hasOwn(previous,focus)){
   // Fragment navigation can refocus the section after popstate.
   const state=history.state;
   requestAnimationFrame(()=>{
    if(history.state!==state)return;
    if(Number.isFinite(state.homeY))window.scrollTo({top:state.homeY,behavior:'instant'});
    // A restored scroll position can hide an already focused field after a resize.
    if(focus==='search'&&document.activeElement===search)revealSearch?.();
    else previous[focus]?.focus({preventScroll:true});
   });
   return;
  }
  if(target?.matches('.timeline-more')){
   const item=target.closest('.timeline-item');
   // An explicit detail link takes precedence over filters hiding its evidence.
   if(item.hidden){
    category='all';
    search.value='';
    url.searchParams.delete('research');
    url.searchParams.delete('topic');
    history.replaceState(history.state,'',url);
    update();
   }
   const toggle=item.querySelector('.timeline-toggle');
   if(!item.classList.contains('is-open'))toggle.click();
   // The browser follows the initial fragment after deferred scripts run.
   const active=document.activeElement;
   requestAnimationFrame(()=>{
    if(location.hash!==url.hash||!item.classList.contains('is-open'))return;
    if(document.activeElement!==active&&document.activeElement!==document.body)return;
    toggle.focus({preventScroll:true});
    toggle.scrollIntoView({block:'center',behavior:'instant'});
   });
  }else if(target?.matches('[tabindex="-1"]')&&(event||document.activeElement===document.body)){
   target.focus({preventScroll:true});
  }
 };
 for(const link of [notes,evidence]){
  link?.addEventListener('click',event=>{
   if(event.defaultPrevented||event.button||event.metaKey||event.ctrlKey||event.altKey||event.shiftKey)return;
   if(link.hash!==location.hash)remember(link===notes?'notes':'evidence');
   if(link===evidence){
    event.preventDefault();
    if(link.hash!==location.hash)history.pushState(null,'',link.hash);
    restore();
   }
  });
 }
 window.addEventListener('popstate',restore);
 if(location.search||location.hash)restore();
})();
;
(function(){
  let enhancementAttempted=false;
 const load=()=>{
   if(enhancementAttempted||document.querySelector('script[data-teyvat-enhancements]'))return;
   enhancementAttempted=true;
  const script=document.createElement('script');
     script.src='./assets/site-enhancements.js?v=1004';
  script.async=true;
  script.dataset.teyvatEnhancements='true';
   script.addEventListener('error',()=>script.remove(),{once:true});
  document.head.appendChild(script);
 };
 const connection=navigator.connection;
 const rtt=Number(connection?.rtt);
 const downlink=Number(connection?.downlink);
 const constrained=connection?.saveData||/^(slow-2g|2g)$/.test(connection?.effectiveType||'')||
   (Number.isFinite(rtt)&&rtt>=800)||(Number.isFinite(downlink)&&downlink>0&&downlink<1.25);
 if(constrained){
  const events=['pointerdown','keydown','focusin','scroll','touchstart'];
  const onIntent=()=>{
   events.forEach(event=>window.removeEventListener(event,onIntent));
   load();
  };
  events.forEach(event=>window.addEventListener(event,onIntent,{once:true,passive:true}));
 }else if(typeof window.requestIdleCallback==='function')window.requestIdleCallback(load,{timeout:1800});
 else window.addEventListener('load',()=>setTimeout(load,900),{once:true});
})();

/* Keep floating controls clear of the narrow constellation. */
(function () {
  const chart = document.querySelector('#profile .constellation');
  if (!chart || !('IntersectionObserver' in window)) return;
  const observer = new IntersectionObserver(entries => {
    document.body.toggleAttribute('data-chart-visible', entries[entries.length - 1].isIntersecting);
  }, { rootMargin: '-16px 0px 0px' });
  observer.observe(chart);
})();


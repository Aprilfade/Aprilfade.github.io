(function(){
 const art=document.querySelector('.art');
 if(!art)return;
 const motion=window.matchMedia('(prefers-reduced-motion: reduce)');
 const pointer=window.matchMedia('(hover:hover) and (pointer:fine)');
 let frame=0,latest=null;
 const enabled=()=>!motion.matches&&pointer.matches&&!document.hidden;
 const reset=()=>{
  if(frame)cancelAnimationFrame(frame);
  frame=0;latest=null;
  art.style.removeProperty('--parallax-x');
  art.style.removeProperty('--parallax-y');
 };
 art.addEventListener('pointermove',e=>{
  if(!enabled()||e.pointerType==='touch')return;
  latest={x:e.clientX,y:e.clientY};
  if(frame)return;
  frame=requestAnimationFrame(()=>{
   frame=0;
   if(!enabled()||!latest)return;
   const r=art.getBoundingClientRect();
   if(!r.width||!r.height)return;
   const x=Math.max(-.5,Math.min(.5,(latest.x-r.left)/r.width-.5));
   const y=Math.max(-.5,Math.min(.5,(latest.y-r.top)/r.height-.5));
   art.style.setProperty('--parallax-x',(x*9).toFixed(1)+'px');
   art.style.setProperty('--parallax-y',(y*7).toFixed(1)+'px');
  });
 },{passive:true});
 ['pointerleave','pointercancel'].forEach(event=>art.addEventListener(event,reset));
 [motion,pointer].forEach(query=>query.addEventListener('change',reset));
 document.addEventListener('visibilitychange',reset);
 window.addEventListener('pagehide',reset);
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
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&panel.classList.contains('is-open'))close(true)});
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
(function(){
 document.addEventListener('teyvat:section',e=>{
  if(typeof window.setPaimonSection==='function')window.setPaimonSection(e.detail.id);
 });
})();
;
(function(){
 const buttons=[...document.querySelectorAll('[data-region-choice]')];
 if(!buttons.length)return;
 const names={mondstadt:'蒙德',liyue:'璃月',inazuma:'稻妻',sumeru:'须弥',fontaine:'枫丹',natlan:'纳塔',snezhnaya:'至冬'};
 const status=document.getElementById('regionStatus');
 const valid=buttons.map(b=>b.dataset.regionChoice);
 let current='mondstadt';try{current=localStorage.getItem('teyvat-region')||'mondstadt'}catch(e){}
 if(!valid.includes(current))current='mondstadt';
 const apply=(region,announce=false)=>{
  document.body.dataset.region=region;
  buttons.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.regionChoice===region)));
  if(status)status.textContent=(announce?'已切换至：':'当前国度氛围：')+(names[region]||region);
 };
 apply(current);
 const selectRegion=region=>{
  if(!valid.includes(region))return;
  current=region;apply(current,true);
  try{localStorage.setItem('teyvat-region',current)}catch(e){}
 };
 buttons.forEach((b,index)=>{
  b.addEventListener('click',()=>selectRegion(b.dataset.regionChoice));
  b.addEventListener('keydown',event=>{
   const moves={ArrowRight:1,ArrowDown:1,ArrowLeft:-1,ArrowUp:-1};
   let nextIndex=index;
   if(event.key in moves)nextIndex=(index+moves[event.key]+buttons.length)%buttons.length;
   else if(event.key==='Home')nextIndex=0;
   else if(event.key==='End')nextIndex=buttons.length-1;
   else return;
   event.preventDefault();
   const target=buttons[nextIndex];
   target.focus();
   target.click();
  });
 });
 window.addEventListener('storage',event=>{
  if(event.key!=='teyvat-region'||!valid.includes(event.newValue))return;
  current=event.newValue;apply(current);
 });
})();
;
(function(){
 const search=document.getElementById('chronicleSearch');
 const filters=[...document.querySelectorAll('[data-filter]')];
 const items=[...document.querySelectorAll('.timeline-item')];
 const count=document.getElementById('chronicleCount');
 const empty=document.createElement('div');empty.className='chronicle-empty';empty.textContent='没有找到符合条件的研究记录。试试其他关键词或切换筛选分类。';
 const status=document.createElement('span');status.className='chronicle-sr-only';status.setAttribute('role','status');status.setAttribute('aria-live','polite');status.setAttribute('aria-atomic','true');
 let announceTimer=0,lastAnnounced='';
 const timeline=document.querySelector('#chronicle .timeline');if(!search||!timeline)return;timeline.after(empty);if(count)count.after(status);
 let category='all';
 const update=()=>{const tokens=search.value.normalize('NFKC').trim().toLowerCase().split(/\s+/).filter(Boolean);let visible=0;
  items.forEach(item=>{const cats=(item.dataset.categories||'').split(/\s+/);const hay=((item.dataset.search||'')+' '+item.textContent).normalize('NFKC').toLowerCase();const show=(category==='all'||cats.includes(category))&&tokens.every(token=>hay.includes(token));if(!show&&item.contains(document.activeElement))search.focus({preventScroll:true});item.hidden=!show;if(show)visible++});
  const message='显示 '+visible+' / '+items.length+' 条研究记录';if(count&&count.textContent!==message)count.textContent=message;empty.classList.toggle('is-visible',visible===0);
  clearTimeout(announceTimer);
  if(message!==lastAnnounced)announceTimer=setTimeout(()=>{status.textContent=message;lastAnnounced=message},300);
 };
 filters.forEach(button=>button.addEventListener('click',()=>{category=button.dataset.filter;filters.forEach(b=>b.setAttribute('aria-pressed',String(b===button)));update()}));
 let composing=false;
 search.addEventListener('compositionstart',()=>{composing=true});
 search.addEventListener('compositionend',()=>{composing=false;update()});
 search.addEventListener('input',event=>{if(!composing&&!event.isComposing)update()});
 document.addEventListener('keydown',event=>{
  if(composing||event.isComposing||event.keyCode===229||event.defaultPrevented||document.body.classList.contains('modal-open'))return;
  const target=event.target;
  const editing=target instanceof HTMLElement&&(target.isContentEditable||/^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));
  if(event.key==='/'&&!editing&&!event.ctrlKey&&!event.metaKey&&!event.altKey){event.preventDefault();search.focus()}
  if(event.key==='Escape'&&document.activeElement===search&&search.value){search.value='';update()}
 });
 const initializeResults=()=>{
  if('requestIdleCallback' in window)requestIdleCallback(update,{timeout:1000});
  else setTimeout(update,250);
 };
 if(document.readyState==='complete')initializeResults();
 else window.addEventListener('load',initializeResults,{once:true});
})();
;
(function(){
 const fill=document.getElementById('scrollProgressFill');
 const sections=['home','profile','groups','archive','chronicle','elements'].map(id=>document.getElementById(id)).filter(Boolean);
 const navLinks=[...document.querySelectorAll('.nav-links a[href^="#"]')];
 let ticking=false,measuring=false,activeId=null,maxScroll=0;
 const mark=id=>{
  if(!id||id===activeId)return;
  activeId=id;window.currentTeyvatSection=id;
  navLinks.forEach(link=>{if(link.getAttribute('href')==='#'+id)link.setAttribute('aria-current','location');else link.removeAttribute('aria-current')});
  document.dispatchEvent(new CustomEvent('teyvat:section',{detail:{id}}));
 };
 const measure=()=>{
  measuring=false;
  maxScroll=Math.max(0,document.documentElement.scrollHeight-window.innerHeight);
  schedule();
 };
 const paint=()=>{
  ticking=false;
  const progress=maxScroll>0?Math.min(1,Math.max(0,window.scrollY/maxScroll)):0;
  if(fill)fill.style.transform='scaleX('+progress.toFixed(4)+')';
  if(maxScroll>0&&window.scrollY>=maxScroll-2)mark(sections[sections.length-1]?.id);
 };
 const schedule=()=>{if(!ticking){ticking=true;requestAnimationFrame(paint)}};
 const scheduleMeasure=()=>{
  if(measuring)return;
  measuring=true;
  requestAnimationFrame(measure);
 };
 if('IntersectionObserver' in window){
  const observer=new IntersectionObserver(entries=>{
   const visible=entries.filter(entry=>entry.isIntersecting).sort((a,b)=>a.boundingClientRect.top-b.boundingClientRect.top);
   if(visible.length)mark(visible[0].target.id);
  },{rootMargin:'-28% 0px -60% 0px',threshold:0});
  sections.forEach(section=>observer.observe(section));
 }else{
  const updateActive=()=>{
   const marker=window.innerHeight*.28;
   let current=sections[0];
   sections.forEach(section=>{if(section.getBoundingClientRect().top<=marker)current=section});
   if(current)mark(current.id);
  };
  window.addEventListener('scroll',updateActive,{passive:true});
 }
 window.addEventListener('scroll',schedule,{passive:true});
 window.addEventListener('resize',scheduleMeasure,{passive:true});
 window.addEventListener('pageshow',()=>{scheduleMeasure();schedule()},{passive:true});
 window.addEventListener('load',scheduleMeasure,{once:true});
 window.addEventListener('hashchange',schedule);
 if('ResizeObserver' in window){
  const resizeObserver=new ResizeObserver(scheduleMeasure);
  resizeObserver.observe(document.body);
 }
 scheduleMeasure();
})();
;
(function(){
 const button=document.getElementById('paimonCompanion');
 const bubble=document.getElementById('companionBubble');
 const hero=document.getElementById('home');
 if(!button||!bubble||!hero)return;
 let hideTimer=0,ticking=false;
 const close=()=>{clearTimeout(hideTimer);hideTimer=0;bubble.classList.remove('is-visible');button.setAttribute('aria-expanded','false')};
 const updateVisibility=()=>{
  ticking=false;
  const visible=hero.getBoundingClientRect().bottom<=0&&window.scrollY>260;
  if(!visible){
   close();
   if(document.activeElement===button){
    const main=document.getElementById('main-content');
    if(main)main.focus({preventScroll:true});
   }
  }
  button.classList.toggle('is-visible',visible);
 };
 const schedule=()=>{if(!ticking){ticking=true;requestAnimationFrame(updateVisibility)}};
 ['scroll','resize','pageshow','load'].forEach(event=>window.addEventListener(event,schedule,{passive:true}));
 updateVisibility();
 button.addEventListener('click',()=>{
  if(!button.classList.contains('is-visible'))return;
  if(bubble.classList.contains('is-visible')){close();return}
  bubble.textContent=typeof window.getPaimonReply==='function'?window.getPaimonReply():'旅行者，派蒙一直都在哦！';
  bubble.classList.add('is-visible');button.setAttribute('aria-expanded','true');
  clearTimeout(hideTimer);hideTimer=setTimeout(close,4800);
 });
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&bubble.classList.contains('is-visible')){close();if(button.classList.contains('is-visible'))button.focus()}});
 document.addEventListener('click',e=>{if(!button.contains(e.target)&&!bubble.contains(e.target))close()});
})();
;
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
 mobile.addEventListener('change',()=>setExpanded(false));
})();
;
(function(){
 const meta=document.getElementById('themeColorMeta');
 if(!meta)return;
 const colors={day:'#f6f0e1',night:'#263b35'};
 const update=()=>{const night=document.body.dataset.mode==='night';meta.setAttribute('content',night?colors.night:colors.day)};
 update();
 const observer=new MutationObserver(update);
 observer.observe(document.body,{attributes:true,attributeFilter:['data-mode']});
})();
;
(function(){
 const hero=document.querySelector('.hero');
 if(!hero||!('IntersectionObserver' in window))return;
 const observer=new IntersectionObserver(entries=>{
  for(const entry of entries){
   const offscreen=!entry.isIntersecting;
   hero.toggleAttribute('data-offscreen',offscreen);
   document.body.setAttribute('data-hero-offscreen',String(offscreen));
  }
 },{rootMargin:'80px'});
 observer.observe(hero);
})();
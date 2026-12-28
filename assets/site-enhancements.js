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
 const storageKey='teyvat-region';
  const hasModifier=event=>event.altKey||event.ctrlKey||event.metaKey||event.shiftKey;
 let storage;
 try{storage=window.localStorage}catch(e){}
 const readRegion=()=>{
  let value;
  try{value=storage?.getItem(storageKey)}catch(e){}
  return valid.includes(value)?value:valid[0];
 };
 const apply=(region,announce=false)=>{
  document.body.dataset.region=region;
  buttons.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.regionChoice===region)));
  if(status)status.textContent=(announce?'已切换至：':'当前国度氛围：')+(names[region]||region);
 };
  apply(readRegion());
 const selectRegion=region=>{
  if(!valid.includes(region))return;
  apply(region,true);
  try{storage?.setItem(storageKey,region)}catch(e){}
 };
 buttons.forEach((b,index)=>{
   b.addEventListener('click',event=>{
    if(hasModifier(event))return;
    selectRegion(b.dataset.regionChoice);
   });
  b.addEventListener('keydown',event=>{
    if(hasModifier(event))return;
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
  if(!storage||event.storageArea!==storage)return;
  if(event.key===null||event.key===storageKey)apply(readRegion());
 });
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

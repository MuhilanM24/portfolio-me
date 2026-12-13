'use strict';
function portfolioScroll(reduced){
  const main=document.querySelector('#top');
  const hero=main.querySelector('.hero');
  const progressBar=document.querySelector('.reading-progress');
  const links=[...document.querySelectorAll('header a[href^="#"]:not(.mark)')];
  const sections=links.map(a=>document.querySelector(a.hash));
  const bio=main.querySelector('.bio p');
  const track=main.querySelector('.ribbon-track');
  const timeline=main.querySelector('.rows');
  const rows=timeline?[...timeline.children]:[];
  const gentle=document.body.dataset.motion==='gentle';
  const cards=[...main.querySelectorAll('#projects article')];
  const range=n=>Math.max(0,Math.min(1,n));
  const ease=t=>t*t*(3-2*t);
  const controller=new AbortController();
  const options={passive:true,signal:controller.signal};
  let frame=0,needsLayout=true,layout,selected=-2,marked=-1,filled=-1;
  // Offset positions ignore the animated transforms. Measure only when layout changes.
  function topOf(el){
    let top=0;
    for(let node=el;node;node=node.offsetParent)top+=node.offsetTop;
    return top;
  }
  function measure(){
    const rect=el=>({top:topOf(el),height:el?.offsetHeight||0});
    layout={
      stacked:matchMedia("(max-width:800px)").matches, heroHeight:hero.offsetHeight, maxScroll:Math.max(1,document.documentElement.scrollHeight-innerHeight),
      sections:sections.map(s=>s.offsetHeight?topOf(s):Infinity), bio:rect(bio),
      ribbon:rect(track),timeline:rect(timeline), dots:rows.map(row=>topOf(row)+37),
      cards:cards.map(card=>{
        const devices=card.querySelector('.pair');
        return {...rect(card), devices:devices?rect(devices):null};
      })
    };
    needsLayout=false;
  }
  // Keep text, spaces and punctuation intact for copying and screen readers.
  const words=[];
  if(bio && !gentle && bio.textContent.length<=900){
    const nodes=bio.textContent.split(/(\s+)/).map(part=>{
      if(!part.trim())return document.createTextNode(part);
      const span=document.createElement('span');
      span.textContent=part;
      words.push(span);
      return span;
    });
    bio.replaceChildren(...nodes);
  }
  for(const group of main.querySelectorAll('.tags')){
    [...group.children].forEach((tag,i)=>tag.style.setProperty('--delay',Math.min(i,6)*45+'ms'));
  }
  // Leaving below the fold prepares a section for another pass on the way down.
  let observer;
  if('IntersectionObserver' in window){
    observer=new IntersectionObserver(entries=>{
      for(const entry of entries){
        if(entry.isIntersecting)entry.target.classList.add('enter');
        else if(entry.boundingClientRect.top>innerHeight*.9)entry.target.classList.remove('enter');
      }
    },{rootMargin:'0px 0px -4% 0px'});
    for(const node of main.querySelectorAll('.chapter,.facts,.tags,dl.skills>div,.rows>div,.contact-intro li,.cform,.pair-box')){
      observer.observe(node);
    }
  }
  function update(){
    frame=0;
    if(controller.signal.aborted)return;
    if(needsLayout)measure();
    const y=Math.max(0,window.scrollY), h=innerHeight;
    const index=layout.sections.findLastIndex(top=>top<=y+Math.min(250,h*.36));
    if(index!==selected){
      links.forEach((link,i)=>{
        if(i===index)link.setAttribute('aria-current','location');
        else link.removeAttribute('aria-current');
      });
      selected=index;
    }
    if(reduced.matches)return;
    progressBar.style.transform='scaleX('+range(y/layout.maxScroll)+')';
    const departure=gentle?0:range(y/layout.heroHeight);
    hero.style.setProperty('--intro-y',(-departure*(layout.stacked?9:42)).toFixed(1)+'px');
    hero.style.setProperty('--photo-y',(departure*(layout.stacked?28:Math.min(110,h*.14))).toFixed(1)+'px');
    hero.style.setProperty('--photo-size',(1-departure*.09).toFixed(4));
    hero.style.setProperty('--pitch',(departure*22).toFixed(2)+'deg');
    hero.style.setProperty('--depth',(-departure*82).toFixed(1)+'px');

    const amount=range((y+h*.88-layout.bio.top)/(layout.bio.height+h*.13));
    const count=Math.ceil(words.length*amount);
    if(filled!==count){
      for(let i=0;i<words.length;i++){
        if(filled<0 || (i<filled)!==(i<count)){
          words[i].style.color=i<count?'inherit':'color-mix(in srgb,var(--ink) 58%,var(--paper))';
        }
      }
      filled=count;
    }
    const ribbon=range((y+h-layout.ribbon.top)/(h+layout.ribbon.height));
    if(track && !gentle)track.style.transform='translate3d('+(-4-ribbon*45).toFixed(2)+'vw,0,0)';

    if(!gentle)cards.forEach((card,i)=>{
      const box=layout.cards[i];
      if(box.top+box.height<y-200||box.top>y+h+200)return;
      const enter=range((box.top-y-h*.5)/(h*.55));
      const leave=range((y+h*.29-box.top-box.height)/(h*.38));
      const tilt=ease(enter)-ease(leave);
      card.style.setProperty('--angle',(tilt*15).toFixed(2)+'deg');
      card.style.setProperty('--depth',(-Math.abs(tilt)*138).toFixed(1)+'px');
      card.style.setProperty('--shift',(tilt*38).toFixed(1)+'px');
      if(box.devices){
        const travel=range((y+h-box.devices.top)/(h+box.devices.height));
        card.style.setProperty('--fold',(17+Math.abs(travel-.5)*58).toFixed(1)+'deg');
        card.style.setProperty('--drift',((.5-travel)*51).toFixed(1)+'px');
      }
    });

    if(!timeline)return;
    const line=y+h*.65;
    const fraction=range((line-layout.timeline.top)/Math.max(1,layout.timeline.height));
    timeline.style.setProperty('--travel',fraction.toFixed(4));
    const current=layout.dots.findLastIndex(center=>center<=line);
    if(current!==marked){
      rows.forEach((row,i)=>row.classList.toggle('passed',i<=current));
      marked=current;
    }
  }
  function schedule(){
    if(!frame&&!controller.signal.aborted)frame=requestAnimationFrame(update);
  }
  function remeasure(){needsLayout=true;schedule();}
  const resize='ResizeObserver' in window?new ResizeObserver(remeasure):null;
  resize?.observe(main);
  for(const card of cards){
    card.addEventListener('pointermove',e=>{
      if(gentle || reduced.matches || e.pointerType!=='mouse')return;
      const rect=card.getBoundingClientRect();
      card.style.setProperty('--pan',(3*((e.clientX-rect.left)/rect.width-.5)).toFixed(2)+'deg');
    },options);
    card.addEventListener('pointerleave',()=>card.style.removeProperty('--pan'),options);
  }
  window.addEventListener('scroll',schedule,options);
  window.addEventListener('resize',remeasure,options);
  window.addEventListener('pageshow',remeasure,options);
  reduced.addEventListener('change',remeasure,options);
  document.fonts.ready.then(remeasure);
  remeasure();
  return ()=>{
    controller.abort();
    cancelAnimationFrame(frame);
    observer?.disconnect();
    resize?.disconnect();
  };
}

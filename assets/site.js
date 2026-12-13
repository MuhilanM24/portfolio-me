const WEB3FORMS_ACCESS_KEY = "e9af89a4-d893-455e-a90c-1215f0d4dee4";
const toggle = document.getElementById('toggle');
const menu = document.getElementById('menu');
const motion=document.body.dataset.motion;
const reduced=motion==='off'?matchMedia('all'):matchMedia('(prefers-reduced-motion: reduce)');
function showMenu(open) {
  if (!toggle) return;
  menu.classList.toggle('open', open);
  toggle.setAttribute('aria-expanded', open);
  toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  toggle.querySelector('path').setAttribute('d', open ? 'M4 4l16 16M4 20 20 4' : 'M2 8h20M2 16h20');
}
toggle?.addEventListener('click', () => showMenu(!menu.classList.contains('open')));
document.addEventListener('click', e => {
  if (toggle && !toggle.contains(e.target) && menu.classList.contains('open')) showMenu(false);
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && menu.classList.contains('open')) {
    showMenu(false);
    toggle.focus();
  }
});
matchMedia('(max-width:800px)').addEventListener('change', () => showMenu(false));

const clamp = v => Math.max(-1, Math.min(1, v));
const stopScrolling = portfolioScroll(reduced);

// Track the pointer relative to the stationary stage so the tilted image never
// changes its own input coordinates. Ease to rest and sleep between movements.
function trackPortrait(){
  const hero=document.querySelector('.hero');
  const stage=hero.querySelector('.stage');
  const tilt=stage.querySelector('.tilt');
  const listeners=new AbortController();
  const options={passive:true,signal:listeners.signal};
  let x=0,y=0,lift=0,tx=0,ty=0,targetLift=0,frame=0,previous=0;
  function draw(time){
    const step=1-Math.exp(-Math.min(60,previous?time-previous:16)/95);
    previous=time;
    x+=(tx-x)*step;
    y+=(ty-y)*step;
    lift+=(targetLift-lift)*step;
    const moving=Math.max(Math.abs(tx-x),Math.abs(ty-y),Math.abs(targetLift-lift))>.002;
    if(!moving){x=tx;y=ty;lift=targetLift;}
    if(lift===0 && !moving)tilt.removeAttribute('style');
    else {
      tilt.style.transform='translate3d('+(x*7)+'px,'+(y*5-lift*5)+'px,'+(lift*23)+'px) rotateY('+(x*10)+'deg) rotateX('+(-y*7)+'deg)';
      tilt.style.setProperty('--light-x',(50+x*58)+'%');
      tilt.style.setProperty('--light-y',(50+y*58)+'%');
      tilt.style.setProperty('--gloss',lift.toFixed(3));
      tilt.style.setProperty('--shadow-x',(-x*16)+'px');
      tilt.style.setProperty('--shadow-y',(20+lift*10-y*10)+'px');
    }
    frame=moving?requestAnimationFrame(draw):0;
    if(!moving)previous=0;
  }
  function schedule(){
    if(!frame)frame=requestAnimationFrame(draw);
  }
  function reset(){
    tx=ty=targetLift=0;
    if(reduced.matches || document.hidden){
      cancelAnimationFrame(frame);
      frame=previous=x=y=lift=0;
      tilt.removeAttribute('style');
    }else if(x||y||lift) schedule();
  }
  hero.addEventListener('pointermove',e=>{
    if(reduced.matches || (e.pointerType!=='mouse' && e.pointerType!=='pen'))return;
    const rect=stage.getBoundingClientRect();
    const dx=(e.clientX-rect.left)/rect.width*2-1;
    const dy=(e.clientY-rect.top)/rect.height*2-1;
    const distance=Math.max(0,Math.abs(dx)-1,Math.abs(dy)-1);
    targetLift=.28+.72/(1+distance*2);
    tx=clamp(dx)*targetLift;
    ty=clamp(dy)*targetLift;
    schedule();
  },options);
  hero.addEventListener('pointerleave',reset,options);
  hero.addEventListener('pointercancel',reset,options);
  window.addEventListener('blur',reset,options);
  window.addEventListener('scroll',reset,options);
  document.addEventListener('visibilitychange',reset,options);
  reduced.addEventListener('change',reset,options);
  return ()=>{listeners.abort();cancelAnimationFrame(frame);};
}
const stopPortrait=document.body.dataset.track==='true' && motion==='full' && document.querySelector('.stage')?trackPortrait():()=>{};

const form = document.getElementById('cform');
const note = document.getElementById('cnote');
const send = form.querySelector('[type="submit"]');
for (const field of form.querySelectorAll('[required]')) {
  field.addEventListener('input', () => {
    field.setCustomValidity(field.value && !field.value.trim() ? 'Please enter more than spaces.' : '');
  });
}
form.addEventListener('submit', async e => {
  e.preventDefault();
  if (send.disabled || !form.reportValidity()) return;
  const fields = Object.fromEntries([...new FormData(form)].map(([name, value]) => [name, value.trim()]));
  if (!fields.name || !fields.message) {
    note.textContent = 'Please enter a name and message.';
    return;
  }
  send.disabled = true;
  note.textContent = 'Sending…';
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), 20000);
  try {
    const response = await fetch('https://api.web3forms.com/submit', {
      method:'POST',
      headers:{'Content-Type':'application/json',Accept:'application/json'},
      body:JSON.stringify({
        access_key:WEB3FORMS_ACCESS_KEY,
        subject:'Portfolio message from ' + fields.name,
        ...fields
      }),
      signal:abort.signal
    });
    if (!response.ok || (await response.json()).success !== true) throw new Error('Message not confirmed');
    form.reset();
    note.textContent = 'Message sent. Thank you for getting in touch!';
  } catch {
    note.textContent = 'I couldn’t confirm delivery. Please try again or use the email link.';
  } finally {
    clearTimeout(timer);
    send.disabled = false;
  }
});

const gate = document.getElementById('pair-form');
const boxes = [...gate.querySelectorAll('input')];
const info = document.getElementById('pair-note');
let checking = false;
const shuffle = gate.querySelector('.shuffle');
const pairLinks = document.getElementById('pair-links');
let revealTimer, submitTimer;
let lastDigits = '';
function setContactVisibility(visible){
  pairLinks.hidden=!visible;
  shuffle.setAttribute('aria-expanded',String(visible));
  shuffle.setAttribute('aria-label',visible?'Show new random digits':'Show contact details and random digits');
  shuffle.title=visible?'Show new random digits':'Show contact details';
}
function syncPlaceholders(){
  boxes.forEach((input,i)=>{input.placeholder=lastDigits[i]||'•';});
}
function showRandom() {
  clearTimeout(revealTimer);
  if (checking || boxes.some(input=>input.value)) return;
  info.textContent='';
  if (pairLinks.hidden) {
    setContactVisibility(true);
    if (pairLinks.getBoundingClientRect().bottom > innerHeight-20) {
      pairLinks.scrollIntoView({block:'nearest',behavior:reduced.matches?'instant':'smooth'});
    }
  }
  let next;
  do {
    next = String(Math.floor(Math.random()*1000000)).padStart(6,'0');
  } while (next === lastDigits);
  lastDigits = next;
  // Only placeholders change. Generated digits can never trigger an API call.
  const delay = reduced.matches ? 0 : 95;
  boxes.forEach((input,i)=>{ input.placeholder = delay ? '•' : next[i]; });
  let i=0;
  function reveal(){
    boxes[i].placeholder = next[i];
    i++;
    if(i<boxes.length) revealTimer=setTimeout(reveal,delay);
  }
  if(delay) reveal();
}
shuffle.addEventListener('click',showRandom);
function afterEdit(){
  clearTimeout(submitTimer);
  clearTimeout(revealTimer);
  info.textContent='';
  syncPlaceholders();
  shuffle.disabled=boxes.some(input=>input.value);
  if(boxes.every(input=>/^\d$/.test(input.value))){
    submitTimer=setTimeout(verifyPasscode,180);
  }
}
function distribute(start,text){
  const digits=text.replace(/\D/g,'').slice(0,6);
  if(digits.length===6) start=0;
  for(let i=0;i<digits.length && start+i<6;i++) boxes[start+i].value=digits[i];
  boxes[Math.min(5,start+digits.length)].focus();
  afterEdit();
}
boxes.forEach((input,i)=>{
  input.addEventListener('focus',()=>input.select());
  input.addEventListener('click',()=>input.select());
  input.addEventListener('input',event=>{
    const text=event.data && event.data.length===1 ? event.data : input.value;
    input.value='';
    distribute(i,text);
  });
  input.addEventListener('paste',e=>{
    e.preventDefault();
    if (!input.readOnly) distribute(i,e.clipboardData.getData('text'));
  });
  input.addEventListener('keydown',e=>{
    if(input.readOnly) return;
    if(e.key==='Backspace' && !input.value && i>0){
      e.preventDefault();
      boxes[i-1].value='';
      boxes[i-1].focus();
      afterEdit();
    }
    if(e.key==='ArrowLeft' || e.key==='ArrowRight'){
      e.preventDefault();
      boxes[i+(e.key==='ArrowLeft'?-1:1)]?.focus();
    }
  });
});
function resetPairing(fresh=false){
  clearTimeout(submitTimer);
  clearTimeout(revealTimer);
  if(fresh){
    lastDigits='';
    setContactVisibility(false);
  }
  gate.reset();
  boxes.forEach(input=>{input.readOnly=false;});
  checking=shuffle.disabled=false;
  gate.removeAttribute('aria-busy');
  info.textContent='';
  syncPlaceholders();
}
gate.addEventListener('submit', e=>{
  e.preventDefault();
  verifyPasscode();
});
async function verifyPasscode(){
  clearTimeout(submitTimer);
  if(checking || !gate.checkValidity()) return;
  checking=shuffle.disabled=true;
  gate.setAttribute('aria-busy','true');
  boxes.forEach(input=>{input.readOnly=true;});
  info.textContent='Checking passcode…';
  try{
    const result=await api('pair',{code:boxes.map(el=>el.value).join('')});
    if (result.next==='/admin') {
      info.textContent='Signed in. Opening the editor…';
      location.assign('/admin');
      return;
    }
    if (result.next!=='/login' || !result.loginCard) {
      throw new Error('Please refresh this page and try again.');
    }
    // Use the server-rendered card from this response. An embedded browser can
    // block a session cookie during a separate navigation back to /login.
    const view=new DOMParser().parseFromString(result.loginCard,'text/html');
    const card=view.querySelector('main.login-card');
    if(!card) throw new Error('Couldn’t open sign-in. Please try again.');
    gate.reset();
    stopPortrait();
    stopScrolling();
    history.pushState({paired:true},'','/login');
    window.addEventListener('popstate',()=>location.reload(),{once:true});
    document.title='Admin sign-in · Portfolio';
    document.body.className='login-page';
    document.body.replaceChildren(card);
    window.scrollTo({top:0,behavior:'instant'});
    const heading=card.querySelector('h1');
    heading.tabIndex=-1;
    heading.focus({preventScroll:true});
    initLogin(result.configured);
  }catch(error){
    resetPairing();
    info.textContent=error.message;
    boxes[0].focus();
  }
}
window.addEventListener('pageshow',()=>resetPairing(true));
window.addEventListener('pagehide',()=>resetPairing(true));

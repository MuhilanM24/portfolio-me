import {defaults,palettes,labelLimit,contrast} from './design.js';
import {renderHome,validate,projectURL} from './render.js';
import {bindProjects} from './projects.js';
const byId=id=>document.getElementById(id);
const editor=byId('editor'), entries=byId('entries'), note=byId('save-note');
const save=byId('save'), add=byId('add'), discard=byId('discard'), dialog=byId('confirm');
const labels={
  title:'Browser tab title after your name',about:'About section',projects:'Projects section',skills:'Skills section',
  experience:'Experience section',education:'Experience subtitle (optional)',primary:'Projects button',contactButton:'Contact button',
  scroll:'Scroll prompt',projectLink:'Project link',studyLabel:'Education label',toolsLabel:'Tools label',seekingLabel:'Availability label',
  pairTitle:'Pairing heading',formTitle:'Contact form heading',submit:'Send button',back:'Back to top link',
  fullName:'Name label',emailName:'Email label',phoneName:'Phone label',messageName:'Message label',
  nameHint:'Name placeholder',emailHint:'Email placeholder',phoneHint:'Phone placeholder',messageHint:'Message placeholder'
};
const sections={
  theme:{name:'Theme',hint:'Choose a palette, then fine-tune the details.',fields:{}},
  layout:{name:'Layout',hint:'Choose what visitors see and in which order.',fields:{}},
  profile:{name:'Profile',hint:'Update your photo, introduction and About section.',fields:{
    name:['Display name',45],badge:['Availability',70],intro:['Introduction',300,2],sub:['What you’re looking for',800,3],
    about:['About',3000,5],study:['Studying',140],tools:['I use',200],seeking:['Looking for',140],footer:['Footer',180]
  }},
  projects:{name:'Projects',item:'project',hint:'The first project is featured. Visitors can open each card for details or go straight to the code.',fields:{
    title:['Project name',150],description:['Card summary',1200,3],
    longDescription:['Detailed description (optional)',8000,6],
    details:['Highlights, one per line (optional)',2500,3],
    tags:['Technologies, separated by commas (optional)',500],
    repoUrl:['Git repository URL (optional)',1000,'url'],
    url:['Live website URL (optional)',1000,'url'],illustration:['Show the two-phone illustration',0,'checkbox']
  }},
  skills:{name:'Skills',item:'skill group',hint:'Group related skills under one heading.',fields:{
    title:['Group name',100],details:['Skills and tools',600,2]
  }},
  experience:{name:'Experience',item:'entry',hint:'Manage internships, work experience and education.',fields:{
    when:['Date or category',120],title:['Role or qualification',160],details:['Details',1400,3]
  }},
  contact:{name:'Contact',hint:'Your email and social link appear when someone refreshes the pairing numbers. Web3Forms handles delivery separately.',fields:{
    title:['Heading',100],message:['Contact introduction',600,3],email:['Public email address',254,'email'],link:['Social profile URL',1000,'url']
  }},
  labels:{name:'Labels',hint:'Edit navigation titles, button text and headings.',fields:Object.fromEntries(Object.entries(labels).map(([key,label])=>[key,[label,labelLimit(key)]]))}
};
function optional(group,key){
  return (group==='projects'&&['details','tags','url','longDescription','repoUrl'].includes(key))||(group==='labels'&&key==='education');
}
let version, saved, draft, current='theme', busy=false;
const reset=byId('reset'), destination=byId('destination'), sample=byId('sample');
const small=matchMedia('(max-width:840px),(max-height:570px)');
const systemDark=matchMedia('(prefers-color-scheme:dark)');
let scheme=systemDark.matches?'dark':'light', screenMode=small.matches?'mobile':'desktop';
let template='', frameReady=false, loadingFrame=false, pending, jump='top', updatingPhoto=false;
const previewNote=byId('preview-note');
const previewHint='Scroll to review the layout. Motion plays on the portfolio.';
function fit(){
  const board=byId('board'),screen=byId('screen');
  const w=board.clientWidth-26,h=board.clientHeight-26;
  if(w<1||h<1)return;
  const phone=screenMode==='mobile',wide=phone?390:1280;
  const scale=Math.min(w/wide,h/(phone?740:710),1);
  const tall=phone?Math.min(844,Math.floor(h/scale)):Math.min(1000,Math.floor(h/scale));
  screen.style.width=wide*scale+'px';screen.style.height=tall*scale+'px';
  sample.style.width=wide+'px';sample.style.height=tall+'px';
  sample.style.transform='scale('+scale+')';
}
new ResizeObserver(fit).observe(byId('board'));
function goToSection(key){
  if(!frameReady)return;
  const doc=sample.contentDocument;
  const el=doc.getElementById(key);
  const top=key==='top'||!el?0:el.getBoundingClientRect().top+doc.documentElement.scrollTop-doc.querySelector('header').offsetHeight;
  sample.contentWindow.scrollTo({top,behavior:'instant'});
}
function updateDestinations(){
  const doc=sample.contentDocument;
  const shown=['top',...Array.from(doc.querySelectorAll('main section'),s=>s.id)];
  const last=jump||destination.value;
  const labels={top:'Home',...draft.labels,contact:'Contact'};
  destination.replaceChildren(...shown.map(key=>new Option(labels[key]||key,key)));
  destination.value=shown.includes(last)?last:'top';
  if(jump){
    const target=destination.value;
    jump=null;
    goToSection(target);
    doc.fonts.ready.then(()=>{if(destination.value===target)goToSection(target);});
  }
}
destination.onchange=()=>{
  sample.contentDocument?.querySelector('.project-dialog[open]')?.close();
  goToSection(destination.value);
};
function device(which){
  screenMode=which;
  for(const name of ['desktop','mobile'])byId(name).setAttribute('aria-pressed',String(name===which));
  fit();
  requestAnimationFrame(()=>goToSection(destination.value));
}
for(const name of ['desktop','mobile'])byId(name).onclick=()=>device(name);
device(screenMode);
function review(open){
  document.body.classList.toggle('review',open);
  byId('preview-toggle').setAttribute('aria-expanded',String(open));
  byId('preview-toggle').textContent=open?'Edit':'Preview';
  if(open){fit();requestAnimationFrame(()=>goToSection(destination.value));}
}
byId('preview-toggle').onclick=()=>review(!document.body.classList.contains('review'));
small.addEventListener('change',()=>{review(false);device(small.matches?'mobile':'desktop');});
function refreshPreview(){
  if(!draft||!template)return;
  // A blank field can be in progress. Keep the live draft separate from the validated save.
  const data=structuredClone(draft);
  if(data.theme.mode==='system')data.theme.mode=scheme;
  for(const key of Object.keys(data.labels))if(!data.labels[key].trim()&&key!=='education')data.labels[key]=defaults.labels[key];
  for(const row of data.projects){
    if(!row.title)row.title='Untitled project';
    if(!row.description)row.description='Add a description';
    for(const key of ['repoUrl','url']){
      if(row[key])try{row[key]=projectURL(row[key],key==='repoUrl');}catch{row[key]='';}
    }
  }
  try{if(new URL(data.contact.link).protocol!=='https:')data.contact.link=saved.contact.link;}catch{data.contact.link=saved.contact.link;}
  for(const row of [...data.skills,...data.experience]){
    if(!row.title)row.title='Untitled';
    if(!row.details)row.details='Add details';
    if('when' in row&&!row.when)row.when='Date';
  }
  let html;
  try{
    html=renderHome(template,data,byId('studio').nonce,true);
    previewNote.textContent=draft.theme.mode==='system'&&scheme!==(systemDark.matches?'dark':'light')?
      'Previewing '+scheme+' colors. The published page will follow each visitor’s device.':previewHint;
  }catch(err){previewNote.textContent=err.message;return;}
  if(!frameReady){
    if(loadingFrame)return;
    loadingFrame=true;
    sample.onload=()=>{
      if(!sample.contentDocument?.querySelector('.portfolio'))return;
      sample.onload=null;
      frameReady=true;
      refreshPreview();
    };
    sample.srcdoc=html;
    return;
  }
  const doc=sample.contentDocument;
  const next=new DOMParser().parseFromString(html,'text/html');
  const opened=doc.querySelector('.project-dialog[open]');
  const activeId=current==='projects'&&!jump?opened?.id:null;
  const previousScroll=opened?.querySelector('.project-content')?.scrollTop||0;
  const offset=doc.documentElement.scrollTop;
  doc.querySelector('style').textContent=next.querySelector('style').textContent;
  doc.body.replaceWith(doc.importNode(next.body,true));
  if(current==='contact'){
    doc.getElementById('pair-links').hidden=false;
    previewNote.textContent='The contact links are shown here for editing. Visitors reveal them with the refresh button.';
  }
  doc.body.querySelectorAll('form,a:not(.repo-link,.repo-action,.project-live),button:not(.close-project,.show-project)').forEach(element=>element.inert=true);
  // Only the validated project links are actionable in the scriptless preview.
  for(const link of doc.querySelectorAll('a.repo-link,a.repo-action,a.project-live')){
    link.onclick=e=>{
      e.preventDefault();
      if(link.protocol==='https:')window.open(link.href,'_blank','noopener,noreferrer');
    };
  }
  bindProjects(doc,true);
  for(const modal of doc.querySelectorAll('.project-dialog')){
    modal.addEventListener('close',()=>{if(!doc.querySelector('.project-dialog[open]'))previewNote.textContent=previewHint;});
  }
  const panel=activeId&&doc.getElementById(activeId);
  if(panel){
    panel.open=true;
    panel.querySelector('.project-content').scrollTop=previousScroll;
  }
  sample.contentWindow.scrollTo({top:offset,behavior:'instant'});
  updateDestinations();
}
function previewSoon(){
  clearTimeout(pending);
  pending=setTimeout(refreshPreview,95);
}
function sectionCard(title){
  const card=node('div','entry');
  if(title)card.append(node('h3','',title));
  entries.append(card);
  return card;
}
function group(label,...children){
  const wrap=node('div','fieldset');
  if(label)wrap.append(node('span','',label));
  wrap.append(...children);return wrap;
}
function segment(label,options,value,update){
  const wrap=node('div','segment');
  wrap.setAttribute('role','group');wrap.setAttribute('aria-label',label);
  for(const [key,text] of Object.entries(options)){
    const choice=button(text,'',()=>{
      for(const other of wrap.children)other.setAttribute('aria-pressed',String(other===choice));
      update(key);
    });
    choice.setAttribute('aria-pressed',String(key===value));wrap.append(choice);
  }
  return wrap;
}
function dropdown(row,key,label,options){
  const wrap=node('label','',label),select=node('select');
  select.dataset.field=key;
  for(const [value,text] of Object.entries(options))select.add(new Option(text,value));
  select.value=row[key];
  select.onchange=()=>{row[key]=select.value;sync();};
  wrap.append(select);return wrap;
}
function flag(row,key,label){return field(row,key,[label,0,'checkbox']);}
function backupControls(){
  const box=sectionCard('Portfolio backup');
  const actions=node('div','tools');
  const download=button('Export draft','btn',()=>{
    try{
      const text=JSON.stringify(validate(draft),null,2);
      const link=node('a');
      link.href=URL.createObjectURL(new Blob([text],{type:'application/json'}));
      link.download='initial.json';link.click();
      setTimeout(()=>URL.revokeObjectURL(link.href),5000);
    }catch(error){say(error.message,true);}
  });
  const file=node('input');file.type='file';file.hidden=true;file.accept='application/json,.json';file.setAttribute('aria-label','Portfolio JSON');
  const upload=button('Import draft','btn',()=>file.click());
  file.onchange=async()=>{
    const source=file.files[0];if(!source)return;
    try{
      if(source.size>3*1024*1024)throw Error('Choose a portfolio file smaller than 3 MB.');
      const data=validate(JSON.parse(await source.text()));
      ask('Load this portfolio?','This replaces your draft, including unsaved edits. Review the changes before saving.','Import draft',()=>{
        draft=data;jump='top';scheme=systemDark.matches?'dark':'light';render();sync();window.scrollTo({top:0,behavior:'instant'});
      });
    }catch(error){say(error instanceof SyntaxError?'Choose a valid portfolio JSON file.':error.message,true);}
    finally{file.value='';}
  };
  actions.append(download,upload,file);
  box.append(node('p','','Save a copy of the design, portrait and content as a JSON file. You can import it here later.'),actions);
}

function themeControls(){
  const t=draft.theme;
  const colorsFor=t.mode==='system'?scheme:t.mode;
  const main=sectionCard();
  const mode=segment('Appearance',{system:'System',light:'Light',dark:'Dark'},t.mode,value=>{
    t.mode=value;
    scheme=value==='system'?(systemDark.matches?'dark':'light'):value;
    render();sync();
  });
  main.append(group('Appearance',mode));
  const options=node('div','swatch-grid');
  function markPalette(){
    palettes.forEach((p,i)=>{
      const same=['light','dark'].every(k=>p[k].every((color,n)=>color===t[k][n]));
      options.children[i].setAttribute('aria-pressed',String(same));
    });
  }
  for(const p of palettes){
    const tile=button(p.name,'',()=>{
      t.light=[...p.light];t.dark=[...p.dark];
      render();sync();
    });
    const samples=node('div','swatches');
    for(const index of [0,2,3]){
      const sample=node('span');
      sample.style.backgroundColor=p[colorsFor][index];samples.append(sample);
    }
    tile.prepend(samples);options.append(tile);
  }
  markPalette();
  main.append(group('Color palettes',options));
  const custom=sectionCard(),title=node('div','title-row');
  title.append(node('h3','','Custom colors'));
  if(t.mode==='system')title.append(segment('Edit color scheme',{light:'Light',dark:'Dark'},colorsFor,value=>{
    scheme=value;render();refreshPreview();
  }));
  const grid=node('div','color-grid'), warning=node('p','alert');
  const updateWarnings=()=>{
    const [paper,ink,accent,panel]=t[colorsFor];
    warning.textContent=contrast(paper,ink)<4.5?'Increase the contrast between text and background.':
      contrast('#ffffff',panel)<4.5?'Try a darker contact background for the white text.':
      contrast(paper,accent)<3?'The accent may be hard to see against this background.':'';
    warning.hidden=!warning.textContent;
  };
  ['Background','Text','Accent','Contact panel'].forEach((label,i)=>{
    const wrap=node('div','hex'),picker=node('input'),hex=node('input');
    picker.type='color';picker.value=t[colorsFor][i];
    picker.setAttribute('aria-label',label+' color');
    hex.type='text';hex.maxLength=7;hex.value=picker.value;
    hex.setAttribute('aria-label',label+' hex');hex.pattern='#?[0-9A-Fa-f]{6}';hex.spellcheck=false;
    const update=value=>{t[colorsFor][i]=value;updateWarnings();markPalette();sync();};
    picker.oninput=()=>{hex.value=picker.value;update(picker.value);};
    hex.oninput=()=>{
      if(/^#?[a-f0-9]{6}$/i.test(hex.value)){
        picker.value='#'+hex.value.replace('#','');update(picker.value);
      }
    };
    hex.onchange=()=>{hex.value=picker.value;};
    wrap.append(picker,hex);grid.append(group(label,wrap));
  });
  custom.append(title,grid,warning);updateWarnings();
  const type=sectionCard('Typography and shape');
  const list=node('div','select-grid');
  list.append(dropdown(t,'heading','Headings',{editorial:'Instrument Serif',modern:'Bricolage',clean:'Figtree'}),
    dropdown(t,'body','Body text',{figtree:'Figtree',bricolage:'Bricolage',system:'System'}),
    dropdown(t,'corners','Corners',{round:'Rounded',soft:'Soft',square:'Square'}),
    dropdown(t,'spacing','Spacing',{roomy:'Spacious',compact:'Compact'}));
  type.append(list);
  const motion=sectionCard('Motion');
  const tracking=flag(t,'track','Follow the pointer with my portrait');
  tracking.querySelector('input').disabled=t.motion!=='full';
  motion.append(group('Scroll effects',segment('Scroll effects',{full:'3D',gentle:'Subtle',off:'Off'},t.motion,v=>{
    t.motion=v;tracking.querySelector('input').disabled=v!=='full';sync();
  })),tracking,node('p','','Visitors’ reduced motion preferences take priority.'));
}
function layoutControls(){
  const layout=draft.layout;
  const card=sectionCard('Page sections');
  layout.order.forEach((key,i)=>{
    const row=node('div','order-row'),label=node('label','flag',draft.labels[key]||key),box=node('input');
    box.type='checkbox';box.checked=!layout.hidden.includes(key);
    box.onchange=()=>{
      if(box.checked)layout.hidden=layout.hidden.filter(k=>k!==key);
      else layout.hidden.push(key);
      jump=box.checked?key:'top';sync();
    };
    label.prepend(box);
    const controls=node('div','tools');
    for(const delta of [-1,1]){
      const move=button(delta===1?'↓':'↑','btn',()=>{
        layout.order.splice(i,1);layout.order.splice(i+delta,0,key);
        jump=layout.hidden.includes(key)?'top':key;render();sync();
      });
      move.disabled=!layout.order[i+delta];
      move.setAttribute('aria-label','Move '+draft.labels[key]+(delta===1?' down':' up'));
      controls.append(move);
    }
    row.append(label,controls);card.append(row);
  });
  card.append(node('p','','Hidden sections keep their content. Contact and sign-in always stay at the bottom.'));
  const display=sectionCard('Show on the page');
  for(const [key,label] of Object.entries({badge:'Availability',social:'Email and profile shortcuts',numbers:'Section numbers',ribbon:'Scrolling skills strip',phone:'Phone field on contact form'})){
    const check=flag(layout,key,label);
    check.addEventListener('change',()=>{jump={badge:'top',social:'top',phone:'contact',ribbon:layout.order.find(k=>!layout.hidden.includes(k))||'top',numbers:'contact'}[key];});
    display.append(check);
  }
}
function photoControls(){
  const card=sectionCard('Portrait'),photo=node('img'),row=node('div','photo-group');
  photo.alt='Current portrait';photo.src=draft.photo||'/assets/photo.jpg';
  const actions=node('div','actions'),file=node('input');
  const original=button('Restore original','reset-photo',()=>{draft.photo='';draft.crop=structuredClone(defaults.crop);jump='top';render();sync();});
  original.disabled=!draft.photo;
  file.type='file';file.accept='image/jpeg,image/png,image/webp';file.hidden=true;
  file.setAttribute('aria-label','New portrait');
  const upload=button('Change photo','btn',()=>file.click());
  const status=node('p','','Choose a JPG, PNG or WebP up to 12 MB.');
  file.onchange=async()=>{
    const source=file.files[0];if(!source)return;
    if(source.size>12*1024*1024||!['image/jpeg','image/png','image/webp'].includes(source.type)){
      status.textContent='Choose a JPG, PNG or WebP under 12 MB.';file.value='';return;
    }
    const editing=draft;
    updatingPhoto=true;upload.disabled=true;original.disabled=true;sync();status.textContent='Preparing portrait…';
    try{
      const img=await createImageBitmap(source);
      const canvas=document.createElement('canvas');
      const ratio=Math.min(1,1200/Math.max(img.width,img.height));
      canvas.width=Math.max(1,Math.round(img.width*ratio));canvas.height=Math.max(1,Math.round(img.height*ratio));
      const ctx=canvas.getContext('2d');
      ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);
      ctx.drawImage(img,0,0,canvas.width,canvas.height);img.close();
      let data;
      for(const quality of [.92,.84,.72,.55,.4]){
        data=canvas.toDataURL('image/jpeg',quality);
        if(data.length<=650000)break;
      }
      if(data.length>650000)throw Error();
      if(draft===editing){
        draft.photo=data;draft.crop=structuredClone(defaults.crop);if(draft.theme.position==='hidden')draft.theme.position='right';
        jump='top';render();
      }
    }catch{status.textContent='This image could not be used. Try another photo.';}
    finally{file.value='';upload.disabled=false;original.disabled=!draft.photo;updatingPhoto=false;sync();}
  };
  const frame=node('div','photo-frame');
  frame.append(photo);
  actions.append(upload,original,file);row.append(frame,actions);
  const options=node('div','select-grid');
  options.append(dropdown(draft.theme,'position','Photo position',{right:'Right',left:'Left',hidden:'Hidden'}),
    dropdown(draft.theme,'shape','Photo shape',{soft:'Rounded',square:'Square corners',circle:'Circle',arch:'Arch'}));
  const crop=draft.crop,rangeInputs={};
  const refreshCrop=()=>{
    frame.dataset.shape=draft.theme.shape;
    photo.style.objectPosition=photo.style.transformOrigin=crop.x+'% '+crop.y+'%';
    photo.style.transform='scale('+crop.zoom/100+')';
    for(const [key,el] of Object.entries(rangeInputs)){
      el.value=crop[key];el.nextElementSibling.textContent=crop[key]+'%';
      el.setAttribute('aria-valuetext',crop[key]+'%');
    }
  };
  const cropPanel=node('div','crop-controls');
  const cropHeader=node('div','title-row');
  const restore=button('Reset crop','reset-crop',()=>{
    Object.assign(crop,defaults.crop);refreshCrop();jump='top';sync();
  });
  cropHeader.append(node('h3','','Framing'),restore);
  cropPanel.append(cropHeader);
  for(const [key,label] of [['zoom','Zoom'],['x','Horizontal focus'],['y','Vertical focus']]){
    const wrap=node('label','crop-row',label);
    const slider=node('input');
    slider.type='range';slider.dataset.field=key;slider.min=key==='zoom'?100:0;slider.max=key==='zoom'?250:100;
    slider.setAttribute('aria-label',label);
    rangeInputs[key]=slider;
    slider.oninput=()=>{
      crop[key]=Number(slider.value);refreshCrop();jump='top';sync();
    };
    wrap.append(slider,node('output'));cropPanel.append(wrap);
  }
  options.addEventListener('change',()=>{refreshCrop();jump='top';});
  refreshCrop();
  cropPanel.append(node('p','','Zoom in, then adjust the focus to frame your face. The original photo stays intact.'));
  card.append(row,status,options,cropPanel);
}
reset.onclick=()=>ask('Restore the default theme?','Colors, fonts, portrait styling and motion will reset. Your photo and content will stay.','Reset theme',()=>{
  draft.theme=structuredClone(defaults.theme);scheme=systemDark.matches?'dark':'light';render();sync();
});

function say(message,error=false){note.textContent=message;note.classList.toggle('error',error);}
function changed(){return JSON.stringify(draft)!==JSON.stringify(saved);}
function sync(){
  previewSoon();
  const dirty=changed();
  save.disabled=discard.disabled=!dirty||busy||updatingPhoto;
  say(document.body.dataset.sandbox?(dirty?'Unsaved local edits':'Private draft · Saved on this device only'):(dirty?'Unsaved changes':'All changes saved'));
}
function ask(heading,detail,action,run){
  byId('confirm-title').textContent=heading;
  byId('confirm-text').textContent=detail;
  byId('yes').textContent=action;
  dialog.returnValue='';
  dialog.onclose=()=>{if(dialog.returnValue==='yes')run();};
  dialog.showModal();
}
function node(tag,cls,text){
  const result=document.createElement(tag);
  if(cls)result.className=cls;
  if(text!==undefined)result.textContent=text;
  return result;
}
function button(label,cls,fn){
  const result=node('button',cls,label);
  result.type='button';
  result.onclick=fn;
  return result;
}
function field(row,key,[label,max,type='text']){
  const check=type==='checkbox';
  const wrapper=node('label',check?'flag':'',label);
  const el=node(typeof type==='number'?'textarea':'input');
  el.dataset.field=key;
  if(typeof type==='number')el.rows=type;
  else el.type=type;
  if(check){
    el.checked=row[key];
    wrapper.prepend(el);
  }else{
    el.maxLength=max;
    el.required=!optional(current,key);
    el.value=row[key];
    if(type==='url'){el.placeholder='https://';el.pattern='https://.+';el.title='Use a full https:// address.';}
    if(key==='longDescription')el.placeholder='Explain what you built, how it works and what you learned. Leave a blank line between paragraphs.';
    if(key==='repoUrl')el.placeholder='https://github.com/owner/repository';
    wrapper.append(el);
  }
  el.oninput=()=>{
    row[key]=check?el.checked:el.value;
    if(key==='repoUrl'){
      el.setCustomValidity('');
      if(el.value)try{projectURL(el.value,true);}catch(err){el.setCustomValidity(err.message);}
    }
    if(current==='profile')jump=['about','study','tools','seeking'].includes(key)?'about':key==='footer'?'contact':'top';
    if(current==='labels')jump=({studyLabel:'about',toolsLabel:'about',seekingLabel:'about',projectLink:'projects',education:'experience',pairTitle:'contact',formTitle:'contact',submit:'contact',back:'contact'})[key]||(['about','projects','skills','experience'].includes(key)?key:/Name$|Hint$/.test(key)?'contact':'top');
    if(key==='title'&&sections[current].item)el.closest('.entry').querySelector('h3').textContent=row[key]||'Untitled';
    sync();
  };
  return wrapper;
}
function render(){
  const group=sections[current];
  byId('heading').textContent=group.name;
  byId('description').textContent=group.hint;
  for (const tab of byId('switcher').children){
    if(tab.dataset.key===current)tab.setAttribute('aria-current','true');
    else tab.removeAttribute('aria-current');
  }
  add.hidden=!group.item;
  const list=draft[current];
  if(group.item){
    add.textContent='+ Add '+group.item;
    add.disabled=list.length>=50;
  }
  entries.replaceChildren();
  reset.hidden=current!=='theme';
  if(current==='theme'){themeControls();backupControls();return;}
  if(current==='layout'){layoutControls();return;}
  if(current==='profile')photoControls();
  if(!list.length && group.item)entries.append(node('p','entry','No entries yet. Add one to get started.'));
  (group.item?list:[list]).forEach((row,index)=>{
    const card=node('div','entry');
    if(group.item){
      const head=node('div','entry-head');
      const controls=node('div','tools');
      for(const step of [-1,1]){
        const move=button(step===1?'↓':'↑','btn',()=>{
          const target=index+step;
          list.splice(target,0,...list.splice(index,1));
          if(current==='projects')jump='projects';
          render();
          sync();
          entries.children[target].scrollIntoView({block:'nearest'});
        });
        move.disabled=!list[index+step];
        move.setAttribute('aria-label',step===1?'Move down':'Move up');
        controls.append(move);
      }
      controls.append(button('Delete','btn remove',()=>{
        ask('Delete this '+group.item+'?', '“'+(row.title||'Untitled')+'” will be removed when you save changes.', 'Delete',()=>{
          list.splice(index,1);if(current==='projects')jump='projects';render();sync();
        });
      }));
      head.append(node('h3','',row.title||'Untitled'),controls);
      card.append(head);
    }
    if(current==='labels'){
      let panel;
      const headings={title:'Navigation',studyLabel:'About and projects',pairTitle:'Contact and footer',fullName:'Form fields',nameHint:'Form placeholders'};
      for(const [key,config] of Object.entries(group.fields)){
        if(headings[key])panel=sectionCard(headings[key]);
        panel.append(field(row,key,config));
      }
      return;
    }
    if(current==='projects'){
      const preview=button('Preview details','btn details-preview',()=>{
        if(draft.layout.hidden.includes('projects')){say('Show Projects in Layout to preview this card.',true);return;}
        clearTimeout(pending);
        jump='projects';refreshPreview();
        if(small.matches)review(true);
        const doc=sample.contentDocument;
        const selected=doc?.getElementById('project-'+(index+1));
        if(!selected){say('The preview is loading. Try again in a moment.');return;}
        doc.querySelector('.project-dialog[open]')?.close();
        selected.open=true;
        previewNote.textContent='Previewing project details. Close the panel to see the cards.';
      });
      card.append(preview);
    }
    for(const [key,config] of Object.entries(group.fields))card.append(field(row,key,config));
    entries.append(card);
  });
}
add.onclick=()=>{
  const row=Object.fromEntries(Object.entries(sections[current].fields).map(([k,v])=>[k,v[2]==='checkbox'?false:'']));
  draft[current].push(row);
  if(current==='projects')jump='projects';
  render();sync();
  entries.lastChild.querySelector('input').focus();
};
discard.onclick=()=>ask('Discard all edits?','This will restore the last saved version of every section.','Discard',()=>{
  draft=structuredClone(saved);if(current==='projects')jump='projects';render();sync();
});
editor.addEventListener('submit',async e=>{
  e.preventDefault();
  if(busy||updatingPhoto||!changed())return;
  for (const [key,group] of Object.entries(sections)){
    const list=group.item?draft[key]:[draft[key]];
    for(const [i,row] of list.entries()){
      for(const [k,def] of Object.entries(group.fields)){
        if(def[2]==='checkbox')continue;
        const required=!optional(key,k);
        if((required&&!row[k].trim()) || (def[2]==='url'&&row[k]&&!row[k].startsWith('https://')) ||
           (def[2]==='email'&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(row[k]))){
          review(false);current=key;render();entries.querySelectorAll('[data-field="'+k+'"]')[i].focus();
          say('Check the '+def[0].toLowerCase()+' field in '+group.name+'.',true);
          return;
        }
      }
    }
  }
  let clean;
  try{clean=validate(draft);}catch(error){say(error.message,true);return;}
  busy=true;
  byId('logout').disabled=save.disabled=discard.disabled=true;
  document.querySelector('.edit-body').inert=true;
  byId('switcher').inert=true;
  say('Saving…');
  try{
    const result=await api('content',{content:clean,revision:version});
    version=result.revision;
    saved=result.content;
    draft=structuredClone(saved);
    render();previewSoon();
    say(document.body.dataset.sandbox?'Draft saved in this browser.':'Changes saved to your portfolio.');
  }catch(err){
    say(err.message,true);
    if(err.status===401){
      const again=node('a','',' Sign in again');
      again.href='/#pair';again.target='_blank';again.rel='noopener';
      note.append(again);
    }
  }finally{
    busy=false;
    save.disabled=discard.disabled=!changed();
    byId('logout').disabled=false;
    document.querySelector('.edit-body').inert=false;
    byId('switcher').inert=false;
  }
});
byId('logout').onclick=()=>{
  async function leave(){
    try{await api('logout',{});draft=saved;location.replace('/');}
    catch(err){say(err.message,true);}
  }
  if(changed())ask(document.body.dataset.sandbox?'Exit the editor?':'Sign out?','Unsaved edits will be discarded.','Sign out',leave);
  else leave();
};
window.addEventListener('beforeunload',e=>{if(changed()){e.preventDefault();e.returnValue='';}});
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload();});
async function init(){
  const data=await api('content');
  template=data.template;
  version=data.revision;
  if(location.hash==='#projects'){current='projects';jump='projects';}
  if(location.hash==='#profile')current='profile';
  saved=validate(data.content);
  draft=structuredClone(saved);
  byId('account').textContent=data.email;
  for(const [key,section] of Object.entries(sections)){
    const tab=button(section.name,'',()=>{
      current=key;review(false);render();
      const hash=key==='profile'||key==='projects'?'#'+key:'';
      if(location.hash!==hash)history.replaceState(null,'',location.pathname+location.search+hash);
      jump=['projects','skills','experience','contact'].includes(key)?key:'top';previewSoon();
      tab.scrollIntoView({inline:'nearest',block:'nearest',behavior:'instant'});
      window.scrollTo({top:0,behavior:'instant'});
    });
    tab.dataset.key=key;
    byId('switcher').append(tab);
  }
  render();sync();
  systemDark.addEventListener('change',()=>{if(draft.theme.mode==='system'){scheme=systemDark.matches?'dark':'light';if(current==='theme')render();previewSoon();}});
}
init().catch(err=>{say(err.message,true);if(err.status===401)location.replace('/#pair');});

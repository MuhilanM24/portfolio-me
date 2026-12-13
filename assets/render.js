import {settings,themeCSS} from './design.js';
const special = {'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'};
const escape = value => value.replace(/[&<>"']/g,ch=>special[ch]);
const fields = {
  profile:{name:45,badge:70,intro:300,sub:800,about:3000,study:140,tools:200,seeking:140,footer:180},
  projects:{title:150,description:1200,longDescription:8000,details:2500,tags:500,repoUrl:1000,url:1000,illustration:true},
  skills:{title:100,details:600},
  experience:{when:120,title:160,details:1400},
  contact:{title:100,message:600,email:254,link:1000}
};
const optional = new Set(['url','details','tags','repoUrl','longDescription']);
export function projectURL(text,repo=false){
  let url;
  try{url=new URL(text);}catch{throw Error('Enter a complete https:// link.');}
  if(url.protocol!=='https:'||url.username||url.password)throw Error('Links must start with https:// and contain no credentials.');
  if(repo){
    const segments=url.pathname.split('/').filter(Boolean);
    if(!segments.length||(/^(www\.)?(github\.com|gitlab\.com|bitbucket\.org)$/i.test(url.hostname)&&segments.length<2))
      throw Error('Enter a repository link with the owner and project name.');
  }
  return url.href;
}
export function validate(value) {
  const clean = {};
  for(const [group,rules] of Object.entries(fields)){
    function record(row){
      const data={};
      for(const [key,max] of Object.entries(rules)){
        if (max===true) {
          if (typeof row?.[key]!=='boolean') throw Error('Select a valid illustration option.');
          data[key]=row[key];
          continue;
        }
        if(group==='projects' && optional.has(key) && row?.[key]===undefined){data[key]='';continue;}
        if (typeof row?.[key] !== 'string') throw Error('Missing field in '+group+'.');
        const input=row[key].trim();
        if(!input && !(group==='projects' && optional.has(key))) throw Error('Fill in '+key+' in '+group+'.');
        if(input.length>max) throw Error('Shorten '+key+' to '+max+' characters or fewer.');
        if (key==='email' && !/^[^\s@<>?#]+@[^\s@<>?#]+\.[^\s@<>?#]+$/.test(input)) throw Error('Enter a valid contact email.');
        if((key==='url'||key==='link'||key==='repoUrl') && input){
          data[key]=projectURL(input,key==='repoUrl');
        } else data[key]=input;
      }
      return data;
    }
    if (['projects','skills','experience'].includes(group)){
      if(!Array.isArray(value?.[group])||value[group].length>50) throw Error('Use up to 50 entries in '+group+'.');
      clean[group]=value[group].map(record);
    } else clean[group]=record(value?.[group]);
  }
  return {...clean,...settings(value)};
}
const phone = drawing => '<div class="phone"><svg width="48" height="48" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="2"><path d="'+drawing+'"/></svg></div>';
const devices = '<div class="pair" aria-hidden="true">'+phone('M7 3H19L26 10V29H7ZM19 3V10H26M12 17H21M12 22H18')+'<div class="link"></div>'+phone('M16 4V21M9 14L16 21L23 14M5 21V27H27V21')+'</div>';
const icon=path=>'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+path+'"/></svg>';
const branch=icon('M6 3v12m0 0a3 3 0 1 0 .001 0M18 9a3 3 0 1 0-.001 0M18 9c0 6-9 3-9 9');
const arrow=icon('M5 19 19 5M5 5H19V19');
function project(p,index,labels){
  const title=escape(p.title), id='project-'+(index+1);
  const tags=p.tags.split(',').map(t=>t.trim()).filter(Boolean);
  const tech=tags.length?'<ul class="tags" aria-label="Technologies">'+tags.map(t=>'<li>'+escape(t)+'</li>').join('')+'</ul>':'';
  const items=p.details.split(/\r?\n/).map(line=>line.trim()).filter(Boolean);
  const highlights=items.length?'<ul class="highlights">'+items.map(t=>'<li>'+escape(t)+'</li>').join('')+'</ul>':'';
  const description=(p.longDescription?.trim()||p.description).split(/\n\s*\n/).map(t=>'<p>'+escape(t.trim())+'</p>').join('');
  const repo=p.repoUrl||'';
  const github=repo && /^(www\.)?github\.com$/i.test(new URL(repo).hostname);
  const repoName=github?'GitHub':'Repository';
  const external=(url,cls,label)=>'<a class="'+cls+'" href="'+escape(url)+'" target="_blank" rel="noopener noreferrer">'+label+arrow+'</a>';
  const code=repo?external(repo,'repo-link',branch+repoName):'';
  const repoAction=repo?external(repo,'btn fill repo-action',branch+(github?'View on GitHub':'View repository')):'';
  const live=p.url&&p.url!==repo?external(p.url,'btn project-live'+(repo?'':' fill'),escape(labels.projectLink)):'';
  const actions='<div class="project-actions"><button class="show-project" type="button" aria-haspopup="dialog" aria-controls="'+id+'" aria-label="View details for '+title+'">View details'+icon('M4 12h16m-7-7 7 7-7 7')+'</button>'+code+'</div>';
  const overview='<div class="project-summary"><h3>'+title+'</h3><p>'+escape(p.description)+'</p></div>';
  const layout=index===0?'feature':'minor';
  const content=p.illustration||index===0
    ?'<div>'+overview+tech+actions+'</div>'+(p.illustration?devices:'')
    :overview+'<div class="project-extras">'+tech+actions+'</div>';
  const card='<article class="'+layout+(!p.illustration&&index===0?' text-only':'')+'">'+content+'</article>';
  const dialog='<dialog class="project-dialog" id="'+id+'" aria-labelledby="'+id+'-title">'+
    '<div class="project-head"><span>Project '+String(index+1).padStart(2,'0')+'</span><button type="button" class="close-project" aria-label="Close project">'+icon('M5 5l14 14M19 5 5 19')+'</button></div>'+
    '<div class="project-content" tabindex="0"><h2 id="'+id+'-title">'+title+'</h2>'+description+highlights+tech+'</div>'+
    (repoAction||live?'<div class="project-links">'+repoAction+live+'</div>':'')+'</dialog>';
  return {card,dialog};
}
export function renderHome(template,content,nonce="",preview=false){
  const {profile,projects,skills,experience,contact}=content;
  const {theme,layout,labels,photo,crop}=settings(content);
  const values=Object.fromEntries(Object.entries({...profile,...contact}).map(([key,val])=>[key,escape(val)]));
  for(const [key,text] of Object.entries(labels))values['label_'+key]=escape(text);
  values.photo=photo||'/assets/photo.jpg';
  values.css=themeCSS(theme)+'body.portfolio{--photo-zoom:'+crop.zoom/100+';--crop-focus:'+crop.x+'% '+crop.y+'%}';
  values.nonce=escape(nonce);
  values.options=Object.entries(theme).filter(([,v])=>typeof v==='string').map(([k,v])=>'data-'+k+'="'+v+'"').join(' ')+
    ' data-track="'+theme.track+'" data-numbers="'+layout.numbers+'" data-preview="'+preview+'"';
  const order=layout.order.filter(k=>!layout.hidden.includes(k)&&(!['skills','experience'].includes(k)||content[k].length));
  values.navigation=order.map(k=>'<a href="#'+k+'">'+escape(labels[k])+'</a>').join('');
  values.first=order[0]||'contact';
  values.contactNumber=String(order.length+1).padStart(2,'0');
  const blocks={};
  template=template.replace(/<!-- block (\w+) -->([\s\S]*?)<!-- end -->/g,(_,key,html)=>{blocks[key]=html;return '';});
  const main=order.map((key,i)=>blocks[key].replace('{{number}}',String(i+1).padStart(2,'0'))+
    (i===0 && layout.ribbon && order.includes('skills')?blocks.ribbon:'')).join('');
  template=template.replace('<!-- sections -->',()=>main);
  const show={projects:order.includes('projects'),social:layout.social,badge:layout.badge,
    phone:layout.phone,portrait:theme.position!=='hidden',menu:order.length>0};
  template=template.replace(/<!-- if (\w+) -->([\s\S]*?)<!-- endif -->/g,(_,k,html)=>show[k]?html:'');
  if(preview)template=template.replace(/<script [^>]*><\/script>/g,'');
  values.linkLabel=values.link.replace(/^https:\/\//,'');
  const name=profile.name.trim().split(/\s+/);
  const last=name.length>1?name.pop():'';
  values.headline=escape(name.join(' '))+(last?' <em>'+escape(last)+'</em>':'');
  const host = new URL(contact.link).hostname;
  values.network=/(^|\.)linkedin\.com$/i.test(host)?'LinkedIn':escape(host.replace(/^www\./,''));
  // Pull the moving type from the actual skill list so profile updates carry through.
  const terms=[...new Set([profile.tools,...skills.map(s=>s.details)].flatMap(text=>text.split(','))
    .map(text=>text.trim()).filter(text=>text && text.length<20))].slice(0,12);
  const phrase=terms.map(term=>'<span>'+escape(term)+'</span>').join('');
  values.ribbon=terms.length>=3?('<div>'+phrase.repeat(Math.ceil(8/terms.length))+'</div>').repeat(3):'';
  const cards=show.projects?projects.map((item,i)=>project(item,i,labels)):[];
  values.projects=cards.map(p=>p.card).join('') || '<p>More projects coming soon.</p>';
  values.dialogs=cards.map(p=>p.dialog).join('');
  values.skills=skills.map(s=>'<div><dt>'+escape(s.title)+'</dt><dd>'+escape(s.details)+'</dd></div>').join('');
  values.experience=experience.map(x=>'<div><span class="when">'+escape(x.when)+'</span><div><h3>'+escape(x.title)+'</h3><p>'+escape(x.details)+'</p></div></div>').join('');
  return template.replace(/\{\{(\w+)\}\}/g,(_,k)=>values[k]);
}

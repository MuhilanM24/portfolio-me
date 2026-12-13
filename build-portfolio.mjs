import {mkdirSync, readFileSync, cpSync, writeFileSync} from 'node:fs';
import {renderHome,validate} from './assets/render.js';
const template=readFileSync('templates/home.html','utf8');
const seed=validate(JSON.parse(readFileSync('initial.json','utf8')));
mkdirSync('dist',{recursive:true});
cpSync('assets','dist/assets',{recursive:true});
const page=renderHome(template,seed,'')
  .replace(' nonce=""','')
  .replace('<script src="/assets/site.js" defer></script>','')
  .replace('src="/assets/projects.js"','src="/assets/boot.js"');
if(!page.includes('src="/assets/boot.js"'))throw Error('Check the homepage script paths.');
writeFileSync('dist/index.html',page);

// Render the repository copy immediately. Keep the page usable during API outages.
// Never replace the form once a visitor has begun interacting with it.
async function boot(){
  const controller=new AbortController();
  const cancel=()=>controller.abort();
  const timer=setTimeout(cancel,3500);
  const events=['pointerdown','keydown','input','focusin'];
  for(const event of events)document.addEventListener(event,cancel,{capture:true,signal:controller.signal});
  try{
    const response=await fetch('/api/published',{signal:controller.signal,credentials:'omit',cache:'no-store'});
    if(response.ok&&response.status===200&&response.headers.get('content-type')?.includes('text/html')){
      const markup=await response.text();
      const live=new DOMParser().parseFromString(markup,'text/html');
      if(!controller.signal.aborted&&live.querySelector('body.portfolio #cform')&&live.querySelector('#pair-form')){
        document.title=live.title;
        document.querySelector('meta[name=description]').content=live.querySelector('meta[name=description]').content;
        document.querySelector('style').textContent=live.querySelector('style').textContent;
        document.body.replaceWith(live.body);
        if(location.hash)document.getElementById(location.hash.slice(1))?.scrollIntoView({behavior:'instant'});
      }
    }
  }catch{ /* The built-in version is already displayed. */ }
  finally{ clearTimeout(timer); cancel(); }
  await Promise.all([import('/assets/site.js'),import('/assets/projects.js')]);
}
writeFileSync('dist/assets/boot.js','('+boot.toString()+')();');

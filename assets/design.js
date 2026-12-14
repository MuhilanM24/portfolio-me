// Shared by the editor and the published page. Only vetted options and hex colors become CSS.
export const palettes=[
  {name:'Cobalt',light:['#f9f8f4','#121f35','#1c50bc','#101f37'],dark:['#0c1525','#faf8f2','#8cb1ff','#0a1220']},
  {name:'Forest',light:['#f7f8ef','#182f2b','#187055','#112e28'],dark:['#101f1d','#f5f3df','#89ddad','#0a1715']},
  {name:'Clay',light:['#fff5eb','#382624','#ad432d','#39211f'],dark:['#291c1b','#fff1e7','#ffac8e','#1e1111']},
  {name:'Iris',light:['#f8f6ff','#2d204b','#6741bf','#211739'],dark:['#19132b','#f9f8ff','#baa5ff','#110d20']},
  {name:'Ink',light:['#ffffff','#191919','#3d3d3d','#141414'],dark:['#151515','#fbfbfb','#dadada','#0a0a0a']},
  {name:'Honey',light:['#fff9e9','#2f2517','#935209','#332819'],dark:['#211d15','#fff8e4','#ffcc66','#151109']}
];
export const parts=['about','projects','skills','experience'];
export const defaults={
  crop:{zoom:100,x:50,y:28},
  theme:{mode:'system',light:palettes[0].light,dark:palettes[0].dark,heading:'editorial',body:'figtree',
    corners:'round',spacing:'roomy',motion:'full',track:true,shape:'soft',position:'right'},
  layout:{order:parts,hidden:[],ribbon:true,social:true,badge:true,phone:true,numbers:true},
  labels:{title:'Student developer',about:'About',projects:'Projects',skills:'Skills',experience:'Experience',
    education:'and education',primary:'See my projects',contactButton:'Contact me',scroll:'Scroll to explore',
    studyLabel:'Studying',toolsLabel:'I use',seekingLabel:'Looking for',projectLink:'View project',
    pairTitle:'Pair with me',formTitle:'Contact me',submit:'Send message',back:'Back to top',
    fullName:'Full name',emailName:'Email address',phoneName:'WhatsApp / phone',messageName:'Message',
    nameHint:'John Doe',emailHint:'john@example.com',phoneHint:'+91 98765 43210',
    messageHint:'Share a role, project idea, or collaboration opportunity…'}
};
const choices={
  mode:['system','light','dark'],heading:['editorial','modern','clean'],body:['figtree','bricolage','system'],
  corners:['round','soft','square'],spacing:['roomy','compact'],motion:['full','gentle','off'],
  shape:['soft','square','circle','arch'],position:['right','left','hidden']
};
export function settings(data){
  const result=structuredClone(defaults);
  const {theme,layout,labels}=result;
  function flags(source,destination){
    for(const [key,val] of Object.entries(destination)){
      if(typeof val!=='boolean')continue;
      if(typeof source[key]!=='boolean')throw Error('Check the '+key+' setting.');
      destination[key]=source[key];
    }
  }
  if(data.theme!==undefined){
    const t=data.theme;
    for(const [key,list] of Object.entries(choices)){
      if(!list.includes(t?.[key]))throw Error('Invalid theme setting for '+key+'.');
      theme[key]=t[key];
    }
    flags(t,theme);
    for(const mode of ['light','dark']){
      if(!Array.isArray(t[mode])||t[mode].length!==4||!t[mode].every(c=>typeof c==='string'&&/^#[0-9a-f]{6}$/i.test(c)))
        throw Error('Choose four valid colors for '+mode+' mode.');
      theme[mode]=t[mode].map(c=>c.toLowerCase());
    }
  }
  if(data.layout!==undefined){
    for(const key of ['order','hidden']){
      const list=data.layout?.[key];
      if(!Array.isArray(list)||new Set(list).size!==list.length||!list.every(k=>parts.includes(k))||
        (key==='order'&&list.length!==parts.length))throw Error('Invalid section order or visibility.');
      layout[key]=[...list];
    }
    flags(data.layout,layout);
  }
  if(data.labels!==undefined){
    for(const key of Object.keys(labels)){
      const v=data.labels?.[key]===undefined?labels[key]:data.labels[key];
      if(typeof v!=='string'||(!v.trim()&&key!=='education')||v.length>labelLimit(key))throw Error('Check the label for '+defaults.labels[key]+'.');
      labels[key]=v.trim();
    }
  }
  if(data.crop!==undefined){
    for(const key of Object.keys(result.crop)){
      const v=data.crop?.[key],zoom=key==='zoom';
      if(!Number.isInteger(v)||v<(zoom?100:0)||v>(zoom?250:100))throw Error('Check the photo framing settings.');
      result.crop[key]=v;
    }
  }
  const photo=data.photo===undefined?'':data.photo;
  if(typeof photo!=='string'||photo.length>650000||(photo&&!/^data:image\/jpeg;base64,\/9j\/[a-z0-9+/]+={0,2}$/i.test(photo)))
    throw Error('Choose a valid portrait or restore the original.');
  return {...result,photo};
}
export function labelLimit(key){
  return key.endsWith('Hint')?130:parts.includes(key)||key==='contactButton'?16:key==='title'?70:34;
}
function luminance(color){
  const rgb=[1,3,5].map(i=>parseInt(color.slice(i,i+2),16)/255).map(c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4);
  return rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722;
}
export function contrast(a,b){
  const l=luminance(a),r=luminance(b);
  return (Math.max(l,r)+.05)/(Math.min(l,r)+.05);
}
function colors(t,mode){
  const [paper,ink,accent,panel]=t[mode];
  const dark=mode==='dark';
  const onAccent=luminance(accent)>.179?'#08101d':'#fff';
  const mix=(a,b,n)=>'color-mix(in srgb,'+a+' '+n+'%,'+b+')';
  const card=mix(paper,dark?accent:'#fff',dark?92:50);
  const brand=mix(accent,'#000',Math.round(Math.min(96,35/Math.sqrt(luminance(accent)+.03))));
  return 'body.portfolio{--paper:'+paper+';--ink:'+ink+';--mute:'+mix(ink,paper,73)+';--cobalt:'+accent+
    ';--on-cobalt:'+onAccent+';--line:'+mix(ink,'transparent',dark?20:16)+';--tint:'+mix(paper,accent,dark?80:90)+
    ';--card:'+card+';--dark:'+panel+';--bright:'+mix(accent,'white',dark?77:46)+';--feature:'+brand+
    ';--form:'+(dark?card:paper)+';color-scheme:'+mode+'}';
}
export function themeCSS(t){
  if(t.mode!=='system')return colors(t,t.mode);
  return colors(t,'light')+'@media(prefers-color-scheme:dark){'+colors(t,'dark')+'}';
}

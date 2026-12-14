// Vercel entry point. The local SQLite server is never loaded here.
import {readFileSync} from 'node:fs';
import {createHash, randomBytes, timingSafeEqual} from 'node:crypto';
import {renderHome,validate} from '../assets/render.js';

// Explicit module-relative paths let Vercel trace each file in the function.
const template=readFileSync(new URL('../templates/home.html',import.meta.url),'utf8');
const card=readFileSync(new URL('../templates/login-card.html',import.meta.url),'utf8');
const signIn=readFileSync(new URL('../templates/login.html',import.meta.url),'utf8').replace('{{loginCard}}',card);
const editor=readFileSync(new URL('../templates/admin.html',import.meta.url),'utf8');
const seed=validate(JSON.parse(readFileSync(new URL('../initial.json',import.meta.url),'utf8')));
const value=name=>process.env[name]?.trim()||'';
const allowed=new Set(value('ADMIN_EMAILS').toLowerCase().split(',').map(e=>e.trim()).filter(Boolean));
const pin=value('ADMIN_PIN');
const digest=s=>createHash('sha256').update(s).digest('hex');
const minutes=n=>60000*n;
function fail(status,message){throw Object.assign(new Error(message),{status});}
let reason='unknown';
function invalid(message){reason=message;return null;}
async function connect(){
  const missing=['ADMIN_EMAILS','ADMIN_PIN','FIREBASE_API_KEY','FIREBASE_APP_ID','FIREBASE_SERVICE_ACCOUNT_JSON'].filter(k=>!value(k));
  if(missing.length)return invalid('Missing '+missing.join(', '));
  if(!/^\d{6}$/.test(pin))return invalid('ADMIN_PIN must contain six digits');
  if(!allowed.size||allowed.size>5)return invalid('Check ADMIN_EMAILS count');
  if(value('FIREBASE_AUTH_EMULATOR_HOST')||value('FIRESTORE_EMULATOR_HOST'))return invalid('Remove emulator settings');
  const apiKey=value('FIREBASE_API_KEY'),appId=value('FIREBASE_APP_ID');
  let stage='FIREBASE_SERVICE_ACCOUNT_JSON invalid JSON';
  try{
    let raw=value('FIREBASE_SERVICE_ACCOUNT_JSON').replace(/^FIREBASE_SERVICE_ACCOUNT_JSON\s*=\s*/,'').trim();
    if(raw.startsWith("'")&&raw.endsWith("'"))raw=raw.slice(1,-1);
    let account=JSON.parse(raw);
    if(typeof account==='string') account=JSON.parse(account);
    const projectId=account?.project_id;
    if(!/^[a-z][a-z0-9-]{4,29}$/.test(projectId||''))return invalid('Invalid project_id');
    if(!account.client_email||typeof account.private_key!=='string')return invalid('Missing client_email or private_key');
    account.private_key=account.private_key.replace(/\\n/g,'\n');
    stage='Firebase Admin SDK import failed';
    const [{initializeApp,cert,getApps},{getAuth},{getFirestore}]=await Promise.all([
      import('firebase-admin/app'),import('firebase-admin/auth'),import('firebase-admin/firestore')
    ]);
    stage='Invalid service account credential or private key';
    const credential=cert(account);
    stage='Firebase initialization failed';
    const app=getApps().find(a=>a.name==='portfolio')||initializeApp({credential,projectId},'portfolio');
    return {db:getFirestore(app ,"default"),auth:getAuth(app),config:{projectId,appId,apiKey,authDomain:projectId+'.firebaseapp.com'}};
  }catch{return invalid(stage);}
}
let connection;
const routeMap=new Map([['/','home'],['/index.html','home'],['/api/published','published'],['/login','signin'],['/admin','editor'],
  ...['config','pair','content','login','logout'].map(name=>['/api/'+name,name])]);
const toData=snap=>snap.exists?{revision:snap.get('revision'),content:validate(JSON.parse(snap.get('content')))}:{revision:1,content:seed};
const cookie=(token,age)=>'__Host-portfolio='+token+'; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age='+age;
function countAttempt(tx,snapshot,count){
  const current=snapshot.data(),now=Date.now();
  const active=current&&current.expires>now;
  if(active&&current.count>=count)fail(429,'Too many attempts. Try again in five minutes.');
  tx.set(snapshot.ref,{expires:active?current.expires:now+minutes(5),count:active?current.count+1:1});
}
async function limit(db,key,count){
  const ref=db.collection('portfolioAttempts').doc(digest(key));
  await db.runTransaction(async tx=>countAttempt(tx,await tx.get(ref),count));
}
async function handle(request){
    const url=new URL(request.url),route=routeMap.get(url.pathname)||
      (url.pathname==='/api/portfolio'?url.searchParams.get('route'):null);
    const nonce=randomBytes(18).toString('base64');
    const headers=new Headers({
      'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff',
      'Referrer-Policy':'strict-origin-when-cross-origin','Cross-Origin-Opener-Policy':'same-origin-allow-popups',
      'Content-Security-Policy':[
        "default-src 'self'","base-uri 'none'","object-src 'none'","frame-ancestors 'self'","form-action 'self'",
        "style-src 'self' 'nonce-"+nonce+"'","script-src 'self' https://www.gstatic.com https://apis.google.com",
        "connect-src 'self' https://api.web3forms.com https://*.googleapis.com https://*.firebaseapp.com https://www.gstatic.com",
        "frame-src 'self' https://*.firebaseapp.com https://accounts.google.com","img-src 'self' data: https://*.googleusercontent.com https://www.gstatic.com"
      ].join('; ')
    });
    const json=(obj,status=200)=>Response.json(obj,{status,headers});
    const html=text=>{headers.set('Content-Type','text/html; charset=utf-8');return new Response(request.method==='HEAD'?null:text,{headers});};
    const redirect=target=>{headers.set('Location',target);return new Response(null,{status:303,headers});};
    const readOnly=request.method==='GET'||request.method==='HEAD';
    // Serve only one HTML document. A failed database read must never
    // change the theme after the visitor starts reading or filling a form.
    if(route==='home'&&readOnly){
      let timer;
      try{
        const load=async()=>{
          const service=await (connection??=connect());
          if(!service)return seed;
          const snapshot=await service.db.doc('portfolio/site').get();
          return toData(snapshot).content;
        };
        const timeout=new Promise((_,reject)=>{
          timer=setTimeout(()=>reject(Object.assign(new Error(),{code:'timeout'})),6000);
        });
        const content=await Promise.race([load(),timeout]);
        return html(renderHome(template,content,nonce));
      }catch(error){
        console.error('[Homepage] Using bundled fallback',error?.code||'unavailable');
        return html(renderHome(template,seed,nonce));
      }finally{
        clearTimeout(timer);
      }
    }
    try{
      const service=await (connection??=connect());
      const db=service?.db,contentRef=db?.doc('portfolio/site');
      if(route==='published'&&readOnly){
        if(!db)return new Response(null,{status:204,headers});
        const snapshot=await contentRef.get();
        if(!snapshot.exists)return new Response(null,{status:204,headers});
        return html(renderHome(template,toData(snapshot).content,nonce));
      }
      if(!service){
        console.error('[Admin setup]',reason);
        if(readOnly&&['signin','editor'].includes(route))return redirect('/#pair');
        return json({error:'The site owner needs to configure admin sign-in on Vercel.'},503);
      }
      const token=request.headers.get('cookie')?.match(/(?:^|;\s*)__Host-portfolio=([a-f0-9]{64})(?:;|$)/)?.[1];
      const sessionRef=token?db.collection('portfolioSessions').doc(digest(token)):null;
      const pairing=route==='pair'&&request.method==='POST';
      const record=sessionRef&&!pairing?(await sessionRef.get()).data():null;
      const session=record&&record.expires.toMillis()>Date.now()&&record.host===url.host?record:null;
      const admin=session&&allowed.has(session.email);
      const issue=async(email,seconds)=>{
        const raw=randomBytes(32).toString('hex');
        const next=db.collection('portfolioSessions').doc(digest(raw));
        await db.runTransaction(async tx=>{
          if(email){
            const old=(await tx.get(sessionRef)).data();
            if(!old||old.email||old.expires.toMillis()<=Date.now())fail(401,'Pair again to sign in.');
          }
          if(sessionRef)tx.delete(sessionRef);
          tx.set(next,{email,host:url.host,expires:new Date(Date.now()+seconds*1000)});
        });
        headers.set('Set-Cookie',cookie(raw,seconds));
      };
      if(readOnly){
        if(route==='signin')return admin?redirect('/admin'):session?html(signIn):redirect('/#pair');
        if(route==='editor')return admin?html(editor.replace('{{nonce}}',nonce)):redirect(session?'/login':'/#pair');
        if(route==='config'&&session)return json({config:service.config});
        if(route==='content'&&admin)return json({...toData(await contentRef.get()),email:session.email,template});
        fail(401,'Sign in to continue.');
      }
      if(request.method!=='POST')fail(405,'Method not allowed.');
      const site=request.headers.get('sec-fetch-site');
      if((site&&site!=='same-origin')||request.headers.get('x-portfolio-request')!=='1'||
         request.headers.get('content-type')?.split(';')[0]!=='application/json')fail(403,'Reload the portfolio and try again.');
      const raw=await request.text();
      if(Buffer.byteLength(raw)>(route==='content'&&admin?3000000:16384))fail(413,'Request too large.');
      let input;
      try{input=JSON.parse(raw);}catch{fail(400,'Invalid request.');}
      if(!input||typeof input!=='object')fail(400,'Invalid request.');
      if(route==='logout'){
        if(sessionRef)await sessionRef.delete();
        headers.set('Set-Cookie',cookie('',0));return json({ok:true});
      }
      if(route==='pair'){
        if(typeof input.code!=='string'||!/^\d{6}$/.test(input.code))fail(400,'Enter six digits.');
        const ip=request.headers.get('x-vercel-forwarded-for')||request.headers.get('x-forwarded-for')||'unknown';
        const attempts=db.collection('portfolioAttempts');
        const refs=[attempts.doc(digest('all-pairing')),attempts.doc(digest('pair:'+ip))];
        if(sessionRef)refs.push(sessionRef);
        const fresh=randomBytes(32).toString('hex');
        const next=db.collection('portfolioSessions').doc(digest(fresh));
        // One transactional read and commit covers both limits and session rotation.
        const result=await db.runTransaction(async tx=>{
          const [globalLimit,clientLimit,previous]=await tx.getAll(...refs);
          const now=Date.now(),windowMs=minutes(3);
          const failures=(clientLimit.data()?.failures||[]).filter(time=>time>now-windowMs);
          if(failures.length>=5){
            const seconds=Math.ceil((Math.min(...failures)+windowMs-now)/1000);
            fail(429,'Too many incorrect passcodes. Try again in '+seconds+' seconds.');
          }
          countAttempt(tx,globalLimit,100);
          // Only incorrect codes count toward the rolling per-IP limit.
          if(!timingSafeEqual(Buffer.from(input.code),Buffer.from(pin))){
            failures.push(now);
            tx.set(clientLimit.ref,{failures,expires:now+windowMs});
            return 'incorrect';
          }
          const prior=previous?.data();
          if(prior&&prior.host===url.host&&prior.expires.toMillis()>Date.now()&&allowed.has(prior.email))return 'admin';
          if(sessionRef)tx.delete(sessionRef);
          tx.set(next,{email:null,host:url.host,expires:new Date(Date.now()+minutes(10))});
          return 'login';
        });
        if(result==='incorrect')fail(403,'Incorrect passcode. Please try again.');
        if(result==='admin')return json({next:'/admin'});
        headers.set('Set-Cookie',cookie(fresh,600));
        return json({next:'/login',loginCard:card,configured:true});
      }
      if(route==='login'){
        if(!session||session.email)fail(401,'Pair again to sign in.');
        await limit(db,'auth:'+token,8);
        let claims;
        try{claims=await service.auth.verifyIdToken(input.token);}catch{fail(403,'Google sign-in could not be verified.');}
        const email=claims.email?.toLowerCase(),now=Math.floor(Date.now()/1000);
        if(!claims.email_verified||claims.firebase?.sign_in_provider!=='google.com'||!allowed.has(email)||
          !Number.isInteger(claims.auth_time)||claims.auth_time<now-600||claims.auth_time>now+60)fail(403,'Use an approved Google account.');
        await issue(email,3600);
        return json({next:'/admin'});
      }
      if(route==='content'){
        if(!admin)fail(401,'Sign in again to save changes.');
        let content;
        try{content=validate(input.content);}catch(e){fail(422,e.message);}
        const text=JSON.stringify(content);
        if(Buffer.byteLength(text)>990000)fail(413,'Use a smaller portrait or shorten the content.');
        const revision=await db.runTransaction(async tx=>{
          const current=await tx.get(contentRef);
          const rev=current.exists?current.get('revision'):1;
          if(input.revision!==rev)fail(409,'The portfolio changed. Export your draft and refresh.');
          tx.set(contentRef,{revision:rev+1,content:text});
          return rev+1;
        });
        return json({content,revision});
      }
      return json({error:'Unknown route.'},404);
    }catch(e){
      if(Number.isInteger(e.status)&&e.status>=400&&e.status<500)return json({error:e.message},e.status);
      console.error('Portfolio service unavailable. Check Firestore and Firebase configuration.',e.code||'');

      return json({error:'Check the Firebase configuration and default Firestore database.'},503);
    }
  }

// Vercel's Node handler may supply a parsed body or a raw request stream.
export default async function portfolio(req,res){
  try{
    const url=new URL(req.url,'https://'+req.headers.host);
    if(url.pathname==='/api/portfolio'&&!url.searchParams.has('route')&&typeof req.query?.route==='string')
      url.searchParams.set('route',req.query.route);
    const options={method:req.method,headers:req.headers};
    if(req.method==='POST'){
      const body=req.body;
      if(body!==undefined)options.body=typeof body==='string'||Buffer.isBuffer(body)?body:JSON.stringify(body);
      else{
        const chunks=[];
        for await(const chunk of req)chunks.push(Buffer.from(chunk));
        options.body=Buffer.concat(chunks);
      }
    }
    const response=await handle(new Request(url,options));
    res.statusCode=response.status;
    for(const [key,value] of response.headers)res.setHeader(key,value);
    res.end(Buffer.from(await response.arrayBuffer()));
  }catch(error){
    console.error('Portfolio request failed',error.code||error.name);
    res.statusCode=503;
    res.setHeader('Content-Type','application/json');
    res.end(JSON.stringify({error:'Portfolio service unavailable. Check Vercel runtime logs.'}));
  }
}

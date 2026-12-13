'use strict';
function initLogin(configured=true) {
  const google=document.getElementById('google');
  const note=document.getElementById('login-note');
  const messages={
    'auth/unauthorized-domain':'This site must be added to the authorized domains in Firebase Authentication.',
    'auth/operation-not-allowed':'Google sign-in hasn’t been enabled in Firebase Authentication.',
    'auth/popup-closed-by-user':'Sign-in closed. Try again when you’re ready.',
    'auth/popup-blocked':'Allow pop-ups for this site to sign in with Google.',
    'auth/network-request-failed':'Couldn’t reach Google. Check your connection and try again.',
    'auth/invalid-api-key':'The Firebase web API key needs to be updated.'
  };
  async function start(){
    const {config}=configured ? await api('config') : {config:null};
    if(!config){
      note.textContent='Google sign-in is unavailable until the site owner connects Firebase.';
      return;
    }
    const [app,sdk]=await Promise.all([
      import('https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js'),
      import('https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js')
    ]);
    const auth=sdk.initializeAuth(app.initializeApp(config),{
      persistence:sdk.inMemoryPersistence,popupRedirectResolver:sdk.browserPopupRedirectResolver
    });
    const provider=new sdk.GoogleAuthProvider();
    provider.setCustomParameters({prompt:'select_account'});
    note.textContent='';
    google.disabled=false;
    google.onclick=async()=>{
      google.disabled=true;
      note.textContent='Waiting for Google…';
      try{
        const result=await sdk.signInWithPopup(auth,provider);
        const token=await result.user.getIdToken();
        const {next}=await api('login',{token});
        location.replace(next);
      } catch(err){
        note.textContent=messages[err.code] || (err.status ? err.message : 'Google sign-in failed. Please try again.');
      } finally {
        await sdk.signOut(auth).catch(()=>{});
        google.disabled=false;
      }
    };
  }
  start().catch(err=>{
    if(err.status===401){
      note.textContent='This browser didn’t keep your pairing session. Open the portfolio in a new tab and enter your passcode again.';
      const back=document.querySelector('.login-card .back');
      back.target='_blank';
      back.rel='noopener';
      back.textContent='Open portfolio in a new tab';
      return;
    }
    note.textContent=messages[err.code] || (err.status?err.message:'Sign-in could not load. Check your connection and reload.');
  });
}
if(document.querySelector('.login-card')) initLogin();

/* Optional accounts: sign-in, and a copy of each game's save that follows the player between devices.
   Nothing loads this file unless the player has signed in on this browser ('nmg.acct') or opens /account/.
   Games keep saving in the browser exactly as they do without an account; this only copies what they wrote.

   Each game has one record, players/<uid>/saves/<slug>: 'data' is its save as text ('{}' once the game has ended)
   and 'when' is the time it was last played. 'nmg.sync' remembers, per game, what the two sides last agreed on:
   h a hash of the save, t the record's update time, p the hashes of copies that were sent but not yet confirmed. */
export const GAMES=['hollowdeep','skerry','farlane','cryptward','stoppress','dusthaven','grimhold','castaway','beaconfall','lastwatch','farhaven','moonsurvival','gravenhall','reedmark','emberhenge','thornwild'];
const SDK='https://www.gstatic.com/firebasejs/13.5.1/',PARTS=['save','camp'];
let A=null,auth=null,root='',start=null;

/* ---------- this browser ---------- */
const get=k=>localStorage.getItem(k),put=(k,v)=>localStorage.setItem(k,v),drop=k=>localStorage.removeItem(k);
const local=g=>{const o={};for(const p of PARTS){const v=get(g+'.'+p);if(v)o[p]=v}return o};
function write(g,o,when){for(const p of PARTS)if(o[p])put(g+'.'+p,o[p]);else drop(g+'.'+p);if(when>0&&(o.save||o.camp))put(g+'.when',when);else drop(g+'.when')}
/* '' stands for no game in progress */
function hash(o){if(!o.save&&!o.camp)return'';const s=JSON.stringify(PARTS.map(p=>o[p]||''));let a=0xdeadbeef,b=0x41c6ce57;
  for(let i=0;i<s.length;i++){const c=s.charCodeAt(i);a=Math.imul(a^c,2654435761);b=Math.imul(b^c,1597334677)}
  a=Math.imul(a^a>>>16,2246822507)^Math.imul(b^b>>>13,3266489909);b=Math.imul(b^b>>>16,2246822507)^Math.imul(a^a>>>13,3266489909);
  return (b>>>0).toString(36)+'.'+(a>>>0).toString(36)+'.'+s.length}
/* the notes belong to one account; another account starts with none */
function notes(){let n=null;try{n=JSON.parse(get('nmg.sync'))}catch(e){}return n&&n.g&&auth.currentUser&&n.uid===auth.currentUser.uid?n:null}
function note(g,v){const n=notes()||{uid:auth.currentUser.uid,g:{}};if(v)n.g[g]=v;put('nmg.sync',JSON.stringify(n))}

/* ---------- sign-in ---------- */
/* the site's own Firebase settings are served by Hosting, so none are written here */
export const ready=popup=>start||(start=(async()=>{
  const [app,au,cfg]=await Promise.all([import(SDK+'firebase-app.js'),import(SDK+'firebase-auth.js'),fetch('/__/firebase/init.json').then(r=>{if(!r.ok)throw Error('settings');return r.json()})]);
  A=au;root=`projects/${cfg.projectId}/databases/(default)/documents`;
  auth=A.initializeAuth(app.initializeApp(cfg),{persistence:[A.indexedDBLocalPersistence,A.browserLocalPersistence],...(popup?{popupRedirectResolver:A.browserPopupRedirectResolver}:{})});
  await auth.authStateReady();if(!auth.currentUser)drop('nmg.acct');
  return auth.currentUser})().catch(e=>{start=null;throw e}));
export const user=()=>auth&&auth.currentUser;
const entered=()=>put('nmg.acct','1');
export const google=()=>A.signInWithPopup(auth,new A.GoogleAuthProvider()).then(entered);
export const signIn=(email,pass)=>A.signInWithEmailAndPassword(auth,email,pass).then(entered);
export const signUp=(email,pass)=>A.createUserWithEmailAndPassword(auth,email,pass).then(entered);
export const reset=email=>A.sendPasswordResetEmail(auth,email);
export const hasPassword=()=>user().providerData.some(p=>p.providerId==='password');
/* copies what is left, then clears this browser for whoever uses it next. With anyway, saves that could not be copied stay here. */
export async function leave(anyway){
  let done=false;try{done=!(await sync()).asks.length}catch(e){}
  if(!done&&!anyway)return false;
  const n=notes();await A.signOut(auth);drop('nmg.acct');
  for(const g of GAMES){const b=n&&n.g[g];if(b&&b.h===hash(local(g)))write(g,{})}
  drop('nmg.sync');return true}
/* asks for the sign-in again first, as Firebase needs a recent one. Saves in this browser stay. */
export async function remove(pass){const u=user();
  if(hasPassword())await A.reauthenticateWithCredential(u,A.EmailAuthProvider.credential(u.email,pass));else await A.reauthenticateWithPopup(u,new A.GoogleAuthProvider());
  for(const d of await stored())await call(home()+'/'+d.name.split('/').pop(),{method:'DELETE'});
  await A.deleteUser(u);drop('nmg.acct');drop('nmg.sync')}

/* ---------- the account's copies ---------- */
const API='https://firestore.googleapis.com/v1/',home=()=>`${root}/players/${user().uid}/saves`;
async function call(path,opt={},tok){
  const r=await fetch(API+path,{...opt,headers:{Authorization:'Bearer '+(tok||await user().getIdToken()),...(opt.body?{'Content-Type':'application/json'}:{})}});
  const j=await r.json().catch(()=>({}));if(!r.ok)throw Object.assign(Error((j.error||{}).message||'HTTP '+r.status),{http:r.status,moved:['FAILED_PRECONDITION','ALREADY_EXISTS'].includes((j.error||{}).status)});
  return j}
function record(d){const o=JSON.parse(d.fields.data.stringValue),data={};for(const p of PARTS)if(typeof o[p]==='string'&&o[p])data[p]=o[p];
  const g=d.name.split('/').pop();return {g,data,h:hash(data),when:+(d.fields.when||{}).integerValue||0,t:d.updateTime}}
async function stored(){const out=[];let page='';do{const j=await call(home()+'?pageSize=100'+(page&&'&pageToken='+encodeURIComponent(page)));
  out.push(...(j.documents||[]));page=j.nextPageToken||''}while(page);return out}
async function list(){const out=[];for(const d of await stored())try{out.push(record(d))}catch(e){}return out}
const sent=b=>b&&Array.isArray(b.p)?b.p:[];
/* t is the update time the record must still have, or nothing when it must not exist yet: another device's copy is never written over */
async function send(g,t,tok,last){
  const o=local(g),h=hash(o),b=(notes()||{g:{}}).g[g]||{h:'',t:''},body=JSON.stringify({writes:[{update:{name:home()+'/'+g,fields:{data:{stringValue:JSON.stringify(o)},when:{integerValue:String(+get(g+'.when')||Date.now())}}},currentDocument:t?{updateTime:t}:{exists:false}}]});
  note(g,{h:b.h,t:b.t,p:[...sent(b),h].slice(-6)});
  const d=await call(root+':commit',{method:'POST',body,keepalive:!!last&&body.length<6e4},tok);
  note(g,{h,t:d.writeResults[0].updateTime})}

/* ---------- comparing the two ---------- */
/* Runs on the home page and before signing out, never under a game. One side changed: the other takes it, without asking.
   Both changed: returned in 'asks' for the player to pick, and neither is touched. */
let line=Promise.resolve();
export const sync=()=>line=line.catch(()=>{}).then(()=>once(2));
async function once(tries){
  const docs={};for(const d of await list())docs[d.g]=d;
  if(!notes())note();
  const asks=[];let moved=false;
  for(const g of GAMES){
    const d=docs[g],here=hash(local(g));let b=notes().g[g];
    if(!d){if(here)try{await send(g)}catch(e){if(!e.moved)throw e;moved=true}continue}
    if(sent(b).includes(d.h))b={h:d.h,t:d.t};   // our own copy did arrive, though the page closed before the answer
    if(d.h===here){note(g,{h:here,t:d.t});continue}
    const mine=here!==(b?b.h:''),theirs=!b||b.t!==d.t;
    if(!mine||(theirs&&!here)){write(g,d.data,d.when);note(g,{h:d.h,t:d.t})}
    else if(!theirs||!d.h)try{await send(g,d.t)}catch(e){if(!e.moved)throw e;moved=true}
    else asks.push({g,data:d.data,when:d.when,t:d.t,here});
  }
  if(moved){if(tries)return once(tries-1);throw Error('still moving')}
  return {asks};
}
/* the player's pick. Comes back false when either side has changed since the question was put, and nothing is replaced. */
export async function choose(ask,mine){
  if(hash(local(ask.g))!==ask.here)return false;
  if(mine)try{await send(ask.g,ask.t)}catch(e){if(e.moved)return false;throw e}
  else{write(ask.g,ask.data,ask.when);note(ask.g,{h:hash(ask.data),t:ask.t})}
  return true}

/* ---------- while a game is open ---------- */
/* Sends this game's save when the player leaves, and at most once a minute during play. It only ever sends:
   a newer copy from another device is left for the home page, so a save never changes under a running game. */
export async function play(g){
  if(!await ready()||!notes())return;
  let tok=await user().getIdToken(),going=null,stop=false;
  const push=async last=>{
    const n=user()&&notes();if(!n||stop)return;const b=n.g[g]||{h:'',t:''},h=hash(local(g));if(h===b.h||h===going)return;
    going=h;try{if(!last)tok=await user().getIdToken();await send(g,b.t,tok,last)}
    catch(e){if(e.moved){const d=(await list()).find(d=>d.g===g);if(d&&(d.h===h||sent(b).includes(d.h)))note(g,{h:d.h,t:d.t});else stop=true}}
    finally{going=null}};
  const safe=last=>{push(last).catch(()=>{})};
  setInterval(()=>safe(false),60000);addEventListener('pagehide',()=>safe(true));document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')safe(true)});
}

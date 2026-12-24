// Jediný projekt, explicitní seznam dat. Bez přenosu přístupových údajů a nastavení přihlášení.
const config={projectId:'moje-avanti-test',authDomain:'moje-avanti-test.firebaseapp.com',apiKey:'AIzaSyAKo9TUaG4OaO71n3tXPm9PldBqBd1um5E',appId:'1:447816184383:web:4047889fced4dec7053e8a'};
const suffixes=['customers','visits','sample-catalog','detached-samples','ideas','reminders','reminder-folders','calendar-tasks','warehouse-gifts','library-folders','library-records','monthly-visit-targets','dashboard-shared','annual-ranking','deleted'];
const keys=suffixes.map(n=>'moje-avanti-'+n+'-v1');
const store=avTestLocal, baseKey='cloud-test-v1-base',enabled='cloud-test-v1-on';
const el=n=>document.getElementById('ct'+n);
function snapshot(){
 const rows=keys.map(k=>store.getItem(k));
 validate(rows);return JSON.stringify(rows)
}
function validate(rows){
 if(!Array.isArray(rows)||rows.length!==keys.length)throw Error('Neznámý formát dat TEST.');
 rows.forEach((v,i)=>{
  if(v===null)return;
  if(typeof v!=='string')throw Error('Chybná data TEST.');
  const x=JSON.parse(v);
  if(([0,1,3].includes(i)&&!Array.isArray(x))||(i===2&&!Array.isArray(x?.categories)))throw Error('Neplatná data TEST.');
 })
}
function stats(raw){
 const a=JSON.parse(raw).map(v=>JSON.parse(v));
 return [a[0]?.length||0,a[1]?.length||0,a[2]?.categories?.reduce((n,c)=>n+c.items.length,0)||0,a[2]?.stock278?.length||0]
}
function describe(a){return 'Zákazníci '+a[0]+' · návštěvy '+a[1]+' · položky '+a[2]+' · pohyby skladu '+a[3]}
async function digest(text){
 const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text));
 return Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,'0')).join('')
}
function decision(local,remote,base){
 if(local===remote)return 'same';
 if(!remote)return base?'conflict':'first';
 if(!base)return 'choose';
 if(base===remote)return 'send';
 if(base===local)return 'receive';
 return 'conflict'
}
const size=500000;
async function encode(text){
 const stream=new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'));
 const packed=new Uint8Array(await new Response(stream).arrayBuffer()),parts=[];
 for(let i=0;i<packed.length;i+=size){
  const block=packed.subarray(i,i+size);let binary='';
  for(let j=0;j<block.length;j+=8192)binary+=String.fromCharCode(...block.subarray(j,j+8192));
  parts.push(btoa(binary))
 }
 if(parts.length>10)throw Error('Data přesahují velikost jedné synchronizace. Místní stav zůstává uložen.');
 return parts
}
async function decode(parts){
 const stream=new Blob(parts.map(part=>Uint8Array.from(atob(part),s=>s.charCodeAt(0)))).stream().pipeThrough(new DecompressionStream('gzip'));
 const raw=await new Response(stream).text();validate(JSON.parse(raw));return raw
}
function replace(raw,hash,old){
 if(snapshot()!==old)throw Error('Místní data se změnila. Opakuj kontrolu.');
 const before=JSON.parse(old),next=JSON.parse(raw);validate(next);
 const write=(v,i)=>v===null?store.removeItem(keys[i]):store.setItem(keys[i],v);
 try{next.forEach(write);if(snapshot()!==raw)throw Error('Ověření uložení selhalo.');store.setItem(baseKey,hash)}
 catch(e){before.forEach(write);throw e}
}
let user=null,auth,authSDK,busy=false,timer,changed=false;
function status(text){
 el('State').textContent=text;
 for(const id of ['syncState','syncIndicatorLabel']){const field=document.getElementById(id);if(field)field.textContent=text}
}
function controls(){
 el('Login').hidden=!!user;el('Logout').hidden=!user;el('Sync').hidden=!user;
 for(const k of ['Login','Logout','Sync'])el(k).disabled=busy||!auth
}
function locate(uid){
 if(!/^[A-Za-z0-9_-]+$/.test(uid))throw Error('Neplatný účet.');
 const root='projects/moje-avanti-test/databases/(default)/documents';
 return {root,prefix:root+'/users/'+uid+'/sync/testV1_'}
}
async function api(account,path,writes){
 const token=await account.getIdToken();
 if(account!==user||!store.getItem(enabled))throw Error('Odpojeno.');
 const response=await fetch('https://firestore.googleapis.com/v1/'+path,{method:writes?'POST':'GET',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},cache:'no-store',redirect:'error',body:writes?JSON.stringify({writes}):undefined});
 if(!writes&&response.status===404)return null;
 if(!response.ok){
  if(response.status===403)throw Error('Přístup zamítnut. Přihlas se účtem vlastníka AVANTI TEST.');
  if([400,409,412].includes(response.status))throw Error('Zápis se nezdařil. Nejdříve ověř aktuální stav TEST.');
  throw Error('Firebase TEST – chyba '+response.status)
 }
 return response.json()
}
async function transmit(account,head,raw,hash){
 const {root,prefix}=locate(account.uid),parts=await encode(raw);
 const writes=parts.map((p,i)=>({update:{name:prefix+i,fields:{payload:{bytesValue:p},hash:{stringValue:hash}}}}));
 writes.push({update:{name:prefix+'head',fields:{version:{integerValue:'1'},hash:{stringValue:hash},count:{integerValue:String(parts.length)},summary:{stringValue:describe(stats(raw))}}},currentDocument:head?{updateTime:head.updateTime}:{exists:false}});
 if(snapshot()!==raw)throw Error('Data se během přípravy změnila. Opakuj synchronizaci.');
 await api(account,root+':commit',writes);
 store.setItem(baseKey,hash);
 status('TEST uloženo · '+new Date().toLocaleTimeString('cs-CZ'))
}
async function receive(account,head,raw,hash,manual){
 const {prefix}=locate(account.uid),n=Number(head.fields.count.integerValue);
 if(!Number.isInteger(n)||n<1||n>10)throw Error('Neplatná velikost dat.');
 const chunks=await Promise.all(Array.from({length:n},(_,i)=>api(account,prefix+i)));
 if(chunks.some(d=>d?.fields?.hash?.stringValue!==hash))throw Error('Cloud se změnil. Zkus načtení znovu.');
 const next=await decode(chunks.map(d=>d.fields.payload.bytesValue));
 if(await digest(next)!==hash||user!==account)throw Error('Cloudová data se nepodařilo ověřit.');
 if(!manual&&(!atHome()||document.hidden)){status('Nová data TEST čekají. Otevři Domů a synchronizuj.');return}
 if(manual&&!confirm('Převzít data z Firebase TEST a nahradit zdejší testovací data?\n\nCloud: '+describe(stats(next))+'\nTady: '+describe(stats(raw))+'\n\nAplikace se znovu otevře.'))return;
 replace(next,hash,raw);location.reload()
}
function atHome(){return !document.getElementById('homeView').hidden&&!document.querySelector('dialog[open]')&&document.getElementById('av275Surface')?.hidden!==false}
async function sync(manual=false){
 if(!user||busy||!store.getItem(enabled))return;
 busy=true;controls();changed=false;
 try{
  const account=user,raw=snapshot(),hash=await digest(raw),base=store.getItem(baseKey);
  const head=await api(account,locate(account.uid).prefix+'head');
  if(head&&(!head.updateTime||head.fields?.version?.integerValue!=='1'||!head.fields.hash?.stringValue))throw Error('Nepodporovaná verze dat TEST.');
  const remote=head?.fields.hash.stringValue;
  const action=decision(hash,remote,base);
  if(snapshot()!==raw||user!==account)throw Error('Místní data se změnila. Opakuj synchronizaci.');
  if(action==='same'){store.setItem(baseKey,hash);status('TEST synchronizováno · '+new Date().toLocaleTimeString('cs-CZ'));return}
  if(action==='first'){
   if(!stats(raw).some(Boolean)){status('Cloud TEST je prázdný. Nejdřív se přihlas v Safari s daty.');return}
   if(!manual){status('První přenos čeká. Zvol Synchronizovat TEST.');return}
   if(!confirm('Poprvé nahrát místní data do samostatné databáze TEST?\n'+describe(stats(raw))+'\nZahrnuje také úkoly, připomínky, dárky a nastavení přehledů.'))return;
   await transmit(account,null,raw,hash);return
  }
  if(action==='send'){
   if(!stats(raw).some(Boolean)){status('Prázdná data se do TEST neodesílají.');return}
   await transmit(account,head,raw,hash);return
  }
  if(action==='conflict'||action==='choose'){
   status(action==='choose'?'Cloud TEST obsahuje data. Zvol Synchronizovat TEST.':'Rozdílné změny – přenos pozastaven. Zálohuj TEST před převzetím cloudu.');
   if(!manual||!head)return;
   if(action==='conflict'&&!confirm('Data se změnila na obou místech. Pokračovat k převzetí cloudové verze? Místní změny předem zálohuj. Zrušit ponechá obě verze.'))return;
  }
  await receive(account,head,raw,remote,manual)
 }catch(e){status('TEST · '+e.message)}
 finally{busy=false;controls();if(changed)schedule()}
}
function schedule(){
 changed=true;clearTimeout(timer);timer=setTimeout(()=>sync(false),2200)
}
async function connect(){
 const sdk='https://www.gstatic.com/firebasejs/11.10.0/';
 const [{initializeApp},a]=await Promise.all([import(sdk+'firebase-app.js'),import(sdk+'firebase-auth.js')]);
 authSDK=a;auth=a.getAuth(initializeApp(config,'avanti-test-only'));
 a.onAuthStateChanged(auth,u=>{
  user=u;controls();
  if(!u){status('TEST · místní data');return}
  if(!u.emailVerified){status('Vyžaduje se ověřený účet Google.');return}
  store.setItem(enabled,'yes');status('Ověřuji Firebase TEST…');sync(false)
 })
}
function init(){
 const root=document.createElement('div');root.id='ctBox';root.style.cssText='display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin:14px 0';
 root.innerHTML='<b>Cloud TEST</b><span role="status" id="ctState">Připravuji přihlášení…</span><button type="button" id="ctLogin">Přihlásit Google</button><button type="button" id="ctSync">Synchronizovat TEST</button><button type="button" class="secondary" id="ctLogout">Odpojit</button>';
 document.querySelector('#homeView .tiles').after(root);
 controls();
 el('Login').onclick=async()=>{try{await authSDK.signInWithPopup(auth,new authSDK.GoogleAuthProvider())}catch(e){status('Přihlášení TEST se nezdařilo · '+e.code)}};
 el('Logout').onclick=async()=>{try{await authSDK.signOut(auth);store.removeItem(enabled);status('TEST · místní data')}catch(e){status(e.message)}};
 el('Sync').onclick=()=>sync(true);
 window.addEventListener('avanti-local-change',schedule);
 window.addEventListener('av-test-data-write',e=>{if(keys.includes(e.detail))schedule()});
 window.addEventListener('online',schedule);window.addEventListener('focus',schedule);
 setInterval(()=>{if(!document.hidden)sync(false)},90000);
 connect().catch(()=>status('Cloud TEST není k dispozici. Zkontroluj internet a otevři aplikaci znovu.'))
}
init();

// AVANTI TEST 2.9.298 – verze cloudového formátu 2. Jediný projekt, explicitní seznam dat. Bez přenosu přístupových údajů a nastavení přihlášení.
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
 const orders=(a[0]||[]).flatMap(c=>Array.isArray(c.avOrdersV1)?c.avOrdersV1:[]);
 return [a[0]?.length||0,a[1]?.length||0,a[2]?.categories?.reduce((n,c)=>n+c.items.length,0)||0,a[2]?.stock278?.length||0,orders.length,orders.reduce((n,o)=>n+(o.events||[]).filter(e=>e.pdf).length,0)]
}
function describe(a){return 'Zákazníci '+a[0]+' · návštěvy '+a[1]+' · položky '+a[2]+' · pohyby skladu '+a[3]+' · objednávky '+a[4]+' · PDF '+a[5]}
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
// Formát V2: atomický commit všech sekcí + hlavičky, původní bloky 0–9 se nemění.
const size=450000, sections=['base','stock','orders','pdf'], FIRST_V2=10, MAX_V2=90;
const bytes=text=>new TextEncoder().encode(text).length;
const bad=()=>{throw Error('Neplatná struktura dat TEST.');};
// Vyjmout přesné JSON hodnoty a zachovat okolní text včetně mezer, pořadí klíčů a escapování.
// V lokálním úložišti zůstává původní formát i původní hash, neprobíhá změna dat.
function splitFields(source,select){
 if(typeof source!=='string')bad();
 JSON.parse(source);
 let i=0;const ranges=[],str=/"(?:[^"\\]|\\.)*"/y,atom=/(?:true|false|null|-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?)/y;
 const ws=()=>{while(i<source.length&&/\s/.test(source[i]))i++};
 const token=re=>{re.lastIndex=i;const m=re.exec(source);if(!m)bad();i=re.lastIndex;return m[0]};
 function walk(path,skip=false){
  ws();const start=i,hit=!skip&&select(path),c=source[i];skip=skip||hit;
  if(c==='{'||c==='['){
   const object=c==='{',end=object?'}':']';i++;ws();let n=0;
   if(source[i]!==end)while(true){
    ws();let k=n++;
    if(object){k=JSON.parse(token(str));ws();if(source[i++]!==':')bad()}
    walk([...path,k],skip);ws();if(source[i]===end)break;if(source[i++]!==',')bad()
   }
   if(source[i++]!==end)bad()
  }else if(c==='"')token(str);else token(atom);
  if(hit)ranges.push([start,i]);
 }
 walk([]);ws();if(i!==source.length)bad();
 let out='',last=0;const values=[];
 for(const [a,b] of ranges){out+=source.slice(last,a);values.push([out.length,source.slice(a,b)]);out+='null';last=b}
 return {text:out+source.slice(last),values}
}
function joinFields(source,values){
 if(typeof source!=='string'||!Array.isArray(values))bad();
 let last=0,out='';
 for(const pair of values){
  if(!Array.isArray(pair)||pair.length!==2)bad();
  const [offset,value]=pair;
  if(!Number.isSafeInteger(offset)||offset<last||source.slice(offset,offset+4)!=='null'||typeof value!=='string')bad();
  JSON.parse(value);out+=source.slice(last,offset)+value;last=offset+4
 }
 return out+source.slice(last)
}
function splitSnapshot(raw){
 const rows=JSON.parse(raw);validate(rows);
 const stock={catalog:rows[2],detached:rows[3]},orders=[],pdf=[];
 if(rows[0]!==null){
  const c=splitFields(rows[0],p=>p.length===2&&Number.isInteger(p[0])&&p[1]==='avOrdersV1');
  rows[0]=c.text;
  for(const [offset,value] of c.values){
   const o=splitFields(value,p=>p.length===4&&Number.isInteger(p[0])&&p[1]==='events'&&Number.isInteger(p[2])&&p[3]==='pdf');
   if(o.values.length)pdf.push([orders.length,o.values]);
   orders.push([offset,o.text])
  }
 }
 rows[2]=rows[3]=null;
 return [rows,stock,orders,pdf].map(x=>JSON.stringify(x))
}
function joinSnapshot(payloads){
 if(!Array.isArray(payloads)||payloads.length!==sections.length)bad();
 const [rows,stock,orders,pdf]=payloads.map(x=>JSON.parse(x));
 validate(rows);
 if(rows[2]!==null||rows[3]!==null||!stock||typeof stock!=='object'||!Array.isArray(orders)||!Array.isArray(pdf))bad();
 const seen=new Set();
 for(const entry of pdf){
  if(!Array.isArray(entry)||entry.length!==2)bad();
  const [index,values]=entry;
  if(!Number.isInteger(index)||index<0||index>=orders.length||seen.has(index)||!Array.isArray(orders[index])||orders[index].length!==2)bad();
  seen.add(index);orders[index][1]=joinFields(orders[index][1],values)
 }
 if(rows[0]===null){if(orders.length)bad()}
 else rows[0]=joinFields(rows[0],orders);
 rows[2]=stock.catalog;rows[3]=stock.detached;validate(rows);
 return JSON.stringify(rows)
}
async function encode(text){
 const stream=new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'));
 const packed=new Uint8Array(await new Response(stream).arrayBuffer()),parts=[];
 for(let i=0;i<packed.length;i+=size){
  const block=packed.subarray(i,i+size);let binary='';
  for(let j=0;j<block.length;j+=8192)binary+=String.fromCharCode(...block.subarray(j,j+8192));
  parts.push(btoa(binary))
 }
 if(parts.length>MAX_V2)throw Error('Data přesahují velikost jedné synchronizace. Místní stav zůstává uložen.');
 return parts
}
async function decode(parts){
 const stream=new Blob(parts.map(part=>Uint8Array.from(atob(part),s=>s.charCodeAt(0)))).stream().pipeThrough(new DecompressionStream('gzip'));
 return new Response(stream).text()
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
function headVersion(head){
 if(!head)return null;
 const v=head.fields?.version?.integerValue,h=head.fields?.hash?.stringValue;
 if(!head.updateTime||!['1','2'].includes(v)||!(/^[a-f0-9]{64}$/).test(h||''))throw Error('Nepodporovaná verze dat TEST.');
 return v
}
async function encodeV2(raw,hash,prefix){
 const payloads=splitSnapshot(raw);
 if(joinSnapshot(payloads)!==raw)throw Error('Kontrola rozdělení dat selhala. Místní data zůstala zachována.');
 const writes=[],manifest=[];
 let slot=FIRST_V2;
 for(let j=0;j<sections.length;j++){
  const name=sections[j],payload=payloads[j],parts=await encode(payload),sectionHash=await digest(payload);
  if(slot+parts.length>FIRST_V2+MAX_V2)throw Error('Příliš mnoho bloků TEST. Místní data zůstala zachována.');
  manifest.push({name,first:slot,count:parts.length,hash:sectionHash});
  parts.forEach((p,i)=>writes.push({update:{name:prefix+(slot+i),fields:{payload:{bytesValue:p},hash:{stringValue:hash},section:{stringValue:name},index:{integerValue:String(i)},sectionHash:{stringValue:sectionHash}}}}));
  slot+=parts.length
 }
 return {writes,manifest}
}
function readManifest(head){
 let manifest;
 try{manifest=JSON.parse(head.fields.manifest.stringValue)}catch(_){bad()}
 if(!Array.isArray(manifest)||manifest.length!==sections.length)bad();
 let slot=FIRST_V2;
 for(let j=0;j<sections.length;j++){
  const m=manifest[j];
  if(!m||m.name!==sections[j]||m.first!==slot||!Number.isInteger(m.count)||m.count<1||slot+m.count>FIRST_V2+MAX_V2||!(/^[a-f0-9]{64}$/).test(m.hash||''))bad();
  slot+=m.count
 }
 return manifest
}
async function transmit(account,head,raw,hash){
 const {root,prefix}=locate(account.uid),{writes,manifest}=await encodeV2(raw,hash,prefix);
 writes.push({update:{name:prefix+'head',fields:{version:{integerValue:'2'},hash:{stringValue:hash},manifest:{stringValue:JSON.stringify(manifest)},summary:{stringValue:describe(stats(raw))}}},currentDocument:head?{updateTime:head.updateTime}:{exists:false}});
 // REST požadavek včetně base64, rezervou pod limitem 10 MiB.
 if(bytes(JSON.stringify({writes}))>8*1024*1024)throw Error('Přenos překročil bezpečný limit TEST. Místní data zůstala uložená.');
 if(snapshot()!==raw||user!==account)throw Error('Data se během přípravy změnila. Opakuj synchronizaci.');
 await api(account,root+':commit',writes);
 if(user!==account||!store.getItem(enabled))return;
 store.setItem(baseKey,hash);
 status('TEST uloženo · formát 2 · '+new Date().toLocaleTimeString('cs-CZ'))
}
async function loadRemote(account,head,hash){
 const {prefix}=locate(account.uid),v=headVersion(head);
 if(v==='1'){
  const n=Number(head.fields.count?.integerValue);
  if(!Number.isInteger(n)||n<1||n>10)throw Error('Neplatná velikost dat.');
  const chunks=await Promise.all(Array.from({length:n},(_,i)=>api(account,prefix+i)));
  if(chunks.some(d=>d?.fields?.hash?.stringValue!==hash||typeof d.fields.payload?.bytesValue!=='string'))throw Error('Cloud se změnil. Zkus načtení znovu.');
  return decode(chunks.map(d=>d.fields.payload.bytesValue))
 }
 if(v!=='2')bad();
 const manifest=readManifest(head),payloads=[];
 for(const {name,first,count,hash:sectionHash} of manifest){
  const chunks=await Promise.all(Array.from({length:count},(_,i)=>api(account,prefix+(first+i))));
  if(chunks.some((d,i)=>d?.fields?.hash?.stringValue!==hash||d.fields.section?.stringValue!==name||d.fields.sectionHash?.stringValue!==sectionHash||d.fields.index?.integerValue!==String(i)||typeof d.fields.payload?.bytesValue!=='string'))throw Error('Cloud se změnil nebo blok chybí. Zkus načtení znovu.');
  const payload=await decode(chunks.map(d=>d.fields.payload.bytesValue));
  if(await digest(payload)!==sectionHash)throw Error('Kontrola bloku TEST selhala.');
  payloads.push(payload)
 }
 return joinSnapshot(payloads)
}
async function receive(account,head,raw,hash,manual){
 const next=await loadRemote(account,head,hash);
 validate(JSON.parse(next));
 if(await digest(next)!==hash||user!==account||!store.getItem(enabled))throw Error('Cloudová data se nepodařilo ověřit.');
 // Zabránit převzetí starého snapshotu, pokud byl mezitím potvrzen jiný.
 const latest=await api(account,locate(account.uid).prefix+'head');
 if(!latest||latest.updateTime!==head.updateTime)throw Error('Cloud se změnil. Zkus načtení znovu.');
 if(!manual&&(!atHome()||document.hidden)){status('Nová data TEST čekají. Otevři Domů a synchronizuj.');return}
 if(manual&&!confirm('Převzít data z Firebase TEST a nahradit zdejší testovací data?\n\nCloud: '+describe(stats(next))+'\nTady: '+describe(stats(raw))+'\n\nAplikace se znovu otevře.'))return;
 if(user!==account||!store.getItem(enabled))throw Error('Odpojeno.');
 replace(next,hash,raw);location.reload()
}
function atHome(){return !document.getElementById('homeView').hidden&&!document.querySelector('dialog[open]')&&document.getElementById('av275Surface')?.hidden!==false}
async function sync(manual=false){
 if(!user?.emailVerified||busy||!store.getItem(enabled))return;
 busy=true;controls();changed=false;
 try{
  const account=user,raw=snapshot(),hash=await digest(raw),base=store.getItem(baseKey);
  const head=await api(account,locate(account.uid).prefix+'head');
  const v=headVersion(head);
  if(v==='2')readManifest(head);
  const remote=head?.fields.hash.stringValue;
  const action=decision(hash,remote,base);
  if(snapshot()!==raw||user!==account)throw Error('Místní data se změnila. Opakuj synchronizaci.');
  if(action==='same'){
   if(v==='1'){
    // Před přepnutím formátu ověřit i původní bloky, nikoli pouze hash hlavičky.
    status('TEST · připraveno k převodu. Zvol Synchronizovat TEST.');
    if(!manual)return;
    const verified=await loadRemote(account,head,hash);
    if(await digest(verified)!==hash)throw Error('Původní cloudová data se nepodařilo ověřit.');
    if(!confirm('Převést TEST na nový formát rozdělených dat?\n'+describe(stats(raw))+'\nPůvodní bloky zůstanou v databázi. Na ostatních zařízeních nejdřív otevři TEST 2.9.298.'))return;
    await transmit(account,head,raw,hash);return
   }
   if(manual){const verified=await loadRemote(account,head,hash);if(await digest(verified)!==hash||snapshot()!==raw||user!==account)throw Error('Cloudová data se nepodařilo ověřit.');}
   store.setItem(baseKey,hash);status('TEST synchronizováno · formát 2 · '+new Date().toLocaleTimeString('cs-CZ'));return
  }
  if(action==='first'){
   if(!stats(raw).some(Boolean)){status('Cloud TEST je prázdný. Nejdřív se přihlas v Safari s daty.');return}
   if(!manual){status('První přenos čeká. Zvol Synchronizovat TEST.');return}
   if(!confirm('Poprvé nahrát místní data do samostatné databáze TEST?\n'+describe(stats(raw))+'\nZahrnuje také úkoly, připomínky, dárky a nastavení přehledů.'))return;
   await transmit(account,null,raw,hash);return
  }
  if(action==='send'){
   if(!stats(raw).some(Boolean)){status('Prázdná data se do TEST neodesílají.');return}
   if(v==='1'){
    status('TEST · připraveno k převodu. Zvol Synchronizovat TEST.');
    if(!manual)return;
    const verified=await loadRemote(account,head,remote);
    if(await digest(verified)!==remote)throw Error('Původní cloudová data se nepodařilo ověřit.');
    if(!confirm('Převést TEST a uložit místní změny do nového formátu?\n'+describe(stats(raw))+'\nNa ostatních zařízeních nejdřív otevři TEST 2.9.298.'))return
   }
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

const canonical=x=>Array.isArray(x)?x.map(canonical):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])])):x;
const eq=(a,b)=>JSON.stringify(canonical(a))===JSON.stringify(canonical(b));
const array=k=>{const v=JSON.parse(localStorage.getItem(k)||'[]');if(!Array.isArray(v))throw Error('Neplatná místní data '+k);return v};
const clean=x=>({customers:x.customers,visits:x.visits,deleted:{customers:x.deleted?.customers||{},visits:x.deleted?.visits||{}},settings:{historyView:x.settings?.historyView||'compact'}});
const local=()=>clean({customers:array(KC),visits:array(KV),deleted:JSON.parse(localStorage.getItem(DEL)||'{"customers":{},"visits":{}}'),settings:{historyView:localStorage.getItem(HIST)||'compact'}});
const valid=x=>{for(const k of ['customers','visits'])if(!Array.isArray(x[k])||x[k].some(r=>!r||typeof r.id!=='string')||new Set(x[k].map(r=>r.id)).size!==x[k].length)throw Error('Neplatná ID '+k);if(x.customers.some(r=>r.id==='test-014'))throw Error('Chybí ochrana smazaného test-014')};
// Ověření proti úplné záloze z Macu z 17. 10. 2026. Při jakékoli odchylce se obnova odmítne.
const EXPECTED_MAC={customers:'fe2f04ff2db63936385efa20dcf76b89a5c29763ccc333694455ad88de7f5419',visits:'fc76e8e3a06b8f0a0a3d1e91c7859f1e02cb68a1874d924ee9df87f98e0f8f2f'};
async function sha256(x){const bytes=new TextEncoder().encode(JSON.stringify(canonical(x)));const digest=await crypto.subtle.digest('SHA-256',bytes);return Array.from(new Uint8Array(digest),v=>v.toString(16).padStart(2,'0')).join('')}
async function verifyMacCloud(x){
 if(x.customers.length!==20||x.visits.length!==12)throw Error('Cloud neodpovídá záloze Macu (počty). Nic nebylo změněno.');
 for(const k of ['customers','visits'])if(await sha256(x[k])!==EXPECTED_MAC[k])throw Error('Cloud neodpovídá záloze Macu ('+k+'). Nic nebylo změněno.');
 if(x.customers.some(c=>c.id==='test-014')||!x.customers.some(c=>c.id==='c_1792092099588_vce4iadks3'))throw Error('Cloud neobsahuje očekávané kontakty. Nic nebylo změněno.');
}
const map=a=>new Map(a.map(x=>[x.id,x]));
// 2.9.89: Kontakty, provozovny a jednotlivé pohyby vzorků sloučit podle ID, nikoli jako jedno pole.
// Pokud dve zarizeni upravi stejny udaj rozdilne, zachova se puvodni bezpecne zastaveni.
function mergeCustomerEntries(baseList,localList,remoteList,customerId,field){
 const label='customers/'+customerId+'/'+field;
 if(!Array.isArray(localList)||!Array.isArray(remoteList)||
    (baseList!==undefined&&!Array.isArray(baseList)))
  throw Error('Neplatná struktura '+label+'. Nic se nepřepsalo; synchronizace pozastavena');
 const base=baseList||[];
 for(const items of [base,localList,remoteList]){
  if(items.some(x=>!x||typeof x!=='object'||typeof x.id!=='string'||!x.id)||
     new Set(items.map(x=>x.id)).size!==items.length)
   throw Error('Neplatná nebo duplicitní ID '+label+'. Nic se nepřepsalo; synchronizace pozastavena');
 }
 const bm=map(base),lm=map(localList),rm=map(remoteList),out=[];
 for(const id of new Set([...base.map(x=>x.id),...localList.map(x=>x.id),...remoteList.map(x=>x.id)])){
  const b=bm.get(id),l=lm.get(id),r=rm.get(id);
  if(b&&(!l||!r)){
   // Fyzicke odebrani proti soubezne editaci: nikdy nepustit tiche ztraty.
   const survivor=l||r;
   if(survivor&&!eq(survivor,b))
    throw Error('Současné smazání a změna '+label+'/'+id+'. Nic se nepřepsalo; synchronizace pozastavena');
   continue;
  }
  if(!l&&!r)continue;
  if(!l){out.push(r);continue}
  if(!r){out.push(l);continue}
  const result={id};
  for(const key of new Set([...Object.keys(b||{}),...Object.keys(l),...Object.keys(r)])){
   if(key==='id')continue;
   const bv=b?.[key],lv=l[key],rv=r[key],lc=!eq(lv,bv),rc=!eq(rv,bv);
   if(lc&&rc&&!eq(lv,rv)&&field==='avOrdersV1'&&key==='events'&&Array.isArray(lv)&&Array.isArray(rv)){result[key]=mergeCustomerEntries(bv,lv,rv,customerId,'avOrdersV1/'+id+'/events');continue;}
   if(lc&&rc&&!eq(lv,rv)&&field==='avOrdersV1'&&key==='updatedAt'&&typeof lv==='string'&&typeof rv==='string'){result[key]=lv>rv?lv:rv;continue;}
   if(lc&&rc&&!eq(lv,rv))
    throw Error('Současná úprava stejného údaje ('+label+'/'+id+'/'+key+'). Nic se nepřepsalo; synchronizace pozastavena');
   const value=lc?lv:rv;
   if(value!==undefined)result[key]=value;
  }
  out.push(result);
 }
 return out;
}
// 2.9.181: Konec Google udalosti muze mit odlisny zapis casove zony,
// pritom predstavuje stejny okamzik. Jen tyto dokazatelne ekvivalentni
// hodnoty je bezpecne sloucit. Dva ruzne okamziky NIKDY neprepisovat.
function googleEndEquiv(a,b){
 if(typeof a!=='string'||typeof b!=='string'||!a||!b)return false;
 if(/^\d{4}-\d{2}-\d{2}$/.test(a)||/^\d{4}-\d{2}-\d{2}$/.test(b))return a===b;
 if(!/^\d{4}-\d{2}-\d{2}T/.test(a)||!/^\d{4}-\d{2}-\d{2}T/.test(b))return false;
 // Bez explicitniho UTC offsetu nelze bezpecne porovnat casova pasma.
 if(!/(?:Z|[+-]\d{2}:\d{2})$/.test(a)||!/(?:Z|[+-]\d{2}:\d{2})$/.test(b))return false;
 const x=Date.parse(a),y=Date.parse(b);
 return Number.isFinite(x)&&Number.isFinite(y)&&x===y;
}
function googleEndConflictDetail(id,b,l,r){
 const printable=v=>v===undefined?'(chybí)':v===null?'(null)':JSON.stringify(v);
 return 'Google konec události má skutečně rozdílné hodnoty ('+id+'). '+
  'Společný základ: '+printable(b)+'; Mac: '+printable(l)+'; cloud: '+printable(r)+
  '. Nic se nepřepsalo; synchronizace pozastavena. '+
  'Porovnej konec této události přímo v Google Kalendáři.';
}
// 2.9.181 – Konflikt konce Google události rozhoduje pouze aktuální,
// přímo z Google API přečtený záznam. Žádné slepé upřednostnění zařízení.
async function verifiedGoogleEndResolutions(base,loc,remote){
 const result={};
 const bm=map(base.visits),lm=map(loc.visits),rm=map(remote.visits);
 for(const id of new Set([...lm.keys(),...rm.keys()])){
  const b=bm.get(id),l=lm.get(id),r=rm.get(id);
  if(!l||!r)continue;
  const bv=b?.googleEventEnd,lv=l.googleEventEnd,rv=r.googleEventEnd;
  if(eq(lv,bv)||eq(rv,bv)||eq(lv,rv)||googleEndEquiv(lv,rv))continue;
  if(!l.googleCalendarId||l.googleCalendarId!==r.googleCalendarId||l.googleCalendarDeleted||r.googleCalendarDeleted)
   throw Error(googleEndConflictDetail(id,bv,lv,rv)+' Nelze jednoznačně ověřit propojení Google.');
  if(l.avantiInternalTimePending===true||r.avantiInternalTimePending===true)
   throw Error(googleEndConflictDetail(id,bv,lv,rv)+' Některá změna času ještě čeká na Google, nelze ji zahodit.');
  if(typeof window.avantiReadGoogleEndForSync!=='function')
   throw Error(googleEndConflictDetail(id,bv,lv,rv)+' Připoj Google Kalendář a spusť kontrolu znovu.');
  const google=await window.avantiReadGoogleEndForSync(l.googleCalendarId);
  const actual=google.end;
  if(typeof actual!=='string'||!actual||!googleEndEquiv(actual,lv)&&!googleEndEquiv(actual,rv))
   throw Error(googleEndConflictDetail(id,bv,lv,rv)+' Google nyní uvádí '+JSON.stringify(actual||'(bez konce)')+' – neodpovídá bezpečně žádné variantě.');
  const matchesLocal=googleEndEquiv(actual,lv),matchesRemote=googleEndEquiv(actual,rv);
  if(matchesLocal===matchesRemote)
   throw Error(googleEndConflictDetail(id,bv,lv,rv)+' Google nepotvrdil právě jednu variantu.');
  result[id]={eventId:l.googleCalendarId,local:lv,cloud:rv,google:actual};
 }
 return result;
}
// Map visibility is a display preference, not customer address data.
// Preserve normal three-way merge; use last recorded edit only for simultaneous changes.
// Legacy (untimed) conflicts are resolved consistently in favour of hiding the address.
function av264MergeMapVisibility(base,local,remote){
 const timestampKey='__av264Times';
 const record=v=>v===undefined?{}:v;
 const sources=[base,local,remote].map(record);
 for(const x of sources){
  if(!x||typeof x!=='object'||Array.isArray(x))throw Error('Neplatné nastavení zobrazení mapy.');
  for(const [key,value] of Object.entries(x)){
   if(key===timestampKey){if(!value||typeof value!=='object'||Array.isArray(value)||Object.values(value).some(t=>!Number.isSafeInteger(t)||t<0))throw Error('Neplatný čas změny zobrazení mapy.');}
   else if(typeof value!=='boolean')throw Error('Neplatná hodnota zobrazení mapy.');
  }
 }
 const [old,l,r]=sources;
 const get=(x,key)=>({value:x[key],time:x[timestampKey]?.[key]||0});
 const keys=new Set(sources.flatMap(x=>Object.keys(x).filter(k=>k!==timestampKey)));
 const flags=Object.create(null),times=Object.create(null);
 for(const key of keys){
  const b=get(old,key),a=get(l,key),c=get(r,key);
  const ac=!eq(a,b),bc=!eq(c,b);
  let chosen=ac?a:c;
  if(ac&&bc&&!eq(a,c)){
   if(a.value===undefined&&c.value!==undefined)chosen=c;
   else if(c.value===undefined&&a.value!==undefined)chosen=a;
   else if(a.time!==c.time)chosen=a.time>c.time?a:c;
   else if(a.value!==c.value)chosen={value:a.value===false||c.value===false?false:a.value??c.value,time:a.time};
  }
  if(chosen.value!==undefined){flags[key]=chosen.value;if(chosen.time)times[key]=chosen.time;}
 }
 if(Object.keys(times).length)flags[timestampKey]={...times};
 return {...flags};
}
function av267MergeMapPoints(base,local,remote){
 const old=base||{},l=local||{},r=remote||{},out=Object.create(null);
 for(const x of [old,l,r])if(typeof x!=='object'||Array.isArray(x))throw Error('Neplatné ruční polohy mapy.');
 for(const k of new Set([...Object.keys(old),...Object.keys(l),...Object.keys(r)])){
  const a=l[k],b=r[k],prior=old[k],ac=!eq(a,prior),bc=!eq(b,prior);
  let v=ac?a:b;
  if(ac&&bc&&!eq(a,b)){
   if(a===undefined)v=b;else if(b===undefined)v=a;
   else if(a.updatedAt!==b.updatedAt)v=a.updatedAt>b.updatedAt?a:b;
   else if(a.removed!==b.removed)v=a.removed?a:b;
   else v=JSON.stringify(canonical(a))>JSON.stringify(canonical(b))?a:b;
  }
  if(v!==undefined)out[k]=v;
 }return {...out};
}
// Jedinou jednotkou rozhodnutí je částka za jeden konkrétní měsíc.
// Bez interaktivní aktivace nesmí odlišné změny stejného měsíce projít.
function av274Record(x){return x!==null&&typeof x==='object'&&!Array.isArray(x)}
function av274Verify(rows,id){
 if(rows===undefined)return;
 const invalid=()=>{throw Error('Zákazník '+id+' má nerozpoznaný formát obratů. Zkontroluj jeho záznam před synchronizací.')};
 if(!av274Record(rows))invalid();
 for(const [y,row] of Object.entries(rows)){
  if(!/^\d{4}$/.test(y)||!av274Record(row))invalid();
  for(const [m,v] of Object.entries(row)){
   if(!/^(?:[1-9]|1[012])$/.test(m)||!(typeof v==='number'||(typeof v==='string'&&/^-?\d+(?:\.\d+)?$/.test(v)))||!Number.isFinite(Number(v))||Math.abs(Number(v))>Number.MAX_SAFE_INTEGER)invalid();
  }
 }
}
function av274AmountLabel(n){return n===undefined?'bez zápisu':Number(n).toLocaleString('cs-CZ',{maximumFractionDigits:20})+' Kč'}
function av274ConflictText(p){
 return (p.name||p.id)+(p.ico?' (IČO '+p.ico+')':'')+' · '+String(p.m).padStart(2,'0')+'/'+p.y+
  '\nSpolečný základ: '+av274AmountLabel(p.old)+'\n1 – Toto zařízení: '+av274AmountLabel(p.here)+'\n2 – Cloud: '+av274AmountLabel(p.there);
}
function av274Choose(p){
 const msg=av274ConflictText(p);
 const answer=prompt('Dvě změny stejného měsíce\n\n'+msg+'\n\nZadej 1 pro toto zařízení nebo 2 pro cloud. Zrušit ukončí celou aktivaci bez zápisu.','');
 if(answer===null||!['1','2'].includes(answer.trim()))throw Error('Výběr obratu zrušen. Synchronizace zůstala vypnutá.');
 return answer.trim()==='1'?p.here:p.there;
}
function av274Turnovers(b,l,r,customer,choose){
 const id=customer.id;
 for(const v of [b,l,r])av274Verify(v,id);
 const out={};
 for(const y of new Set([b,l,r].flatMap(x=>Object.keys(x||{})))){
  const a=b?.[y],u=l?.[y],v=r?.[y];
  if(a!==undefined&&(u===undefined||v===undefined)){
   const remaining=u??v;
   if(remaining!==undefined&&!eq(remaining,a))throw Error('Smazání a změna roku '+y+' u zákazníka '+(customer.company||id)+'. Je třeba porovnat obraty před synchronizací.');
   continue;
  }
  const row={};
  for(const m of new Set([a,u,v].flatMap(x=>Object.keys(x||{})))){
   const old=a?.[m],here=u?.[m],there=v?.[m];
   const same=(x,z)=>x===z||(x!==undefined&&z!==undefined&&Number(x)===Number(z));
   let value;
   if(same(here,there))value=there;
   else if(same(here,old))value=there;
   else if(same(there,old))value=here;
   else{
    const p={id,y,m,old,here,there,name:customer.company||customer.person,ico:customer.ico};
    if(!choose)throw Error('Rozdílné obraty – '+av274ConflictText(p)+'\nV Nastavení zvol „Zapnout synchronizaci“ a vyber správnou částku. Bez potvrzení se nic nepřepíše.');
    value=choose(p);
    if(value!==here&&value!==there)throw Error('Neplatná volba obratu.');
   }
   if(value!==undefined)row[m]=value;
  }
  out[y]=row;
 }
 return l===undefined&&r===undefined?undefined:out;
}
// Během čekání se mohlo lokálně uložit další číslo. Do základu posuň
// pouze ty lokální obraty, které cloud právě prokazatelně potvrdil.
// Vzdálená změna jiného měsíce musí zůstat vůči základu viditelná.
function av274Checkpoint(base,sent,confirmed,raw){
 if(localStorage.getItem(BASE)!==raw)throw Error('Změnil se společný základ v jiném okně. Zkontroluj cloud před pokračováním.');
 const sentById=map(sent.customers),accepted=map(confirmed.customers);
 let changed=false;
 const customers=base.customers.map(c=>{
  const l=sentById.get(c.id),r=accepted.get(c.id);
  if(!l||!r||eq(c.turnovers,l.turnovers))return c;
  const old=c.turnovers,localRows=l.turnovers,cloudRows=r.turnovers;
  for(const x of [old,localRows,cloudRows])av274Verify(x,c.id);
  if(eq(localRows,cloudRows)){
   changed=true;
   const updated={...c};if(localRows===undefined)delete updated.turnovers;else updated.turnovers=localRows;
   return updated;
  }
  const rows={...old};let matched=false;
  for(const [y,row] of Object.entries(localRows||{})){
   for(const [m,value] of Object.entries(row)){
    if(value!==old?.[y]?.[m]&&value===cloudRows?.[y]?.[m]){
     rows[y]={...rows[y],[m]:value};matched=true;
    }
   }
  }
  if(matched)changed=true;
  return matched?{...c,turnovers:rows}:c;
 });
 if(changed)localStorage.setItem(BASE,JSON.stringify({...base,customers}));
}

// TEST 304: ignore PDF-only differences; retain all order text and metadata.
function withoutOrderPDF(state){
 const copy=structuredClone(state);
 for(const c of copy.customers)for(const o of c.avOrdersV1||[])for(const e of o.events||[])delete e.pdf;
 return copy;
}
function merge(base,loc,remote,verifiedEnds={},approvedRegularRepair=false,chooseMonth=null){
 base=withoutOrderPDF(base);loc=withoutOrderPDF(loc);remote=withoutOrderPDF(remote);
 const gone={customers:{...remote.deleted.customers,...loc.deleted.customers},visits:{...remote.deleted.visits,...loc.deleted.visits}};
 const out={customers:[],visits:[],deleted:gone,settings:{historyView:''}};
 for(const kind of ['customers','visits']){
  const bm=map(base[kind]),lm=map(loc[kind]),rm=map(remote[kind]);
  for(const id of new Set([...bm.keys(),...lm.keys(),...rm.keys(),...Object.keys(gone[kind])])){
   const b=bm.get(id),l=lm.get(id),r=rm.get(id);
   if(kind==='customers'&&(gone[kind][id]||(b&&(!l||!r)))&&
      [l,r].some(c=>c&&!eq(c.turnovers,b?.turnovers)))
    throw Error('Smazání zákazníka a změna jeho obratů: '+(l?.company||r?.company||id)+'. Je třeba ruční kontrola.');
   if(gone[kind][id])continue;
   if(b&&(!l||!r)){gone[kind][id]=new Date().toISOString();continue}
   if(!l&&!r)continue;
   if(!l){out[kind].push(r);continue}if(!r){out[kind].push(l);continue}
   const obj={id};
   let pendingFlagConflict=false;
   let internalTimePendingConflict=false;
   for(const field of new Set([...Object.keys(b||{}),...Object.keys(l),...Object.keys(r)])){
    if(field==='id')continue;
    const bv=b?.[field],lv=l[field],rv=r[field],lc=!eq(lv,bv),rc=!eq(rv,bv);
     if(kind==='customers'&&field==='turnovers'&&lc&&rc&&!eq(lv,rv)){
      const rows=av274Turnovers(bv,lv,rv,l,chooseMonth);
      if(rows!==undefined)obj[field]=rows;
      continue;
     }
     if(lc&&rc&&!eq(lv,rv)){
      // 2.9.125: Pouze pomocny priznak zapisu do Google muze soubezne
      // prejit z puvodne chybejici hodnoty na true a false. Nechame
      // nejprve bezpecne sloucit Google ID, pak urcime finalni priznak.
      // Zadna jina kolize se automaticky neprepisuje.
      if(kind==='visits'&&field==='googleSyncPending'&&
         typeof lv==='boolean'&&typeof rv==='boolean'){
       pendingFlagConflict=true;
       continue;
      }
      // 2.9.181: Pomocny priznak ceka na zapsani casu do Google.
      // Vetsinou jde o soubeh: na jedne strane prislo true, na druhe
      // false (napr. po dokonceni Google PATCH). Neni to konflikt casu.
      // Pokud jedna strana stale ceka, zachovame cekajici zapis.
      // Samotne datum/cas a vsechna ostatni pole maji prisnou ochranu.
      if(kind==='visits'&&field==='avantiInternalTimePending'&&
         typeof lv==='boolean'&&typeof rv==='boolean'){
       internalTimePendingConflict=true;
       continue;
      }
      // 2.9.181: Datum+cas z Google se mohou lisit pouze ISO formatem
      // (napr. +01:00 proti Z). Sloucime jen shodny absolutni okamzik.
      if(kind==='visits'&&field==='googleEventEnd'){
       if(googleEndEquiv(lv,rv)){obj[field]=rv;continue;}
       const proof=verifiedEnds[id];
       if(kind==='visits'&&proof&&proof.eventId===l.googleCalendarId&&
          proof.eventId===r.googleCalendarId&&eq(proof.local,lv)&&eq(proof.cloud,rv)&&
          ((googleEndEquiv(proof.google,lv))!==googleEndEquiv(proof.google,rv))&&
          l.avantiInternalTimePending!==true&&r.avantiInternalTimePending!==true){
        obj[field]=googleEndEquiv(proof.google,lv)?lv:rv;continue;
       }
       throw Error(googleEndConflictDetail(id,bv,lv,rv));
      }
      if(kind==='customers'&&field==='av267MapPoints'){
       obj[field]=av267MergeMapPoints(bv,lv,rv);continue;
      }
      if(kind==='customers'&&field==='av263MapVisibility'){
       obj[field]=av264MergeMapVisibility(bv,lv,rv);continue;
      }
      if(kind==='customers'&&field==='turnoverGoals'&&lv&&rv&&typeof lv==='object'&&typeof rv==='object'&&!Array.isArray(lv)&&!Array.isArray(rv)){
       const goals={};for(const y of new Set([...Object.keys(bv||{}),...Object.keys(lv),...Object.keys(rv)])){
        const old=bv?.[y],a=lv[y],b=rv[y],ac=!eq(a,old),bc=!eq(b,old);
        if(ac&&bc&&!eq(a,b))throw Error('Současná změna individuálního plánu ('+id+'/'+y+'). Nic se nepřepsalo.');
        const v=ac?a:b;if(v!==undefined)goals[y]=v;
       }obj[field]=goals;continue;
      }
      if(kind==='customers'&&(field==='branches'||field==='contacts'||field==='sampleEvents'||field==='historyEntries'||field==='avOrdersV1')&&
         Array.isArray(lv)&&Array.isArray(rv)&&
         (bv===undefined||Array.isArray(bv))){
       obj[field]=mergeCustomerEntries(bv,lv,rv,id,field);
       continue;
      }
      if(kind==='customers'&&field==='note'&&typeof bv==='string'&&typeof lv==='string'&&typeof rv==='string'&&lv.startsWith(bv)&&rv.startsWith(bv)){
       const suffixL=lv.slice(bv.length).split('\n').map(x=>x.trim()).filter(Boolean);
       const suffixR=rv.slice(bv.length).split('\n').map(x=>x.trim()).filter(Boolean);
       const extra=[...new Set([...suffixR,...suffixL])];
       obj[field]=bv+(extra.length?'\n'+extra.join('\n'):'');
       continue;
      }
      // 2.9.227: jediná ručně schválená oprava. Platí jen při aktivaci,
      // pouze pro přesné ID, pole a očekávané hodnoty. Diagnostika ji nevyužívá.
      if(approvedRegularRepair===true&&kind==='customers'&&
         id==='c_1792508864721_uswhu4f2pc'&&field==='av217Regular'&&
         bv===undefined&&lv===true&&rv===false){
       obj[field]=true;
       continue;
      }
      throw Error('Současná úprava stejného pole ('+kind+'/'+id+'/'+field+'). Nic se nepřepsalo; synchronizace pozastavena');
     }
    const value=lc?lv:rv;if(value!==undefined)obj[field]=value;
   }
   if(pendingFlagConflict){
    // Hotova / vymazana Google udalost neni cekajici.
    // Bez propojeni radsi zachovat priznak cekajiciho zapisu.
    obj.googleSyncPending=!(obj.googleCalendarId||obj.googleCalendarDeleted||obj.historicalOnly);
   }
   if(internalTimePendingConflict){
    // Nesmazeme dosud nepotvrzenou zmenu casu. Pripadny opakovany
    // PATCH cilove Google udalosti je bezpecnejsi nez ztraceny zapis.
    obj.avantiInternalTimePending=!obj.googleCalendarDeleted&&(l.avantiInternalTimePending===true||r.avantiInternalTimePending===true);
   }
   out[kind].push(obj);
  }
 }
 gone.customers['test-014']=gone.customers['test-014']||new Date().toISOString();
 const bs=base.settings.historyView,ls=loc.settings.historyView,rs=remote.settings.historyView;
 if(ls!==bs&&rs!==bs&&ls!==rs)throw Error('Konflikt nastavení historie');
 out.settings.historyView=ls!==bs?ls:rs;
 valid(out);return out;
}

export {merge,clean,valid,eq};

'use strict';
window.avSampleWarehouse=Object.freeze({api:1,version:'1.0.2',mount(host,bridge){
 const {getSampleCatalog,saveSampleCatalog,localToday,sampleQuantity,avBranches,askCodesForNewSample,renderSampleManager,getDetachedSamples}=bridge;
 host.innerHTML="<div id=\"swPanel\" class=\"panel wh-panel\" hidden>\n<style>\n#swPanel [hidden]{display:none!important}\n#swPanel .wh-toolbar{display:flex;flex-wrap:wrap;gap:8px;margin:14px 0}\n#swPanel .wh-toolbar>*{min-width:0;max-width:100%;min-height:42px}\n#swPanel input,#swPanel select{padding:9px;border:1px solid #ccd5dc;border-radius:8px;font-size:16px;background:white;color:#192f45}\n#swPanel input[type=number]{width:94px}\n#swPanel small{display:block;color:#637386;margin-top:4px}\n#swPanel .loss{color:#ae2034;font-weight:700}\n#swPanel .gain{color:#137256;font-weight:700}\n#swPanel .wh-table td{vertical-align:middle}\n#swPanel tr:hover{background:#f4f8fa}\n#swPanel .wh-table td:first-child{min-width:145px}\n#swPanel .wh-table td.num{white-space:nowrap}\n#swPanel .wh-table button{padding:8px}\n#swPanel #swQuery{flex:1 1 200px}\n#swPanel #swSummary{padding:12px;background:#eef5f8;color:#213b50;border-radius:9px}\n#warehouseView #swPanel .wh-table.sw-stock{max-width:920px;table-layout:fixed}\n#warehouseView #swPanel .sw-stock th:nth-child(2),#warehouseView #swPanel .sw-stock td:nth-child(2){width:170px;text-align:center;white-space:nowrap}\n#warehouseView #swPanel .sw-stock th:nth-child(3),#warehouseView #swPanel .sw-stock td:nth-child(3){width:110px;text-align:center}\n#warehouseView #swPanel .sw-stock td:nth-child(2) b{font-size:20px;font-variant-numeric:tabular-nums}\n@media(max-width:650px){#warehouseView #swPanel .wh-table.sw-stock{min-width:320px}#warehouseView #swPanel .sw-stock th:nth-child(2),#warehouseView #swPanel .sw-stock td:nth-child(2){width:95px;white-space:normal}#warehouseView #swPanel .sw-stock th:nth-child(3),#warehouseView #swPanel .sw-stock td:nth-child(3){width:78px}#warehouseView #swPanel .sw-stock td:nth-child(2) b{font-size:18px}}\n</style>\n<div class=\"wh-top\"><h2>Sklad vzorků</h2><button class=\"secondary\" id=\"swBack\">← Sklady</button></div>\n<details class=\"wh-form\" id=\"swTools\">\n<summary style=\"cursor:pointer;font-weight:600\">Číselník a záloha</summary>\n<p id=\"swSourceState\" role=\"status\"></p>\n<div class=\"wh-toolbar\">\n<button type=\"button\" class=\"secondary\" id=\"swSource\">Doplnit z Moje AVANTI</button>\n<button type=\"button\" id=\"swChoose\">Načíst jen číselník</button>\n<input hidden id=\"swFile\" type=\"file\" accept=\".json,application/json\">\n</div>\n<p class=\"wh-muted\">Z úplné zálohy JSON se doplní pouze chybějící položky. Stávající počty, zákazníci a návštěvy zůstanou beze změny.</p>\n<div class=\"wh-toolbar\"><button type=\"button\" class=\"secondary\" id=\"swBackup\">Zálohovat</button><button type=\"button\" class=\"secondary\" id=\"swRestore\">Obnovit zálohu</button></div>\n<p class=\"wh-muted\">Pro přenos zákazníků, návštěv i skladu ze Safari do Docku použij úplnou zálohu TEST. Obnova nahradí zdejší testovací data. Poznámky se zálohují samostatně.</p>\n</details>\n<div class=\"wh-toolbar\" id=\"swModes\">\n<button data-mode=\"stock\">Stav skladu</button><button data-mode=\"in\">Příjem</button><button data-mode=\"count\">Inventura</button><button data-mode=\"out\">Výdej na firmu</button><button data-mode=\"log\">Historie pohybů</button><button data-mode=\"add\">+ Nová položka</button>\n</div>\n<div class=\"wh-form\"><label class=\"field\">Zahájení skladové evidence<input type=\"date\" id=\"swStart\" required></label><button type=\"button\" class=\"secondary\" id=\"swStartSave\">Uložit datum</button><p class=\"wh-muted\">Starší návštěvy se evidují u zákazníka, ale nemění sklad. Ruční pohyby a inventura nejsou omezeny.</p></div>\n<p class=\"wh-muted\" id=\"swHint\"></p>\n<div class=\"wh-toolbar\">\n<select id=\"swCat\" aria-label=\"Kategorie\"></select>\n<select id=\"swKind\" aria-label=\"Provedení\"></select>\n<select id=\"swSort\" aria-label=\"Řazení položek\"><option value=\"name\">Řazení: podle názvu</option><option value=\"qtyAsc\">Množství: od nejmenšího</option><option value=\"qtyDesc\">Množství: od největšího</option></select>\n<input type=\"search\" id=\"swQuery\" placeholder=\"Hledat název nebo číslo…\" aria-label=\"Hledat\">\n</div>\n<form id=\"swNew\" class=\"wh-form\" hidden>\n<label class=\"field\">Název položky<input id=\"swName\" required maxlength=\"120\"></label>\n<button>Přidat do databáze</button>\n</form>\n<div id=\"swBody\">\n<div id=\"swSummary\" role=\"status\"></div>\n<div class=\"wh-toolbar\" id=\"swSaveBar\" hidden>\n<input id=\"swDate\" type=\"date\" aria-label=\"Datum\">\n<input id=\"swNote\" maxlength=\"250\" placeholder=\"Poznámka\" aria-label=\"Poznámka\">\n<button id=\"swSave\">Uložit</button><button class=\"secondary\" id=\"swCancel\">Zrušit</button>\n</div>\n<div class=\"wh-scroll\"><table class=\"wh-table\"><thead id=\"swHead\"></thead><tbody id=\"swRows\"></tbody></table></div>\n</div></div>\n";
const el=id=>document.getElementById('sw'+id);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const norm=v=>String(v||'').trim().toLocaleLowerCase('cs').normalize('NFD').replace(/[\u0300-\u036f]/g,'');
const opt=(id,label)=>'<option value="'+esc(id)+'">'+esc(label)+'</option>';
const signed=n=>n===0?'0':'<span class="'+(n<0?'loss':'gain')+'">'+(n>0?'+':'')+n+'</span>';
const fmt=d=>String(d||'').split('-').reverse().join('.');
const hints={
 stock:'Stav v kusech od zavedení skladu. Počáteční množství zadej inventurou. Dodání a zápůjčky odečítáme, vrácené zápůjčky přičítáme.',
 in:'Zadej přijaté množství u jedné nebo více položek.',
 out:'Zadej počet kusů vrácených na firmu. Výdej zákazníkovi se zapisuje automaticky z jeho karty nebo návštěvy.',
 count:'Zadej skutečný počet kusů včetně nul. Prázdné řádky zůstanou beze změny. Zadaný počet nastaví nový stav.',
 log:'Pohyby podle data. Výdeje zákazníkům opravíš v původním záznamu.',
 add:'Vyber kategorii a doplň název. Položka bude dostupná i na kartě zákazníka.'};
const actions={in:'Příjem',out:'Výdej na firmu',count:'Inventura'};
let mode='stock',catalog,rows,history,visible,editing,entries=new Map(),detail='';
function build(c){
 const map=new Map(),moves=[],seen=new Set(),lookup=new Map(),visitById=new Map(bridge.getVisits().map(v=>[v.id,v]));
 function ensure(cat,item,kind=''){
  const key=JSON.stringify([cat.id,item.id||item.name,kind]);
  if(!map.has(key))map.set(key,{key,cat:cat.id,category:cat.name,item:item.id,name:item.name,kind,code:item.codes?.[kind]||'',balance:0,received:0,issued:0,returned:0,adjust:0,archive:cat.active===false||item.active===false});
  return map.get(key)
 }
 for(const cat of c.categories)for(const item of cat.items){
  lookup.set(JSON.stringify([cat.id,item.name.trim().toLowerCase()]),item);
  if(cat.active===false||item.active===false)continue;
  const assigned=cat.name==='Vzorky'?Object.entries(item.codes||{}).filter(([kind,code])=>kind.trim()&&String(code??'').trim()).map(([kind])=>kind):[];
  for(const kind of assigned.length?assigned:[''])ensure(cat,item,kind).listed=true
 }
 function post(m){
  const cat=c.categories.find(x=>x.id===m.cat)||{id:m.cat,name:m.category,items:[],active:false};
  const item=(m.item&&cat.items.find(x=>x.id===m.item))||lookup.get(JSON.stringify([cat.id,m.name.trim().toLowerCase()]))||{name:m.name,id:m.item,active:false};
  const generic=map.get(JSON.stringify([cat.id,item.id||item.name,'']));
  const row=generic?.listed?generic:ensure(cat,item,m.kind||'');
  if(!row.listed&&!row.archive)row.unassigned=true;
  row.balance+=m.delta;
  if(m.type==='Inventura')row.adjust+=m.delta;
  else if(m.type==='Výdej na firmu')row.returned-=m.delta;
  else if(m.delta<0)row.issued-=m.delta;
  else row.received+=m.delta;
  moves.push({...m,row})
 }
 for(const m of c.stock278||[])post(m);
 function auto(e,who,visit){
  visit=visit||visitById.get(e.visitId);
  if(!bridge.stockLinked(e,c,visit)||seen.has(e.id)||!['Dodáno','Zapůjčeno','Vráceno'].includes(e.action))return;
  seen.add(e.id);
  post({cat:e.categoryId,category:e.categoryName,item:e.swItem,name:e.itemName,kind:e.kind,type:e.action,date:bridge.stockDate(e,visit),delta:(e.action==='Vráceno'?1:-1)*sampleQuantity(e),note:[who,e.note].filter(Boolean).join(' · ')})
 }
 for(const customer of bridge.getCustomers())for(const e of customer.sampleEvents||[]){
  const branch=e.branchId&&avBranches(customer).find(b=>b.id===e.branchId);
  auto(e,[customer.company||customer.person,branch?.name||branch?.city].filter(Boolean).join(' – '))
 }
 for(const e of getDetachedSamples())auto(e,e.formerCustomerName||'Archiv');
 for(const v of bridge.getVisits())for(const e of v.av273SampleEvents||[])auto(e,v.otherName,v);
 return {rows:[...map.values()].filter(r=>!r.unassigned).sort((a,b)=>a.category.localeCompare(b.category,'cs')||a.name.localeCompare(b.name,'cs',{numeric:true})),history:moves.reverse().sort((a,b)=>String(b.date).localeCompare(String(a.date)))}
}
function switchTo(next,force=false){
 if(!force&&entries.size&&!confirm('Zahodit rozepsané počty?'))return;
 mode=next;entries.clear();detail='';editing=!!actions[mode];
 catalog=getSampleCatalog();({rows,history}=build(catalog));
 el('Start').value=bridge.stockStart(catalog);
 el('Hint').textContent=hints[mode]+(history.some(m=>m.row.unassigned)?' V historii jsou pohyby mimo číselník. Do stavů se nezapočítávají.':'');
 for(const b of el('Modes').children)b.className=b.dataset.mode===mode?'':'secondary';
 el('Cat').innerHTML=(mode==='add'?'':opt('','Všechny kategorie'))+catalog.categories.filter(x=>mode!=='add'||x.active!==false).map(x=>opt(x.id,x.name)).join('');
 el('Kind').innerHTML=opt('','Všechna provedení')+[...new Set((mode==='log'?history.map(m=>m.row):rows).map(r=>r.kind).filter(Boolean))].map(k=>opt(k,k)).join('');
 el('Query').value=el('Note').value=el('Name').value='';el('Date').value=localToday();
 el('New').hidden=mode!=='add';el('Body').hidden=el('Query').hidden=mode==='add';
 el('SaveBar').hidden=!editing;el('Save').textContent=mode==='count'?'Uložit inventuru':'Uložit pohyb';
 el('Query').placeholder=mode==='log'?'Položka, zákazník, pohyb…':'Hledat název nebo číslo…';
 draw()
}
function label(r){return '<strong>'+esc(r.name)+'</strong><small>'+esc([r.category,r.kind,r.code?'č. '+r.code:'',r.archive?'Archiv':r.unassigned?'Mimo číselník':''].filter(Boolean).join(' · '))+'</small>'}
function draw(){
 const cat=el('Cat').value,q=norm(el('Query').value);
 el('Kind').hidden=mode==='add'||(!!cat&&catalog.categories.find(c=>c.id===cat)?.name!=='Vzorky');
 const kind=el('Kind').hidden?'':el('Kind').value;
 const matches=(r,extra='')=>(!cat||r.cat===cat)&&(!kind||kind===r.kind)&&norm([r.name,r.code,r.category,r.kind,extra].join(' ')).includes(q);
 const log=mode==='log';
 el('Sort').hidden=log||mode==='add';
 visible=log?history.filter(m=>(!detail||m.row.key===detail)&&matches(m.row,m.note+' '+m.type)):rows.filter(r=>matches(r)&&(!r.archive||r.balance||!editing));
 // Řadíme jen zobrazené řádky; původní pořadí při shodě množství zůstává.
 if(!log){
  const sort=el('Sort').value;
  if(sort==='qtyAsc'||sort==='qtyDesc')visible.sort((a,b)=>(sort==='qtyAsc'?1:-1)*(a.balance-b.balance));
 }

 const headers=log?['Položka','Datum','Pohyb','Ks','Zákazník / poznámka']:editing?['Položka','Stav',mode==='count'?'Skutečnost':'Počet ks','Nový stav']:['Položka','Aktuální stav (ks)',''];
 el('Head').closest('table').classList.toggle('sw-stock',mode==='stock');
 el('Head').innerHTML='<tr>'+headers.map(x=>'<th>'+x+'</th>').join('')+'</tr>';
 el('Rows').innerHTML=visible.map((r,i)=>{
  if(log)return '<tr><td>'+label(r.row)+'</td><td>'+esc(fmt(r.date))+'</td><td>'+esc(r.type)+(r.type==='Inventura'?'<small>'+esc(r.before)+' → '+esc(r.actual)+'</small>':'')+'</td><td>'+(r.type==='Inventura'?esc(r.actual):signed(r.delta))+'</td><td>'+esc([!r.row.kind&&r.kind,r.note].filter(Boolean).join(" · "))+'</td></tr>';
  const value=entries.get(r.key)??'';
  return '<tr><td>'+label(r)+'</td>'+(editing?'<td>'+r.balance+'</td><td><input aria-label="'+esc(r.name+' '+r.kind)+'" type="number" inputmode="numeric" min="'+(mode==='count'?0:1)+'" step="1" max="999999" data-i="'+i+'" value="'+value+'"></td><td>'+preview(r,value)+'</td>':['<b class="'+(r.balance<0?'loss':'')+'">'+r.balance+'</b>','<button class="secondary" data-log="'+i+'">Historie</button>'].map(x=>'<td class="num">'+x+'</td>').join(''))+'</tr>'
 }).join('')||'<tr><td colspan="'+headers.length+'">Žádné odpovídající záznamy.</td></tr>';
 summary()
}
function delta(r,v){return mode==='count'?v-r.balance:mode==='out'?-v:+v}
function preview(r,v){return v===''?'—':mode==='count'?String(v):String(r.balance+delta(r,v))}
function summary(){
 const diffs=rows.filter(r=>entries.has(r.key)&&delta(r,entries.get(r.key))!==0);
 el('Summary').textContent=mode==='log'?'Počet pohybů: '+visible.length+(detail?' · Pro všechny položky zvol znovu Historie pohybů.':''):editing?'Zadáno položek ve všech filtrech: '+entries.size+(mode==='count'?' · Rozdíly: '+diffs.length:''):'Zobrazeno: '+visible.length+' · Celkem '+visible.reduce((a,r)=>a+r.balance,0)+' ks · Záporné stavy: '+visible.filter(r=>r.balance<0).length;
 el('Save').disabled=!entries.size
}
el('Rows').oninput=e=>{
 const input=e.target,r=visible[input.dataset.i];if(!r)return;
 if(input.value===''||!input.validity.valid)entries.delete(r.key);else entries.set(r.key,+input.value);
 input.parentElement.nextElementSibling.innerHTML=preview(r,entries.get(r.key)??'');summary()
};
el('Rows').onclick=e=>{const i=e.target.dataset.log;if(i!==undefined){const key=visible[i].key;switchTo('log');detail=key;draw()}};
el('StartSave').onclick=()=>{
 const input=el('Start'),date=input.value,c=getSampleCatalog();
 if(!date||!input.checkValidity())return input.reportValidity();
 if(date===bridge.stockStart(c))return;
 if(entries.size)return alert('Nejprve dokonči nebo zruš rozpracovaný pohyb.');
 if((c.stock278||[]).length)return alert('Datum nelze změnit po zadání ručních skladových pohybů nebo inventury.');
 if(!confirm('Změnit začátek skladové evidence na '+fmt(date)+'? Automatické pohyby se přepočítají podle nového data.'))return;
 c.stockStartDate=date;
 try{saveSampleCatalog(c)}catch(e){return alert('Datum se neuložilo. '+e.message)}
 switchTo(mode,true);el('Hint').textContent='Datum zahájení uloženo: '+fmt(date);
};
el('Save').onclick=()=>{
 const invalid=el('Rows').querySelector?.('input:invalid');if(invalid){invalid.reportValidity();return}
 const date=el('Date').value;if(!date)return alert('Vyplň datum.');
 const changes=[];
 for(const r of rows)if(entries.has(r.key)){
  const v=entries.get(r.key),d=delta(r,v);
  if(mode==='out'&&v>r.balance)return alert(r.name+' '+r.kind+' – nelze vydat '+v+' ks. Stav je '+r.balance+' ks.');
  changes.push({cat:r.cat,category:r.category,item:r.item,name:r.name,kind:r.kind,type:actions[mode],date,note:el('Note').value.trim(),before:r.balance,actual:r.balance+d,delta:d})
 }
 if(!changes.length)return;
 const list=changes.filter(m=>mode==='count'||m.delta).map(m=>[m.category,m.name,m.kind].filter(Boolean).join(' · ')+': '+(mode==='count'?m.actual+' ks':m.before+' → '+m.actual+' ('+(m.delta>0?'+':'')+m.delta+' ks)'));
 if(!confirm(actions[mode]+' · '+fmt(date)+' · '+changes.length+' položek\n'+(mode==='count'?'Rozdíly: '+list.length+'\n':'')+list.join('\n')+'\n\nUložit změny?'))return;
 const c=getSampleCatalog();
 if(JSON.stringify(c)!==JSON.stringify(catalog)||JSON.stringify(build(c).rows)!==JSON.stringify(rows))return alert('Stav se změnil. Otevři sklad znovu a ověř počty.');
 c.stock278=[...(c.stock278||[]),...changes];
 try{saveSampleCatalog(c)}catch(e){return alert('Pohyb se neuložil. '+e.message)}
 switchTo('stock',true);el('Hint').textContent='Uloženo · '+changes[0].type+' · '+changes.length+' položek.'
};

el('New').onsubmit=e=>{
 e.preventDefault();const c=getSampleCatalog(),cat=c.categories.find(x=>x.id===el('Cat').value),name=el('Name').value.trim();
 if(!cat||!name)return alert('Vyber kategorii a zadej název.');
 const item=cat.items.find(x=>norm(x.name)===norm(name));
 if(item&&item.active!==false)return alert('Tato položka už existuje.');
 if(item){if(!confirm('Položka je v archivu. Obnovit?'))return;item.active=true}
 else{
  const codes=askCodesForNewSample(cat,name);if(codes===null)return;
  cat.items.push({id:'si_'+Date.now()+'_'+Math.random().toString(36).slice(2),name,active:true,codes})
 }
 try{saveSampleCatalog(c)}catch(e){return alert('Položku se nepodařilo uložit. '+e.message)}
 switchTo('stock',true);el('Cat').value=cat.id;el('Query').value=name;draw();renderSampleManager()
};
el('Modes').onclick=e=>{if(e.target.dataset.mode)switchTo(e.target.dataset.mode)};
el('Cat').onchange=()=>{el('Kind').value='';draw()};el('Kind').onchange=el('Query').oninput=el('Sort').onchange=draw;
el('Cancel').onclick=()=>switchTo('stock');
el('Back').onclick=()=>{if(!entries.size||confirm('Zahodit rozepsané počty?'))document.getElementById('tileWarehouse').click()};
// Čteme pouze číselník. Nikdy nezapisujeme do ostré aplikace.
function mergeCatalog(target,source){
 if(!Array.isArray(source?.categories))throw Error('Číselník není dostupný. Použij zálohu ze Safari.');
 const out=JSON.parse(JSON.stringify(target)),key=x=>String(x||'').trim().toLocaleLowerCase('cs');
 let added=0,skipped=0;
 const empty=!out.categories.some(c=>c.items.length)&&!out.stock278?.length;
 if(empty)out.categories=[];
 for(const raw of source.categories){
  if(!raw||typeof raw.name!=='string'||!key(raw.name)||typeof raw.id!=='string'||!raw.id||!Array.isArray(raw.items))throw Error('Neplatná kategorie v číselníku.');
  let cat=out.categories.find(c=>key(c.name)===key(raw.name));
  if(!cat){
   if(out.categories.some(c=>c.id===raw.id)){skipped+=raw.items.length;continue}
   cat={id:raw.id,name:raw.name,items:[],active:raw.active!==false};out.categories.push(cat)
  }
  if(Array.isArray(raw.kinds))cat.kinds=[...new Set([...(cat.kinds||[]),...raw.kinds.filter(x=>typeof x==='string')])];
  const occupied=new Set(cat.items.flatMap(x=>Object.values(x.codes||{})).filter(Boolean).map(String));
  for(const item of raw.items){
   if(!item||typeof item.name!=='string'||!key(item.name)||typeof item.id!=='string'||!item.id)throw Error('Neplatná položka číselníku.');
   if(cat.items.some(i=>i.id===item.id||key(i.name)===key(item.name))){skipped++;continue}
   const codes=Object.fromEntries(Object.entries(item.codes||{}).filter(([k,v])=>k.trim()&&['string','number'].includes(typeof v)&&String(v).trim()));
   if(Object.values(codes).some(v=>occupied.has(String(v)))){skipped++;continue}
   for(const v of Object.values(codes))occupied.add(String(v));
   cat.items.push({id:item.id,name:item.name,active:item.active!==false,codes});added++
  }
 }
 return {out,added,skipped}
}
function syncSource(source,automatic=false){
 if(!bridge.connected()||entries.size)throw Error('Nejprve dokonči nebo zruš rozpracovaný pohyb.');
 const current=getSampleCatalog();
 if(automatic&&current.categories.some(c=>c.items.length))return '';
 const {out,added,skipped}=mergeCatalog(current,source);
 if(!added)return 'Žádné nové položky. Stávající číselník zůstal beze změny.';
 if(!automatic&&!confirm('Doplnit do TEST '+added+' položek? Přeskočeno shodných nebo konfliktních položek: '+skipped+'. Stávající položky a pohyby zůstanou zachované.'))return '';
 saveSampleCatalog(out);
 return 'Do TEST načteno '+added+' položek. Uloženo v tomto okně aplikace.'
}
function message(text){el('SourceState').textContent=text}
function importSource(read){
 try{
  const result=syncSource(read());
  if(result){switchTo('stock',true);message(result)}
 }catch(e){message(e.message)}
}
el('Source').onclick=()=>importSource(bridge.readSource);
el('File').onchange=async e=>{
 const input=e.target,file=input.files[0];if(!file)return;
 try{
  const json=JSON.parse(await file.text());
  if(!host.isConnected||!host.contains(input))return;
  importSource(()=>json.sampleCatalog||json)
 }catch(err){message('Soubor se nepodařilo načíst. Vyber zálohu JSON z Moje AVANTI.')}
 finally{input.value=''}
};
el('Choose').onclick=()=>el('File').click();
el('Backup').onclick=bridge.backup;
el('Restore').onclick=()=>{if(!entries.size&&confirm('Obnovit zálohu ze zálohy? Tato volba nahradí i zákazníky, návštěvy a pohyby. Pro samotné vzorky použij „Načíst jen číselník“.'))bridge.restore();else if(entries.size)message('Nejprve dokonči nebo zruš rozpracovaný pohyb.')};
return {open(){
 let result='';
 
 switchTo('stock',true);document.getElementById('whOverview').hidden=true;el('Panel').hidden=false;window.scrollTo(0,0);
 const empty=!catalog.categories.some(c=>c.items.length);
 el('Tools').hidden=true;
 message(empty?'Číselník je prázdný. Nejprve synchronizuj ostrou aplikaci.':'Karty z ostrého číselníku · stav od zavedení skladu.');
}}

}});


(()=>{let instance=null;const tile=document.getElementById('swOpen'),host=document.getElementById('swHost');window.AvantiModules.register('sklad-vzorku','1.0.2',{activate(){if(!window.avStockBridge)throw Error('Chybí rozhraní skladu');tile.onclick=()=>{try{if(!instance)instance=window.avSampleWarehouse.mount(host,window.avStockBridge);instance.open()}catch(e){alert(e.message)}};tile.hidden=false;},deactivate(){tile.hidden=true;tile.onclick=null;host.replaceChildren();instance=null;document.getElementById('whOverview').hidden=false;}})})();

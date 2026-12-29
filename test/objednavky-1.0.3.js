/* Moje AVANTI – nezávislý modul Objednávky, 1.0.3.
   Záznamy jsou součástí zákazníka; k hostiteli přistupuje pouze přes API. */
(function(root){
'use strict';
const VERSION='1.0.3', KEY='avOrdersV1', MAX_PDF=500*1024, MAX_PDF_TOTAL=1500*1024;
const STAGES=[
 ['inquiry','Přijatá poptávka','Vypracovat nabídku',10],
 ['offer','Odeslaná nabídka','Čeká na objednávku',20],
 ['received','Přijatá objednávka / souhlas','Odeslat objednávku na firmu',30],
 ['sent','Objednávka odeslána na firmu','Čeká na potvrzení',40],
 ['confirmation','Potvrzení od firmy','Potvrzeno firmou',50],
 ['depositRequested','Požadovaná záloha','Čeká na zálohu',60],
 ['depositPaid','Zaplacená záloha','Záloha uhrazena',70],
 ['planned','Plánovaný termín expedice','Expedice plánována',80],
 ['shipped','Skutečné odeslání zákazníkovi','Dokončeno',90],
 ['finished','Ukončeno – bez dalšího sledování','Ukončeno',90],
 ['cancelled','Ukončeno bez realizace','Nerealizováno',90],
 ['reopened','Znovu otevřeno','Otevřeno',0],
 ['note','Poznámka','',0]
];
const stage=new Map(STAGES.map(x=>[x[0],x]));
const TASKS={offer:{label:'Vypracovat nabídku',trigger:'inquiry',done:['offer','received','sent','confirmation','depositRequested','depositPaid','planned','shipped']},send:{label:'Odeslat objednávku na firmu',trigger:'received',done:['sent','confirmation','depositRequested','depositPaid','planned','shipped']}};
const uid=()=>globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+'_'+Math.random().toString(36).slice(2);
const now=()=>new Date().toISOString();
const today=()=>{const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')};
const fmt=d=>d?(/^[0-9]{4}-[0-9]{2}-[0-9]{2}/.test(d)?d.slice(0,10).split('-').reverse().join('.'):d):'—';
const localTime=d=>d?new Date(d).toLocaleString('cs-CZ',{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'}):'—';
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const norm=x=>String(x??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('cs').trim();
const clone=x=>JSON.parse(JSON.stringify(x));
const ownerName=c=>[c.company,c.person].filter(Boolean).join(' – ')||'Zákazník';
const rows=c=>Array.isArray(c?.[KEY])?c[KEY]:[];
const validDate=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&!isNaN(Date.parse(d))&&new Date(d+'T12:00:00Z').toISOString().slice(0,10)===d;
const validTime=t=>/^([01]\d|2[0-3]):[0-5]\d$/.test(t||'');
function status(o){
 const events=o.events||[];let closed='',highest=0,key='';
 for(const e of events){if(['shipped','cancelled','finished'].includes(e.kind))closed=e.kind;else if(e.kind==='reopened')closed='';else if((stage.get(e.kind)?.[3]||0)>highest){highest=stage.get(e.kind)[3];key=e.kind}}
 if(closed)return {key:closed,label:stage.get(closed)[2],closed:true};
 // A paid deposit must not disappear when an estimated shipment date is added.
 const requested=events.findLastIndex(e=>e.kind==='depositRequested'),paid=events.findLastIndex(e=>e.kind==='depositPaid');
 if(requested>paid)return {key:'depositRequested',label:'Čeká na zálohu',closed:false};
 return {key,label:stage.get(key)?.[2]||'Otevřeno',closed:false};
}
function lastOf(o,k){return (o.events||[]).filter(e=>e.kind===k).at(-1)}
function pending(o,k){const t=TASKS[k];return !!t&&!status(o).closed&&!!lastOf(o,t.trigger)&&!(o.events||[]).some(e=>t.done.includes(e.kind))}
function makeOrder({title,branchId='',branchName=''}){return {id:'ord_'+uid(),title:title.trim(),branchId,branchName,createdAt:now(),updatedAt:now(),events:[],reminders:{}}}
function addEvent(o,{kind,date,text='',pdf=null},editId){
 if(!stage.has(kind)||!validDate(date))throw Error('Doplň platný typ a datum záznamu.');
 const copy=clone(o),i=copy.events.findIndex(e=>e.id===editId);
 const old=i>=0?copy.events[i]:null;
 const event={id:old?.id||'evt_'+uid(),kind,date,text:String(text).trim(),createdAt:old?.createdAt||now(),updatedAt:now()};
 if(pdf)event.pdf=pdf;
 if(i>=0)copy.events[i]=event;else copy.events.push(event);
 copy.updatedAt=now();return copy;
}
function taskFrom(o,c,k,ref){
 return {id:ref.id,customerId:c.id,customerName:ownerName(c),av225Other:false,type:'Ostatní',other:TASKS[k].label+' · '+o.title,date:ref.date,time:ref.time,alert:15,note:'Zakázka: '+o.title+(o.branchName?' · '+o.branchName:''),av218Floating:false,done:false,deleted:false,googleDirty:true,updatedAt:now(),avOrderId:o.id,avOrderKind:k}
}
function taskChanges(o,c,tasks,request=null,remove=false){
 const copy=clone(o),list=clone(tasks),s=status(copy);copy.reminders||={};
 function change(t,patch){Object.assign(t,patch,{updatedAt:now(),googleDirty:true})}
 for(const [k,ref] of Object.entries(copy.reminders)){
  if(!TASKS[k]||!ref?.id)continue;
  const t=list.find(t=>t.id===ref.id);
  if(remove||s.closed||copy.events.some(e=>TASKS[k].done.includes(e.kind))){
   if(t&&!t.done&&!t.deleted)change(t,{done:true});
   ref.finished=true;
  }else if(t&&!t.done&&!t.deleted){const label=TASKS[k].label+' · '+copy.title,note='Zakázka: '+copy.title+(copy.branchName?' · '+copy.branchName:'');if(t.other!==label||t.note!==note)change(t,{other:label,note});
 
  }
 }
 if(request){
  const k=request.kind;if(!TASKS[k]||s.closed||!pending(copy,k))throw Error('Připomínka je dostupná po příslušné poptávce nebo objednávce, dokud není vyřízena.');
  const ref=copy.reminders[k],prev=ref&&list.find(t=>t.id===ref.id);
  if(request.cancel){if(prev&&!prev.done&&!prev.deleted)change(prev,{deleted:true});if(ref)ref.finished=true;}
  else {
   if(!validDate(request.date)||!validTime(request.time))throw Error('Doplň termín a čas připomínky.');
   const next={id:ref?.id||'task_order_'+uid(),date:request.date,time:request.time,finished:false};
   copy.reminders[k]=next;
   if(prev){change(prev,{...taskFrom(copy,c,k,next),googleEventId:prev.googleEventId||''});}
   else list.push(taskFrom(copy,c,k,next));
  }
  copy.updatedAt=now();
 }
 return {order:copy,tasks:list};
}
function restoreMissing(customers,tasks){
 const list=clone(tasks),byId=new Map(list.map(t=>[t.id,t]));let changed=false;
 for(const c of customers)for(const o of rows(c))for(const [k,r] of Object.entries(o.reminders||{})){
  if(!TASKS[k]||!r||!r.id)continue;
  const existing=byId.get(r.id);
  if(r.finished||!pending(o,k)){
   if(existing&&!existing.done&&!existing.deleted){Object.assign(existing,{done:true,updatedAt:now(),googleDirty:true});changed=true}
   continue;
  }
  if(existing||!validDate(r.date)||!validTime(r.time))continue;
  const t=taskFrom(o,c,k,r);list.push(t);byId.set(r.id,t);changed=true;
 }
 return changed?list:null;
}
async function pdfFile(file){
 if(!file)return null;throw Error('Vkládání PDF je dočasně vypnuté. Vlož text potvrzení.');
 if(file.size>MAX_PDF)throw Error('PDF je větší než 500 kB. Pro test jej zmenši nebo vlož text potvrzení.');
 const u=new Uint8Array(await file.arrayBuffer());if(!new TextDecoder().decode(u.subarray(0,5)).startsWith('%PDF-'))throw Error('Vyber platný soubor PDF.');
 let binary='';for(let i=0;i<u.length;i+=8192)binary+=String.fromCharCode(...u.subarray(i,i+8192));
 return {name:file.name.slice(0,200),size:file.size,data:btoa(binary)};
}
function mount(api){
 const $=id=>document.getElementById(id);
 const dialog=$('avOrderDialog'),global=$('avOrderContent'),card=$('avOrderCard'),branch=$('avOrderBranch');
 let previewUrl=null;
 let activeFilter='all',query='',sortKey='updatedAt',descending=true,scope=null,editing=null,context=null,busy=false,dirty=false,cardFilter='all',branchFilter='all';
 const get=()=>api.customers(),customer=id=>get().find(c=>c.id===id),tasks=()=>api.tasks();
 const flatten=()=>get().flatMap(c=>rows(c).map(o=>({c,o})));
 const find=(cid,oid)=>{const c=customer(cid),o=rows(c).find(x=>x.id===oid);return c&&o?{c,o}:null};
 const branchName=(c,o)=>api.branches(c).find(b=>b.id===o.branchId)?.name||o.branchName||'';
 const chosenReminder=o=>{
  const list=tasks(), refs=Object.values(o.reminders||{}).filter(r=>r&&!r.finished);
  return refs.map(r=>list.find(t=>t.id===r.id)).filter(t=>t&&!t.done&&!t.deleted).sort((a,b)=>(a.date+' '+a.time).localeCompare(b.date+' '+b.time))[0];
 };
 const exp=o=>lastOf(o,'shipped')?.date||lastOf(o,'planned')?.date||'';
 const inFilter=(o,f)=>f==='all'||f==='closed'&&status(o).closed||f==='open'&&!status(o).closed||f==='offer'&&pending(o,'offer')||f==='send'&&pending(o,'send');
 const button=(act,caption,extra='')=>'<button type="button" class="secondary" data-oa="'+act+'" '+extra+'>'+caption+'</button>';
 const count=(arr,f)=>arr.filter(({o})=>inFilter(o,f)).length;
 function table(arr,filter,search='',skey='updatedAt',desc=true){
  const hits=arr.filter(({c,o})=>inFilter(o,filter)&&(!search||norm([ownerName(c),branchName(c,o),o.title,...(o.events||[]).map(e=>e.text)].join(' ')).includes(norm(search))));
  const field=({c,o},k)=>({customer:ownerName(c)+' '+branchName(c,o),title:o.title,status:status(o).label,updatedAt:o.updatedAt,reminder:chosenReminder(o)?.date||'',exp:exp(o)})[k]||'';
  hits.sort((a,b)=>(desc?-1:1)*field(a,skey).localeCompare(field(b,skey),'cs',{numeric:true})||a.o.id.localeCompare(b.o.id));
  const cols=[['customer','Zákazník / provozovna'],['title','Zakázka'],['status','Stav'],['updatedAt','Poslední změna'],['reminder','Připomínka'],['exp','Expedice']];
  return '<p class="muted av-order-count">Zobrazeno: '+hits.length+'</p>'+(hits.length?'<div class="av-order-table"><table><thead><tr>'+cols.map(([k,L])=>'<th aria-sort="'+(skey===k?(desc?'descending':'ascending'):'none')+'"><button type="button" data-oa="sort" data-key="'+k+'">'+L+' '+(skey===k?(desc?'↓':'↑'):'↕')+'</button></th>').join('')+'</tr></thead><tbody>'+hits.map(({c,o})=>{const s=status(o),r=chosenReminder(o);return '<tr><td><button class="av-order-link" type="button" data-oa="customer" data-cid="'+esc(c.id)+'" data-bid="'+esc(o.branchId||'')+'">'+esc(ownerName(c))+(branchName(c,o)?'<small>'+esc(branchName(c,o))+'</small>':'')+'</button>'+'</td><td><button class="av-order-link" type="button" data-oa="open" data-cid="'+esc(c.id)+'" data-oid="'+esc(o.id)+'">'+esc(o.title)+'</button></td><td><span class="av-order-status '+(s.closed?'closed':pending(o,'offer')||pending(o,'send')?'attention':'')+'">'+esc(s.label)+'</span></td><td>'+esc(localTime(o.updatedAt))+'</td><td>'+ (r?esc(fmt(r.date)+' '+r.time):'—')+'</td><td>'+esc(fmt(exp(o)))+(lastOf(o,'shipped')?' <small>skutečná</small>':exp(o)?' <small>plán</small>':'')+'</td></tr>'}).join('')+'</tbody></table></div>':'<p class="muted av-order-empty">Žádné zakázky v tomto přehledu.</p>');
 }
 function filterOptions(value){return [['open','Otevřené'],['closed','Ukončené'],['all','Všechny'],['offer','Vypracovat nabídky'],['send','Odeslat objednávky']].map(([v,l])=>'<option value="'+v+'" '+(v===value?'selected':'')+'>'+l+'</option>').join('')}
 function drawGlobal(){
  const arr=flatten();
  global.innerHTML='<div class="av-order-stats">'+[['open','Otevřené zakázky'],['offer','Vypracovat nabídky'],['send','Odeslat objednávky'],['closed','Ukončené']].map(([f,l])=>'<button type="button" data-oa="filter" data-filter="'+f+'" class="'+(activeFilter===f?'selected':'')+'"><strong>'+count(arr,f)+'</strong><span>'+l+'</span></button>').join('')+'</div><div class="av-order-toolbar"><label>Hledat<input data-order-query value="'+esc(query)+'" placeholder="Zákazník, zakázka, text…"></label><label>Stav<select data-order-filter>'+filterOptions(activeFilter)+'</select></label><button data-oa="new" type="button">+ Nová zakázka</button></div><div data-order-table>'+table(arr,activeFilter,query,sortKey,descending)+'</div>';
 }
 function cardDraw(el,cid,bid,filter){
  const c=customer(cid);if(!c){el.replaceChildren();return;}
  const arr=rows(c).filter(o=>bid===null||o.branchId===bid).map(o=>({c,o}));
  el.innerHTML='<div class="av-order-toolbar"><label>Stav<select data-order-filter>'+filterOptions(filter)+'</select></label><button type="button" data-oa="new" '+(c.archived?'disabled':'')+'>+ Nová zakázka</button></div>'+table(arr,filter,'',sortKey,descending);
 }
 function refresh(){
  if(!api.enabled())return;
  function tabCount(el,orders){const open=orders.filter(o=>!status(o).closed).length;el.textContent='Objednávky ('+orders.length+')';if(open){const badge=document.createElement('span');badge.className='av-order-open-count';badge.textContent=open;badge.title='Rozpracované zakázky: '+open;el.append(badge);}}
  tabCount($('avOrderTab'),rows(customer(api.current())));
  tabCount($('avOrderBranchTab'),rows(customer(api.current())).filter(o=>o.branchId===api.branch()));
  const tileCount=flatten().filter(({o})=>!status(o).closed).length;
  $('avOrderTileCount').textContent=tileCount+' otevřených';
  if(!$('avOrdersView').hidden)drawGlobal();
  if(!$('pane-avOrders').hidden)cardDraw(card,api.current(),null,cardFilter);
  if(!$('branchPaneAvOrders').hidden)cardDraw(branch,api.current(),api.branch(),branchFilter);
 }
 function error(e){$('avOrderError').textContent=e?.message||String(e);}
 function setDialog(html,title){if(previewUrl){URL.revokeObjectURL(previewUrl);previewUrl=null;}dialog.innerHTML='<div class="av-order-dialog-head"><h2>'+esc(title)+'</h2>'+button('close','Zavřít ×')+'</div><p id="avOrderError" role="alert"></p>'+html;if(!dialog.open)dialog.showModal();dirty=false;}
 function close(){if(busy)return;if(dirty&&!confirm('Zavřít bez uložení rozepsaného záznamu?'))return;dirty=false;if(previewUrl){URL.revokeObjectURL(previewUrl);previewUrl=null;}dialog.close();editing=null;context=null;}
 function branchesSelect(c,bid=''){
  return '<option value="">Celá firma / bez provozovny</option>'+api.branches(c||{}).filter(b=>!b.archived||b.id===bid).map(b=>'<option value="'+esc(b.id)+'" '+(b.id===bid?'selected':'')+'>'+esc(b.name||b.city||'Provozovna')+'</option>').join('');
 }
 function stagesSelect(kind){return STAGES.filter(e=>!['reopened','finished'].includes(e[0])).map(([k,l])=>'<option value="'+k+'" '+(k===kind?'selected':'')+'>'+esc(l)+'</option>').join('');}
 function stageFields(kind='inquiry',event=null,initial=false){
  return '<label>Typ záznamu<select name="kind">'+(initial?'<option value="">Bez prvního záznamu</option>':'')+stagesSelect(kind)+'</select></label><label>Datum<input name="date" type="date" required value="'+esc(event?.date||today())+'"></label><label class="av-order-wide">Text e-mailu / poznámka<textarea name="text" rows="5" placeholder="Vlož text z e-mailu nebo doplň poznámku…">'+esc(event?.text||'')+'</textarea></label><div class="av-order-wide" data-pdf-field '+(kind==='confirmation'?'':'hidden')+'><label>PDF potvrzení (do 500 kB)</label><input name="pdf" type="file" accept="application/pdf,.pdf" hidden><button type="button" class="av-pdf-add" data-oa="pickPdf">+ Přidat PDF</button><p data-pdf-selected role="status"></p>'+(event?.pdf?'<small class="av-pdf-ok">✓ PDF vloženo: '+esc(event.pdf.name)+'</small><label class="av-order-check"><input name="removePdf" type="checkbox"> Odstranit stávající PDF</label>':'')+'</div><div class="av-order-wide av-order-reminder-form" data-reminder-field '+(['inquiry','received'].includes(kind)&&!event?'':'hidden')+'><label class="av-order-check"><input type="checkbox" name="remind"> Přidat připomínku do kalendáře</label><div class="av-order-grid" data-reminder-time hidden><label>Datum<input type="date" name="remDate" value="'+today()+'"></label><label>Čas<input type="time" name="remTime" value="17:00"></label></div></div>';
 }
 function wireStage(form,event){
  const update=()=>{const k=form.elements.kind.value;form.querySelector('[data-pdf-field]').hidden=true;const r=form.querySelector('[data-reminder-field]');r.hidden=!!event||!['inquiry','received'].includes(k);if(r.hidden)form.elements.remind.checked=false;form.querySelector('[data-reminder-time]').hidden=!form.elements.remind.checked;};
  form.elements.pdf.onchange=()=>{const f=form.elements.pdf.files[0];form.querySelector('[data-pdf-selected]').textContent=f?'✓ Vybráno: '+f.name+' – ulož záznam.':'';};form.elements.kind.onchange=update;form.elements.remind.onchange=update;update();
 }
 function openNew(cid='',bid=''){
  context={cid,bid};editing=null;const cs=get().filter(c=>!c.archived&&!c.isColleague&&api.isCustomer(c)).sort((a,b)=>ownerName(a).localeCompare(ownerName(b),'cs'));
  setDialog('<form data-order-form="new"><div class="av-order-grid"><label class="av-order-wide">Vyhledat zákazníka<input name="customerQuery" placeholder="Název firmy nebo město"></label><label class="av-order-wide">Zákazník<select name="customer" required></select></label><label>Provozovna<select name="branch"></select></label><label>Název zakázky<input name="title" maxlength="160" required placeholder="Např. Hotel – koberec do pokojů"></label>'+stageFields('inquiry',null,true)+'</div><div class="av-order-actions"><button type="submit">Uložit zakázku</button></div></form>','Nová zakázka');
  const f=dialog.querySelector('form');
  function options(){const old=f.elements.customer.value||cid,q=norm(f.elements.customerQuery.value);const found=cs.filter(c=>c.id===old||!q||norm(ownerName(c)+' '+(c.city||'')).includes(q));f.elements.customer.innerHTML='<option value="">Vyber zákazníka…</option>'+found.map(c=>'<option value="'+esc(c.id)+'">'+esc(ownerName(c)+(c.city?' · '+c.city:''))+'</option>').join('');f.elements.customer.value=old;f.elements.branch.innerHTML=branchesSelect(customer(old),bid);}
  f.elements.customerQuery.oninput=options;f.elements.customer.onchange=()=>{bid='';f.elements.branch.innerHTML=branchesSelect(customer(f.elements.customer.value));};options();wireStage(f,null);
 }
 function openDetail(cid,oid){
  const pair=find(cid,oid);if(!pair){alert('Zakázka již není dostupná.');close();refresh();return;}
  const {c,o}=pair;context={cid,oid};editing=null;const s=status(o);
  const reminderHtml=Object.entries(TASKS).map(([k,t])=>{
   const ref=o.reminders?.[k],existing=ref&&tasks().find(x=>x.id===ref.id),on=existing&&!existing.done&&!existing.deleted&&!ref.finished;
   if(!pending(o,k)&&!on)return '';
   return '<div class="av-order-reminder-row"><div><strong>'+esc(t.label)+'</strong><small>'+(on?esc(fmt(existing.date)+' '+existing.time):'Bez aktivní připomínky')+'</small></div>'+button('reminder',on?'Změnit':'Přidat','data-kind="'+k+'"')+(on?button('cancelReminder','Zrušit','data-kind="'+k+'"'):'')+'</div>';
  }).join('');
  const history=[...(o.events||[])].reverse().map(e=>'<article class="av-order-event"><div><strong>'+esc(stage.get(e.kind)?.[1]||e.kind)+'</strong><span>'+esc(fmt(e.date))+'</span></div>'+(e.text?'<div class="av-order-text">'+esc(e.text)+'</div>':'')+(e.pdf?'<p class="av-pdf-ok">✓ PDF vloženo</p>'+button('pdf','Náhled PDF: '+esc(e.pdf.name),'data-eid="'+esc(e.id)+'"')+button('downloadPdf','Stáhnout PDF','data-eid="'+esc(e.id)+'"'):'')+(!['shipped','cancelled','finished','reopened'].includes(e.kind)?button('editEvent','Upravit záznam','data-eid="'+esc(e.id)+'"'):'')+'</article>').join('');
  setDialog('<div class="av-order-detail-summary"><div><strong>'+esc(ownerName(c))+'</strong>'+(branchName(c,o)?'<small>'+esc(branchName(c,o))+'</small>':'')+'<span class="av-order-status '+(s.closed?'closed':'')+'">'+esc(s.label)+'</span></div>'+button('rename','Upravit název / provozovnu')+'</div>'+(reminderHtml?'<h3>Moje úkoly</h3>'+reminderHtml:'')+'<div class="av-order-actions">'+(s.closed?button('reopen','Znovu otevřít'): '<button type="button" data-oa="addEvent">+ Přidat záznam</button>'+button('finish','Ukončit zakázku'))+'</div><h3>Historie zakázky</h3>'+(history||'<p class="muted">Zatím bez záznamů.</p>')+'<div class="av-order-actions av-order-danger">'+button('delete','Smazat testovací zakázku')+'</div>',o.title);
 }
 function openEntry(kind, eid=null){
  const {o}=find(context.cid,context.oid)||{};if(!o)return;
  const e=eid?o.events.find(x=>x.id===eid):null;editing=e?.id||null;
  setDialog('<form data-order-form="event"><div class="av-order-grid">'+stageFields(e?.kind||kind,e)+'</div><div class="av-order-actions"><button type="submit">Uložit záznam</button>'+button('backDetail','Zpět')+'</div></form>',e?'Upravit záznam':'Nový záznam');
  wireStage(dialog.querySelector('form'),e);
 }
 function openReminder(k){
  const {o}=find(context.cid,context.oid)||{};if(!o||!TASKS[k])return;
  const ref=o.reminders?.[k],t=ref&&tasks().find(t=>t.id===ref.id);
  setDialog('<form data-order-form="reminder" data-kind="'+k+'"><div class="av-order-grid"><label>Datum<input required name="date" type="date" value="'+esc(t?.date||today())+'"></label><label>Čas<input required name="time" type="time" value="'+esc(t?.time||'17:00')+'"></label></div><div class="av-order-actions"><button type="submit">Uložit do kalendáře</button>'+button('backDetail','Zpět')+'</div></form>',TASKS[k].label);
 }
 function openRename(){const {c,o}=find(context.cid,context.oid)||{};if(!o)return;setDialog('<form data-order-form="rename"><div class="av-order-grid"><label>Název zakázky<input name="title" value="'+esc(o.title)+'" maxlength="160" required></label><label>Provozovna<select name="branch">'+branchesSelect(c,o.branchId)+'</select></label></div><div class="av-order-actions"><button type="submit">Uložit</button>'+button('backDetail','Zpět')+'</div></form>','Upravit zakázku');}
 function commit(c,o,remove=false,req=null){
  const updated=taskChanges(o,c,tasks(),req,remove);
  const next=rows(c).filter(x=>x.id!==o.id);if(!remove)next.push(updated.order);
  const pdfTotal=get().reduce((n,x)=>n+(x.id===c.id?next:rows(x)).reduce((m,v)=>m+(v.events||[]).reduce((p,e)=>p+(e.pdf?.size||0),0),0),0);
  if(pdfTotal>MAX_PDF_TOTAL)throw Error('Testovací úložiště PDF je plné (celkem 1,5 MB). Vlož jen text potvrzení nebo odstraň některou přílohu.');
  api.commit(c.id,next,updated.tasks);dirty=false;refresh();
 }
 function requestFrom(f,k){if(f.elements.remind?.checked&&['inquiry','received'].includes(k))return {kind:k==='inquiry'?'offer':'send',date:f.elements.remDate.value,time:f.elements.remTime.value};return null;}
 async function submit(e){
  const f=e.target;if(!f.matches('[data-order-form]'))return;e.preventDefault();if(busy)return;
  busy=true;const originalContext=context;const submit=f.querySelector('[type=submit]');submit.disabled=true;
  try{
   const type=f.dataset.orderForm,els=f.elements;
   if(type==='new'){
    const c=customer(els.customer.value);if(!c||c.archived||!els.title.value.trim())throw Error('Vyber zákazníka a zadej název zakázky.');
    const bid=els.branch.value;let o=makeOrder({title:els.title.value,branchId:bid,branchName:api.branches(c).find(b=>b.id===bid)?.name||''});
    if(els.kind.value){let pdf=els.kind.value==='confirmation'?await pdfFile(els.pdf.files[0]):null;o=addEvent(o,{kind:els.kind.value,date:els.date.value,text:els.text.value,pdf});}
    commit(c,o,false,requestFrom(f,els.kind.value));openDetail(c.id,o.id);
   }else{
    const pair=find(originalContext.cid,originalContext.oid);if(!pair)throw Error('Zakázka se mezitím změnila nebo byla odstraněna.');
    let {c,o}=pair,req=null;
    if(type==='event'){
     const original=o.events.find(event=>event.id===editing);let pdf=null;
     if(els.kind.value==='confirmation'){pdf=els.pdf.files[0]?await pdfFile(els.pdf.files[0]):els.removePdf?.checked?null:original?.pdf||null;}
     o=addEvent(o,{kind:els.kind.value,date:els.date.value,text:els.text.value,pdf},editing);req=requestFrom(f,els.kind.value);
    }else if(type==='rename'){
     if(!els.title.value.trim())throw Error('Doplň název zakázky.');
     o={...o,title:els.title.value.trim(),branchId:els.branch.value,branchName:api.branches(c).find(b=>b.id===els.branch.value)?.name||'',updatedAt:now()};
    }else if(type==='reminder')req={kind:f.dataset.kind,date:els.date.value,time:els.time.value};
    commit(c,o,false,req);openDetail(c.id,o.id);
   }
  }catch(err){error(err)}finally{busy=false;submit.disabled=false;}
 }
 function onClick(e){
  const b=e.target.closest('[data-oa]');if(!b||busy)return;const act=b.dataset.oa;
  const area=b.closest('#avOrderContent,#avOrderCard,#avOrderBranch');let pair;
  try{
   if(act==='pickPdf'){alert('Vkládání PDF je dočasně vypnuté.');return;}
   if(act==='new'){openNew(area===global?'':api.current(),area===branch?api.branch():'');return;}
   if(act==='customer'){if(area===global)api.openCustomer(b.dataset.cid,b.dataset.bid);else api.openCustomer(b.dataset.cid,b.dataset.bid,false);return;}
   if(act==='open'){openDetail(b.dataset.cid,b.dataset.oid);return;}
   if(act==='filter'){activeFilter=b.dataset.filter;drawGlobal();return;}
   if(act==='sort'){const k=b.dataset.key;descending=sortKey===k?!descending:['updatedAt','reminder','exp'].includes(k);sortKey=k;refresh();return;}
   if(act==='close'){close();return;}
   if(act==='backDetail'){if(dirty&&!confirm('Zahodit rozepsané změny?'))return;openDetail(context.cid,context.oid);return;}
   pair=context&&find(context.cid,context.oid);if(!pair)return;const {c,o}=pair;
   if(act==='addEvent'){const s=status(o),k=({inquiry:'offer',offer:'received',received:'sent',sent:'confirmation',confirmation:'planned',depositRequested:'depositPaid',depositPaid:'planned',planned:'shipped'})[s.key]||'note';openEntry(k);return;}
   if(act==='finish'){if(confirm('Ukončit zakázku bez povinného data expedice? Aktivní připomínky se uzavřou.')){commit(c,addEvent(o,{kind:'finished',date:today()}));openDetail(c.id,o.id);}return;}
   if(act==='editEvent'){openEntry('',b.dataset.eid);return;}
   if(act==='rename'){openRename();return;}
   if(act==='reminder'){openReminder(b.dataset.kind);return;}
   if(act==='cancelReminder'){if(confirm('Zrušit tuto připomínku v kalendáři?')){commit(c,o,false,{kind:b.dataset.kind,cancel:true});openDetail(c.id,o.id);}return;}
   if(act==='reopen'){if(confirm('Znovu otevřít tuto zakázku?')){commit(c,addEvent(o,{kind:'reopened',date:today()}));openDetail(c.id,o.id);}return;}
   if(act==='delete'){if(confirm('Trvale smazat tuto TEST zakázku včetně historie a příloh?')){commit(c,o,true);dirty=false;close();}return;}
   if(act==='pdf'||act==='downloadPdf'){const p=o.events.find(e=>e.id===b.dataset.eid)?.pdf;if(!p)return;const blob=new Blob([Uint8Array.from(atob(p.data),x=>x.charCodeAt(0))],{type:'application/pdf'}),url=URL.createObjectURL(blob);if(act==='pdf'){setDialog('<div class="av-order-actions">'+button('backDetail','← Zpět k zakázce')+button('downloadPdf','Stáhnout PDF','data-eid="'+esc(b.dataset.eid)+'"')+'</div><iframe class="av-pdf-preview" title="Náhled PDF" src="'+esc(url)+'"></iframe><p>Pokud se PDF nezobrazí správně, použij Stáhnout PDF.</p>',p.name);previewUrl=url;return;}const a=document.createElement('a');a.href=url;a.target='_blank';a.rel='noopener';if(act==='downloadPdf')a.download=p.name;a.click();setTimeout(()=>URL.revokeObjectURL(url),120000);return;}
  }catch(err){if(dialog.open)error(err);else alert(err.message);}
 }
 for(const el of [global,card,branch,dialog])el.addEventListener('click',onClick);
 global.addEventListener('input',e=>{if(e.target.matches('[data-order-query]')){query=e.target.value;global.querySelector('[data-order-table]').innerHTML=table(flatten(),activeFilter,query,sortKey,descending)}});
 for(const el of [global,card,branch])el.addEventListener('change',e=>{if(!e.target.matches('[data-order-filter]'))return;if(el===global)activeFilter=e.target.value;else if(el===card)cardFilter=e.target.value;else branchFilter=e.target.value;refresh()});
 dialog.addEventListener('input',()=>{dirty=true});dialog.addEventListener('change',()=>{dirty=true});dialog.addEventListener('submit',submit);
 dialog.addEventListener('cancel',e=>{e.preventDefault();close()});
 function reconcile(){const list=restoreMissing(get(),tasks());if(list)api.saveTasks(list);}
 return {open(){activeFilter='all';query='';api.show();refresh();},resume(){api.show();refresh();},refresh,reconcile,close};
}
const api={api:1,version:VERSION,mount,model:{status,pending,makeOrder,addEvent,taskChanges,restoreMissing,rows,validDate,pdfFile}};
if(typeof module!=='undefined'&&module.exports)module.exports=api;
else root.avOrdersModule=api;
})(typeof window==='undefined'?globalThis:window);

(()=>{let instance,on=false;const $=id=>document.getElementById(id),bridge=window.avOrderBridge295;const tile=$('avOrderTile'),tab=$('avOrderTab'),bt=$('avOrderBranchTab');function refresh(){tile.hidden=tab.hidden=bt.hidden=!on;if(on)instance?.refresh()}window.avOrderHost={refresh};tile.onclick=()=>{if(on)instance.open()};$('avOrderHome').onclick=()=>$('brandHome').click();for(const id of ['detailBack','branchBack'])$(id).addEventListener('click',e=>{const r=window.avOrderReturn297;if(!on||!r||r.back!==id||r.cid!==bridge.current())return;e.preventDefault();e.stopImmediatePropagation();window.avOrderReturn297=null;instance.resume()},true);for(const n of ['avanti-local-change','avanti-calendar-tasks-change','avanti-cloud-applied'])window.addEventListener(n,refresh);window.addEventListener('avanti-cloud-applied',()=>{if(on)instance.reconcile()});const btn=document.createElement('button');btn.textContent='Importovat objednávky (JSON)';btn.type='button';btn.className='secondary';btn.hidden=true;const input=document.createElement('input');input.type='file';input.accept='.json';input.hidden=true;btn.onclick=()=>input.click();input.onchange=async()=>{try{if(on&&input.files[0])await window.avOrderImport286(input.files[0])}catch(e){alert(e.message)}finally{input.value=''}};$('avOrderHome').parentNode.append(btn,input);window.AvantiModules.register('objednavky','1.0.3',{activate(){window.avOrderActivating=true;try{instance??=window.avOrdersModule.mount(bridge);on=true;btn.hidden=false;refresh();instance.reconcile()}finally{window.avOrderActivating=false}},deactivate(){on=false;btn.hidden=true;if(!$('avOrdersView').hidden)bridge.home();if(!$('pane-avOrders').hidden)bridge.cardContact();if(!$('branchPaneAvOrders').hidden)bridge.branchContact();refresh()}})})();

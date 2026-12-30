import {prepare,receive} from './journal.mjs';
const size=x=>new TextEncoder().encode(JSON.stringify(x)).length;
export function splitChange(change,limit=450000){
 const parts=[];let batch=[];
 for(const op of change.changes){if(size([op])>limit)throw Error('Oversized record');if(size([...batch,op])>limit){parts.push(batch);batch=[]}batch.push(op)}
 if(batch.length)parts.push(batch);
 if(change.metadata!==null&&size(change.metadata)>limit)throw Error('Oversized metadata');
 if(parts.length>450)throw Error('Too many parts; no write');
 return parts;
}
export function journalStore({db,doc,runTransaction,getDocFromServer,uid}){
 if(!uid||uid.includes('/'))throw Error('Invalid user');
 const ref=id=>doc(db,'users',uid,'deltaV3',id),head=ref('head'),entry=n=>ref('revision-'+n),part=(n,i)=>ref('revision-'+n+'-part-'+i);
 return {
 async commit(remote,merged,revision){
 const change=prepare(remote,merged,revision);if(!change)return null;
 if(size(change)>4000000)throw Error("Transaction payload too large; no write");
 const large=size(change)>450000,parts=large?splitChange(change):[];
 await runTransaction(db,async tx=>{
 const snap=await tx.get(head);if(!snap.exists()||snap.data().revision!==revision)throw Error('Revision conflict; reload required');
 if((await tx.get(entry(change.revision))).exists())throw Error('Revision already exists');
 for(let i=0;i<parts.length;i++)if((await tx.get(part(change.revision,i))).exists())throw Error('Revision part already exists');
 if(large){for(let i=0;i<parts.length;i++)tx.set(part(change.revision,i),{payload:JSON.stringify(parts[i])});tx.set(entry(change.revision),{payload:JSON.stringify({...change,changes:[],partCount:parts.length})});}
 else tx.set(entry(change.revision),{payload:JSON.stringify(change)});
 tx.set(head,{...snap.data(),revision:change.revision});
 });return change;
 },async pull(state,revision){
 const snap=await getDocFromServer(head);if(!snap.exists())throw Error('Missing pilot head');const target=snap.data().revision;if(!Number.isSafeInteger(target)||target<revision)throw Error('Invalid cloud revision');let result={state,revision};
 for(let n=revision+1;n<=target;n++){const s=await getDocFromServer(entry(n));if(!s.exists())throw Error('Missing revision '+n);const c=JSON.parse(s.data().payload);if(c.revision!==n)throw Error('Invalid revision payload');if(c.partCount!==undefined){if(!Number.isInteger(c.partCount)||c.partCount<0||c.partCount>450)throw Error('Invalid part count');for(let i=0;i<c.partCount;i++){const p=await getDocFromServer(part(n,i));if(!p.exists())throw Error('Missing revision part');const ops=JSON.parse(p.data().payload);if(!Array.isArray(ops))throw Error('Invalid part');c.changes.push(...ops)}}result=receive(result.state,result.revision,c)}return result;
 }};
}

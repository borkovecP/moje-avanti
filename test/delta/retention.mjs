import {readSnapshot} from './bootstrap.mjs';
// Only prune revisions covered by the older of two verified snapshots.
export async function prune({db,ref,runTransaction}){
 return runTransaction(db,async tx=>{
  const h=await tx.get(ref('head')); if(!h.exists())return 0;
  const head=h.data(), prev=head.previousSnapshot;
  if(!prev||typeof tx.delete!=='function')return 0;
  const current={snapshotId:head.snapshotId,manifest:head.manifest};
  if(prev.snapshotId===current.snapshotId||prev.manifest.revision>=current.manifest.revision)return 0;
  const read=async id=>{const s=await tx.get(ref(id));if(!s.exists())throw Error('Missing retained block');return s.data().payload};
  for(const s of [prev,current])await readSnapshot({manifest:s.manifest,meta:await read(s.snapshotId+'-meta'),blocks:await Promise.all(s.manifest.hashes.map((_,i)=>read(s.snapshotId+'-'+i)))});
  const start=head.prunedThrough??0, end=Math.min(prev.manifest.revision,start+10); 
  const ids=[];
  for(let n=start+1;n<=end;n++){
   const id='revision-'+n,s=await tx.get(ref(id));if(!s.exists())continue;
   const c=JSON.parse(s.data().payload);if(c.revision!==n)throw Error('Invalid old revision');
   const count=c.partCount??0;if(!Number.isInteger(count)||count<0||count>450)throw Error('Invalid parts');
   if(ids.length+count+1>450)break;
   for(let i=0;i<count;i++)ids.push(id+'-part-'+i);ids.push(id);
  }
  // Advance only through the fully inspected range (large entries can shorten it).
  let through=Math.max(start,end); if(ids.length){const last=ids[ids.length-1];through=Number(last.slice(9));} else if(start!==end){through=end;}
  const retired=[...(head.retiredSnapshots??[])];
  const old=retired[0];
  if(old&&old.snapshotId!==prev.snapshotId&&old.snapshotId!==current.snapshotId&&old.manifest.revision<prev.manifest.revision&&ids.length+old.manifest.hashes.length+1<=450){
   ids.push(old.snapshotId+'-meta',...old.manifest.hashes.map((_,i)=>old.snapshotId+'-'+i));retired.shift();
  }
  if(!ids.length&&through===start)return 0;
  for(const id of ids)tx.delete(ref(id));
  tx.set(ref('head'),{...head,prunedThrough:through,retiredSnapshots:retired,lastPrune:{at:new Date().toISOString(),deleted:ids.length}});return ids.length;
 });
}

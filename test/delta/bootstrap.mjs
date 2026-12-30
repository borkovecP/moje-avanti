import {apply,plan} from './delta.mjs';
const bytes=s=>new TextEncoder().encode(s);
async function hash(s){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes(s))),x=>x.toString(16).padStart(2,'0')).join('')}
export async function makeSnapshot(state,limit=450000){
 const meta=JSON.stringify(Object.fromEntries(Object.entries(state).filter(([k])=>!['customers','visits'].includes(k))));
 if(bytes(meta).length>limit)throw Error('Oversized metadata');
 const blocks=[];let batch=[];
 for(const op of plan({customers:[],visits:[]},state)){if(bytes(JSON.stringify([op])).length>limit)throw Error('Oversized record');if(bytes(JSON.stringify([...batch,op])).length>limit){blocks.push(JSON.stringify(batch));batch=[]}batch.push(op)}
 if(batch.length)blocks.push(JSON.stringify(batch));
 return {blocks,meta,manifest:{schema:1,revision:0,counts:[state.customers.length,state.visits.length],hashes:await Promise.all(blocks.map(hash)),metaHash:await hash(meta)}};
}
export async function readSnapshot({blocks,meta,manifest:m}){
 if(m.schema!==1||!Number.isSafeInteger(m.revision)||m.revision<0||blocks.length!==m.hashes.length||await hash(meta)!==m.metaHash)throw Error('Invalid snapshot');
 for(let i=0;i<blocks.length;i++)if(await hash(blocks[i])!==m.hashes[i])throw Error('Corrupt block');
 const state=apply({customers:[],visits:[]},blocks.flatMap(b=>JSON.parse(b)));
 if(state.customers.length!==m.counts[0]||state.visits.length!==m.counts[1])throw Error('Count mismatch');
 return {...JSON.parse(meta),...state};
}
// Pilot only. Publish head atomically after all immutable blocks are verified.
export function bootstrapStore({db,doc,runTransaction,getDocFromServer,uid}){
 if(!uid||uid.includes('/'))throw Error('Invalid user');
 const ref=id=>doc(db,'users',uid,'deltaV3',id),head=ref('head');
 async function load(id,m){const get=async suffix=>{const s=await getDocFromServer(ref(id+'-'+suffix));if(!s.exists())throw Error('Missing snapshot block');return s.data().payload};return readSnapshot({manifest:m,meta:await get('meta'),blocks:await Promise.all(m.hashes.map((_,i)=>get(i)))})}
 return {async initialize(state){const s=await makeSnapshot(state),id='snapshot-'+crypto.randomUUID();
 if((await getDocFromServer(head)).exists())throw Error('Pilot already initialized');
 for(const [suffix,payload] of [['meta',s.meta],...s.blocks.map((b,i)=>[i,b])])await runTransaction(db,async tx=>{const r=ref(id+'-'+suffix);if((await tx.get(r)).exists())throw Error('Snapshot collision');tx.set(r,{payload})});
 await load(id,s.manifest);
 await runTransaction(db,async tx=>{if((await tx.get(head)).exists())throw Error('Pilot already initialized');tx.set(head,{revision:0,snapshotId:id,manifest:s.manifest})});
 },async initial(){const h=await getDocFromServer(head);if(!h.exists())throw Error('Missing pilot head');const {snapshotId,manifest}=h.data();return {state:await load(snapshotId,manifest),revision:0}}};
}

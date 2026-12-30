import {createHash} from 'node:crypto';
import {plan,apply} from './delta.mjs';
const hash=s=>createHash('sha256').update(s).digest('hex');
// Offline migration plan; no cloud writes. Preserve original record ordering.
export function snapshot(state,limit=500000){
 const metadata=Object.fromEntries(Object.entries(state).filter(([k])=>!['customers','visits'].includes(k)));
 const ops=plan({customers:[],visits:[]},state);const blocks=[];let batch=[];
 const size=x=>Buffer.byteLength(JSON.stringify(x));
 for(const op of ops){if(size([op])>limit)throw Error('Oversized record');if(size([...batch,op])>limit){blocks.push(JSON.stringify(batch));batch=[]}batch.push(op)}
 if(batch.length)blocks.push(JSON.stringify(batch));
 const meta=JSON.stringify(metadata);if(Buffer.byteLength(meta)>limit)throw Error('Oversized metadata');
 return {manifest:{schema:1,revision:0,counts:[state.customers.length,state.visits.length],hashes:blocks.map(hash),metaHash:hash(meta)},blocks,meta};
}
export function restore({manifest:m,blocks,meta}){
 if(m.schema!==1||m.revision!==0||blocks.length!==m.hashes.length||hash(meta)!==m.metaHash)throw Error('Invalid snapshot');
 const ops=blocks.flatMap((b,i)=>{if(hash(b)!==m.hashes[i])throw Error('Corrupt block');return JSON.parse(b)});
 const state=apply({customers:[],visits:[]},ops);if(state.customers.length!==m.counts[0]||state.visits.length!==m.counts[1])throw Error('Count mismatch');
 return {...JSON.parse(meta),...state};
}

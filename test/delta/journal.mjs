import {plan,apply} from './delta.mjs';
// Pure model of atomic cloud commit. Adapter must enforce compare-and-swap in Firestore.
export function prepare(remote,merged,revision){
 if(!Number.isSafeInteger(revision)||revision<0)throw Error('Invalid revision');
 const changes=plan(remote,merged);
 const meta=Object.fromEntries(Object.entries(merged).filter(([k])=>!['customers','visits'].includes(k)));
 const oldMeta=Object.fromEntries(Object.entries(remote).filter(([k])=>!['customers','visits'].includes(k)));
 const metadata=JSON.stringify(meta)===JSON.stringify(oldMeta)?null:structuredClone(meta);
 if(!changes.length&&!metadata)return null;
 return {previous:revision,revision:revision+1,changes,metadata};
}
export function receive(state,revision,commit){
 if(commit.revision<=revision)return {state,revision};
 if(commit.previous!==revision||commit.revision!==revision+1)throw Error('Missing revision: reload required');
 const next=apply(state,commit.changes);
 return {state:commit.metadata?{...commit.metadata,customers:next.customers,visits:next.visits}:next,revision:commit.revision};
}

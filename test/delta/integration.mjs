import {merge,clean,valid,eq} from './avanti-merge.mjs';
import {prepare,receive} from './journal.mjs';
export function reconcile(base,local,remote,revision,proof={}){
 base=clean(base);local=clean(local);remote=clean(remote);
 for(const x of [base,local,remote])valid(x);
 const merged=merge(base,local,remote,proof);
 const commit=prepare(remote,merged,revision);
 if(commit&&!eq(receive(remote,revision,commit).state,merged))throw Error('Roundtrip mismatch');
 return {merged,commit};
}

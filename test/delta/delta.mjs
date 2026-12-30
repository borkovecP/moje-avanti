// Offline prototype: no Firebase imports or network operations.
const canonical=x=>Array.isArray(x)?x.map(canonical):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])])):x;
const eq=(a,b)=>JSON.stringify(canonical(a))===JSON.stringify(canonical(b));
function index(s,k){const m=new Map();for(const r of s[k]){if(typeof r.id!=='string'||!r.id||m.has(r.id))throw Error('Invalid ID '+k);m.set(r.id,r)}return m}
export function plan(before,after){const ops=[];for(const k of ['customers','visits']){const a=index(before,k),b=index(after,k);for(const id of new Set([...a.keys(),...b.keys()])){if(eq(a.get(id),b.get(id)))continue;ops.push(b.has(id)?{kind:k,id,op:'put',value:b.get(id)}:{kind:k,id,op:'delete'})}}return ops}
export function apply(before,ops){const out=structuredClone(before);for(const k of ['customers','visits']){const m=index(out,k);for(const o of ops.filter(o=>o.kind===k)){if(o.op==='delete')m.delete(o.id);else if(o.op==='put'&&o.value.id===o.id)m.set(o.id,structuredClone(o.value));else throw Error('Invalid operation')}out[k]=[...m.values()]}return out}

// Internal serial mounted-control resource lifetime. No rendered sample cache.
export const controlExecution=Symbol("mounted control execution");
// Only package-generated immutable glyph coverage may run out of serial order.
const pureCoverage=new WeakSet();
export const markControlCoverage=fn=>(pureCoverage.add(fn),fn);
export const isControlCoverage=fn=>pureCoverage.has(fn);
// Combine independent row batches issued in the same microtask turn.
// Keep argument identity, row order and each caller's exact result slice.
function coalesceRows(evaluator,method){
 let pending=[],scheduled=false;
 const flush=()=>{
  scheduled=false;const jobs=pending;pending=[];
  const groups=[];
  for(const job of jobs){
   let g=groups.find(g=>g.count+job.rows.length<=16384&&g.args.length===job.args.length&&g.args.every((v,i)=>v===job.args[i]));
   if(!g){g={args:job.args,count:0,jobs:[]};groups.push(g);}
   g.jobs.push(job);g.count+=job.rows.length;
  }
  for(const g of groups){
   const rows=g.jobs.length===1?g.jobs[0].rows:g.jobs.flatMap(j=>j.rows);
   Promise.resolve().then(()=>evaluator[method](rows,...g.args)).then(result=>{
    try{
     if(!Array.isArray(result)||result.length!==g.count)throw Error("Control batch result cardinality mismatch");
     let offset=0;
     for(const job of g.jobs){job.resolve(result.slice(offset,offset+job.rows.length));offset+=job.rows.length;}
    }catch(error){for(const job of g.jobs)job.reject(error);}
   },error=>{for(const job of g.jobs)job.reject(error);});
  }
 };
 return (rows,...args)=>new Promise((resolve,reject)=>{
  pending.push({rows,args,resolve,reject});
  if(!scheduled){scheduled=true;queueMicrotask(flush);}
 });
}
function wrapEvaluator(kind,value){
 if(!["air","appearance"].includes(kind)||typeof value.evaluate!=="function")return value;
 const methods=kind==="air"?["evaluate","evaluateForeground"]:["evaluate"],result={...value};
 for(const method of methods)if(typeof value[method]==="function")result[method]=coalesceRows(value,method);
 return Object.freeze(result);
}
// One source upload per immutable source within a mounted UI context.
 // Lease ownership is per view. Failed records are retired without destroying
 // a resource still in use by a different view.
export function createControlSourcePool(){
 const sources=new Map();
 return Object.freeze({
  acquire(key,create){
   let record=sources.get(key);
   if(!record){
    record={refs:0,valid:true,promise:Promise.resolve().then(create).then(v=>wrapEvaluator("air",v))};
    sources.set(key,record);
   }
   record.refs++;
   let released=false;
   const retire=()=>{record.valid=false;if(sources.get(key)===record)sources.delete(key);};
   return Object.freeze({promise:record.promise,get valid(){return record.valid;},invalidate:retire,
    release(){
     if(released)return;released=true;
     if(--record.refs===0){retire();void record.promise.then(v=>v.dispose(),()=>{});}
    }
   });
  }
 });
}
export function createControlExecution(pool=null){
 const slots=new Map();let busy=false,closed=false,generation=0;
 const release=(slot,failed=false)=>{
  if(slot.lease){if(failed)slot.lease.invalidate();slot.lease.release();}
  else if(slot.pending)void slot.pending.then(v=>v.dispose(),()=>{});else slot.value?.dispose();
 };
 const clear=(failed=false)=>{for(const slot of slots.values())release(slot,failed);slots.clear();};
 return Object.freeze({
  async frame(render){
   if(closed||busy)throw Error("Control execution unavailable");
   busy=true;generation++;
   try{return await render();}
   catch(error){clear(true);throw error;}
   finally{busy=false;if(closed)clear();}
  },
  async get(kind,key,create){
   if(!busy)throw Error("Control execution requires an active frame");
   const old=slots.get(kind);
   if(old&&old.key===key&&(!old.lease||old.lease.valid||old.generation===generation)){old.generation=generation;return old.pending??old.value;}
   if(old){if(old.pending)throw Error("Concurrent source change");slots.delete(kind);release(old);}
   const lease=pool&&kind==="air"?pool.acquire(key,create):null;
   const slot={key,pending:null,value:null,lease,generation};slots.set(kind,slot);
   slot.pending=lease?lease.promise:Promise.resolve().then(create).then(value=>wrapEvaluator(kind,value));
   try{slot.value=await slot.pending;slot.pending=null;return slot.value;}catch(e){if(slots.get(kind)===slot){slots.delete(kind);release(slot,true);}throw e;}
  },
  dispose(){closed=true;if(!busy)clear();}
 });
}

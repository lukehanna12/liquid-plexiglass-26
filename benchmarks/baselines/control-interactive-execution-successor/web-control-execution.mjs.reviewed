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
export function createControlExecution(){
 const slots=new Map();let busy=false,closed=false;
 const clear=()=>{for(const slot of slots.values()){if(slot.pending)void slot.pending.then(v=>v.dispose(),()=>{});else slot.value?.dispose();}slots.clear();};
 return Object.freeze({
  async frame(render){
   if(closed||busy)throw Error("Control execution unavailable");
   busy=true;
   try{return await render();}
   catch(error){clear();throw error;}
   finally{busy=false;if(closed)clear();}
  },
  async get(kind,key,create){
   if(!busy)throw Error("Control execution requires an active frame");
   const old=slots.get(kind);
   if(old&&old.key===key)return old.pending??old.value;
   if(old){if(old.pending)throw Error("Concurrent source change");slots.delete(kind);old.value.dispose();}
   const slot={key,pending:null,value:null};slots.set(kind,slot);
   slot.pending=Promise.resolve().then(create).then(value=>wrapEvaluator(kind,value));
   try{slot.value=await slot.pending;slot.pending=null;return slot.value;}catch(e){if(slots.get(kind)===slot)slots.delete(kind);throw e;}
  },
  dispose(){closed=true;if(!busy)clear();}
 });
}

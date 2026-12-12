import {mode4Field} from "./native-field.mjs";
// Internal serial mounted-control resource lifetime. No rendered sample cache.
export const controlExecution=Symbol("mounted control execution");
export const controlAirRows=Symbol("mounted AIR packed point rows");
export const controlAirForegroundRows=Symbol("mounted AIR packed foreground rows");
export const controlAirPaintRows=Symbol("mounted AIR and appearance rows");
export const controlAirPaintPlan=Symbol("mounted optical appearance plan");
export const controlAirDiscardScale=Symbol("normalized AIR exact zero admission");
export const controlAirSidecar=Symbol("independent optical sidecar");
export const controlAppearanceRows=Symbol("mounted appearance packed rows");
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
// Typed point transport avoids constructing a JS object and diagnostic
// result for every final sample. Preserve per-caller contiguous slices.
function coalescePacked(evaluator,method,inputStride,outputStride,maxRows=16384){
 let jobs=[],scheduled=false;
 return (rows,...args)=>new Promise((resolve,reject)=>{
  jobs.push({rows,args,resolve,reject});
  if(scheduled)return;scheduled=true;
  queueMicrotask(()=>{
   scheduled=false;const pending=jobs; jobs=[];const groups=[];
   for(const job of pending){
    let g=groups.find(g=>g.args.length===job.args.length&&g.args.every((v,i)=>v===job.args[i])&&g.length+job.rows.length<=maxRows*inputStride);
    if(!g){g={args:job.args,length:0,jobs:[]};groups.push(g);}
    g.jobs.push(job);g.length+=job.rows.length;
   }
   for(const g of groups){
    const packed=g.jobs.length===1?g.jobs[0].rows:new Float32Array(g.length);let offset=0;
    if(g.jobs.length>1)for(const job of g.jobs){packed.set(job.rows,offset);offset+=job.rows.length;}
    Promise.resolve().then(()=>evaluator[method](packed,...g.args)).then(result=>{
     try{
      if(!(result instanceof Float32Array)||result.length!==g.length/inputStride*outputStride)throw Error("AIR packed result cardinality");
      let i=0;for(const job of g.jobs){job.resolve(g.jobs.length===1?result:result.slice(i,i+job.rows.length/inputStride*outputStride));i+=job.rows.length/inputStride*outputStride;}
     }catch(error){for(const job of g.jobs)job.reject(error);}
    },error=>{for(const job of g.jobs)job.reject(error);});
   }
  });
 });
}
function wrapEvaluator(kind,value){
 if(!["air","appearance"].includes(kind)||typeof value.evaluate!=="function")return value;
 const methods=kind==="air"?["evaluate","evaluateForeground"]:["evaluate"],result={...value};
 for(const method of methods)if(typeof value[method]==="function")result[method]=coalesceRows(value,method);
 if(kind==="air"&&typeof value[controlAirRows]==="function")result[controlAirRows]=coalescePacked(value,controlAirRows,8,4,65536);
 if(kind==="air"&&typeof value[controlAirForegroundRows]==="function")result[controlAirForegroundRows]=coalescePacked(value,controlAirForegroundRows,8,4,16384);
 if(kind==="air"&&typeof value[controlAirPaintRows]==="function")result[controlAirPaintRows]=coalescePacked(value,controlAirPaintRows,20,4,16384);
 if(kind==="appearance"&&typeof value[controlAppearanceRows]==="function")result[controlAppearanceRows]=coalescePacked(value,controlAppearanceRows,40,4);
 return Object.freeze(result);
}
// One source upload per immutable source within a mounted UI context.
 // Lease ownership is per view. Failed records are retired without destroying
 // a resource still in use by a different view.
export function createControlSourcePool(){
 const resources=new Map();
 return Object.freeze({
  acquire(key,create,kind="air"){
   let sources=resources.get(kind);if(!sources){sources=new Map();resources.set(kind,sources);}
   let record=sources.get(key);
   if(!record){
    record={refs:0,valid:true,promise:Promise.resolve().then(create).then(v=>wrapEvaluator(kind,v))};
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
   const lease=pool&&["air","solid","appearance"].includes(kind)?pool.acquire(key,create,kind):null;
   const slot={key,pending:null,value:null,lease,generation};slots.set(kind,slot);
   slot.pending=lease?lease.promise:Promise.resolve().then(create).then(value=>wrapEvaluator(kind,value));
   try{slot.value=await slot.pending;slot.pending=null;return slot.value;}catch(e){if(slots.get(kind)===slot){slots.delete(kind);release(slot,true);}throw e;}
  },
  dispose(){closed=true;if(!busy)clear();}
 });
}

const K=1.5286649465560913,C=0.9260540008544922,B=3.1560099124908447,D=-3.6412200927734375,E=1.268030047416687,F=0.2685309946537018,L=0.5286650061607361,M=0.6541655659675598,N=0.3458344340324402;
const mix=(a,b,t)=>a+(b-a)*t;
// Scalar projection of the exact default mode-4 field. Optical transport
// consumes distance and the shading normal, not the AD gradient. Keep the
// value lane of each original operation and the post-normal normalization.
const maxValue=(a,b)=>a>b?a:b>a?b:a;
const minValue=(a,b)=>-maxValue(-a,-b);
const clampValue=a=>minValue(maxValue(a,0),1);
// Distance and normal share the same exact axis operands. Shadow distance
// never needs the normal; generated controls can avoid that entire branch.
function scalarMode4Distance(hx,hy,nx,ny,k){
 const rad=nx===0?Math.abs(ny):ny===0?Math.abs(nx):Math.hypot(nx,ny);
 let rounded;
 if(nx===0||ny===0)rounded=(rad+1)-1;
 else{
  const big=maxValue(nx,ny),small=minValue(nx,ny),u=big>0?clampValue(small/big):0;
  const polynomial=(((B-u*C)*u+D)*u+E)*u+F;
  const denom=1-((u*u)*clampValue(rad))*polynomial;
  if(!(denom>0))throw new RangeError("Unexpected nonpositive rational denominator");
  rounded=(rad+1)-1/denom;
 }
 const normalized=Math.abs(nx)<1e100&&Math.abs(ny)<1e100?rounded-1:(rounded+(Math.hypot(maxValue(0,nx*K-L),maxValue(0,ny*K-L))*M+N-rounded)*0)-1;
 return minValue(maxValue(hx,hy),0)+normalized*k;
}
function scalarMode4Normal(x,y,width,height,hx,hy){
 const px=Math.max(0,hx),py=Math.max(0,hy);
 // On a single-axis normal the canonical normalization is exactly +/-1.
 // Its zero lane is negative only if BOTH original coordinates are
 // negative: the zero-blend radial term and identity matrix add signed
 // zeros in that order. Guard against exceptional radial underflow.
 if((px===0||py===0)&&Math.abs(x)<=1e6&&Math.abs(y)<=1e6&&width>=1e-6&&width<=1e6&&height>=1e-6&&height<=1e6&&(x>=0||x<=-1e-100)&&(y>=0||y<=-1e-100)){
  const zero=x<0&&y<0?-0:0;
  const horizontal=px>0||py===0&&hx>hy;
  return horizontal?[x>=0?1:-1,zero]:[zero,y>=0?1:-1];
 }
 const len=px===0?py:py===0?px:Math.hypot(px,py);
 const nx0=(len>0?px/len:hx>hy?1:0)*(x>=0?1:-1),ny0=(len>0?py/len:hx>hy?0:1)*(y>=0?1:-1);
 let mx=nx0,my=ny0;
 if(nx0===0||ny0===0||!Number.isFinite(y*width/height)){
  const length=Math.hypot(x,y*width/height),rx=length===0?0:x/length,ry=length===0?0:(y*width/height)/length;
  mx=mix(nx0,rx,0);my=mix(ny0,ry,0);
 }
 const l=Math.hypot(mx,my);
 return l===0?null:[(1*mx+0*my)/l,(0*mx+1*my)/l];
}
function mode4OpticalField(x,y,width,height,radius,distanceOnly=false){
 const hw=width/2,hh=height/2;
 if(!Number.isFinite(x)||!Number.isFinite(y)||!Number.isFinite(hw)||!Number.isFinite(hh)||!Number.isFinite(radius)||hw<=0||hh<=0||radius<=0){
  const f=mode4Field(x,y,width,height,radius);return distanceOnly?f.distance:f;
 }
 const k=radius*K,adj=mix(k,radius,0),qx=Math.abs(x)-hw,qy=Math.abs(y)-hh;
 const hx=qx+adj,hy=qy+adj,nx=maxValue(0,(qx+k)*(1/k)),ny=maxValue(0,(qy+k)*(1/k));
 const distance=scalarMode4Distance(hx,hy,nx,ny,k);
 if(distanceOnly&&Number.isFinite(distance))return distance;
 const opticalNormal=scalarMode4Normal(x,y,width,height,hx,hy);
 if(!opticalNormal||!Number.isFinite(distance)){const f=mode4Field(x,y,width,height,radius);return distanceOnly?f.distance:f;}
 return {distance,opticalNormal};
}
export function controlOpticalField(surface,x,y,fallback){
 const [left,top,w,h]=surface.rect,g=surface.geometry;
 if(!surface.path&&g.renderMode!==6&&g.nativeMode===4&&g.radius>0)return mode4OpticalField(x-left-w/2,y-top-h/2,w,h,g.radius);
 return fallback(surface,x,y);
}
export function controlOpticalDistance(surface,x,y,fallback){
 const [left,top,w,h]=surface.rect,g=surface.geometry;
 if(!surface.path&&g.renderMode!==6&&g.nativeMode===4&&g.radius>0)return mode4OpticalField(x-left-w/2,y-top-h/2,w,h,g.radius,true);
 return fallback(surface,x,y).distance;
}

// Conservative lower bound for the canonical default mode-4 distance.
// In Bernstein form the rational polynomial on [0,1] has coefficients
// < .6; consequently its denominator exceeds .4. With max(q)>0,
// inner=0 and rad >= (max(q)+k)/k, hence d >= max(q)-1.5*k.
// The extra .5*k and one logical unit are strict margins for binary64
// rounding in the admitted bounded domain. Other geometry stays canonical.
export function controlOpticalOutside(surface,x,y,threshold=0){
 const [left,top,w,h]=surface.rect,g=surface.geometry,r=g.radius;
 if(surface.path||g.renderMode===6||g.nativeMode!==4||!(r>=1e-6&&r<=1e6)||!(w>=1e-6&&w<=1e6&&h>=1e-6&&h<=1e6)||!(threshold>=0&&threshold<=1e6))return false;
 const px=x-left-w/2,py=y-top-h/2;
 if(!(Math.abs(px)<=1e6&&Math.abs(py)<=1e6))return false;
 const q=Math.max(Math.abs(px)-w/2,Math.abs(py)-h/2);
 return q>2*(r*K)+threshold+1;
}


// Restrict an immutable sample lattice to the exact conservative mode-4
// support. Admission uses its actual binary64 coordinates, not a rebased
// viewport or rounded inverse transform. Endpoints also prove all omitted
// coordinates are in the bounded domain. The caller retains original indices.
export function controlOpticalGrid(surface,view,threshold=0,shift=[0,0]){
 const [left,top,w,h]=surface.rect,g=surface.geometry,r=g.radius;
 if(surface.path||g.renderMode===6||g.nativeMode!==4||!(r>=1e-6&&r<=1e6)||!(w>=1e-6&&w<=1e6&&h>=1e-6&&h<=1e6)||!(threshold>=0&&threshold<=1e6))return null;
 const extent=[w,h],origin=[left,top],count=[view.width,view.height],margin=2*(r*K)+threshold+1;
 const ranges=[];
 for(let axis=0;axis<2;axis++){
  const coordinate=i=>view.origin[axis]+(i+.5)/view.rate+shift[axis]-origin[axis]-extent[axis]/2;
  if(!(Math.abs(coordinate(0))<=1e6&&Math.abs(coordinate(count[axis]-1))<=1e6))return null;
  let first=count[axis],last=0;
  for(let i=0;i<count[axis];i++){
   if(Math.abs(coordinate(i))-extent[axis]/2<=margin){first=Math.min(first,i);last=i+1;}
  }
  ranges.push([first,last]);
 }
 return ranges[0][0]>=ranges[0][1]||ranges[1][0]>=ranges[1][1]?[0,0,0,0]:[ranges[0][0],ranges[1][0],ranges[0][1],ranges[1][1]];
}


// Per-render axis operands, not a sampled-field cache. All coordinates
// remain the caller's original logical binary64 lattice.
export function prepareControlOpticalAxes(surface,xs,ys,fallback){
 const [left,top,w,h]=surface.rect,g=surface.geometry,r=g.radius;
 if(surface.path||g.renderMode===6||g.nativeMode!==4||!(r>=1e-6&&r<=1e6)||!(w>=1e-6&&w<=1e6&&h>=1e-6&&h<=1e6))return null;
 const k=r*K,adj=mix(k,r,0),inv=1/k;
 const axis=(coordinates,start,extent)=>{
  const out=new Float64Array(coordinates.length*3);
  for(let i=0;i<coordinates.length;i++){
   const x=coordinates[i]-start-extent/2;
   if(!Number.isFinite(x)||Math.abs(x)>1e6)return null;
   const q=Math.abs(x)-extent/2,j=i*3;
   out[j]=x;out[j+1]=q+adj;out[j+2]=maxValue(0,(q+k)*inv);
  }
  return out;
 };
 const ax=axis(xs,left,w),ay=axis(ys,top,h);if(!ax||!ay)return null;
 const distance=(i,j)=>scalarMode4Distance(ax[i*3+1],ay[j*3+1],ax[i*3+2],ay[j*3+2],k);
 return {
  distance,
  field(i,j){
   const d=distance(i,j),normal=scalarMode4Normal(ax[i*3],ay[j*3],w,h,ax[i*3+1],ay[j*3+1]);
   if(!normal||!Number.isFinite(d))return fallback(surface,xs[i],ys[j]);
   return {distance:d,opticalNormal:normal};
  }
 };
}

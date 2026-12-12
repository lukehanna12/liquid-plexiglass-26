import {mode4Field} from "./native-field.mjs";
// Internal serial mounted-control resource lifetime. Exact same-input stage reuse only.
export const controlExecution=Symbol("mounted control execution");
export const controlResourceCheck=Symbol("mounted evaluator health check");
export const controlAirMemo=Symbol("generated immutable optical stage");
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
// Exact, type-tagged operands: preserve signed zeros, undefined, and
// object field identity. Reject accessors, exotic objects, nonfinite
// operands and oversized keys instead of guessing their equivalence.
export function controlExactKey(value){
 let nodes=0;
 const visit=(v,depth)=>{
  if(++nodes>4096||depth>12)throw Error("Memo key budget");
  if(v===null)return ["null"];
  if(v===undefined)return ["undefined"];
  if(typeof v==="number"){if(!Number.isFinite(v))throw Error("Nonfinite key");return ["number",Object.is(v,-0)?"-0":String(v)];}
  if(typeof v==="string"||typeof v==="boolean")return [typeof v,v];
  if(typeof v!=="object")throw Error("Unsupported key");
  if(Array.isArray(v))return ["array",v.map(x=>visit(x,depth+1))];
  if(Object.getPrototypeOf(v)!==Object.prototype&&Object.getPrototypeOf(v)!==null)throw Error("Nonplain key");
  return ["object",Object.keys(v).sort().map(k=>{
   const d=Object.getOwnPropertyDescriptor(v,k);if(!d||!("value" in d))throw Error("Accessor key");
   return [k,visit(d.value,depth+1)];
  })];
 };
 try{return JSON.stringify(visit(value,0));}catch{return null;}
}
// Match contiguous lattice coordinates by their actual binary64 values.
// The view can grow or move, but reused samples are never interpolated,
// rebased or rescaled. A rounding difference breaks the matching run.
export function controlExactAxisOverlap(oldOrigin,oldCount,newOrigin,newCount,rate){
 let i=0,j=0,best=[0,0,0],run=0,startI=0,startJ=0;
 while(i<oldCount&&j<newCount){
  const a=oldOrigin+(i+.5)/rate,b=newOrigin+(j+.5)/rate;
  if(Object.is(a,b)){
   if(!run){startI=i;startJ=j;}run++;
   if(run>best[2])best=[startI,startJ,run];
   i++;j++;
  }else{
   run=0;if(a<b)i++;else if(b<a)j++;else{i++;j++;}
  }
 }
 return best;
}
export function createControlExecution(pool=null){
 const slots=new Map(),memo=[];let busy=false,closed=false,generation=0,memoBytes=0;
 const clearMemo=()=>{memo.length=0;memoBytes=0;};
 const release=(slot,failed=false)=>{
  if(slot.lease){if(failed)slot.lease.invalidate();slot.lease.release();}
  else if(slot.pending)void slot.pending.then(v=>v.dispose(),()=>{});else slot.value?.dispose();
 };
 const clear=(failed=false)=>{clearMemo();for(const slot of slots.values())release(slot,failed);slots.clear();};
 return Object.freeze({
  async frame(render){
   if(closed||busy)throw Error("Control execution unavailable");
   busy=true;generation++;
   try{return await render();}
   catch(error){clear(true);throw error;}
   finally{busy=false;if(closed)clear();}
  },
  lookupPlane(resource,kind,key,bytes){
   if(!busy)throw Error("Control execution requires an active frame");
   if(key===null||!resource||typeof resource[controlResourceCheck]!=="function")return null;
   resource[controlResourceCheck]();
   const i=memo.findIndex(x=>x.resource===resource&&x.kind===kind&&x.key===key&&x.bytes===bytes);
   if(i<0)return null;
   const entry=memo.splice(i,1)[0];memo.push(entry);return entry.plane.slice();
  },
  rememberPlane(resource,kind,key,plane){
   if(!busy)throw Error("Control execution requires an active frame");
   if(closed||key===null||!resource||typeof resource[controlResourceCheck]!=="function"||!(plane instanceof Float32Array)||plane.byteLength<=0||plane.byteLength>8*1024*1024)return;
   resource[controlResourceCheck]();
   memo.push({resource,kind,key,bytes:plane.byteLength,plane:plane.slice()});memoBytes+=plane.byteLength;
   while(memo.length>32||memoBytes>8*1024*1024)memoBytes-=memo.shift().bytes;
  },
  async memoPlane(resource,kind,key,bytes,create){
   if(!busy)throw Error("Control execution requires an active frame");
   // Never reuse across an evaluator retirement, a changed source or
   // a changed sample lattice. A healthy live resource is mandatory.
   if(key===null||!resource||typeof resource[controlResourceCheck]!=="function"||!Number.isSafeInteger(bytes)||bytes<=0||bytes>8*1024*1024)return create();
   resource[controlResourceCheck]();
   const i=memo.findIndex(x=>x.resource===resource&&x.kind===kind&&x.key===key&&x.bytes===bytes);
   if(i>=0){const entry=memo.splice(i,1)[0];memo.push(entry);return entry.plane.slice();}
   const plane=await create();resource[controlResourceCheck]();
   if(!(plane instanceof Float32Array)||plane.byteLength!==bytes)throw Error("Invalid exact stage result");
   // The renderer mutates its returned plane; only an independent copy
   // is retained. Store no animation approximation or rescaled raster.
   if(!closed){
    memo.push({resource,kind,key,bytes,plane:plane.slice()});memoBytes+=bytes;
    while(memo.length>32||memoBytes>8*1024*1024)memoBytes-=memo.shift().bytes;
   }
   return plane;
  },
  async memoOpticalPlane(resource,key,view,out,create){
   if(!busy)throw Error("Control execution requires an active frame");
   const bytes=out.byteLength;
   if(key===null||!resource||typeof resource[controlResourceCheck]!=="function"||bytes<=0||bytes>8*1024*1024)return create(null);
   resource[controlResourceCheck]();
   let best=null,area=0;
   for(const entry of memo){
    if(entry.resource!==resource||entry.kind!=="normalized-optics-grid"||entry.key!==key||!Object.is(entry.view.rate,view.rate))continue;
    const old=entry.view,x=controlExactAxisOverlap(old.origin[0],old.width,view.origin[0],view.width,view.rate),y=controlExactAxisOverlap(old.origin[1],old.height,view.origin[1],view.height,view.rate);
    const size=x[2]*y[2];if(size>area){best={entry,x,y};area=size;}
    if(size===view.width*view.height)break;
   }
   let overlap=null;
   if(best){
    const {entry,x,y}=best;
    for(let j=0;j<y[2];j++){
     const src=((y[0]+j)*entry.view.width+x[0])*4,dst=((y[1]+j)*view.width+x[1])*4;
     out.set(entry.plane.subarray(src,src+x[2]*4),dst);
    }
    overlap=[x[1],y[1],x[1]+x[2],y[1]+y[2]];
    const i=memo.indexOf(entry);memo.splice(i,1);memo.push(entry);
    if(area===view.width*view.height){resource[controlResourceCheck]();return out;}
   }
   const plane=await create(overlap);resource[controlResourceCheck]();
   if(plane!==out||plane.byteLength!==bytes)throw Error("Invalid exact optical stage");
   if(!closed){
    memo.push({resource,kind:"normalized-optics-grid",key,bytes,view:{width:view.width,height:view.height,origin:[...view.origin],rate:view.rate},plane:plane.slice()});memoBytes+=bytes;
    while(memo.length>32||memoBytes>8*1024*1024)memoBytes-=memo.shift().bytes;
   }
   return plane;
  },
  async get(kind,key,create){
   if(!busy)throw Error("Control execution requires an active frame");
   const old=slots.get(kind);
   if(old&&old.key===key&&(!old.lease||old.lease.valid||old.generation===generation)){old.generation=generation;return old.pending??old.value;}
   if(old){if(old.pending)throw Error("Concurrent source change");slots.delete(kind);clearMemo();release(old);}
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
function scalarMode4Normal(x,y,width,height,hx,hy,out=null,offset=0){
 const px=Math.max(0,hx),py=Math.max(0,hy);
 // On a single-axis normal the canonical normalization is exactly +/-1.
 // Its zero lane is negative only if BOTH original coordinates are
 // negative: the zero-blend radial term and identity matrix add signed
 // zeros in that order. Guard against exceptional radial underflow.
 if((px===0||py===0)&&Math.abs(x)<=1e6&&Math.abs(y)<=1e6&&width>=1e-6&&width<=1e6&&height>=1e-6&&height<=1e6&&(x>=0||x<=-1e-100)&&(y>=0||y<=-1e-100)){
  const zero=x<0&&y<0?-0:0;
  const horizontal=px>0||py===0&&hx>hy;
  const a=horizontal?(x>=0?1:-1):zero,b=horizontal?zero:(y>=0?1:-1);
  if(out){out[offset]=a;out[offset+1]=b;return true;}
  return [a,b];
 }
 const len=px===0?py:py===0?px:Math.hypot(px,py);
 const nx0=(len>0?px/len:hx>hy?1:0)*(x>=0?1:-1),ny0=(len>0?py/len:hx>hy?0:1)*(y>=0?1:-1);
 let mx=nx0,my=ny0;
 if(nx0===0||ny0===0||!Number.isFinite(y*width/height)){
  const length=Math.hypot(x,y*width/height),rx=length===0?0:x/length,ry=length===0?0:(y*width/height)/length;
  mx=mix(nx0,rx,0);my=mix(ny0,ry,0);
 }
 const l=Math.hypot(mx,my);
 if(l===0)return null;
 const a=(1*mx+0*my)/l,b=(0*mx+1*my)/l;
 if(out){out[offset]=a;out[offset+1]=b;return true;}
 return [a,b];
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

// Tighter conservative support bound for canonical default mode-4.
// On eighths of [0,1], Bernstein upper bounds of P are respectively
// .377,.405,.404,.381,.329,.268,.210,.162; lower bounds of
// 1/(sqrt(1+u*u)*(1+sqrt(1+u*u))) are
// .494,.477,.452,.422,.389,.355,.323,.292.
// Thus 1/(1-u*u*P)-1 <= sqrt(1+u*u)-1. For q=max(qx,qy)>0,
// big=(q+k)/k >=1, rad=big*sqrt(1+u*u), inner=0, and d>=q
// in real arithmetic. The one-unit margin dominates accumulated
// binary64 error in this bounded domain (coordinates and extent <=1e6,
// radius >=1e-6, denominator >.595). Unadmitted geometry stays canonical.
export function controlOpticalOutside(surface,x,y,threshold=0){
 const [left,top,w,h]=surface.rect,g=surface.geometry,r=g.radius;
 if(surface.path||g.renderMode===6||g.nativeMode!==4||!(r>=1e-6&&r<=1e6)||!(w>=1e-6&&w<=1e6&&h>=1e-6&&h<=1e6)||!(threshold>=0&&threshold<=1e6))return false;
 const px=x-left-w/2,py=y-top-h/2;
 if(!(Math.abs(px)<=1e6&&Math.abs(py)<=1e6))return false;
 const q=Math.max(Math.abs(px)-w/2,Math.abs(py)-h/2);
 return q>threshold+1;
}


// Restrict an immutable sample lattice to the exact conservative mode-4
// support. Admission uses its actual binary64 coordinates, not a rebased
// viewport or rounded inverse transform. Endpoints also prove all omitted
// coordinates are in the bounded domain. The caller retains original indices.
export function controlOpticalGrid(surface,view,threshold=0,shift=[0,0]){
 const [left,top,w,h]=surface.rect,g=surface.geometry,r=g.radius;
 if(surface.path||g.renderMode===6||g.nativeMode!==4||!(r>=1e-6&&r<=1e6)||!(w>=1e-6&&w<=1e6&&h>=1e-6&&h<=1e6)||!(threshold>=0&&threshold<=1e6))return null;
 const extent=[w,h],origin=[left,top],count=[view.width,view.height],margin=threshold+1;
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
 const writeNormal=(i,j,out,offset)=>{
  const ok=scalarMode4Normal(ax[i*3],ay[j*3],w,h,ax[i*3+1],ay[j*3+1],out,offset);
  if(!ok){const f=fallback(surface,xs[i],ys[j]),normal=f.opticalNormal??f.gradient??[0,0];out[offset]=normal[0];out[offset+1]=normal[1];}
 };
 return {
  distance,writeNormal,
  write(i,j,out,offset){
   const d=distance(i,j);
   if(!Number.isFinite(d)){
    const f=fallback(surface,xs[i],ys[j]),normal=f.opticalNormal??f.gradient??[0,0];out[offset]=normal[0];out[offset+1]=normal[1];return f.distance;
   }
   writeNormal(i,j,out,offset);return d;
  },
  field(i,j){
   const d=distance(i,j),normal=scalarMode4Normal(ax[i*3],ay[j*3],w,h,ax[i*3+1],ay[j*3+1]);
   if(!normal||!Number.isFinite(d))return fallback(surface,xs[i],ys[j]);
   return {distance:d,opticalNormal:normal};
  }
 };
}

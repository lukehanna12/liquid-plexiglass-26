import {controlResourceCheck} from "./control-execution.mjs";
import {appearanceQueryLanes} from "./native-appearance.mjs";
// Continuous rounded-rectangle control layers, final-sample GPU evaluation.
import {shellSolidSample} from "./shell-layout.mjs";
import {WebGPUUnavailableError} from "./gpu-evaluator.mjs";
import {startShaderLoad} from "./gpu-batch.mjs";
// Gaussian integral over a logical rounded capsule. A&S normal-CDF and
// fixed 24-node midpoint quadrature are authored numerical choices, not CA kernels.
function normalCdf(x){
 const a=Math.abs(x),t=1/(1+.2316419*a);
 const tail=.3989422804014327*Math.exp(-.5*a*a)*t*(.31938153+t*(-.356563782+t*(1.781477937+t*(-1.821255978+t*1.330274429))));
 return x>=0?1-tail:tail;
}
// Exact finite support of the existing CPU/WGSL shadow evaluator.
const shadowSupportSigma=8;
export function controlSolidBounds(layer){
 const [x,y,w,h]=layer.rect,d=layer.shadowSigma?shadowSupportSigma*layer.shadowSigma:0;
 return [x-d,y-d,w+2*d,h+2*d];
}
export function controlShadowMask(rect,sigma,x,y){
 const w=rect[2],h=rect[3],r=Math.min(w,h)/2,dx=x-rect[0]-w/2,dy=y-rect[1]-h/2,step=w/24;
 if(Math.abs(dx)>w/2+shadowSupportSigma*sigma||Math.abs(dy)>h/2+shadowSupportSigma*sigma)return 0;
 let a=0;
 for(let i=0;i<24;i++){const u=-w/2+(i+.5)*step,v=Math.max(0,Math.abs(u)-(w/2-r)),half=h/2-r+Math.sqrt(Math.max(0,r*r-v*v));
  a+=Math.exp(-.5*((dx-u)/sigma)**2)/sigma*.3989422804014327*step*(normalCdf((half-dy)/sigma)-normalCdf((-half-dy)/sigma));}
 return Math.max(0,Math.min(1,a));
}
export function controlSolidSample(l,x,y){
 if(!l.shadowSigma)return shellSolidSample(l,x,y);
 const a=controlShadowMask(l.rect,l.shadowSigma,x,y)*l.color[3]*l.opacity;
 return [l.color[0]*a,l.color[1]*a,l.color[2]*a,a];
}
// Exact binary64 rounded-rectangle coverage for admitted matrix layers.
// Only the invariant axis operands are shared; every final sample is
// evaluated on the original lattice. Shadow and custom shape routes retain
// the canonical sampler.
export function controlMatrixCoverage(l,view){
 const {width,height,origin,rate}=view,mask=new Uint32Array(width*height);
 if(l.shadowSigma||l.segment||l.ring){
  for(let i=0;i<mask.length;i++)mask[i]=Number(!!controlSolidSample(l,origin[0]+(i%width+.5)/rate,origin[1]+(Math.floor(i/width)+.5)/rate)[3]);
  return mask;
 }
 if(!l.color[3]||!l.opacity||l.color[3]*l.opacity===0)return mask;
 const [a,b,w,h]=l.rect,r=l.radius;
 const xs=Float64Array.from({length:width},(_,i)=>Math.abs(origin[0]+(i+.5)/rate-a-w/2)-w/2+r);
 const ys=Float64Array.from({length:height},(_,i)=>Math.abs(origin[1]+(i+.5)/rate-b-h/2)-h/2+r);
 for(let j=0;j<height;j++){
  const y=ys[j],py=Math.max(0,y);
  for(let i=0;i<width;i++){
   const x=xs[i],px=Math.max(0,x);
   const d=(px===0?py:py===0?px:Math.hypot(px,py))+Math.min(Math.max(x,y),0)-r;
   mask[j*width+i]=Number(d<=0);
  }
 }
 return mask;
}
export async function createControlSolidEvaluator({reuse=false}={}){
 const adapter=await globalThis.navigator?.gpu?.requestAdapter({powerPreference:"high-performance"});
 if(!adapter)throw new WebGPUUnavailableError("No WebGPU adapter");
 const shaderSource=startShaderLoad(async()=>{const response=await fetch(new URL("./control-solids.wgsl",import.meta.url));if(!response.ok)throw Error("Control shader unavailable");return response.text();});
 const device=await adapter.requestDevice(),errors=[];let disposed=false,lost=false,idle=[],readIdle=[],chainIdle=[];
 const listener=e=>errors.push(e.error?.message??"GPU error");device.addEventListener("uncapturederror",listener);device.lost.then(()=>lost=true);
 const check=()=>{if(disposed||lost||errors.length)throw Error(errors.join("; ")||"Control GPU unavailable");};
 const release=s=>{if(s)for(const b of s.buffers)b.destroy();};
 const dispose=()=>{if(!disposed){disposed=true;idle.forEach(release);idle=[];readIdle.forEach(x=>x.buffer.destroy());readIdle=[];chainIdle.forEach(x=>x.buffer.destroy());chainIdle=[];device.removeEventListener("uncapturederror",listener);device.destroy();}};
 try{
  const module=device.createShaderModule({code:await shaderSource()});const info=await module.getCompilationInfo();const err=info.messages.filter(m=>m.type==="error");if(err.length)throw Error(err.map(m=>m.message).join("; "));
  const pipeline=await device.createComputePipelineAsync({layout:"auto",compute:{module,entryPoint:"main"}});
  // All independently prepared passes in one microtask share a queue
  // submission, while retaining separate bindings and staging ownership.
  let pendingSubmits=[],submitScheduled=false;
  const submit=commands=>new Promise((resolve,reject)=>{
   pendingSubmits.push({commands,resolve,reject});
   if(submitScheduled)return;submitScheduled=true;
   queueMicrotask(()=>{
    submitScheduled=false;const jobs=pendingSubmits;pendingSubmits=[];
    try{check();device.queue.submit(jobs.flatMap(j=>j.commands));for(const j of jobs)j.resolve();}
    catch(error){for(const j of jobs)j.reject(error);}
   });
  });
  // One staging allocation and mapping for independently issued solid
  // planes. Copy ranges and original kernel invocations remain disjoint.
  let readJobs=[],readScheduled=false;
  const readTogether=(encoder,out,flags,size,decode)=>new Promise((resolve,reject)=>{
   readJobs.push({encoder,out,flags,size,decode,resolve,reject});
   if(readScheduled)return;readScheduled=true;
   queueMicrotask(()=>{
    readScheduled=false;const jobs=readJobs;readJobs=[];let groups=[],group=[],bytes=0;
    for(const job of jobs){
     const length=job.size+job.size/4;
     if(group.length&&bytes+length>device.limits.maxBufferSize){groups.push({group,bytes});group=[];bytes=0;}
     group.push({...job,offset:bytes});bytes+=length;
    }
    if(group.length)groups.push({group,bytes});
    for(const {group,bytes} of groups)void (async()=>{
     let buffer,ok=false,mapped=false;
     try{
      check();const i=readIdle.findIndex(x=>x.bytes===bytes);
      buffer=i<0?device.createBuffer({size:bytes,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ}):readIdle.splice(i,1)[0].buffer;
      const commands=group.map(j=>{
       j.encoder.copyBufferToBuffer(j.out,0,buffer,j.offset,j.size);
       j.encoder.copyBufferToBuffer(j.flags,0,buffer,j.offset+j.size,j.size/4);
       return j.encoder.finish();
      });
      device.queue.submit(commands);
      await buffer.mapAsync(GPUMapMode.READ);mapped=true;check();
      const data=buffer.getMappedRange();
      // Decode synchronously, before unmapping; every return is owned.
      const results=group.map(j=>j.decode(data,j.offset));
      buffer.unmap();mapped=false;check();ok=true;
      group.forEach((j,i)=>j.resolve(results[i]));
     }catch(e){for(const j of group)j.reject(e);}
     finally{
      if(buffer){if(mapped)buffer.unmap();
       if(ok&&!disposed&&bytes<=8*1024*1024){readIdle.push({buffer,bytes});while(readIdle.length>2||readIdle.reduce((n,x)=>n+x.bytes,0)>8*1024*1024)readIdle.shift().buffer.destroy();}
       else buffer.destroy();
      }
     }
    })();
   });
  });
  let chainPending=null;
  const chainPipelines=()=>chainPending??=(async()=>{
   const response=await fetch(new URL("./native-appearance.wgsl",import.meta.url));
   if(!response.ok)throw Error("Control appearance shader unavailable");
   const appearance=device.createShaderModule({code:await response.text()});
   const bridge=device.createShaderModule({code:`
struct Query{lanes:array<vec4<f32>,10>}
struct Output{rgba:vec4<f32>,flags:vec4<f32>}
@group(0) @binding(0) var<storage,read> src:array<vec4<f32>>;
@group(0) @binding(1) var<storage,read> mask:array<u32>;
@group(0) @binding(2) var<storage,read> queryTemplate:Query;
@group(0) @binding(3) var<storage,read_write> queries:array<Query>;
@group(0) @binding(4) var<storage,read> results:array<Output>;
@group(0) @binding(5) var<storage,read_write> dst:array<vec4<f32>>;
@group(0) @binding(6) var<storage,read_write> fault:atomic<u32>;
@group(0) @binding(7) var<storage,read> ambiguous:array<u32>;
fn finite(v:vec4<f32>)->bool{return all(abs(v)<=vec4<f32>(3.4028234663852886e38));}
@group(0) @binding(8) var<storage,read> snapshots:array<vec4<u32>>;
@group(0) @binding(9) var<storage,read> stageFaults:array<u32>;
@group(0) @binding(10) var<storage,read_write> selected:array<vec4<u32>>;
@group(0) @binding(11) var<storage,read_write> completedStages:array<u32>;
@compute @workgroup_size(64)
fn selectPrefix(@builtin(global_invocation_id) id:vec3<u32>){
 let i=id.x;let n=arrayLength(&selected);if(i>=n){return;}
 var completed=arrayLength(&stageFaults);
 for(var j=0u;j<completed;j++){if(stageFaults[j]!=0u){completed=j;break;}}
 if(i==0u){completedStages[0]=completed;}
 if(completed==0u){selected[i]=vec4<u32>(0u);}
 else{selected[i]=snapshots[(completed-1u)*n+i];}
}
@compute @workgroup_size(64) fn pack(@builtin(global_invocation_id) id:vec3<u32>){
 let i=id.x;if(i>=arrayLength(&src)){return;}
 var q=queryTemplate;var c=src[i];
 if(mask[i]==0u){c=vec4<f32>(0.0);}
 else if(!all(abs(c)<=vec4<f32>(65504.0))||c.a<0.0||c.a>1.0){atomicOr(&fault,1u);c=vec4<f32>(0.0);}
 q.lanes[1]=c;q.lanes[2]=c;queries[i]=q;
}
@compute @workgroup_size(64) fn scatter(@builtin(global_invocation_id) id:vec3<u32>){
 let i=id.x;if(i>=arrayLength(&src)){return;}
 let o=results[i];if(mask[i]!=0u){if(!finite(o.rgba)||o.flags.x<0.0){atomicOr(&fault,1u);}dst[i]=o.rgba;}
 else{dst[i]=src[i];}
}
@compute @workgroup_size(64) fn verify(@builtin(global_invocation_id) id:vec3<u32>){
 let i=id.x;if(i>=arrayLength(&src)){return;}
 if(ambiguous[i]!=0u||!finite(src[i])){atomicOr(&fault,1u);}
}
`});
   for(const m of [appearance,bridge]){
    const errors=(await m.getCompilationInfo()).messages.filter(x=>x.type==="error");
    if(errors.length)throw Error(errors.map(x=>x.message).join("; "));
   }
   const make=(module,entryPoint)=>device.createComputePipelineAsync({layout:"auto",compute:{module,entryPoint}});
   const [app,pack,scatter,verify,selectPrefix]=await Promise.all([make(appearance,"main"),make(bridge,"pack"),make(bridge,"scatter"),make(bridge,"verify"),make(bridge,"selectPrefix")]);
   return {app,pack,scatter,verify,selectPrefix};
  })();
  async function evaluateChain(layers,matrices,plane,view,{snapshotStage=0}={}){
   check();
   const {width,height,origin,rate}=view,n=width*height,size=plane.byteLength,groups=Math.ceil(n/64);
   if(!reuse||!layers.length||layers.length>32||!Number.isInteger(snapshotStage)||snapshotStage<0||snapshotStage>layers.length||n*160*2+size*(layers.length+4+Number(!!snapshotStage))>16*1024*1024)return null;
   const limit=Math.min(device.limits.maxBufferSize,device.limits.maxStorageBufferBindingSize);
   if(n*160>limit||size*layers.length>limit||groups>device.limits.maxComputeWorkgroupsPerDimension||Math.ceil(width/8)>device.limits.maxComputeWorkgroupsPerDimension||Math.ceil(height/8)>device.limits.maxComputeWorkgroupsPerDimension)return null;
   const {app,pack,scatter,verify,selectPrefix}=await chainPipelines();check();
   const owned=[];let reusable=false;
   const alloc=(size,usage,data)=>{
    if(data)usage|=GPUBufferUsage.COPY_DST;
    const i=chainIdle.findIndex(x=>x.size===size&&x.usage===usage);
    const entry=i<0?{size,usage,buffer:device.createBuffer({size,usage})}:chainIdle.splice(i,1)[0];
    owned.push(entry);
    if(data)device.queue.writeBuffer(entry.buffer,0,data);
    return entry.buffer;
   };
   const storage=GPUBufferUsage.STORAGE,copySrc=GPUBufferUsage.COPY_SRC;
   try{
    let src=alloc(size,storage|copySrc,plane),dst=alloc(size,storage|copySrc);
    const q=alloc(n*160,storage),r=alloc(n*32,storage),flags=alloc(n*4,storage);
    const snapshots=alloc(layers.length*size,storage|GPUBufferUsage.COPY_DST|copySrc);
    const faults=alloc(layers.length*4,storage|GPUBufferUsage.COPY_DST);
    const selected=alloc(size,storage|copySrc),completedBuffer=alloc(4,storage|copySrc);
    const read=alloc(size+4+(snapshotStage?size:0),GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ);
    const enc=device.createCommandEncoder();
    const dispatch=(pipe,entries,x,y=1)=>{
     const bind=device.createBindGroup({layout:pipe.getBindGroupLayout(0),entries:entries.map(([binding,buffer])=>({binding,resource:{buffer}}))});
     const pass=enc.beginComputePass();pass.setPipeline(pipe);pass.setBindGroup(0,bind);pass.dispatchWorkgroups(x,y);pass.end();
    };
    for(let j=0;j<layers.length;j++){
     const l=layers[j],m=matrices[j],fault=alloc(4,storage|copySrc,new Uint32Array(1));
     if(m){
      // Coverage remains exact host binary64, including the original
      // zero-alpha skip and rounded shape classification.
      const mask=controlMatrixCoverage(l,view);
      if(!mask.some(Boolean)){enc.copyBufferToBuffer(src,0,snapshots,j*size,size);enc.copyBufferToBuffer(fault,0,faults,j*4,4);continue;}
      const template=Float32Array.from(appearanceQueryLanes({kind:"vibrant",sourceAlpha:l.opacity,sampled:[0,0,0,0],destination:[0,0,0,0],matrix:m.matrix,clampLimit:m.clampLimit}));
      const mb=alloc(n*4,storage,mask),tb=alloc(160,storage,template);
      dispatch(pack,[[0,src],[1,mb],[2,tb],[3,q],[6,fault]],groups);
      dispatch(app,[[0,q],[1,r]],groups);
      dispatch(scatter,[[0,src],[1,mb],[4,r],[5,dst],[6,fault]],groups);
     }else{
      const data=Float32Array.from([l.rect[0]-origin[0],l.rect[1]-origin[1],l.rect[2],l.rect[3],...l.color,l.radius,l.opacity,l.shadowSigma??0,0]);
      if(!data.every(Number.isFinite))return null;
      const head=new ArrayBuffer(16),dv=new DataView(head);dv.setUint32(0,width,true);dv.setUint32(4,height,true);dv.setUint32(8,1,true);dv.setFloat32(12,1/rate,true);
      const lb=alloc(48,storage,data),hb=alloc(16,GPUBufferUsage.UNIFORM,head);
      dispatch(pipeline,[[0,src],[1,lb],[2,hb],[3,dst],[4,flags]],Math.ceil(width/8),Math.ceil(height/8));
      dispatch(verify,[[0,dst],[6,fault],[7,flags]],groups);
     }
     [src,dst]=[dst,src];
     enc.copyBufferToBuffer(src,0,snapshots,j*size,size);enc.copyBufferToBuffer(fault,0,faults,j*4,4);
    }
    dispatch(selectPrefix,[[8,snapshots],[9,faults],[10,selected],[11,completedBuffer]],groups);
    enc.copyBufferToBuffer(selected,0,read,0,size);enc.copyBufferToBuffer(completedBuffer,0,read,size,4);
    if(snapshotStage)enc.copyBufferToBuffer(snapshots,(snapshotStage-1)*size,read,size+4,size);
    await submit([enc.finish()]);
    await read.mapAsync(GPUMapMode.READ);
    try{check();const mapped=read.getMappedRange(),completed=new Uint32Array(mapped,size,1)[0];
     if(completed>layers.length)throw Error("Invalid GPU stage prefix");
     if(completed===0){reusable=true;return null;}
     const out=new Float32Array(mapped,0,size/4).slice();if(!out.every(Number.isFinite))return null;
     const prefix=snapshotStage&&completed>=snapshotStage?new Float32Array(mapped,size+4,size/4).slice():null;
     reusable=true;return {plane:out,completed,prefix};
    }finally{read.unmap();}
   }finally{
    for(const entry of owned){
     if(reusable&&!disposed&&entry.size<=24*1024*1024)chainIdle.push(entry);
     else entry.buffer.destroy();
    }
    let bytes=chainIdle.reduce((n,x)=>n+x.size,0);
    while(chainIdle.length>96||bytes>24*1024*1024){const x=chainIdle.shift();bytes-=x.size;x.buffer.destroy();}
   }
  }
  return Object.freeze({[controlResourceCheck]:check,evaluateChain,dispose,adapter:{vendor:adapter.info.vendor,architecture:adapter.info.architecture,isFallbackAdapter:adapter.info.isFallbackAdapter},
   async evaluate(layers,plane,view,{strictGrouped=false}={}){
    check();const {width,height,origin,rate}=view,size=plane.byteLength;
    if(!layers.length)return plane;
    const data=new Float32Array(layers.length*12);
    layers.forEach((l,i)=>data.set([l.rect[0]-origin[0],l.rect[1]-origin[1],l.rect[2],l.rect[3],...l.color,l.radius,l.opacity,l.shadowSigma??0,0],i*12));
    const limit=Math.min(device.limits.maxStorageBufferBindingSize,device.limits.maxBufferSize),combined=reuse&&size+size/4<=device.limits.maxBufferSize;
    if(!data.every(Number.isFinite)||size>limit||data.byteLength>limit||Math.ceil(width/8)>device.limits.maxComputeWorkgroupsPerDimension||Math.ceil(height/8)>device.limits.maxComputeWorkgroupsPerDimension)throw RangeError("Control GPU transport exhausted");
    const head=new ArrayBuffer(16),dv=new DataView(head);dv.setUint32(0,width,true);dv.setUint32(4,height,true);dv.setUint32(8,layers.length,true);dv.setFloat32(12,1/rate,true);
    const index=idle.findIndex(s=>s.size===size&&s.dataSize===data.byteLength&&s.combined===combined);
    let scratch=index<0?null:idle.splice(index,1)[0],ok=false;
    try{
     if(scratch){
      device.queue.writeBuffer(scratch.src,0,plane);device.queue.writeBuffer(scratch.ls,0,data);device.queue.writeBuffer(scratch.h,0,head);
     }else{
      const buffers=[];scratch={buffers,size,dataSize:data.byteLength,combined};
      const make=(bytes,usage)=>{const b=device.createBuffer({size:bytes.byteLength,usage:usage|(reuse?GPUBufferUsage.COPY_DST:0),mappedAtCreation:true});buffers.push(b);new Uint8Array(b.getMappedRange()).set(new Uint8Array(bytes.buffer??bytes,bytes.byteOffset??0,bytes.byteLength));b.unmap();return b;};
      const alloc=(size,usage)=>{const b=device.createBuffer({size,usage});buffers.push(b);return b;};
      const src=make(plane,GPUBufferUsage.STORAGE),ls=make(data,GPUBufferUsage.STORAGE),h=make(head,GPUBufferUsage.UNIFORM);
      const out=alloc(size,GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_SRC),read=combined?null:alloc(size,GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ);
      const flags=alloc(size/4,GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_SRC),flagRead=combined?null:alloc(size/4,GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ);
      const bind=device.createBindGroup({layout:pipeline.getBindGroupLayout(0),entries:[src,ls,h,out,flags].map((buffer,binding)=>({binding,resource:{buffer}}))});
      Object.assign(scratch,{src,ls,h,out,read,flags,flagRead,bind});
     }
     const {out,read,flags,flagRead,bind}=scratch;
     const enc=device.createCommandEncoder(),p=enc.beginComputePass();p.setPipeline(pipeline);p.setBindGroup(0,bind);p.dispatchWorkgroups(Math.ceil(width/8),Math.ceil(height/8));p.end();
     const decode=(mapped,offset,flagsMapped,flagsOffset)=>{
     const result=new Float32Array(mapped,offset,size/4).slice(),uncertain=new Uint32Array(flagsMapped,flagsOffset,size/16);
     // A grouped wrapper stack must fall back to individual stages if any
     // stage is ambiguous; its original per-layer repair cannot be fused.
     if(strictGrouped&&uncertain.some(v=>v!==0))return null;
     // Resolve only f32-near-boundary samples in logical f64, preserving exact
     // source-over order. No cached raster, no approximate coverage threshold.
     for(let i=0;i<uncertain.length;i++)if(uncertain[i]){
      const x=origin[0]+(i%width+.5)/rate,y=origin[1]+(Math.floor(i/width)+.5)/rate;
      let c=Array.from(plane.subarray(i*4,i*4+4));
      for(const l of layers){const p=controlSolidSample(l,x,y);c=c.map((d,k)=>p[k]+d*(1-p[3]));}
      result.set(c,i*4);
     }
     if(!result.every(Number.isFinite))throw Error("Nonfinite control frame");return result;
     };
     let result;
     if(combined)result=await readTogether(enc,out,flags,size,(mapped,offset)=>decode(mapped,offset,mapped,offset+size));
     else{
      enc.copyBufferToBuffer(out,0,read,0,size);enc.copyBufferToBuffer(flags,0,flagRead,0,size/4);device.queue.submit([enc.finish()]);
      await Promise.all([read.mapAsync(GPUMapMode.READ),flagRead.mapAsync(GPUMapMode.READ)]);
      try{result=decode(read.getMappedRange(),0,flagRead.getMappedRange(),0);}finally{read.unmap();flagRead.unmap();}
     }
     check();ok=true;return result;
    }finally{if(reuse&&ok&&!disposed&&size*3.5+data.byteLength+16<=16*1024*1024){idle.push(scratch);while(idle.length>4||idle.reduce((n,s)=>n+s.size*3.5+s.dataSize+16,0)>16*1024*1024)release(idle.shift());}else release(scratch);}
   }
  });
 }catch(e){dispose();throw e;}
}

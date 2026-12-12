import {controlAirRows,controlAirDiscardScale,controlAirPaintRows,controlAirForegroundRows,controlResourceCheck} from "./control-execution.mjs";
import {WebGPUUnavailableError} from "./gpu-evaluator.mjs";
import {createBatchExecutor,startShaderLoad,acquireGpuExecutionDevice} from "./gpu-batch.mjs";
import {AirMipSource,gpuTransport} from "./air-mip-source.mjs";
import {validateAirUniforms,validateAirBleed,windowBlurStep,validateFiniteRefraction,validateFiniteBackground} from "./air-optics.mjs";
import {decodeNativeBindingV1,unpackNativeBindingV1} from "./native-filter.mjs";
import {foregroundQueryLanes} from "./air-foreground.mjs";
const finite=(a,n)=>Array.isArray(a)&&a.length===n&&a.every(Number.isFinite);
export const AIR_QUERY_LANES=72;
export function airQueryLanes(p,u){
 validateAirUniforms(u);
 if(!p||!finite(p.uv,2)||!finite(p.normal,2)||![p.distance,p.shadowDistance,p.coverage,p.shadowShapeOpacity].every(Number.isFinite)||p.coverage<0||p.coverage>1||p.shadowShapeOpacity<0||p.shadowShapeOpacity>1)throw RangeError("Invalid AIR point");
 const a=[...p.uv,...p.normal,p.distance,p.shadowDistance,p.coverage,p.shadowShapeOpacity,...u.displacementMatrix,...u.faceRows,...u.shadowRows,...u.blurWeights,...u.blurDistances,u.innerAmount,u.innerHeight,u.outerAmount,u.outerHeight,u.blurWord,u.shadowAmount,u.shadowHeight,u.shadowDistanceOffset,u.shadowCoverageScale,u.shadowBlurWord,u.faceOpacity,u.shadowOpacity,u.shadowFaceOpacity,u.shadowBaseAlpha,u.outerOpacity,u.outerStart,u.outerEnd,Number(u.complex),u.holdingOpacity,u.holdingStart,u.holdingEnd,u.holdingWhite,u.clampLimit,u.edr,Number(u.preserveHue),0,0,0];
 if(a.length!==AIR_QUERY_LANES||!a.every(Number.isFinite))throw RangeError("Invalid AIR lanes");return a;
}
export function packAirQuery(p,u){
 const a=Float32Array.from(airQueryLanes(p,u));
 if(a.length!==AIR_QUERY_LANES||!a.every(Number.isFinite)||a[45]<=0||a[47]<=0||a[50]<=0||(a[61]===1&&a[58]>0&&a[59]===a[60])||a[40]>a[41]||a[41]>a[42]||a[42]>a[43])throw RangeError("AIR f32 transport domain");
 for(let i=0;i<3;i++)if(a[40+i]===a[41+i]&&a[37+i]!==0&&!(i===2&&windowBlurStep(u)))throw RangeError("AIR f32 blur interval exhausted");
 return a;
}
export async function createAirOpticsEvaluator(source,{reuse=false}={}){
 if(!(source instanceof AirMipSource))throw TypeError("Explicit AirMipSource required");
 let shaderSource;
 const acquisition=acquireGpuExecutionDevice("air",()=>new WebGPUUnavailableError(),()=>{shaderSource=startShaderLoad(async()=>{const response=await fetch(new URL("./air-optics.wgsl",import.meta.url));if(!response.ok)throw Error("AIR shader unavailable");return response.text();});},{storageBytes:reuse?source.texels*16:0});
 const lease=await acquisition,{adapter,device}=lease,owned=[],errors=[];let disposed=false,lost=false,batch=null;const pipelines=new Map(),retained=new Map();let batchEntry=null;const compactIdle=[];
 const onError=e=>errors.push(e.error?.message??"GPU error");device.addEventListener("uncapturederror",onError);
 device.lost.then(()=>{lost=true;});
 const check=()=>{lease.check();if(disposed||lost||errors.length)throw Error(errors.join("; ")||"AIR evaluator unavailable");};
 const dispose=()=>{if(!disposed){disposed=true;device.removeEventListener("uncapturederror",onError);owned.forEach(b=>b.destroy());for(const s of compactIdle)s.buffers.forEach(b=>b.destroy());compactIdle.length=0;batch?.dispose();for(const ex of retained.values())ex.dispose();retained.clear();pipelines.clear();lease.release();}};
 const limit=Math.min(device.limits.maxBufferSize,device.limits.maxStorageBufferBindingSize);
 function buffer(a,usage,track=true){
  if(a.byteLength>limit)throw RangeError("AIR GPU buffer budget");
  const b=device.createBuffer({size:a.byteLength,usage,mappedAtCreation:true});
  try{new Uint8Array(b.getMappedRange()).set(new Uint8Array(a.buffer,a.byteOffset,a.byteLength));b.unmap();}catch(e){b.destroy();throw e;}if(track)owned.push(b);return b;
 }
 try{
  const code=await shaderSource();
  // Fail closed if the canonical normalized early-return algebra changes.
  const shadowDiscardSource=code.includes("const EPS:f32=1678.0/16777216.0;")&&code.includes("let d=q.shape.x;let coverage=q.shape.z;")&&code.includes("let t=4.0*sat(.25*q.opacity.x*q.shape.y+.5)-2.0;let z=t*t;\n  let w=((((.0029544830322265625*z-.034454345703125)*z+.168212890625)*z-.560546875)*t+.5)*q.shape.w*q.opacity.w;\n  diag.w=w;\n  if(w<EPS&&coverage==0.0){return Result(vec4<f32>(0.0),diag,vec4<f32>(1.0,1.0,0.0,0.0));}");
  const module=lease.module(code);
  const info=await module.getCompilationInfo();const err=info.messages.filter(m=>m.type==="error");if(err.length)throw Error(err.map(m=>m.lineNum+":"+m.linePos+" "+m.message).join("\n"));
  const {texels,meta,words}=source[gpuTransport](),values=buffer(words??texels,GPUBufferUsage.STORAGE),levels=buffer(meta,GPUBufferUsage.STORAGE);
  async function pipelineFor(entryPoint){
    check();let pending=pipelines.get(entryPoint);
    if(!pending){pending=lease.pipeline(module,entryPoint);pipelines.set(entryPoint,pending);}
    const pipeline=await pending;check();return pipeline;
  }
  async function executor(entryPoint){
    const pipeline=await pipelineFor(entryPoint);
    if(reuse){
      let ex=retained.get(entryPoint);
      if(!ex){if(retained.size===2){const first=retained.keys().next().value;retained.get(first).dispose();retained.delete(first);}ex=createBatchExecutor(device,pipeline,(input,out)=>[input,values,levels,out],check,{retainSlots:2});retained.set(entryPoint,ex);}
      return ex;
     }
     if(batchEntry!==entryPoint){batch?.dispose();batch=createBatchExecutor(device,pipeline,(input,out)=>[input,values,levels,out],check);batchEntry=entryPoint;}
    return batch;
  }
  check();
  const dispatchPacked=(packed,count,executor,rgbaOnly=false)=>{
    check();
    if(packed.byteLength>limit)throw RangeError("AIR GPU buffer budget");
    return executor.run(packed,count*12*4,Math.ceil(count/64),mapped=>{
     const data=new Float32Array(mapped);
     if(!data.every(Number.isFinite))throw Error("Nonfinite AIR GPU result");
     if(rgbaOnly){
      const rgba=new Float32Array(count*4);
      for(let i=0;i<count;i++){const k=i*12;if(data[k+9]!==1)throw RangeError("AIR GPU operand outside validated domain");rgba.set(data.subarray(k,k+4),i*4);}
      return rgba;
     }
     const nullable=v=>v<0?null:v;
     return Array.from({length:count},(_,i)=>{const a=data.subarray(i*12,i*12+12);if(a[9]!==1)throw RangeError("AIR GPU operand outside validated domain");return {rgba:Array.from(a.subarray(0,4)),innerLOD:nullable(a[4]),outerLOD:nullable(a[5]),shadowLOD:nullable(a[6]),shadowWeight:a[7],discarded:a[8]===1};});
    });
  };
  // A separate integer-copy bridge expands the invariant operands into the
  // original 23-vec4 Query records. The optical module and entry point
  // remain unmodified; even signed-zero words reach the canonical kernel.
  const compactLayout=code.includes("struct Result {rgba:vec4<f32>,diagnostics:vec4<f32>,status:vec4<f32>}")&&code.includes("struct Query { point:vec4<f32>, shape:vec4<f32>, normalMatrix:vec4<f32>,\n face0:vec4<f32>,face1:vec4<f32>,face2:vec4<f32>,shadow0:vec4<f32>,shadow1:vec4<f32>,shadow2:vec4<f32>,\n weights:vec4<f32>,distances:vec4<f32>,lens:vec4<f32>,blurShadow:vec4<f32>,\n opacity:vec4<f32>,outer:vec4<f32>,holding:vec4<f32>,output:vec4<f32>,flags:vec4<f32>,bleed0:vec4<f32>,bleed1:vec4<f32>,bleed2:vec4<f32>,bleedParameters:vec4<f32>,bleedEdge:vec4<f32> }");
  let compactPipeline=null;
  const compactBytes=x=>x.count*(32+368+48+16*2)+376;
  const releaseCompact=x=>x?.buffers.forEach(b=>b.destroy());
  const bridge=()=>compactPipeline??=(async()=>{
   const bridgeModule=device.createShaderModule({code:`
@group(0) @binding(0) var<storage,read> input:array<vec4<u32>>;
@group(0) @binding(1) var<storage,read_write> output:array<vec4<u32>>;
@compute @workgroup_size(64)
fn expand(@builtin(global_invocation_id) id:vec3<u32>){
 let i=id.x;if(i>=arrayLength(&output)/23u){return;}
 let start=i*23u;output[start]=input[23u+i*2u];output[start+1u]=input[24u+i*2u];
 for(var k=2u;k<23u;k++){output[start+k]=input[k];}
}
@group(0) @binding(2) var<storage,read> resultWords:array<vec4<u32>>;
@group(0) @binding(3) var<storage,read_write> rgbaWords:array<vec4<u32>>;
@group(0) @binding(4) var<storage,read_write> invalid:atomic<u32>;
fn finiteWords(v:vec4<u32>)->bool{return all((v&vec4<u32>(0x7f800000u))!=vec4<u32>(0x7f800000u));}
@compute @workgroup_size(64)
fn packResults(@builtin(global_invocation_id) id:vec3<u32>){
 let i=id.x;if(i>=arrayLength(&rgbaWords)){return;}
 let k=i*3u;let a=resultWords[k];let b=resultWords[k+1u];let c=resultWords[k+2u];
 if(!finiteWords(a)||!finiteWords(b)||!finiteWords(c)){atomicOr(&invalid,1u);}
 if(c.y!=0x3f800000u){atomicOr(&invalid,2u);}
 rgbaWords[i]=a;
}
@compute @workgroup_size(64)
fn packPositiveZero(@builtin(global_invocation_id) id:vec3<u32>){
 let i=id.x;if(i>=arrayLength(&rgbaWords)){return;}
 let k=i*3u;let a=resultWords[k];let b=resultWords[k+1u];let c=resultWords[k+2u];
 if(!finiteWords(a)||!finiteWords(b)||!finiteWords(c)){atomicOr(&invalid,1u);}
 if(c.y!=0x3f800000u){atomicOr(&invalid,2u);}
 rgbaWords[i]=select(a,vec4<u32>(0u),(a&vec4<u32>(0x7fffffffu))==vec4<u32>(0u));
}
`});
   const make=entryPoint=>device.createComputePipelineAsync({layout:"auto",compute:{module:bridgeModule,entryPoint}});
   return Promise.all([make("expand"),make("packResults"),make("packPositiveZero")]);
  })();
  // Indices are emitted in increasing order by the RGBA-only admission
  // loop. Copy contiguous surviving runs rather than allocating one view
  // per point. The complete-range case needs only one bulk copy.
  function forRetainedRuns(indices,count,visit){
   for(let i=0;i<count;){
    const first=i,source=indices[i++];
    while(i<count&&indices[i]===source+i-first)i++;
    visit(first,source,i-first);
   }
  }
  async function dispatchCompact(template,rows,indices,count){
   const input=new Float32Array(92+count*8);input.set(template);
   if(count===rows.length/8)input.set(rows,92);
   else forRetainedRuns(indices,count,(dst,src,n)=>input.set(rows.subarray(src*8,(src+n)*8),92+dst*8));
   const [[expand,packResults],pipeline]=await Promise.all([bridge(),pipelineFor("normalizedBackground")]);check();
   const idx=compactIdle.findIndex(x=>x.count===count);
   let scratch=idx<0?null:compactIdle.splice(idx,1)[0],ok=false;
   try{
    if(scratch)device.queue.writeBuffer(scratch.input,0,input);
    else{
     const buffers=[];scratch={buffers,count};
     const alloc=(size,usage)=>{const b=device.createBuffer({size,usage});buffers.push(b);return b;};
     const src=alloc(input.byteLength,GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST),queries=alloc(count*368,GPUBufferUsage.STORAGE),out=alloc(count*48,GPUBufferUsage.STORAGE),rgba=alloc(count*16,GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_SRC),fault=alloc(4,GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_SRC|GPUBufferUsage.COPY_DST),read=alloc(count*16+4,GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ);
     const bind=(pipe,bs,base=0)=>device.createBindGroup({layout:pipe.getBindGroupLayout(0),entries:bs.map((buffer,binding)=>({binding:binding+base,resource:{buffer}}))});
     Object.assign(scratch,{input:src,queries,out,rgba,fault,read,expand:bind(expand,[src,queries]),evaluate:bind(pipeline,[queries,values,levels,out]),pack:bind(packResults,[out,rgba,fault],2)});
     device.queue.writeBuffer(src,0,input);
    }
    device.queue.writeBuffer(scratch.fault,0,new Uint32Array(1));
    const encoder=device.createCommandEncoder(),groups=Math.ceil(count/64);
    for(const [pipe,bind] of [[expand,scratch.expand],[pipeline,scratch.evaluate],[packResults,scratch.pack]]){
     const pass=encoder.beginComputePass();pass.setPipeline(pipe);pass.setBindGroup(0,bind);pass.dispatchWorkgroups(groups);pass.end();
    }
    encoder.copyBufferToBuffer(scratch.rgba,0,scratch.read,0,count*16);encoder.copyBufferToBuffer(scratch.fault,0,scratch.read,count*16,4);device.queue.submit([encoder.finish()]);
    await scratch.read.mapAsync(GPUMapMode.READ);
    let result;
    try{
     check();const data=scratch.read.getMappedRange(),fault=new Uint32Array(data,count*16,1)[0];
     if(fault&1)throw Error("Nonfinite AIR GPU result");
     if(fault&2)throw RangeError("AIR GPU operand outside validated domain");
     result=new Float32Array(data,0,count*4).slice();
    }finally{scratch.read.unmap();}
    check();ok=true;return result;
   }finally{
    if(scratch){
     if(ok&&!disposed&&compactBytes(scratch)<=40*1024*1024){compactIdle.push(scratch);while(compactIdle.length>4||compactIdle.reduce((n,x)=>n+compactBytes(x),0)>40*1024*1024)releaseCompact(compactIdle.shift());}
     else releaseCompact(scratch);
    }
   }
  }
  let paintPipeline=null;
  const paintPipelines=()=>paintPipeline??=(async()=>{
   const response=await fetch(new URL("./native-appearance.wgsl",import.meta.url));
   if(!response.ok)throw Error("Control appearance shader unavailable");
   const app=device.createShaderModule({code:await response.text()});
   const bridgeModule=device.createShaderModule({code:`
@group(0) @binding(0) var<storage,read> src:array<vec4<u32>>;
@group(0) @binding(1) var<storage,read> paint:array<vec4<u32>>;
@group(0) @binding(2) var<storage,read> queryTemplate:array<vec4<u32>>;
@group(0) @binding(3) var<storage,read_write> queries:array<vec4<u32>>;
@group(0) @binding(4) var<storage,read> results:array<vec4<u32>>;
@group(0) @binding(5) var<storage,read_write> dst:array<vec4<u32>>;
@group(0) @binding(6) var<storage,read_write> fault:atomic<u32>;
fn finiteWords(v:vec4<u32>)->bool{return all((v&vec4<u32>(0x7f800000u))!=vec4<u32>(0x7f800000u));}
@compute @workgroup_size(64)
fn paintPack(@builtin(global_invocation_id) id:vec3<u32>){
 let i=id.x;if(i>=arrayLength(&src)){return;}
 let role=queryTemplate[10].x;let covered=paint[3u*i+2u][role]!=0u;
 var c=src[i];var sampled=paint[3u*i];var a=paint[3u*i+1u][role];
 if(!covered){c=vec4<u32>(0u);sampled=vec4<u32>(0u);a=0u;}
 else{let d=bitcast<vec4<f32>>(c);if(!finiteWords(c)||!all(abs(d)<=vec4<f32>(65504.0))||d.a<0.0||d.a>1.0){atomicOr(&fault,4u);c=vec4<u32>(0u);}}
 let start=i*10u;var head=queryTemplate[0];head.y=a;
 queries[start]=head;queries[start+1u]=sampled;queries[start+2u]=c;
 for(var k=3u;k<10u;k++){queries[start+k]=queryTemplate[k];}
}
@compute @workgroup_size(64)
fn paintScatter(@builtin(global_invocation_id) id:vec3<u32>){
 let i=id.x;if(i>=arrayLength(&src)){return;}
 let role=queryTemplate[10].x;
 if(paint[3u*i+2u][role]==0u){dst[i]=src[i];return;}
 let c=results[i*2u];let flags=results[i*2u+1u];
 if(!finiteWords(c)||!finiteWords(flags)||bitcast<f32>(flags.x)<0.0){atomicOr(&fault,8u);}
 dst[i]=c;
}
`});
   for(const m of [app,bridgeModule]){
    const errors=(await m.getCompilationInfo()).messages.filter(x=>x.type==="error");
    if(errors.length)throw Error(errors.map(x=>x.message).join("; "));
   }
   const make=(module,entryPoint)=>device.createComputePipelineAsync({layout:"auto",compute:{module,entryPoint}});
   return Promise.all([make(app,"main"),make(bridgeModule,"paintPack"),make(bridgeModule,"paintScatter")]);
  })();
  async function evaluatePaintRows(rows,u,bleed,templates){
   check();
   if(!reuse||!compactLayout||!(rows instanceof Float32Array)||!rows.length||rows.length%20||rows.length/20>65536||!rows.every(Number.isFinite)||!Array.isArray(templates)||templates.length<1||templates.length>3)throw RangeError("Invalid optical appearance rows");
   if(bleed!==null)validateAirBleed(bleed);
   const count=rows.length/20,template=uniformTemplate(u,bleed),input=new Float32Array(92+count*8),paint=new Float32Array(count*12);
   input.set(template);
   for(let i=0;i<count;i++){
    const off=i*20;
    if(rows[off+6]<0||rows[off+6]>1||rows[off+7]<0||rows[off+7]>1)throw RangeError("Invalid AIR point");
    input.set(rows.subarray(off,off+8),92+i*8);paint.set(rows.subarray(off+8,off+20),i*12);
   }
   const [[expand,,packPositiveZero],pipeline,[app,paintPack,paintScatter]]=await Promise.all([bridge(),pipelineFor("normalizedBackground"),paintPipelines()]);check();
   const owned=[],storage=GPUBufferUsage.STORAGE,copySrc=GPUBufferUsage.COPY_SRC;
   const alloc=(bytes,usage,data)=>{
    const buf=device.createBuffer({size:bytes,usage,mappedAtCreation:!!data});owned.push(buf);
    if(data){new Uint8Array(buf.getMappedRange()).set(new Uint8Array(data.buffer,data.byteOffset,data.byteLength));buf.unmap();}
    return buf;
   };
   try{
    const srcInput=alloc(input.byteLength,storage,input),optical=alloc(count*368,storage),result=alloc(count*48,storage);
    const paintBuffer=alloc(paint.byteLength,storage,paint),fault=alloc(4,storage|copySrc,new Uint32Array(1)),read=alloc(count*16+4,GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ);
    let src=alloc(count*16,storage|copySrc),dst=alloc(count*16,storage|copySrc);
    const q=alloc(count*160,storage),r=alloc(count*32,storage);
    const enc=device.createCommandEncoder(),groups=Math.ceil(count/64);
    const dispatch=(pipe,entries)=>{
     const bind=device.createBindGroup({layout:pipe.getBindGroupLayout(0),entries:entries.map(([binding,buffer])=>({binding,resource:{buffer}}))});
     const pass=enc.beginComputePass();pass.setPipeline(pipe);pass.setBindGroup(0,bind);pass.dispatchWorkgroups(groups);pass.end();
    };
    dispatch(expand,[[0,srcInput],[1,optical]]);
    dispatch(pipeline,[[0,optical],[1,values],[2,levels],[3,result]]);
    dispatch(packPositiveZero,[[2,result],[3,src],[4,fault]]);
    for(let j=0;j<templates.length;j++){
     const words=new Uint32Array(44);words.set(new Uint32Array(templates[j].buffer,templates[j].byteOffset,40));words[40]=j;
     const t=alloc(176,storage,words);
     dispatch(paintPack,[[0,src],[1,paintBuffer],[2,t],[3,q],[6,fault]]);
     dispatch(app,[[0,q],[1,r]]);
     dispatch(paintScatter,[[0,src],[1,paintBuffer],[2,t],[4,r],[5,dst],[6,fault]]);
     [src,dst]=[dst,src];
    }
    enc.copyBufferToBuffer(src,0,read,0,count*16);enc.copyBufferToBuffer(fault,0,read,count*16,4);device.queue.submit([enc.finish()]);
    await read.mapAsync(GPUMapMode.READ);
    try{
     check();const data=read.getMappedRange(),f=new Uint32Array(data,count*16,1)[0];
     if(f&1)throw Error("Nonfinite AIR GPU result");
     if(f&2)throw RangeError("AIR GPU operand outside validated domain");
     if(f&4)throw RangeError("Invalid vibrant operands");
     if(f&8)throw Error("Nonfinite appearance GPU result");
     return new Float32Array(data,0,count*4).slice();
    }finally{read.unmap();}
   }finally{owned.forEach(b=>b.destroy());}
  }
  const finiteSource=source.sampling==="native-half"||source.sampling==="native-bgra8";
  const finiteEntry=name=>source.sampling==="native-bgra8"?name+"BGRA8":name;
  const dispatch=async(points,makeQuery,entryPoint)=>{
    check();if(!Array.isArray(points)||!points.length||points.length>65536)throw RangeError("Invalid AIR batch");
    const packed=new Float32Array(points.length*92);
    points.forEach((p,i)=>{const q=makeQuery(p);q[69]=source.sampling==="native-bgra8"?2:Number(source.sampling==="native-half");packed.set(q,i*92);});
    return dispatchPacked(packed,points.length,await executor(entryPoint));
  };
  // The invariant uniform lanes are identical for every point in this dispatch.
  // Validate/round them once, then snapshot the eight varying point lanes
  // directly into the exact original Float32 transport layout.
  const uniformTemplate=(u,bleed)=>{
   const template=new Float32Array(92);
   template.set(packAirQuery({uv:[0,0],normal:[0,0],distance:0,shadowDistance:0,coverage:0,shadowShapeOpacity:1},u));
   if(bleed){template[70]=1;template.set([...bleed.rows,bleed.amount,bleed.height,bleed.blurWord,bleed.opacity,bleed.start,bleed.end,...bleed.darken],72);if(!template.every(Number.isFinite)||template[85]<=0||template[87]!==0&&template[88]===template[89])throw RangeError("Bleed f32 transport exhausted");}
   template[69]=source.sampling==="native-bgra8"?2:Number(source.sampling==="native-half");
   return template;
  };
  const dispatchUniform=async(points,u,bleed)=>{
   check();if(!Array.isArray(points)||!points.length||points.length>65536)throw RangeError("Invalid AIR batch");
   const template=uniformTemplate(u,bleed),packed=new Float32Array(points.length*92);
   points.forEach((p,i)=>{
    if(!p||!finite(p.uv,2)||!finite(p.normal,2)||![p.distance,p.shadowDistance,p.coverage,p.shadowShapeOpacity].every(Number.isFinite)||p.coverage<0||p.coverage>1||p.shadowShapeOpacity<0||p.shadowShapeOpacity>1)throw RangeError("Invalid AIR point");
    const off=i*92;packed.set(template,off);
    packed.set(p.uv,off);packed.set(p.normal,off+2);
    packed[off+4]=p.distance;packed[off+5]=p.shadowDistance;packed[off+6]=p.coverage;packed[off+7]=p.shadowShapeOpacity;
    for(let j=0;j<8;j++)if(!Number.isFinite(packed[off+j]))throw RangeError("AIR f32 transport domain");
   });
   return dispatchPacked(packed,points.length,await executor("normalizedBackground"));
  };
  function discardScale(u,bleed){
   if(!reuse||!shadowDiscardSource)return 0;
   if(bleed!==null)validateAirBleed(bleed);
   const t=uniformTemplate(u,bleed);
   return t[52]>=2**-124&&t[55]>=0&&t[55]<=.4?t[52]:0;
  }
  async function evaluateControlRows(rows,u,bleed){
   check();if(!reuse||!(rows instanceof Float32Array)||!rows.length||rows.length%8||rows.length/8>65536||!rows.every(Number.isFinite))throw RangeError("Invalid packed AIR point rows");
   if(bleed!==null)validateAirBleed(bleed);
   const count=rows.length/8,template=uniformTemplate(u,bleed),indices=new Uint32Array(count);
   // At saturated positive shadow distance, the original dyadic polynomial
   // evaluates exactly to 1/4096 at t=2 (all intermediate values exact).
   // If shadow opacity <= .4, its weight is strictly below AIR's EPS and
   // the original normalized shader returns positive zero RGBA. Saturation
   // starts at scale*distance=2; the 2.125 threshold leaves a strict
   // rounding margin regardless of f32 contraction.
   // This path consumes RGBA only; diagnostics and finite/native paths
   // always execute their original shader. No nonzero sample is omitted.
   const scale=template[52],opacity=template[55],canDiscard=shadowDiscardSource&&scale>=2**-124&&opacity>=0&&opacity<=.4;
   let used=0;
   for(let i=0;i<count;i++){
    const off=i*8;if(rows[off+6]<0||rows[off+6]>1||rows[off+7]<0||rows[off+7]>1)throw RangeError("Invalid AIR point");
    if(canDiscard&&rows[off+6]===0&&scale*rows[off+5]>=2.125)continue;
    indices[used++]=i;
   }
   if(!used)return new Float32Array(count*4);
   let result;
   if(compactLayout&&used>=512&&used*368<=limit&&(92+used*8)*4<=limit)result=await dispatchCompact(template,rows,indices,used);
   else{
    const packed=new Float32Array(used*92);
    for(let i=0;i<used;i++){const off=indices[i]*8;packed.set(template,i*92);packed.set(rows.subarray(off,off+8),i*92);}
    result=await dispatchPacked(packed,used,await executor("normalizedBackground"),true);
   }
   if(used===count)return result;
   const out=new Float32Array(count*4);
   forRetainedRuns(indices,used,(src,dst,n)=>out.set(result.subarray(src*4,(src+n)*4),dst*4));
   return out;
  }
  async function evaluateForegroundRows(rows,u){
   check();
   if(!reuse||u.nativeFiniteForeground||!(rows instanceof Float32Array)||!rows.length||rows.length%8||rows.length/8>65536||!rows.every(Number.isFinite))throw RangeError("Invalid packed foreground points");
   const template=foregroundQueryLanes({uv:[0,0],normal:[0,0],distance:0,fwidth:0,fieldOpacity:1},u);
   template[69]=source.sampling==="native-bgra8"?2:Number(source.sampling==="native-half");
   const count=rows.length/8,packed=new Float32Array(count*92);
   for(let i=0;i<count;i++){
    const off=i*8;
    if(rows[off+5]<0||rows[off+6]<0||rows[off+6]>1||rows[off+7]!==0)throw RangeError("Invalid foreground point");
    packed.set(template,i*92);packed.set(rows.subarray(off,off+8),i*92);
   }
   return dispatchPacked(packed,count,await executor("normalizedForeground"),true);
  }
  return Object.freeze({[controlResourceCheck]:check,[controlAirForegroundRows]:evaluateForegroundRows,[controlAirRows]:evaluateControlRows,...(reuse&&compactLayout?{[controlAirPaintRows]:evaluatePaintRows}:{}),[controlAirDiscardScale]:discardScale,adapter:{vendor:adapter.info.vendor,architecture:adapter.info.architecture,isFallbackAdapter:adapter.info.isFallbackAdapter},
   evaluate(points,u,bleed=null,finiteBackground=null){
    if(bleed!==null)validateAirBleed(bleed);
    if(finiteBackground!==null&&!finiteSource)throw RangeError("Finite background requires native-half or BGRA8 source");
    if(reuse&&finiteBackground===null)return dispatchUniform(points,u,bleed);
    return dispatch(points,p=>{const a=new Float32Array(92);a.set(packAirQuery(p,u));if(bleed){a[70]=1;a.set([...bleed.rows,bleed.amount,bleed.height,bleed.blurWord,bleed.opacity,bleed.start,bleed.end,...bleed.darken],72);if(!a.every(Number.isFinite)||a[85]<=0||a[87]!==0&&a[88]===a[89])throw RangeError("Bleed f32 transport exhausted");}if(finiteBackground!==null){validateFiniteBackground(p,u,bleed,finiteBackground);a[45]=finiteBackground.inverse[0];a[47]=finiteBackground.inverse[1];a[50]=finiteBackground.inverse[2];a[85]=finiteBackground.inverse[3];a[71]=finiteBackground.wide?6:5;}return a;},finiteBackground!==null?finiteEntry("normalizedFiniteBackground"):"normalizedBackground");
   },
   async evaluateBinding(points,bytes,route){
    check();
    // Validate and snapshot raw bytes before any asynchronous work. The
    // shader, not the host, decodes the bound optical payload.
    const a=decodeNativeBindingV1(unpackNativeBindingV1(bytes,route?.layout),route),p=a.program;
    const words=new Uint32Array(68),d=new DataView(a.bytes.buffer,a.bytes.byteOffset,a.bytes.byteLength);
    for(let i=0;i<a.bytes.byteLength/4;i++)words[i]=d.getUint32(4*i,true);
    const fg=p.programId>=0x48,base=p.recordFlags===7?12:0,kind=source.sampling==="native-bgra8"?2:Number(source.sampling==="native-half");
    // Validate and snapshot point lanes too, independent of pipeline delay.
    if(!Array.isArray(points)||!points.length||points.length>65536)throw RangeError("Invalid AIR batch");
    if(!fg&&(Math.fround(a.bleed.height)<=0||a.bleed.opacity!==0&&Math.fround(a.bleed.start)===Math.fround(a.bleed.end)))throw RangeError("Bleed f32 transport exhausted");
    const count=points.length;
    if(count*92*4>limit)throw RangeError("AIR GPU buffer budget");
    const packed=new Uint32Array(count*92),floats=new Float32Array(packed.buffer),meta=[base,p.programId,p.edrWord,kind];
    if(a.foreground?.nativeFiniteForeground&&!finiteSource)throw RangeError("Finite foreground requires native-half or BGRA8 source");
    if(a.finiteRefraction?.background&&!finiteSource)throw RangeError("Finite background requires native-half or BGRA8 source");
    if(a.finiteRefraction&&kind!==1)if(kind!==2)throw RangeError("Finite refraction requires native-half or BGRA8 source");
    points.forEach((pt,i)=>{
     if(a.finiteRefraction?.background)validateFiniteBackground(pt,a.uniforms,a.bleed,a.finiteRefraction);
     else if(a.finiteRefraction)validateFiniteRefraction(pt,a.uniforms,a.bleed,a.finiteRefraction);
     const normal=fg?foregroundQueryLanes(pt,a.foreground):packAirQuery(pt,a.uniforms),off=i*92;
     floats.set(normal.subarray(0,8),off);packed.set(words,off+8);packed.set(meta,off+76);packed[off+80]=a.foreground?.nativeFiniteForeground?2:a.finiteRefraction?.background?3:Number(!!a.finiteRefraction);
    });
    const entry=fg?(a.foreground?.nativeFiniteForeground?finiteEntry("boundFiniteForeground"):"boundForeground"):(a.finiteRefraction?.background?finiteEntry("boundFiniteBackground"):a.finiteRefraction?"boundFiniteRefraction":"boundBackground");
    return dispatchPacked(packed,count,await executor(entry));
   },
   async evaluateForeground(points,u){if(u.nativeFiniteForeground&&!finiteSource)throw RangeError("Finite foreground requires native-half or BGRA8 source");return (await dispatch(points,p=>foregroundQueryLanes(p,u),u.nativeFiniteForeground?finiteEntry("normalizedFiniteForeground"):"normalizedForeground")).map(r=>r.rgba);},dispose});
 }catch(e){dispose();throw e;}
}

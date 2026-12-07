import {AirMipSource,gpuTransport} from "./air-mip-source.mjs";
export const finiteCaptureMipSource=Symbol("owned finite capture mip source");
import {validateNativeBindingWordsV1,nativeBindingProgramV1} from "./native-filter.mjs";
// Owned explicit native C-stage compatibility evaluator. Native mask, rasterization
// and active-display composition are not inferred.
import {WebGPUUnavailableError} from "./gpu-evaluator.mjs";
import {createBatchExecutor,startShaderLoad} from "./gpu-batch.mjs";
import {nativeInactiveTintPlan,validateInactiveTintBackground,validateInactiveUniformTintSource,validateInactiveTintBytes} from "./native-tint.mjs";
const finiteWord=b=>Number.isInteger(b)&&b>=0&&b<=65535&&(b&0x7c00)!==0x7c00;
const finiteColor=a=>a?.length===4&&Array.from(a).every(finiteWord)&&(a[3]<=0x3c00||a[3]===0x8000);
export async function createNativeCompositorEvaluator(){
 const adapter=await globalThis.navigator?.gpu?.requestAdapter({powerPreference:"high-performance"});
 if(!adapter)throw new WebGPUUnavailableError("No WebGPU adapter");
 const shaderSource=startShaderLoad(async()=>{const response=await fetch(new URL("./native-compositor.wgsl",import.meta.url));if(!response.ok)throw Error("Native compositor shader unavailable");return response.text();});
 const device=await adapter.requestDevice(),errors=[];let disposed=false,lost=false,batch=null;
 const onError=e=>errors.push(e.error?.message??"GPU error");
 device.addEventListener("uncapturederror",onError);device.lost.then(()=>{lost=true;});
 const check=()=>{if(disposed||lost||errors.length)throw Error(errors.join("; ")||"Native compositor evaluator unavailable");};
 const dispose=()=>{if(!disposed){disposed=true;device.removeEventListener("uncapturederror",onError);batch?.dispose();device.destroy();}};
 const limit=Math.min(device.limits.maxStorageBufferBindingSize,device.limits.maxBufferSize);
 try{
  const module=device.createShaderModule({code:await shaderSource()}),info=await module.getCompilationInfo();
  const error=info.messages.filter(m=>m.type==="error");if(error.length)throw Error(error.map(e=>e.message).join("; "));
  const pipeline=await device.createComputePipelineAsync({layout:"auto",compute:{module,entryPoint:"main"}});
  batch=createBatchExecutor(device,pipeline,(src,out)=>[src,out],check);check();
  let capturePipeline;
  return Object.freeze({adapter:{vendor:adapter.info.vendor,architecture:adapter.info.architecture,isFallbackAdapter:adapter.info.isFallbackAdapter},
   async [finiteCaptureMipSource](source,base=[0,0]){
    check();
    if(!(source instanceof AirMipSource)||source.sampling!=="native-half"||source.count!==1||
       !Array.isArray(base)||base.length!==2||!base.every(v=>Number.isSafeInteger(v)&&v>=-32768&&v<=32767))throw RangeError("Finite spatial capture requires one half source and explicit crop");
    const {words}=source[gpuTransport]();
    if(!words.every(w=>Math.abs(w&0x7fff)<=0x4400))throw RangeError("Finite capture source magnitude");
    capturePipeline??=device.createComputePipelineAsync({layout:"auto",compute:{module,entryPoint:"mipStageMain"}});
    const p=await capturePipeline;check();
    async function dispatch(mode,src,w,h,width,height,origin){
     const n=width*height,rows=new Uint32Array(n*16);
     for(let y=0;y<height;y++)for(let x=0;x<width;x++)rows.set([mode,w,h,0,x,y,origin[0]>>>0,origin[1]>>>0],(y*width+x)*16);
     const b=device.createBuffer({size:src.byteLength,usage:GPUBufferUsage.STORAGE,mappedAtCreation:true});
     let executor;
     try{
      new Uint32Array(b.getMappedRange()).set(src);b.unmap();
      executor=createBatchExecutor(device,p,(input,out)=>[input,out,b],check);
      return await executor.run(rows,n*32,Math.ceil(n/64),mapped=>{
       const a=new Uint32Array(mapped),o=new Uint32Array(n*4);
       for(let i=0;i<n;i++)o.set(a.subarray(i*8,i*8+4),i*4);
       if(!o.every(finiteWord))throw RangeError("Finite capture overflow");
       return o;
      });
     }finally{executor?.dispose();b.destroy();}
    }
    // Native copy writes the base and first mip from the same immutable
    // source generation; the downsample consumes that newly generated mip.
    const w=source.width,h=source.height;
    const level0=w===32&&h===32&&base.every(v=>v===0)?words:await dispatch(0,words,w,h,32,32,base);
    const level1=await dispatch(1,words,w,h,16,16,base);
    const level2=await dispatch(2,level1,16,16,8,8,[0,0]);
    return AirMipSource.fromHalfWords([{width:32,height:32,words:level0},{width:16,height:16,words:level1},{width:8,height:8,words:level2}]);
   },
   async evaluate(rows){
    check();if(!Array.isArray(rows)||!rows.length||rows.length>65536||rows.length*64>limit)throw RangeError("Invalid native compositor batch");
    const input=new Uint32Array(rows.length*16);
    rows.forEach((q,i)=>{
     if(q?.kind==="inactiveUniformTint"||q?.kind==="inactiveUniformTintBytes"){
      const plan=nativeInactiveTintPlan(q);
      const byte=q.kind==="inactiveUniformTintBytes";validateInactiveUniformTintSource(q,q.source,byte);
      const a=plan.matrixHalf===null?0:plan.matrixHalf[18];
      let mode=byte?5:3,face=new Uint32Array(8);
      if(q.resolvedFace!==undefined){
       const f=q.resolvedFace;
       if(byte||q.shape!==undefined&&q.shape!=="capsule"||q.size[0]!==128||q.size[1]!==84||
          !f||![f.white,f.black,f.saturation].every(Number.isFinite)||f.white<0||f.white>1||f.black<0||f.black>1||f.saturation<0||f.saturation>2||
          !Array.isArray(f.premultipliedFill)||f.premultipliedFill.length!==4||!f.premultipliedFill.every(x=>Number.isFinite(x)&&x>=0&&x<=1)||
          f.premultipliedFill.slice(0,3).some(x=>x>f.premultipliedFill[3]))throw RangeError("Invalid qualified resolved half face");
       mode=6;face.set(new Uint32Array(Float32Array.of(f.white,f.black,f.saturation,...f.premultipliedFill).buffer));
      }
      input.set([mode,q.scheme==="dark"?1:0,a,q.style==="clear"?1:0,...q.source,...face],i*16);
      return;
     }
     if(q?.kind==="inactiveTint"||q?.kind==="inactiveTintBytes"){
      const plan=nativeInactiveTintPlan(q);
      const byte=q.kind==="inactiveTintBytes";if(byte)validateInactiveTintBytes(q.background);else validateInactiveTintBackground(q.background);
      const a=plan.matrixHalf===null?0:plan.matrixHalf[18];
      input.set([byte?4:2,q.scheme==="dark"?1:0,a,0,...q.background,0,0,0,0,0,0,0,0],i*16);
      return;
     }
     if(!q||!finiteColor(q.source)||!finiteColor(q.destination))throw RangeError("Finite half colors with unit alpha required");
     if(q.kind==="blendOver"||q.kind==="blendIn"){
      if(!finiteColor(q.destination1)||typeof(q.covered??true)!=="boolean")throw RangeError("Invalid finite blend operands");
      input.set([q.kind==="blendOver"?7:8,...q.source,...q.destination,...q.destination1,0,Number(q.covered??true),0],i*16);
     }else if(q.kind==="first")input.set([0,...q.source,...q.destination,0,0,0,0,0,0,0],i*16);
     else if(q.kind==="second"){
      const m=q.maskWord;
      if(!finiteColor(q.destination1)||!finiteWord(m)||m>0x3c00&&m!==0x8000||typeof (q.covered??true)!=="boolean")throw RangeError("Invalid explicit second successor operands");
      input.set([1,...q.source,...q.destination,...q.destination1,m,Number(q.covered??true),0],i*16);
     }else throw RangeError("Unknown successor");
    });
    return batch.run(input,rows.length*32,Math.ceil(rows.length/64),mapped=>{
     const data=new Uint32Array(mapped);
     if(data.some(b=>b>65535||(b&0x7fff)>0x7c00))throw Error("Invalid compositor GPU output");
     return rows.map((q,i)=>{
      const color0=Array.from(data.subarray(i*8,i*8+4)),color1=Array.from(data.subarray(i*8+4,i*8+8));
      if((q.kind==="blendOver"||q.kind==="blendIn")&&!color0.every(finiteWord))throw RangeError("Finite blend overflow");
      return {color0,color1};
     });
    });
   },dispose});
 }catch(e){dispose();throw e;}
}

// Independent WGSL ABI transport/reference evaluator. The GPU receives
// declared field index and raw words, never a packed host byte buffer.
export async function createNativeBindingEvaluatorV1(){
 const adapter=await globalThis.navigator?.gpu?.requestAdapter({powerPreference:"high-performance"});
 if(!adapter)throw new WebGPUUnavailableError("No WebGPU adapter");
 const device=await adapter.requestDevice(),errors=[];let disposed=false,lost=false;
 const onError=e=>errors.push(e.error?.message??"GPU error");
 device.addEventListener("uncapturederror",onError);device.lost.then(()=>{lost=true;});
 const batches=[],check=()=>{if(disposed||lost||errors.length)throw Error(errors.join("; ")||"Binding evaluator unavailable");};
 const dispose=()=>{if(!disposed){disposed=true;device.removeEventListener("uncapturederror",onError);for(const b of batches)b.dispose();device.destroy();}};
 try{
  const response=await fetch(new URL("./native-compositor.wgsl",import.meta.url));if(!response.ok)throw Error("Binding WGSL unavailable");
  const module=device.createShaderModule({code:await response.text()}),info=await module.getCompilationInfo();
  if(info.messages.some(m=>m.type==="error"))throw Error(info.messages.map(m=>m.message).join("; "));
  for(const entryPoint of ["bindingMain","envelopeMain"]){
   const p=await device.createComputePipelineAsync({layout:"auto",compute:{module,entryPoint}});
   batches.push(createBatchExecutor(device,p,(input,out)=>[input,out],check));
  }
  const layouts=["base224","sdf264","sdf272","base80","sdf128"];
  return Object.freeze({adapter:{vendor:adapter.info.vendor,architecture:adapter.info.architecture,isFallbackAdapter:adapter.info.isFallbackAdapter},
   async pack(bindings){
    check();if(!Array.isArray(bindings)||!bindings.length||bindings.length>1024)throw RangeError("Invalid binding batch");
    const schemas=bindings.map(row=>{
     const schema=validateNativeBindingWordsV1(row.binding);
     const plan=nativeBindingProgramV1({...row.route,layout:row.binding.layout});return {schema,plan};
    });
    const count=schemas.reduce((a,x)=>a+x.schema.fields.length+1,0),input=new Uint32Array(count*16);let cursor=0;
    bindings.forEach((row,i)=>{
     const {schema}=schemas[i],layout=layouts.indexOf(schema.layout),positive=Number(row.route.bleedPositive===true);
     for(const [j,f] of schema.fields.entries()){
      input.set([layout,j,positive,0,...row.binding.fields[f.name]],cursor*16);cursor++;
     }
     const p=Array.from(row.binding.padding);input.set([layout,schema.fields.length,p[13]??0,p[12]??0,...p.slice(0,12)],cursor*16);cursor++;
    });
    return batches[0].run(input,count*32,Math.ceil(count/64),mapped=>{
     const words=new Uint32Array(mapped);let cursor=0;
     return schemas.map(({schema,plan})=>{
      const bytes=new Uint8Array(schema.size),seen=new Uint8Array(schema.size),d=new DataView(bytes.buffer);
      for(let j=0;j<=schema.fields.length;j++){
       const out=words.subarray(cursor*8,cursor*8+8);cursor++;
       const [off,len,id,flags]=out.subarray(4);
       const f=schema.fields[j],wantOff=f?f.offset:schema.paddingOffset,wantLen=f?f.width*f.lanes:schema.paddingLength;
       if(off!==wantOff||len!==wantLen||off+len>bytes.length||id!==(f?plan.programId:0)||flags!==plan.recordFlags)throw Error("Independent WGSL layout/route mismatch");
       for(let k=0;k<len;k++){
        if(seen[off+k]++)throw Error("Overlapping native field");
        d.setUint8(off+k,(out[k>>2]>>>((k%4)*8))&255);
       }
      }
      if(seen.some(v=>v!==1))throw Error("Missing binding bytes");
      return {bytes,program:plan};
     });
    });
   },
   async envelope(queries){
    check();if(!Array.isArray(queries)||!queries.length||queries.length>65536)throw RangeError("Invalid envelope batch");
    const input=new Uint32Array(queries.length*16);
    for(const [i,row] of queries.entries()){
     if(!Array.isArray(row)||row.length!==3||row.some(x=>!finiteWord(x))||(row[2]&0x8000)!==0&&(row[2]&0x7fff)!==0)throw RangeError("Invalid envelope word");
     input.set(row,i*16);
    }
    return batches[1].run(input,queries.length*32,Math.ceil(queries.length/64),mapped=>{
     const a=new Uint32Array(mapped);
     return queries.map((_,i)=>Array.from(a.subarray(i*8,i*8+5)));
    });
   },dispose});
 }catch(e){dispose();throw e;}
}

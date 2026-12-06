import assert from "node:assert/strict";
import {chromium} from "playwright";
import {readFileSync,writeFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {startServer} from "./serve.mjs";
import {filterInputs} from "./resolved-filter-fixtures.mjs";
const native=process.env.LP_NATIVE==="1";
if(native&&!(process.platform==="darwin"&&process.arch==="arm64"))throw Error("Apple silicon required");
const shader=readFileSync(new URL("../native/refraction-v1/coordinate-reference.wgsl",import.meta.url),"utf8");
const rows=JSON.parse(readFileSync(new URL("../evidence/qualification/native-refraction-v1/coordinates.json",import.meta.url),"utf8"));
const bindings=JSON.parse(readFileSync(new URL("../evidence/qualification/native-refraction-v1/active-handoff/bindings.json",import.meta.url),"utf8"));
const server=await startServer();let browser;
try{
 browser=await chromium.launch({channel:"chromium",headless:true,args:native?[]:["--enable-unsafe-webgpu","--use-angle=swiftshader","--no-sandbox"]});
 const page=await browser.newPage();await page.goto(server.url+"/demo/test.html");
 const report=await page.evaluate(async({shader,rows})=>{
  const adapter=await navigator.gpu?.requestAdapter();if(!adapter)throw Error("WebGPU unavailable");
  const info=adapter.info,d=await adapter.requestDevice();
  try{
   const input=Float32Array.from(rows.flatMap(r=>r.slice(0,18))),size=rows.length*7*4;
   const a=d.createBuffer({size:input.byteLength,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST});
   const b=d.createBuffer({size,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_SRC});
   const r=d.createBuffer({size,usage:GPUBufferUsage.MAP_READ|GPUBufferUsage.COPY_DST});
   d.queue.writeBuffer(a,0,input);
   const module=d.createShaderModule({code:shader}),diag=await module.getCompilationInfo();
   if(diag.messages.some(m=>m.type==="error"))throw Error(diag.messages.map(m=>m.message).join(";"));
   const pipeline=await d.createComputePipelineAsync({layout:"auto",compute:{module,entryPoint:"main"}});
   const group=d.createBindGroup({layout:pipeline.getBindGroupLayout(0),entries:[{binding:0,resource:{buffer:a}},{binding:1,resource:{buffer:b}}]});
   const enc=d.createCommandEncoder(),pass=enc.beginComputePass();pass.setPipeline(pipeline);pass.setBindGroup(0,group);pass.dispatchWorkgroups(Math.ceil(rows.length/64));pass.end();enc.copyBufferToBuffer(b,0,r,0,size);d.queue.submit([enc.finish()]);
   await r.mapAsync(GPUMapMode.READ);const words=Array.from(new Uint32Array(r.getMappedRange()));r.unmap();a.destroy();b.destroy();r.destroy();
   return {adapter:{vendor:info.vendor,architecture:info.architecture,isFallbackAdapter:info.isFallbackAdapter},words};
  }finally{d.destroy();}
 },{shader,rows});
 if(native)assert.ok(report.adapter.vendor==="apple"&&!report.adapter.isFallbackAdapter,JSON.stringify(report.adapter));
 const want=rows.flatMap(r=>r.slice(18)),residuals=[];assert.equal(report.words.length,want.length);
 for(let i=0;i<want.length;i++)if(want[i]!==report.words[i])residuals.push([i,want[i],report.words[i]]);
 const production=await page.evaluate(async({bindings,inputs})=>{
  const {resolveNativeMaterialBackgroundBindingV1,unpackNativeBindingV1,AirMipSource,createAirOpticsEvaluator,evaluateAirBackground}=await import("/web/index.mjs");
  const source=new AirMipSource([8,4,2,1].map((n,l)=>({width:n,height:n,values:Array.from({length:n*n*4},(_,i)=>i%4===3?1:((i*17+l*23)%127)/128)})));
  const gpu=await createAirOpticsEvaluator(source);
  let points=0,maxCPU=0,maxNormalized=0,active=0;
  const compare=(a,b,tolerance)=>{let max=0;for(let i=0;i<a.length;i++){const d=Math.abs(a[i]-b[i]);if(!Number.isFinite(d)||d>tolerance)throw Error("Production discrepancy "+JSON.stringify({a,b,i,d}));max=Math.max(max,d);}return max;};
  try{
   for(const r of bindings){
    const raw=Uint8Array.from(r.hex.match(/../g),x=>parseInt(x,16));
    const ctx={style:r.style,scheme:r.scheme,profile:r.profile,minDimension:r.dimension,maxDimension:r.dimension,displayScale:r.scale};
    const b=resolveNativeMaterialBackgroundBindingV1(unpackNativeBindingV1(raw,"sdf264"),inputs,ctx);
    const check=[...b.bytes.slice(64,88),...b.bytes.slice(240,242),...b.bytes.slice(256,258)].map(x=>x.toString(16).padStart(2,"0")).join("");
    if(check!==r.refractionHex)throw Error("Material binding mismatch");
    const ps=[-16,-8,-4,-1.125,-1,-.999,-.75,-.501,-.5,-.499,-.25,0,.125].map((distance,i)=>({uv:[.375+i/128,.5-i/256],normal:[Math.cos(i),Math.sin(i)],distance,coverage:i===12?0:i===11?.5:1,shadowDistance:distance+1,shadowShapeOpacity:1}));
    const bound=await gpu.evaluateBinding(ps,b.bytes,{layout:"sdf264",edrWord:15360,bleedPositive:false});
    const normalized=await gpu.evaluate(ps,b.uniforms,null);
    for(let i=0;i<ps.length;i++){
     const cpu=evaluateAirBackground(ps[i],b.uniforms,(uv,lod)=>source.sample(uv,lod));
     maxCPU=Math.max(maxCPU,compare(bound[i].rgba,cpu.rgba,2e-4));
     maxNormalized=Math.max(maxNormalized,compare(bound[i].rgba,normalized[i].rgba,0));
     if(bound[i].discarded!==cpu.discarded||bound[i].discarded!==normalized[i].discarded)throw Error("Discard mismatch");
    }
    points+=ps.length;active+=Number(r.activeOuter);
   }
   return {bindings:bindings.length,active,points,maxCPU,maxNormalized};
  }finally{gpu.dispose();}
 },{bindings,inputs:{...filterInputs(0),layout:"sdf264",sourceDimensions:[8,8],gamma:1,clamp:1}});
 assert.equal(production.active,10);assert.equal(production.points,260);
 const result={native,adapter:report.adapter,rows:rows.length,words:want.length,exact:want.length-residuals.length,residuals,production,shaderSHA256:createHash("sha256").update(shader).digest("hex"),scope:"Independent noncontracted half coordinate reference, not native Glass lowering"};
 console.log(JSON.stringify({...result,residuals:residuals.slice(0,20),residualCount:residuals.length}));
 if(process.env.LP_REFRACTION_EVIDENCE)writeFileSync(process.env.LP_REFRACTION_EVIDENCE,JSON.stringify(result,null,2)+"\n");
 assert.equal(residuals.length,0);
}finally{await browser?.close();await server.close();}

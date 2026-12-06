import assert from "node:assert/strict";
import {chromium} from "playwright";
import {readFileSync,writeFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {startServer} from "./serve.mjs";
const native=process.env.LP_NATIVE==="1";
if(native&&!(process.platform==="darwin"&&process.arch==="arm64"))throw Error("Apple silicon required");
const shader=readFileSync(new URL("../native/refraction-v1/coordinate-reference.wgsl",import.meta.url),"utf8");
const rows=JSON.parse(readFileSync(new URL("../evidence/qualification/native-refraction-v1/coordinates.json",import.meta.url),"utf8"));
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
 const result={native,adapter:report.adapter,rows:rows.length,words:want.length,exact:want.length-residuals.length,residuals,shaderSHA256:createHash("sha256").update(shader).digest("hex"),scope:"Independent noncontracted half coordinate reference, not native Glass lowering"};
 console.log(JSON.stringify({...result,residuals:residuals.slice(0,20),residualCount:residuals.length}));
 if(process.env.LP_REFRACTION_EVIDENCE)writeFileSync(process.env.LP_REFRACTION_EVIDENCE,JSON.stringify(result,null,2)+"\n");
 assert.equal(residuals.length,0);
}finally{await browser?.close();await server.close();}

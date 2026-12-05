import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {chromium} from "playwright";
import {startServer} from "./serve.mjs";
const root=new URL("../evidence/qualification/native-feedback-v1/",import.meta.url);
const shader=readFileSync(new URL("../native/feedback-v1/Reducer.wgsl",import.meta.url),"utf8");
const queries=[],tiles=[],expected=[];
for(const split of [0,1])for(const row of readFileSync(new URL("reducer-"+split+".tsv",root),"utf8").trim().split("\n")){
 const [kind,scale,n,len,...v]=row.split(" ");if(kind!=="t")continue;
 const e=v.pop();queries.push(tiles.length/2,+n,parseInt(scale,16),0);
 assert.equal(v.length,+len*2);tiles.push(...v.map(x=>parseInt(x,16)));expected.push(parseInt(e,16));
}
const native=process.env.LP_NATIVE==="1",server=await startServer();let browser;
try{
 browser=await chromium.launch({channel:"chromium",headless:!native,args:native?[]:["--enable-unsafe-webgpu","--use-angle=swiftshader","--no-sandbox"]});
 const page=await browser.newPage();await page.goto(server.url+"/demo/test.html");
 const report=await page.evaluate(async({shader,queries,tiles,expected})=>{
  const adapter=await navigator.gpu.requestAdapter();if(!adapter)throw Error("No WebGPU adapter");
  const d=await adapter.requestDevice(),buffers=[];
  function input(xs){const a=Uint32Array.from(xs),b=d.createBuffer({size:a.byteLength,usage:GPUBufferUsage.STORAGE,mappedAtCreation:true});new Uint32Array(b.getMappedRange()).set(a);b.unmap();buffers.push(b);return b;}
  try{
   const m=d.createShaderModule({code:shader}),info=await m.getCompilationInfo();if(info.messages.some(x=>x.type==="error"))throw Error(info.messages.map(x=>x.message).join("\n"));
   const p=await d.createComputePipelineAsync({layout:"auto",compute:{module:m,entryPoint:"reduceTiles"}});
   const size=expected.length*4,out=d.createBuffer({size,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_SRC}),r=d.createBuffer({size,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ});buffers.push(out,r);
   const bind=d.createBindGroup({layout:p.getBindGroupLayout(0),entries:[{binding:0,resource:{buffer:input(tiles)}},{binding:1,resource:{buffer:input(queries)}},{binding:2,resource:{buffer:out}}]});
   const e=d.createCommandEncoder(),pass=e.beginComputePass();pass.setPipeline(p);pass.setBindGroup(0,bind);pass.dispatchWorkgroups(Math.ceil(expected.length/64));pass.end();e.copyBufferToBuffer(out,0,r,0,size);d.queue.submit([e.finish()]);
   await r.mapAsync(GPUMapMode.READ);const got=new Uint32Array(r.getMappedRange()).slice();r.unmap();
   const residuals=[];for(let i=0;i<got.length;i++)if(got[i]!==expected[i])residuals.push({i,got:got[i],expected:expected[i]});
   return {adapter:{vendor:adapter.info.vendor,architecture:adapter.info.architecture,isFallbackAdapter:adapter.info.isFallbackAdapter},words:got.length,residuals};
  }finally{buffers.forEach(b=>b.destroy());d.destroy();}
 },{shader,queries,tiles,expected});
 console.log(JSON.stringify(report));
 if(native)assert.ok(report.adapter.vendor==="apple"&&!report.adapter.isFallbackAdapter);
 assert.equal(report.words,4096);assert.equal(report.residuals.length,0);
}finally{await browser?.close();await server.close();}

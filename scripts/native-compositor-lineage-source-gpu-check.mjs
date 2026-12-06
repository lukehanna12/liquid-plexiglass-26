import assert from "node:assert/strict";
import {chromium} from "playwright";
import {startServer} from "./serve.mjs";
import {sampleFixtures,mipFixtures} from "./compositor-lineage-source-fixtures.mjs";
import {readFileSync,writeFileSync} from "node:fs";
import {createHash} from "node:crypto";
const native=process.env.LP_NATIVE==="1",server=await startServer();let browser;
try{
 browser=await chromium.launch({channel:"chromium",headless:true,args:native?[]:["--enable-unsafe-webgpu","--use-angle=swiftshader","--no-sandbox"]});
 const page=await browser.newPage();await page.goto(server.url+"/demo/test.html");
 const r=await page.evaluate(async ({samples,mips})=>{
 const {binary16Bits}=await import("/web/binary16.mjs");
 const adapter=await navigator.gpu.requestAdapter({powerPreference:"high-performance"}),device=await adapter.requestDevice();
 const pipeline=new Map();
 async function run(shader,entry,inputs,n,lanes){
  if(!pipeline.has(entry)){
   const m=device.createShaderModule({code:await (await fetch("/web/"+shader)).text()});
   const info=await m.getCompilationInfo(),errors=info.messages.filter(x=>x.type==="error");if(errors.length)throw Error(errors.map(e=>e.message).join("\n"));
   pipeline.set(entry,await device.createComputePipelineAsync({layout:"auto",compute:{module:m,entryPoint:entry}}));
  }
  const p=pipeline.get(entry),bufs=[];
  function input(a){const arr=Uint32Array.from(a),b=device.createBuffer({size:arr.byteLength,usage:GPUBufferUsage.STORAGE,mappedAtCreation:true});new Uint32Array(b.getMappedRange()).set(arr);b.unmap();bufs.push(b);return b;}
  try{
   const size=n*lanes*4,o=device.createBuffer({size,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_SRC}),r=device.createBuffer({size,usage:GPUBufferUsage.MAP_READ|GPUBufferUsage.COPY_DST});bufs.push(o,r);
   const bind=device.createBindGroup({layout:p.getBindGroupLayout(0),entries:inputs.map(([binding,a])=>({binding,resource:{buffer:a===null?o:input(a)}}))});
   const enc=device.createCommandEncoder(),pass=enc.beginComputePass();pass.setPipeline(p);pass.setBindGroup(0,bind);pass.dispatchWorkgroups(Math.ceil(n/64));pass.end();enc.copyBufferToBuffer(o,0,r,0,size);device.queue.submit([enc.finish()]);
   await r.mapAsync(GPUMapMode.READ);const result=new Uint32Array(r.getMappedRange()).slice();r.unmap();return result;
  }finally{bufs.forEach(b=>b.destroy());}
 }
 let sampleWords=0,mipWords=0;const residuals=[];
 function cmp(got,want,label){if(got.length!==want.length)throw Error(label+" length");for(let i=0;i<got.length;i++)if(got[i]!==want[i])residuals.push([label,i,got[i],want[i]]);}
 try{
 for(const c of samples){
  const meta=[],src=[];for(const l of c.levels){meta.push(l.width,l.height,src.length/4,0);for(const v of l.words)src.push(v);}
  const q=new Float32Array(c.points.length*92);c.points.forEach((p,i)=>q.set(p.uv,i*92));
  const out=await run("air-optics.wgsl","halfSourceWitness",[[0,new Uint32Array(q.buffer)],[1,src],[2,meta],[3,null]],c.points.length,12),f=new Float32Array(out.buffer),got=[];
  for(let i=0;i<c.points.length;i++)for(let k=0;k<4;k++)got.push(binary16Bits(f[i*12+k]));
  cmp(got,c.points.flatMap(p=>p.want),c.name);sampleWords+=got.length;
 }
 for(const c of mips){
  let src=c.src,w=c.w,h=c.h;
  for(let i=0;i<c.levels.length;i++){
   const l=c.levels[i],mode=i===c.levels.length-1?2:(!c.noBase&&i===0?0:1);
   const rows=new Uint32Array(l.width*l.height*16);
   for(let y=0;y<l.height;y++)for(let x=0;x<l.width;x++)rows.set([mode,w,h,0,x,y,c.x>>>0,c.y>>>0],(y*l.width+x)*16);
   const out=await run("native-compositor.wgsl","mipStageMain",[[0,rows],[1,null],[2,src]],l.width*l.height,8),got=[];
   for(let j=0;j<l.width*l.height;j++)for(let k=0;k<4;k++)got.push(out[j*8+k]);
   cmp(got,l.words,c.name+"/"+i);mipWords+=got.length;
   if(mode===1){src=got;w=l.width;h=l.height;}
  }
 }
 return {adapter:{vendor:adapter.info.vendor,architecture:adapter.info.architecture,isFallbackAdapter:adapter.info.isFallbackAdapter},sampleWords,mipWords,residuals};
 }finally{device.destroy();}
 },{samples:sampleFixtures(),mips:mipFixtures()});
 if(native)assert.ok(r.adapter.vendor==="apple"&&!r.adapter.isFallbackAdapter);
 const hash=n=>createHash("sha256").update(readFileSync(new URL("../web/"+n,import.meta.url))).digest("hex");
 const receipt={native,...r,airSHA256:hash("air-optics.wgsl"),compositorSHA256:hash("native-compositor.wgsl")};
 console.log(JSON.stringify({...receipt,residuals:r.residuals.slice(0,10),residualCount:r.residuals.length}));
 if(process.env.LP_SOURCE_EVIDENCE)writeFileSync(process.env.LP_SOURCE_EVIDENCE,JSON.stringify(receipt,null,2)+"\n");
 assert.equal(r.sampleWords,41472);assert.equal(r.mipWords,142848);assert.equal(r.residuals.length,0);
}finally{await browser?.close();await server.close();}

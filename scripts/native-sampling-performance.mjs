import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {chromium} from "playwright";
import {optimizeGpuShader} from "../web/gpu-batch.mjs";
const raw=readFileSync(new URL("../web/air-optics.wgsl",import.meta.url),"utf8");
const variants=[raw,optimizeGpuShader(raw)];
assert.notEqual(...variants);
const native=process.env.LP_NATIVE==="1";
const browser=await chromium.launch({...(process.env.LP_BROWSER?{executablePath:process.env.LP_BROWSER}:{channel:"chromium"}),headless:true,args:native?["--enable-unsafe-webgpu"]:["--enable-unsafe-webgpu","--use-angle=swiftshader","--no-sandbox"]});
try{
 const page=await browser.newPage();await page.route("http://127.0.0.1:19173/**",r=>r.fulfill({contentType:"text/html",body:"<!doctype html>"}));await page.goto("http://127.0.0.1:19173/");
 const result=await page.evaluate(async variants=>{
  const adapter=await navigator.gpu.requestAdapter(),tsOK=adapter.features.has("timestamp-query");const device=await adapter.requestDevice({requiredFeatures:tsOK?["timestamp-query"]:[]});
  let seed=14791;const rnd=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  const levels=[],texels=[];for(let i=0;i<7;i++){const n=64>>i;levels.push(n,n,texels.length/4,0);for(let k=0;k<n*n*4;k++)texels.push(Math.floor(rnd()*0x7c00)|(rnd()<.5?0x8000:0));}
  const count=32768,q=new Float32Array(count*23*4);for(let i=0;i<count;i++){q[i*92]=rnd()*1.6-.3;q[i*92+1]=rnd()*1.6-.3;q[i*92+2]=rnd()*8-1;}
  const mk=(a,usage)=>{const b=device.createBuffer({size:a.byteLength,usage:usage|GPUBufferUsage.COPY_DST});device.queue.writeBuffer(b,0,a);return b;};
  const query=mk(q,GPUBufferUsage.STORAGE),texture=mk(new Uint32Array(texels),GPUBufferUsage.STORAGE),level=mk(new Uint32Array(levels),GPUBufferUsage.STORAGE);
  const output=device.createBuffer({size:count*48,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_SRC}),read=device.createBuffer({size:output.size,usage:GPUBufferUsage.MAP_READ|GPUBufferUsage.COPY_DST});
  const qs=tsOK?device.createQuerySet({type:"timestamp",count:2}):null,resolve=tsOK?device.createBuffer({size:256,usage:GPUBufferUsage.QUERY_RESOLVE|GPUBufferUsage.COPY_SRC}):null,ts=tsOK?device.createBuffer({size:16,usage:GPUBufferUsage.MAP_READ|GPUBufferUsage.COPY_DST}):null;
  const pipelines=[];
  for(const code of variants){const m=device.createShaderModule({code});const info=await m.getCompilationInfo();if(info.messages.some(x=>x.type==="error"))throw Error(info.messages.map(x=>x.message).join("\n"));const p=await device.createComputePipelineAsync({layout:"auto",compute:{module:m,entryPoint:"halfSourceWitness"}});pipelines.push({p,g:device.createBindGroup({layout:p.getBindGroupLayout(0),entries:[query,texture,level,output].map((buffer,binding)=>({binding,resource:{buffer}}))})});}
  async function draw(i,copy=false){const start=performance.now(),enc=device.createCommandEncoder(),pass=enc.beginComputePass(qs?{timestampWrites:{querySet:qs,beginningOfPassWriteIndex:0,endOfPassWriteIndex:1}}:{});pass.setPipeline(pipelines[i].p);pass.setBindGroup(0,pipelines[i].g);pass.dispatchWorkgroups(count/64);pass.end();if(copy)enc.copyBufferToBuffer(output,0,read,0,output.size);if(qs){enc.resolveQuerySet(qs,0,2,resolve,0);enc.copyBufferToBuffer(resolve,0,ts,0,16);}device.queue.submit([enc.finish()]);await device.queue.onSubmittedWorkDone();let t=performance.now()-start;if(qs){await ts.mapAsync(GPUMapMode.READ);const a=new BigUint64Array(ts.getMappedRange());t=Number(a[1]-a[0])/1e6;ts.unmap();}return t;}
  const words=[];for(let i=0;i<2;i++){await draw(i,true);await read.mapAsync(GPUMapMode.READ);words.push(new Uint32Array(read.getMappedRange().slice(0)));read.unmap();}
  let differences=0;for(let i=0;i<words[0].length;i++)if(words[0][i]!==words[1][i])differences++;
  const times=[[],[]];for(let j=0;j<14;j++)for(const i of j%2?[1,0]:[0,1]){const t=await draw(i);if(j>=2)times[i].push(t);}
  const median=times.map(t=>{const x=t.slice().sort((a,b)=>a-b);return (x[5]+x[6])/2;});device.destroy();return {vendor:adapter.info.vendor,architecture:adapter.info.architecture,isFallbackAdapter:adapter.info.isFallbackAdapter,tsOK,count,words:words[0].length,differences,median,times};
 },variants);
 assert.equal(result.differences,0);
 if(native){assert.equal(result.vendor,"apple");assert.equal(result.isFallbackAdapter,false);assert.equal(result.timestamp??result.tsOK,true);}
 console.log(JSON.stringify(result));
}finally{await browser.close();}

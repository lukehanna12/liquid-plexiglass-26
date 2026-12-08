import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {chromium} from "playwright";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
function fn(s,name){
 const a=s.indexOf("fn "+name+"(");assert.ok(a>=0,name);
 let b=s.indexOf("{",a),n=1,i=b+1;for(;n;i++){if(s[i]==="{")n++;else if(s[i]==="}")n--;assert.ok(i<s.length);}
 return s.slice(a,i);
}
import {optimizeGpuShader} from "../web/gpu-batch.mjs";
const old=read("web/half-sampler.wgsl"),now=optimizeGpuShader(old);
assert.notEqual(old,now);
const normalize=s=>s.replaceAll("halfAlign","align").replaceAll("HalfAligned","Aligned");
for(const p of ["web/air-optics.wgsl","web/native-compositor.wgsl"])assert.equal(normalize(fn(optimizeGpuShader(read(p)),"halfAlign")),fn(now,"align"),p);
const variants=[old,now].map(s=>"struct Aligned {sum:i32,exponent:i32}\n"+fn(s,"align"));
const native=process.env.LP_NATIVE==="1";
const browser=await chromium.launch({...(process.env.LP_BROWSER?{executablePath:process.env.LP_BROWSER}:{channel:"chromium"}),headless:true,args:native?["--enable-unsafe-webgpu"]:["--enable-unsafe-webgpu","--use-angle=swiftshader","--no-sandbox"]});
try{
 const page=await browser.newPage();
 await page.route("http://127.0.0.1:19173/**",r=>r.fulfill({contentType:"text/html",body:"<!doctype html>"}));await page.goto("http://127.0.0.1:19173/");
 const result=await page.evaluate(async variants=>{
  const adapter=await navigator.gpu.requestAdapter(),timestamp=adapter.features.has("timestamp-query"),device=await adapter.requestDevice({requiredFeatures:timestamp?["timestamp-query"]:[]});
  let seed=0x123fed;const rnd=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed;};
  const count=65536;
  // All binary16 words, with mixed signed finite taps, invalid words,
  // dormant lanes and bounded Q16 weights.
  const input=new Uint32Array(count*8);
  for(let i=0;i<count;i++){
   const j=i*8;
   input.set([i,rnd()&65535,rnd()&65535,i%11?rnd()&65535:65536+(rnd()&65535),i%7?rnd()%65537:0,rnd()%65537,rnd()%65537,rnd()%65537],j);
  }
  const src=device.createBuffer({size:input.byteLength,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST});device.queue.writeBuffer(src,0,input);
  const out=device.createBuffer({size:count*16,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_SRC}),read=device.createBuffer({size:out.size,usage:GPUBufferUsage.MAP_READ|GPUBufferUsage.COPY_DST});
  const qs=timestamp?device.createQuerySet({type:"timestamp",count:2}):null,resolve=timestamp?device.createBuffer({size:256,usage:GPUBufferUsage.QUERY_RESOLVE|GPUBufferUsage.COPY_SRC}):null,ts=timestamp?device.createBuffer({size:16,usage:GPUBufferUsage.MAP_READ|GPUBufferUsage.COPY_DST}):null;
  const main="@group(0) @binding(0) var<storage,read> src:array<vec4<u32>>; @group(0) @binding(1) var<storage,read_write> dst:array<vec4<u32>>; @compute @workgroup_size(64) fn main(@builtin(global_invocation_id) gid:vec3<u32>){let i=gid.x;let a=align(src[i*2u],src[i*2u+1u]);dst[i]=vec4<u32>(bitcast<u32>(a.sum),bitcast<u32>(a.exponent),0u,0u);}";
  const ps=[];for(const code of variants){const m=device.createShaderModule({code:code+"\n"+main});const info=await m.getCompilationInfo();if(info.messages.some(x=>x.type==="error"))throw Error(info.messages.map(x=>x.message).join("\n"));const p=await device.createComputePipelineAsync({layout:"auto",compute:{module:m,entryPoint:"main"}});ps.push({p,g:device.createBindGroup({layout:p.getBindGroupLayout(0),entries:[{binding:0,resource:{buffer:src}},{binding:1,resource:{buffer:out}}]})});}
  async function draw(i,copy=false){const start=performance.now(),enc=device.createCommandEncoder(),pass=enc.beginComputePass(qs?{timestampWrites:{querySet:qs,beginningOfPassWriteIndex:0,endOfPassWriteIndex:1}}:{});pass.setPipeline(ps[i].p);pass.setBindGroup(0,ps[i].g);pass.dispatchWorkgroups(count/64);pass.end();if(copy)enc.copyBufferToBuffer(out,0,read,0,out.size);if(qs){enc.resolveQuerySet(qs,0,2,resolve,0);enc.copyBufferToBuffer(resolve,0,ts,0,16);}device.queue.submit([enc.finish()]);await device.queue.onSubmittedWorkDone();let t=performance.now()-start;if(qs){await ts.mapAsync(GPUMapMode.READ);const a=new BigUint64Array(ts.getMappedRange());t=Number(a[1]-a[0])/1e6;ts.unmap();}return t;}
  const words=[];for(let i=0;i<2;i++){await draw(i,true);await read.mapAsync(GPUMapMode.READ);words.push(new Uint32Array(read.getMappedRange().slice(0)));read.unmap();}
  let differences=0,first=null;for(let i=0;i<words[0].length;i++)if(words[0][i]!==words[1][i]){differences++;if(!first)first={i,a:words[0][i],b:words[1][i]};}
  const times=[[],[]];for(let j=0;j<14;j++)for(const i of j%2?[1,0]:[0,1]){const t=await draw(i);if(j>=2)times[i].push(t);}
  const median=times.map(t=>{const x=t.slice().sort((a,b)=>a-b);return (x[5]+x[6])/2;});device.destroy();return {vendor:adapter.info.vendor,architecture:adapter.info.architecture,isFallbackAdapter:adapter.info.isFallbackAdapter,timestamp,count,words:count*2,transportWords:count*4,differences,first,median,times};
 },variants);
 assert.equal(result.differences,0,JSON.stringify(result.first));
 if(native){assert.equal(result.vendor,"apple");assert.equal(result.isFallbackAdapter,false);assert.equal(result.timestamp??result.tsOK,true);}
 console.log(JSON.stringify(result));
}finally{await browser.close();}

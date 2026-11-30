import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {chromium} from "playwright";
import {startServer} from "./serve.mjs";
import {cases} from "../web/bgra8-trilinear-fixtures.mjs";
const native=process.env.LP_NATIVE==="1";
const server=await startServer();let browser;
try{
 browser=await chromium.launch({channel:"chromium",headless:!native,args:native?[]:["--enable-unsafe-webgpu","--use-angle=swiftshader","--no-sandbox"]});
 const page=await browser.newPage();await page.goto(server.url+"/demo/test.html");
 const result=await page.evaluate(async cases=>{
  const {AirMipSource}=await import("/web/air-mip-source.mjs");
  const {trilinearHeldout}=await import("/web/bgra8-sampler.mjs");
  const {setBinary16LE}=await import("/web/binary16.mjs");
  const adapter=await navigator.gpu.requestAdapter({powerPreference:"high-performance"});if(!adapter)throw Error("WebGPU unavailable");
  const device=await adapter.requestDevice();
  try{
   const module=device.createShaderModule({code:await (await fetch("/web/air-optics.wgsl")).text()});
   const info=await module.getCompilationInfo(),errors=info.messages.filter(m=>m.type==="error");if(errors.length)throw Error(errors.map(m=>m.message).join("\n"));
   const pipeline=await device.createComputePipelineAsync({layout:"auto",compute:{module,entryPoint:"bgra8Witness"}});
   const outputs=[];
   for(const [k,w,h,n] of cases){
    const {levels,points}=trilinearHeldout(w,h,k,n);
    const {words,meta}=AirMipSource.fromBGRA8Bytes(levels).transport();
    const queries=new Float32Array(n*92);for(let j=0;j<n;j++)queries.set(points.subarray(j*4,j*4+3),j*92);
    const buffers=[];
    const make=(array,usage)=>{const b=device.createBuffer({size:array.byteLength,usage,mappedAtCreation:true});new Uint8Array(b.getMappedRange()).set(new Uint8Array(array.buffer,array.byteOffset,array.byteLength));b.unmap();buffers.push(b);return b;};
    try{
     const input=make(queries,GPUBufferUsage.STORAGE),source=make(words,GPUBufferUsage.STORAGE),mips=make(meta,GPUBufferUsage.STORAGE);
     const size=n*12*4,out=device.createBuffer({size,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_SRC}),read=device.createBuffer({size,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ});buffers.push(out,read);
     const bind=device.createBindGroup({layout:pipeline.getBindGroupLayout(0),entries:[input,source,mips,out].map((buffer,binding)=>({binding,resource:{buffer}}))});
     const encoder=device.createCommandEncoder(),pass=encoder.beginComputePass();pass.setPipeline(pipeline);pass.setBindGroup(0,bind);pass.dispatchWorkgroups(Math.ceil(n/64));pass.end();encoder.copyBufferToBuffer(out,0,read,0,size);device.queue.submit([encoder.finish()]);
     await read.mapAsync(GPUMapMode.READ);const values=new Float32Array(read.getMappedRange()),bytes=new ArrayBuffer(n*8),view=new DataView(bytes);
     for(let j=0;j<n;j++)for(let c=0;c<4;c++)setBinary16LE(view,j*8+c*2,values[j*12+c]);
     read.unmap();outputs.push(Array.from(new Uint8Array(bytes)));
    }finally{buffers.forEach(b=>b.destroy());}
   }
   return {outputs,adapter:{vendor:adapter.info.vendor,architecture:adapter.info.architecture,isFallbackAdapter:adapter.info.isFallbackAdapter}};
  }finally{device.destroy();}
 },cases);
 for(let i=0;i<cases.length;i++)assert.equal(createHash("sha256").update(Uint8Array.from(result.outputs[i])).digest("hex"),cases[i][4],"WGSL production sampler vs native "+cases[i][0]);
 if(native)assert.ok(!result.adapter.isFallbackAdapter&&/apple/i.test(JSON.stringify(result.adapter)));
 console.log(JSON.stringify({nativeCases:cases.length,nativeHalfLanes:cases.reduce((a,c)=>a+c[3]*4,0),adapter:result.adapter,mismatches:0}));
}finally{await browser?.close();await server.close();}

import assert from "node:assert/strict";
import {chromium} from "playwright";
import {readFile,writeFile,mkdir} from "node:fs/promises";
import {startServer} from "./serve.mjs";
import {specializePointSampling} from "../benchmarks/point-specialization.mjs";
import {specializeInteriorPoint} from "../benchmarks/interior-point-specialization.mjs";
const native=process.env.LP_NATIVE==="1";
const first=specializePointSampling(await readFile("benchmarks/baseline-continuous.wgsl","utf8"));
const vector=await readFile("web/vector-path.wgsl","utf8");
const probe=`
@compute @workgroup_size(64)
fn probePoints(@builtin(global_invocation_id) gid:vec3<u32>){
 let i=gid.x;if(i<arrayLength(&queries)){
  let q=queries[i];let s=pointSource(q.source.xy,vec2<i32>(q.sourceCell.xy));
  results[i]=Result(s,vec4<f32>(0),vec4<f32>(0),vec4<f32>(0));
 }
}
`;
const server=await startServer();let browser;
try{
 browser=await chromium.launch({channel:"chromium",headless:!native,args:native?[]:["--enable-unsafe-webgpu","--use-angle=swiftshader","--no-sandbox"]});
 const page=await browser.newPage();await page.goto(server.url+"/demo/test.html");
 const report=await page.evaluate(async ({a,b})=>{
  const adapter=await navigator.gpu.requestAdapter();if(!adapter)throw Error("GPU unavailable");
  const device=await adapter.requestDevice();
  try{
   const pipelines=[];
   for(const code of [a,b]){
    const module=device.createShaderModule({code});const info=await module.getCompilationInfo();
    if(info.messages.some(x=>x.type==="error"))throw Error(info.messages.map(x=>x.message).join("; "));
    pipelines.push(await device.createComputePipelineAsync({layout:"auto",compute:{module,entryPoint:"probePoints"}}));
   }
   function make(data,usage){const buffer=device.createBuffer({size:data.byteLength,usage,mappedAtCreation:true});new Uint8Array(buffer.getMappedRange()).set(new Uint8Array(data.buffer,data.byteOffset,data.byteLength));buffer.unmap();return buffer;}
   let words=0,mismatches=0,queries=0;const grids=[];
   for(const [w,h] of [[1,1],[1,19],[17,1],[2,2],[17,19],[257,31]]){
    const texels=Float32Array.from({length:w*h*4},(_,i)=>((i*7919%65521)-32760)/32);
    const inputs=[];const fractions=[0,2**-24,.125,.5,.9999999403953552,1,-(2**-25),-.125,2.75];
    const xs=[-1048576,-2,-1,0,1,Math.max(0,w-2),w-1,w,w+1,1048576],ys=[-1048576,-2,-1,0,1,Math.max(0,h-2),h-1,h,h+1,1048576];
    for(const x of xs)for(const y of ys)for(const fx of fractions)for(const fy of fractions){
     const q=new Float32Array(56);q[12]=fx;q[13]=fy;q[52]=x;q[53]=y;inputs.push(q);
    }
    const data=new Float32Array(inputs.length*56);inputs.forEach((q,i)=>data.set(q,i*56));
    const q=make(data,GPUBufferUsage.STORAGE),src=make(texels,GPUBufferUsage.STORAGE),meta=make(new Float32Array([w,h,0,0,1,1,0,1]),GPUBufferUsage.UNIFORM);
    const size=inputs.length*64,out=device.createBuffer({size,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_SRC});
    const read=device.createBuffer({size,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ});
    let old;
    try{
     for(const pipeline of pipelines){
      const bind=device.createBindGroup({layout:pipeline.getBindGroupLayout(0),entries:[[0,q],[1,src],[2,meta],[3,out]].map(([binding,buffer])=>({binding,resource:{buffer}}))});
      const enc=device.createCommandEncoder(),pass=enc.beginComputePass();pass.setPipeline(pipeline);pass.setBindGroup(0,bind);pass.dispatchWorkgroups(Math.ceil(inputs.length/64));pass.end();enc.copyBufferToBuffer(out,0,read,0,size);device.queue.submit([enc.finish()]);await read.mapAsync(GPUMapMode.READ);
      const values=new Uint32Array(read.getMappedRange()).slice();read.unmap();
      if(!old)old=values;else for(let i=0;i<values.length;i+=16)for(let j=0;j<4;j++){words++;if(old[i+j]!==values[i+j])mismatches++;}
     }
    }finally{for(const x of [q,src,meta,out,read])x.destroy();}
    queries+=inputs.length;grids.push({width:w,height:h,queries:inputs.length});
   }
   return {adapter:{vendor:adapter.info.vendor,architecture:adapter.info.architecture,isFallbackAdapter:adapter.info.isFallbackAdapter},queries,words,mismatches,grids};
  }finally{device.destroy();}
 },{a:vector+"\n"+first+probe,b:vector+"\n"+specializeInteriorPoint(first)+probe});
 report.native=native;report.scope="Direct signed/HDR point-sampling controls; fractional endpoints, clamped borders, degenerate dimensions and extreme bounded cells.";
 if(native)assert.ok(report.adapter.vendor==="apple"&&!report.adapter.isFallbackAdapter);
 assert.equal(report.queries,48600);assert.equal(report.words,194400);assert.equal(report.mismatches,0);
 await mkdir("benchmark-output",{recursive:true});await writeFile("benchmark-output/interior-edge-"+(native?"apple":"swiftshader")+".json",JSON.stringify(report,null,2)+"\n");console.log(JSON.stringify(report));
}finally{await browser?.close();await server.close();}

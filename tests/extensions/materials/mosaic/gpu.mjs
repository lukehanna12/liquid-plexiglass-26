import assert from "node:assert/strict";
import {chromium} from "playwright";
import {startServer} from "../../../../scripts/serve.mjs";
import {evaluateMosaic,mosaicBackdropWeights,mosaicProbePositions} from "../../../../web/extensions/materials/mosaic/index.mjs";
import {cases} from "./cases.mjs";
const native=process.env.LP_NATIVE==="1",server=await startServer();let browser;
try{
 const points=cases(),expected=points.map(evaluateMosaic);
 browser=await chromium.launch({...(process.env.LP_BROWSER?{executablePath:process.env.LP_BROWSER}:{channel:"chromium"}),headless:true,args:native?["--enable-unsafe-webgpu"]:["--enable-unsafe-webgpu","--use-angle=swiftshader","--no-sandbox"]});
 const page=await browser.newPage();await page.goto(server.url+"/demo/test.html");
 const samples=[Array(9).fill([0,0,0]),Array(9).fill([1,1,1]),Array(9).fill([.43,.51,.64]),Array.from({length:9},(_,i)=>[i/8,.6-i/20,.31]),Array.from({length:9},(_,i)=>Array(3).fill(i%2)),Array.from({length:9},(_,i)=>[.4+i*.02,.45+i*.02,.5+i*.02])];
 const report=await page.evaluate(async ({points,samples})=>{
  const m=await import("/web/extensions/materials/mosaic/index.mjs"),gpu=await m.createMosaicEvaluator();
  try{
   const values=await gpu.evaluate(points),neutral={...points[0],untinted:[.125,.5,.875],tint:[1,1,1,1]};
   const [white,zero]=await gpu.evaluate([neutral,{...neutral,tint:[.2,.3,.4,0]}]);
   const invalid=await gpu.evaluate([]).then(()=>false,()=>true);
   const pair=await Promise.all([gpu.evaluate(points.slice(0,16)),gpu.evaluate(points.slice(16,32))]);
   // Exercise the composable backdrop classifier, including normalized
   // probe positions, on the GPU independently of the point evaluator.
   const adapter=await navigator.gpu.requestAdapter(),device=await adapter.requestDevice();
   let weights,probes;
   try{
    const code=await m.loadMosaicShader()+`
    @group(0) @binding(0) var<storage,read> rows:array<vec4<f32>>;
    @group(0) @binding(1) var<storage,read_write> result:array<vec4<f32>>;
    @compute @workgroup_size(1) fn main(@builtin(global_invocation_id) id:vec3<u32>){
     var a:array<vec3<f32>,9>;
     for(var j=0u;j<9u;j++){a[j]=rows[id.x*9u+j].rgb;}
     result[id.x]=vec4<f32>(mosaicBackdropWeights(a),1.0);
     if(id.x==0u){for(var j=0u;j<9u;j++){result[arrayLength(&rows)/9u+j]=vec4<f32>(mosaicProbe(j),0.0,1.0);}}
    }`;
    const module=device.createShaderModule({code}),pipeline=await device.createComputePipelineAsync({layout:"auto",compute:{module,entryPoint:"main"}});
    const data=Float32Array.from(samples.flatMap(row=>row.flatMap(c=>[...c,0]))),bytes=(samples.length+9)*16;
    const ib=device.createBuffer({size:data.byteLength,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST}),ob=device.createBuffer({size:bytes,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_SRC}),rb=device.createBuffer({size:bytes,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ});
    try{
     device.queue.writeBuffer(ib,0,data);const bind=device.createBindGroup({layout:pipeline.getBindGroupLayout(0),entries:[{binding:0,resource:{buffer:ib}},{binding:1,resource:{buffer:ob}}]});
     const cmd=device.createCommandEncoder(),pass=cmd.beginComputePass();pass.setPipeline(pipeline);pass.setBindGroup(0,bind);pass.dispatchWorkgroups(samples.length);pass.end();cmd.copyBufferToBuffer(ob,0,rb,0,bytes);device.queue.submit([cmd.finish()]);await rb.mapAsync(GPUMapMode.READ);
     const f=new Float32Array(rb.getMappedRange());weights=Array.from({length:samples.length},(_,i)=>Array.from(f.subarray(i*4,i*4+3)));probes=Array.from({length:9},(_,i)=>Array.from(f.subarray((samples.length+i)*4,(samples.length+i)*4+2)));
    }finally{ib.destroy();ob.destroy();rb.destroy();}
    // An evaluator created on a borrowed device must leave it usable.
    const borrowed=await m.createMosaicEvaluator({device});await borrowed.evaluate(points.slice(0,1));borrowed.dispose();
    if(!(await borrowed.evaluate(points.slice(0,1)).then(()=>false,()=>true)))throw Error("Disposed evaluator still usable");
    const probe=device.createBuffer({size:4,usage:GPUBufferUsage.COPY_DST});probe.destroy();
   }finally{device.destroy();}
   return {values,white,zero,invalid,pair,adapter:gpu.adapter,weights,probes};
  }finally{gpu.dispose();}
 },{points,samples});
 let max=0;for(let i=0;i<points.length;i++)for(let k=0;k<3;k++){const d=Math.abs(report.values[i][k]-expected[i][k]);max=Math.max(max,d);assert.ok(d<.002,JSON.stringify({i,k,d,point:points[i],actual:report.values[i],expected:expected[i]}));}
 assert.deepEqual(report.white,[.125,.5,.875]);assert.deepEqual(report.zero,report.white);assert.ok(report.invalid);assert.deepEqual(report.pair.flat(),report.values.slice(0,32));
 for(let i=0;i<samples.length;i++)for(let j=0;j<3;j++)assert.ok(Math.abs(report.weights[i][j]-mosaicBackdropWeights(samples[i])[j])<.00001);
 for(let i=0;i<9;i++)for(let j=0;j<2;j++)assert.ok(Math.abs(report.probes[i][j]-mosaicProbePositions[i][j])<.000001);
 if(native)assert.ok(report.adapter.vendor==="apple"&&!report.adapter.isFallbackAdapter);
 console.log(JSON.stringify({extension:"Mosaic",adapter:report.adapter,cases:points.length,maxAbsoluteError:max,neutralIdentity:true,concurrent:true}));
}finally{await browser?.close();await server.close();}

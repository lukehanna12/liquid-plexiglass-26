import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {mkdir,writeFile} from "node:fs/promises";
import {chromium} from "playwright";
import {startServer} from "./serve.mjs";
const root=new URL("../evidence/qualification/native-material-v1/",import.meta.url);
const rows=readFileSync(new URL("chains.tsv",root),"utf8").trim().split("\n").map(r=>r.split("\t"));
const shader=readFileSync(new URL("../native/material-v1/BlurWord.wgsl",import.meta.url),"utf8");
const native=process.env.LP_NATIVE==="1",server=await startServer();let browser;
try{
 browser=await chromium.launch({channel:"chromium",headless:!native||process.env.LP_NATIVE_HEADLESS==="1",args:native?[]:["--enable-unsafe-webgpu","--use-angle=swiftshader","--no-sandbox"]});
 const page=await browser.newPage();await page.goto(server.url+"/demo/test.html");
 const result=await page.evaluate(async({rows,shader})=>{
  const {nativeAppKitInactiveMaterial,nativeMaterialBlurChain,nativeBindMaterialBlurWord,decodeAirBackgroundUniforms,Glass,glassEffect,AirMipSource,renderAirFrame}=await import("/web/index.mjs");
  const adapter=await navigator.gpu.requestAdapter();if(!adapter)throw Error("No GPU");
  const info={vendor:adapter.info.vendor,architecture:adapter.info.architecture,isFallbackAdapter:adapter.info.isFallbackAdapter};
  const hex=s=>Uint8Array.from(s.match(/../g),x=>parseInt(x,16));
  const uint=s=>new DataView(hex(s).buffer).getUint32(0,true);
  const bits=x=>{const b=new DataView(new ArrayBuffer(4));b.setFloat32(0,x,true);return b.getUint32(0,true);};
  const inputs=[],expected=[],unique=new Map();
  for(const [id,style,scheme,...v] of rows){
   const rect=v.slice(0,4).map(Number),readbackAffine=v.slice(4,8).map(Number);
   const [helperWidth,helperHeight,globalMipGate]=v.slice(8,11).map(Number);
   const m=nativeAppKitInactiveMaterial(style,scheme,rect),radius=m.material.filter.blurRadius;
   const q=nativeMaterialBlurChain({radius,otherRadius:radius,rawLayerScale:m.rawLayerScale,rendererReciprocal:0,helperWidth,helperHeight,readbackAffine,globalMipGate});
   inputs.push(bits(q.groupRadius),bits(q.renderTransformScale*q.selectedSurfaceScale));
   expected.push(uint(v[19]),uint(v[20]));
   const template=hex(v[21]);template.fill(0xff,88,92);
   const bytes=nativeBindMaterialBlurWord(template,q.blurWordBits);
   const original=hex(v[21]);if(bytes.some((v,i)=>v!==original[i]))throw Error("Encoder mismatch");
   if(!unique.has(id))unique.set(id,{style,bytes,q,rect});
  }
  const device=await adapter.requestDevice(),buffers=[];
  try{
   const a=Uint32Array.from(inputs),i=device.createBuffer({size:a.byteLength,usage:GPUBufferUsage.STORAGE,mappedAtCreation:true});new Uint32Array(i.getMappedRange()).set(a);i.unmap();buffers.push(i);
   const size=expected.length*4,o=device.createBuffer({size,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_SRC}),r=device.createBuffer({size,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ});buffers.push(o,r);
   const m=device.createShaderModule({code:shader}),p=await device.createComputePipelineAsync({layout:"auto",compute:{module:m,entryPoint:"materialWord"}});
   const bg=device.createBindGroup({layout:p.getBindGroupLayout(0),entries:[{binding:0,resource:{buffer:i}},{binding:1,resource:{buffer:o}}]});
   const e=device.createCommandEncoder(),pass=e.beginComputePass();pass.setPipeline(p);pass.setBindGroup(0,bg);pass.dispatchWorkgroups(Math.ceil(rows.length/64));pass.end();e.copyBufferToBuffer(o,0,r,0,size);device.queue.submit([e.finish()]);
   await r.mapAsync(GPUMapMode.READ);const actual=new Uint32Array(r.getMappedRange()).slice();r.unmap();
   if(actual.some((v,i)=>v!==expected[i]))throw Error("Binary32 material word mismatch");
  }finally{buffers.forEach(b=>b.destroy());device.destroy();}
  // Feed the exact patched word through the existing AIR consumer with
  // independently provided synthetic source/EDR. No native texture claim.
  const source=AirMipSource.fromHalfWords([{width:64,height:64,words:Array.from({length:4096},(_,i)=>[0x3000+(i%16)*32,0x3800+(i%8)*32,0x3a00,0x3c00]).flat()}]);
  let max=0,channels=0,frames=0;
  for(const {style,bytes,q,rect} of unique.values()){
   const {uniforms,bleed}=decodeAirBackgroundUniforms(bytes,{layout:"sdf264",edr:1});
   if(bits(uniforms.blurWord)!==q.blurWordBits)throw Error("Consumer word mismatch");
   const surface=glassEffect({rect:[0,0,rect[2],rect[3]],shape:"capsule",glass:Glass[style]});
   for(const density of [1,2]){
    const view={width:8,height:6,origin:[0,0],samples:2,magnification:density},opts={sourceRect:[-8,-8,256,256],bleed,shadowOffset:uniforms.shadowOffset};
    const cpu=await renderAirFrame(surface,source,uniforms,view,{...opts,backend:"cpu"}),gpu=await renderAirFrame(surface,source,uniforms,view,{...opts,backend:"gpu"});
    if(gpu.backend!=="gpu"||cpu.rgba.length!==gpu.rgba.length)throw Error("Invalid GPU consumer");
    for(let j=0;j<cpu.rgba.length;j++){max=Math.max(max,Math.abs(cpu.rgba[j]-gpu.rgba[j]));channels++;}
    frames++;
   }
  }
  return {adapter:info,exactBinary32Words:expected.length,encoderBindings:rows.length,frames,channels,max,scope:"explicit CPU material operands and captured word transport; synthetic AIR source and portable GPU consumer"};
 },{rows,shader});
 if(native)assert.ok(result.adapter.vendor==="apple"&&!result.adapter.isFallbackAdapter);
 assert.equal(result.exactBinary32Words,72);assert.equal(result.encoderBindings,36);assert.equal(result.frames,24);assert.ok(result.max<2e-4,JSON.stringify(result));
 await mkdir("benchmark-output",{recursive:true});await writeFile("benchmark-output/native-material-v1-gpu.json",JSON.stringify(result,null,2)+"\n");console.log(JSON.stringify(result));
}finally{await browser?.close();await server.close();}

import assert from "node:assert/strict";
import {chromium} from "playwright";
import {startServer} from "./serve.mjs";
import {gpuFixtures} from "./foreground-v1-fixtures.mjs";
import {readFileSync,writeFileSync,mkdirSync} from "node:fs";
import {createHash} from "node:crypto";
const native=process.env.LP_NATIVE==="1";
if(native&&(process.platform!=="darwin"||process.arch!=="arm64"))throw Error("Apple silicon required");
const server=await startServer();let browser;
try{
 browser=await chromium.launch({channel:"chromium",headless:true,args:native?[]:["--enable-unsafe-webgpu","--use-angle=swiftshader","--no-sandbox"]});
 const page=await browser.newPage();await page.goto(server.url+"/demo/test.html");
 // A direct, independent fused-then-half arithmetic witness on the actual
 // production helper, not a second optical implementation sharing its code.
 const accumulation=await page.evaluate(async()=>{
  const {binary16Bits,decodeBinary16}=await import("/web/binary16.mjs");
  const {nativeFma32}=await import("/web/native-field.mjs");
  const f=Math.fround,third=f(1/3),weights=new Set();
  let k=1;
  for(let i=0;i<3;i++,k=f(k-third)){weights.add(k);weights.add(f(1-k));}
  k=0;for(let i=0;i<4;i++,k=f(k+third)){weights.add(k);weights.add(f(1-k));}
  const w=[...weights].filter(x=>x>0&&x<1);
  const rows=[[new Float32Array(new Uint32Array([0x3f2aaaac]).buffer)[0],decodeBinary16(14389),decodeBinary16(12602)]];
  let seed=0xc001d00d;
  const next=()=>{seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return seed>>>0;};
  const halfWord=()=>{const n=next()&65535;return decodeBinary16(((n>>10)&31)===31?n^0x0400:n);};
  for(let i=0;i<8192;i++)rows.push([w[i%w.length],halfWord(),halfWord()]);
  const adapter=await navigator.gpu.requestAdapter({powerPreference:"high-performance"}),device=await adapter.requestDevice();
  const owned=[];
  try{
   const source=await(await fetch("/web/air-optics.wgsl")).text();
   const module=device.createShaderModule({code:source+`\n@compute @workgroup_size(64) fn accumulationWitness(@builtin(global_invocation_id) gid:vec3<u32>){if(gid.x<arrayLength(&queries)){let p=queries[gid.x].point;results[gid.x].rgba=vec4<f32>(fgAccumulate(p.x,p.y,p.z),0.0,0.0,0.0);}}\n`});
   const pipeline=await device.createComputePipelineAsync({layout:"auto",compute:{module,entryPoint:"accumulationWitness"}});
   const input=new Float32Array(rows.length*92);rows.forEach((r,i)=>input.set(r,92*i));
   const size=rows.length*48;
   const a=device.createBuffer({size:input.byteLength,usage:GPUBufferUsage.STORAGE,mappedAtCreation:true});owned.push(a);new Float32Array(a.getMappedRange()).set(input);a.unmap();
   const b=device.createBuffer({size,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_SRC});owned.push(b);
   const read=device.createBuffer({size,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ});owned.push(read);
   const bind=device.createBindGroup({layout:pipeline.getBindGroupLayout(0),entries:[{binding:0,resource:{buffer:a}},{binding:3,resource:{buffer:b}}]});
   const encoder=device.createCommandEncoder(),pass=encoder.beginComputePass();pass.setPipeline(pipeline);pass.setBindGroup(0,bind);pass.dispatchWorkgroups(Math.ceil(rows.length/64));pass.end();encoder.copyBufferToBuffer(b,0,read,0,size);device.queue.submit([encoder.finish()]);await read.mapAsync(GPUMapMode.READ);
   const got=new Float32Array(read.getMappedRange()),residuals=[];
   rows.forEach((r,i)=>{const actual=binary16Bits(got[i*12]),expected=binary16Bits(nativeFma32(...r));if(actual!==expected)residuals.push([i,r,actual,expected]);});
   read.unmap();
   return {cases:rows.length,exact:rows.length-residuals.length,residuals,adapter:{vendor:adapter.info.vendor,architecture:adapter.info.architecture,isFallbackAdapter:adapter.info.isFallbackAdapter}};
  }finally{owned.forEach(b=>b.destroy());device.destroy();}
 });
 console.log(JSON.stringify({accumulationWitness:accumulation}));
 assert.equal(accumulation.cases,8193);assert.equal(accumulation.residuals.length,0);
 if(native)assert.ok(accumulation.adapter.vendor==="apple"&&!accumulation.adapter.isFallbackAdapter);
 const groups=new Map();
 for(const r of gpuFixtures()){
  const k=JSON.stringify(r.levels);
  if(!groups.has(k))groups.set(k,[]);groups.get(k).push(r);
 }
 let words=0,cases=0,adapter,residuals=[];
 for(const rs of groups.values()){
  const report=await page.evaluate(async({levels,rows})=>{
   const {AirMipSource,createAirOpticsEvaluator,decodeNativeBindingV1,unpackNativeBindingV1}=await import("/web/index.mjs");
   const {binary16Bits}=await import("/web/binary16.mjs");
   const gpu=await createAirOpticsEvaluator(AirMipSource.fromHalfWords(levels));
   let words=0,residuals=[];
   try{
    for(const r of rows){
     const bytes=Uint8Array.from(r.hex.match(/../g),x=>parseInt(x,16));
     const route={layout:"sdf128",edrWord:r.edrWord,bleedPositive:null,nativeFiniteForeground:true};
     const out=await gpu.evaluateBinding(r.points,bytes,route);
     const u=decodeNativeBindingV1(unpackNativeBindingV1(bytes,"sdf128"),route).foreground;
     const normalized=await gpu.evaluateForeground(r.points,u);
     for(let i=0;i<out.length;i++)for(let j=0;j<4;j++){
      const a=binary16Bits(out[i].rgba[j]),b=r.want[i][j],n=binary16Bits(normalized[i][j]);
      if(a!==b||n!==b)residuals.push([r.name,i,j,a,n,b]);words++;
     }
    }
    return {words,residuals,adapter:gpu.adapter};
   }finally{gpu.dispose();}
  },{levels:rs[0].levels,rows:rs.map(({levels,...r})=>r)});
  words+=report.words;cases+=rs.length;residuals.push(...report.residuals);adapter=report.adapter;
 }
 if(native)assert.ok(adapter.vendor==="apple"&&!adapter.isFallbackAdapter);
 const result={native,adapter,cases,words,exact:words-residuals.length,residuals,accumulationWitness:accumulation,shaderSHA256:createHash("sha256").update(readFileSync(new URL("../web/air-optics.wgsl",import.meta.url))).digest("hex"),scope:"Explicit resolved finite foreground, raw binding and normalized GPU path; not automatic geometry or compositor lineage"};
 console.log(JSON.stringify({...result,residuals:residuals.slice(0,20),residualCount:residuals.length}));
 if(process.env.LP_FOREGROUND_V1_EVIDENCE)writeFileSync(process.env.LP_FOREGROUND_V1_EVIDENCE,JSON.stringify(result,null,2)+"\n");
 assert.equal(cases,112);assert.equal(words,100408);assert.equal(residuals.length,0);
}finally{await browser?.close();await server.close();}

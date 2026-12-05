import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {startServer} from './serve.mjs';
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const native=process.env.LP_NATIVE==='1';
if(native&&!(process.platform==='darwin'&&process.arch==='arm64'))throw Error('Physical Apple silicon required');
const code=readFileSync(new URL('../native/gpu-numeric/Probe.wgsl',import.meta.url),'utf8');
const rows=JSON.parse(readFileSync(new URL('../evidence/qualification/native-gpu-numeric-v1/portable-replay.json',import.meta.url),'utf8'));
const server=await startServer();let browser;
try{
 const browserPath=process.env.LP_BROWSER;
 browser=await chromium.launch({...(browserPath?{executablePath:browserPath}:{channel:'chromium'}),headless:!native,args:native?[]:['--enable-unsafe-webgpu','--use-angle=swiftshader','--no-sandbox']});
 const page=await browser.newPage();await page.goto(server.url+'/demo/test.html');
 const result=await page.evaluate(async({code,inputs})=>{
  const adapter=await navigator.gpu.requestAdapter();if(!adapter)throw Error('No WebGPU adapter');
  const info=adapter.info;
  const meta={vendor:info.vendor,architecture:info.architecture,device:info.device,description:info.description,isFallbackAdapter:info.isFallbackAdapter};
  const d=await adapter.requestDevice();
  try{
   const input=Uint32Array.from(inputs.flat()),size=inputs.length*16*4;
   const i=d.createBuffer({size:input.byteLength,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST});
   const o=d.createBuffer({size,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_SRC});
   const r=d.createBuffer({size,usage:GPUBufferUsage.MAP_READ|GPUBufferUsage.COPY_DST});
   d.queue.writeBuffer(i,0,input);
   const module=d.createShaderModule({code});const diag=await module.getCompilationInfo();
   if(diag.messages.some(m=>m.type==='error'))throw Error(diag.messages.map(m=>m.message).join(';'));
   const p=await d.createComputePipelineAsync({layout:'auto',compute:{module,entryPoint:'probe'}});
   const bind=d.createBindGroup({layout:p.getBindGroupLayout(0),entries:[{binding:0,resource:{buffer:i}},{binding:1,resource:{buffer:o}}]});
   const e=d.createCommandEncoder();const pass=e.beginComputePass();pass.setPipeline(p);pass.setBindGroup(0,bind);pass.dispatchWorkgroups(Math.ceil(inputs.length/64));pass.end();e.copyBufferToBuffer(o,0,r,0,size);d.queue.submit([e.finish()]);
   await r.mapAsync(GPUMapMode.READ);const words=Array.from(new Uint32Array(r.getMappedRange()));r.unmap();
   i.destroy();o.destroy();r.destroy();return {adapter:meta,words};
  }finally{d.destroy();}
 },{code,inputs:rows.map(r=>r.slice(0,5))});
 if(native)assert.ok(!result.adapter.isFallbackAdapter&&/apple/i.test(JSON.stringify(result.adapter)),JSON.stringify(result.adapter));
 let fmaFused=0,fmaSeparate=0,exprFused=0,exprSeparate=0,zeroSign=0,exact=0,distinctFma=0;
 assert.equal(result.words.length,rows.length*16);
 for(let i=0;i<rows.length;i++){
  const want=rows[i].slice(5),got=result.words.slice(i*16,i*16+16);
  if(want[3]!==want[4])distinctFma++;
  for(let j=0;j<16;j++){
   if(got[j]===want[j]){exact++;}
   else if((j===3||j===4)&&[want[3],want[4]].includes(got[j])){}
   else if(![8,9,14].includes(j)&&(got[j]&0x7fffffff)===0&&(want[j]&0x7fffffff)===0){zeroSign++;}
   else throw Error(JSON.stringify({i,j,got:got[j],want:want[j]}));
  }
  if(want[3]!==want[4]){
   if(got[3]===want[3])fmaFused++;else if(got[3]===want[4]||(got[3]&0x7fffffff)===0&&(want[4]&0x7fffffff)===0)fmaSeparate++;
   if(got[4]===want[3])exprFused++;else if(got[4]===want[4]||(got[4]&0x7fffffff)===0&&(want[4]&0x7fffffff)===0)exprSeparate++;
  }
 }
 assert.ok(distinctFma>500);
 const data=Buffer.alloc(result.words.length*4);result.words.forEach((x,i)=>data.writeUInt32LE(x,i*4));
 const report={rows:rows.length,words:result.words.length,exact,zeroSign,distinctFma,fmaFused,fmaSeparate,exprFused,exprSeparate,adapter:result.adapter,profile:native?'apple-metal-webgpu':'portable-webgpu',shaderSHA256:createHash('sha256').update(code).digest('hex'),outputSHA256:createHash('sha256').update(data).digest('hex'),scope:'Owned WGSL finite normal operands; fma permits fused or separate; signed zero not globally guaranteed. Not G14G native Glass instruction evidence.'};
 mkdirSync('benchmark-output',{recursive:true});
 writeFileSync('benchmark-output/gpu-numeric-'+report.profile+'.json',JSON.stringify(report,null,2)+'\n');
 if(process.env.LP_GPU_NUMERIC_RETAIN){mkdirSync(process.env.LP_GPU_NUMERIC_RETAIN,{recursive:true});writeFileSync(process.env.LP_GPU_NUMERIC_RETAIN+'/'+report.profile+'.bin',data);writeFileSync(process.env.LP_GPU_NUMERIC_RETAIN+'/'+report.profile+'.json',JSON.stringify(report,null,2)+'\n');}
 console.log(JSON.stringify(report));
}finally{await browser?.close();await server.close();}

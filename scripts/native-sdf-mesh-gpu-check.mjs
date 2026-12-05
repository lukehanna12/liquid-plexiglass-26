import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {startServer} from './serve.mjs';
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
const native=process.env.LP_NATIVE==='1';
if(native&&!(process.platform==='darwin'&&process.arch==='arm64'))throw Error('Physical Apple silicon required');
const code=readFileSync(new URL('../native/mesh/Raster.wgsl',import.meta.url),'utf8');
const rows=JSON.parse(gunzipSync(readFileSync(new URL('../evidence/qualification/native-sdf-mesh-v1/portable-raster.json.gz',import.meta.url))));
const cases=rows.map(r=>({...r.case,vertices:[...Buffer.from(r.case.vertices,'hex')]}));
const server=await startServer();let browser;
try{
 const browserPath=process.env.LP_BROWSER;
 browser=await chromium.launch({...(browserPath?{executablePath:browserPath}:{channel:'chromium'}),headless:!native,args:native?[]:['--enable-unsafe-webgpu','--use-angle=swiftshader','--no-sandbox']});
 const page=await browser.newPage();await page.goto(server.url+'/demo/test.html');
 const result=await page.evaluate(async({code,cases})=>{
  const a=await navigator.gpu.requestAdapter();if(!a)throw Error('No WebGPU adapter');
  const info=a.info,adapter={vendor:info.vendor,architecture:info.architecture,device:info.device,description:info.description,isFallbackAdapter:info.isFallbackAdapter};
  const d=await a.requestDevice();
  try{
   const module=d.createShaderModule({code});const diag=await module.getCompilationInfo();
   if(diag.messages.some(m=>m.type==='error'))throw Error(diag.messages.map(m=>m.message).join(';'));
   const vertex={module,entryPoint:'vs',buffers:[{arrayStride:32,attributes:[{shaderLocation:0,offset:0,format:'float32x4'},{shaderLocation:1,offset:16,format:'float32x2'},{shaderLocation:2,offset:24,format:'float32x2'}]}]};
   const layout=d.createBindGroupLayout({entries:[{binding:0,visibility:GPUShaderStage.VERTEX,buffer:{type:'uniform'}}]});
   const pl=d.createPipelineLayout({bindGroupLayouts:[layout]});
   const add={operation:'add',srcFactor:'one',dstFactor:'one'};
   const pipeline=await d.createRenderPipelineAsync({layout:pl,vertex,fragment:{module,entryPoint:'fs',targets:[{format:'rgba32float'},{format:'rgba32float'}]},primitive:{topology:'triangle-list',cullMode:'none'}});
   const count=await d.createRenderPipelineAsync({layout:pl,vertex,fragment:{module,entryPoint:'count',targets:[{format:'r16float',blend:{color:add,alpha:add}}]},primitive:{topology:'triangle-list',cullMode:'none'}});
   const out=[];
   for(const c of cases){
    const resources=[],buf=(data,usage)=>{const b=d.createBuffer({size:Math.ceil(data.byteLength/4)*4,usage:usage|GPUBufferUsage.COPY_DST});resources.push(b);d.queue.writeBuffer(b,0,data);return b;};
    const vb=buf(Uint8Array.from(c.vertices),GPUBufferUsage.VERTEX),ub=buf(Float32Array.from(c.mvp),GPUBufferUsage.UNIFORM);
    const bind=d.createBindGroup({layout,entries:[{binding:0,resource:{buffer:ub}}]});
    const draws=c.draws.map(x=>({n:x.indices.length,b:buf(Uint16Array.from(x.indices),GPUBufferUsage.INDEX)}));
    const formats=['rgba32float','rgba32float','r16float'],tex=formats.map(format=>{const t=d.createTexture({size:[c.width,c.height],format,usage:GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.COPY_SRC});resources.push(t);return t;});
    const e=d.createCommandEncoder();
    for(const [p,ts] of [[pipeline,tex.slice(0,2)],[count,tex.slice(2)]]){
     const pass=e.beginRenderPass({colorAttachments:ts.map(t=>({view:t.createView(),loadOp:'clear',storeOp:'store',clearValue:{r:0,g:0,b:0,a:0}}))});
     pass.setPipeline(p);pass.setVertexBuffer(0,vb);pass.setBindGroup(0,bind);
     for(const x of draws){pass.setIndexBuffer(x.b,'uint16');pass.drawIndexed(x.n);}
     pass.end();
    }
    const reads=tex.map((t,i)=>{const bpp=i===2?2:16,stride=Math.ceil(c.width*bpp/256)*256,b=d.createBuffer({size:stride*c.height,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ});resources.push(b);e.copyTextureToBuffer({texture:t},{buffer:b,bytesPerRow:stride},[c.width,c.height]);return {b,stride,bpp};});
    d.queue.submit([e.finish()]);
    const arrays=[];
    for(const {b,stride,bpp} of reads){
     await b.mapAsync(GPUMapMode.READ);const src=new Uint8Array(b.getMappedRange()),a=new Uint8Array(c.width*c.height*bpp);
     for(let y=0;y<c.height;y++)a.set(src.subarray(y*stride,y*stride+c.width*bpp),y*c.width*bpp);
     arrays.push(Array.from(a));b.unmap();
    }
    out.push(arrays);for(const r of resources)r.destroy();
   }
   return {adapter,out};
  }finally{d.destroy();}
 },{code,cases});
 if(native)assert.ok(!result.adapter.isFallbackAdapter&&/apple/i.test(JSON.stringify(result.adapter)),JSON.stringify(result.adapter));
 const report=[];
 for(let j=0;j<rows.length;j++){
  const r=rows[j],c=r.case,[v,d,coverage]=result.out[j].map(a=>Buffer.from(a));
  let mismatches=0,near=0,far=0,checked=0,interpolation=0,derivative=0;
  const count=i=>{const h=coverage.readUInt16LE(i*2);return h===0?0:h===0x3c00?1:h===0x4000?2:NaN;};
  for(let i=0;i<r.coverage.length;i++){
   const q=count(i);assert.ok(Number.isFinite(q),'nonintegral coverage');
   if(q!==r.coverage[i]){mismatches++;if(r.sensitive[i])near++;else far++;}
  }
  assert.equal(far,0,c.name+' interior coverage mismatch');
  for(const [i,...want] of r.checks){
   if(count(i)!==1)continue;
   for(let k=0;k<8;k++){
    const got=(k<4?v:d).readFloatLE(i*16+(k%4)*4);assert.ok(Number.isFinite(got));
    const error=Math.abs(got-want[k]);
    if(k<4)interpolation=Math.max(interpolation,error);else derivative=Math.max(derivative,error);
   }
   checked++;
  }
  // Fixed engineering guard, not a universal native error bound.
  // Preserve the original guard and report portable violations; do not
  // inflate a bound to turn a different backend into a native proof.
  const withinNativeGuard=interpolation<=.05&&derivative<=.05;
  if(native||c.name.startsWith('ties-')||c.name==='mesh-0-64'||c.name==='mesh-4-64')assert.ok(withinNativeGuard,JSON.stringify({case:c.name,interpolation,derivative}));
  report.push({case:c.name,pixels:r.coverage.length,mismatches,near,far,checked,interpolation,derivative,withinNativeGuard,outputSHA256:createHash('sha256').update(v).update(d).update(coverage).digest('hex')});
 }
 const profile=native?'apple-metal-webgpu':'portable-webgpu';
 const out={profile,adapter:result.adapter,report,scope:'Owned WebGPU raster diagnostics, exact ideal coverage away from explicit edge-sensitive region; finite native guard; transformed portable counterexamples explicitly reported.'};
 mkdirSync('benchmark-output',{recursive:true});writeFileSync('benchmark-output/native-sdf-mesh-'+profile+'.json',JSON.stringify(out,null,2)+'\n');
 console.log(JSON.stringify(out));
}finally{await browser?.close();await server.close();}

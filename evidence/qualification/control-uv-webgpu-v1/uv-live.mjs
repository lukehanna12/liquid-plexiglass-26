import fs from "node:fs";
import {chromium} from "playwright";
import {startServer} from "./scripts/serve.mjs";
const E=process.argv[2],prior=E.replace(/v10$/,"v8"),server=await startServer();let browser;
try {
 browser=await chromium.launch({channel:"chromium",headless:true});const page=await browser.newPage();await page.goto(server.url+"/demo/test.html");
 const names=fs.readdirSync(prior+"/uv-a").filter(n=>n.endsWith(".bin"));
 const cases=names.map(name=>{const [wh,route,frag]=name.slice(0,-4).split("-"),[w,h]=wh.split("x").map(Number);return {name,w,h,route:Number(route),frag}});
 const result=await page.evaluate(async({cases,code})=>{
 const a=await navigator.gpu.requestAdapter();if(!a)throw Error("no GPU");const adapter={vendor:a.info.vendor,architecture:a.info.architecture,isFallbackAdapter:a.info.isFallbackAdapter,description:a.info.description};
 if(adapter.vendor!=="apple"||adapter.isFallbackAdapter||adapter.architecture!=="metal-3")return {adapter};
 const d=await a.requestDevice();
 try {
 const module=d.createShaderModule({code}),info=await module.getCompilationInfo();if(info.messages.some(m=>m.type==="error"))throw Error(info.messages.map(m=>m.message).join("\n"));
 const pipes={};for(const name of ["uv","deriv"])pipes[name]=await d.createRenderPipelineAsync({layout:"auto",vertex:{module,entryPoint:"vert",buffers:[{arrayStride:32,attributes:[{shaderLocation:0,format:"float32x4",offset:0},{shaderLocation:1,format:"float32x2",offset:16},{shaderLocation:2,format:"float32x2",offset:24}]}]},fragment:{module,entryPoint:name,targets:[{format:"rgba32float"}]},primitive:{topology:"triangle-list",cullMode:"none"}});
 const make=(a,usage)=>{const b=d.createBuffer({size:a.byteLength,usage:usage|GPUBufferUsage.COPY_DST});d.queue.writeBuffer(b,0,a);return b};
 const quad=new Float32Array([-1,1,0,1,0,0,0,0,1,1,0,1,1,0,1,0,1,-1,0,1,1,1,1,1,-1,-1,0,1,0,1,0,1]),tri=new Float32Array([-1,1,0,1,0,0,0,0,3,1,0,1,2,0,2,0,-1,-3,0,1,0,2,0,2]),tm=new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1,1,1,0,0,1,1,0,0]);
 const vb=[make(quad,GPUBufferUsage.VERTEX),make(tri,GPUBufferUsage.VERTEX)],ib=[[0,1,2,2,3,0],[0,1,3,1,2,3],[0,1,2]].map(a=>make(new Uint16Array([...a,...(a.length===3?[0]:[])]),GPUBufferUsage.INDEX)),ub=make(tm,GPUBufferUsage.UNIFORM);
 const binds=Object.fromEntries(Object.entries(pipes).map(([name,p])=>[name,d.createBindGroup({layout:p.getBindGroupLayout(0),entries:[{binding:0,resource:{buffer:ub}}]})]));
 const rows=[];
 for(const c of cases){
 const stride=Math.ceil(c.w*16/256)*256;
 const t=d.createTexture({size:[c.w,c.h],format:"rgba32float",usage:GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.COPY_SRC}),read=d.createBuffer({size:stride*c.h,usage:GPUBufferUsage.MAP_READ|GPUBufferUsage.COPY_DST});
 try{
 const runs=[];
 for(let k=0;k<2;k++){
 const enc=d.createCommandEncoder(),pass=enc.beginRenderPass({colorAttachments:[{view:t.createView(),loadOp:"clear",storeOp:"store",clearValue:[0,0,0,0]}]});
 pass.setPipeline(pipes[c.frag]);pass.setBindGroup(0,binds[c.frag]);pass.setVertexBuffer(0,vb[c.route===2?1:0]);pass.setIndexBuffer(ib[c.route],"uint16");pass.drawIndexed(c.route===2?3:6);pass.end();
 enc.copyTextureToBuffer({texture:t},{buffer:read,bytesPerRow:stride},[c.w,c.h]);d.queue.submit([enc.finish()]);await read.mapAsync(GPUMapMode.READ);
 const raw=new Uint8Array(read.getMappedRange()),out=new Uint8Array(c.w*c.h*16);for(let y=0;y<c.h;y++)out.set(raw.subarray(y*stride,y*stride+c.w*16),y*c.w*16);read.unmap();
 // Hex for lossless f32 transport including signed zero.
 runs.push(Array.from(out,b=>b.toString(16).padStart(2,"0")).join(""));
 }
 rows.push({name:c.name,a:runs[0],b:runs[1]});
 }finally{read.destroy();t.destroy();}
 }
 return {adapter,rows};
 }finally{d.destroy();}
 },{cases,code:fs.readFileSync(E+"/UVTransport.wgsl","utf8")});
 console.log(JSON.stringify({adapter:result.adapter,rows:result.rows?.length}));
 fs.writeFileSync(E+"/uv-meta.json",JSON.stringify(result.adapter,null,2));
 if(result.rows) {
 const summary={uv:{words:0,bad:0,zero:0},deriv:{words:0,bad:0,zero:0}};
 fs.mkdirSync(E+"/uv-webgpu",{recursive:true});
 for(const r of result.rows){if(r.a!==r.b)throw Error("repeat mismatch "+r.name);
 const a=Buffer.from(r.a,"hex"),b=fs.readFileSync(prior+"/uv-a/"+r.name);if(a.length!==b.length)throw Error("size");
 const type=r.name.includes("-uv.")?"uv":"deriv",s=summary[type];for(let i=0;i<a.length;i+=4){const x=a.readUInt32LE(i),y=b.readUInt32LE(i);s.words++;if(x!==y){if((x&0x7fffffff)===0&&(y&0x7fffffff)===0)s.zero++;else s.bad++;}}
 fs.writeFileSync(E+"/uv-webgpu/"+r.name,a);}
 console.log(JSON.stringify(summary));
 }
}finally{await browser?.close();await server.close();}

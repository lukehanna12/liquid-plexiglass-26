import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {chromium} from "playwright";
import {startServer} from "./serve.mjs";
import {nativeHalfAxis} from "../web/half-sampler.mjs";
import {binary16Bits} from "../web/binary16.mjs";
const root=new URL("../evidence/qualification/native-source-v1/",import.meta.url);
const read=n=>readFileSync(new URL(n,root),"utf8").trim().split("\n");
const b=s=>Buffer.from(s,"hex"),fword=x=>{const a=Buffer.alloc(4);a.writeFloatLE(x);return a.readUInt32LE();};
const words=(raw,size)=>Array.from({length:raw.length/size},(_,i)=>size===1?raw[i]:size===2?raw.readUInt16LE(i*2):raw.readUInt32LE(i*4));
const format={80:0,81:1,552:2,553:3},groups=new Map(),halfBlit={queries:[],expected:[]},production=[];
function group(fmt,entry){
 const key=fmt+"/"+entry;
 if(!groups.has(key))groups.set(key,{fmt,entry,src:[],meta:[],queries:[],expected:[]});
 return groups.get(key);
}
function add(fmt,entry,levels,points,expected){
 const g=group(fmt,entry),xr=fmt>=2,base=g.meta.length/4;
 for(const l of levels){
  g.meta.push(g.src.length/(xr?2:1),l.w,l.h,0);
  for(const x of words(l.raw,4))g.src.push(x);
 }
 for(let i=0;i<points.length;i+=4)g.queries.push(base,levels.length,fmt,0,...points.slice(i,i+4));
 for(const x of expected)g.expected.push(x);
}
function levels(w,h,raws){return raws.map((s,i)=>({w:Math.max(1,w>>i),h:Math.max(1,h>>i),raw:b(s)}));}
function centers(w,h){const out=[];for(let y=0;y<h;y++)for(let x=0;x<w;x++)out.push(fword((x+.5)/w),fword((y+.5)/h),0,0);return out;}
function productionCase(fmt,ls,points,expected){
 const meta=[],src=[],q=new Uint32Array(points.length/4*92);
 for(const l of ls){meta.push(l.w,l.h,src.length/4,0);for(const v of words(l.raw,fmt===115?2:1))src.push(v);}
 for(let i=0;i<points.length/4;i++)q.set(points.slice(i*4,i*4+4),i*92);
 production.push({entry:fmt===115?"halfSourceWitness":"bgra8Witness",meta,src,q:Array.from(q),expected});
}
for(const row of [...read("vectors.txt"),...read("srgb-vectors.txt"),...read("xr-vectors.txt")]){
 const [kind,split,ff,ww,hh,...v]=row.split(" "),fmt=+ff,w=+ww,h=+hh;
 if(kind==="B"){
  const ls=levels(w,h,[v[0]]),dw=Math.max(1,w>>1),dh=Math.max(1,h>>1);
  if(fmt===115){
   const src=words(ls[0].raw,2);
   for(let y=0;y<dh;y++)for(let x=0;x<dw;x++){
    const [a,b,kx]=nativeHalfAxis(Math.fround((x+.5)/dw),w),[d,e,ky]=nativeHalfAxis(Math.fround((y+.5)/dh),h);
    for(let c=0;c<4;c++)halfBlit.queries.push(src[(d*w+a)*4+c],src[(d*w+b)*4+c],src[(e*w+a)*4+c],src[(e*w+b)*4+c],0,0,0,0,kx,ky,0,0,0,0,0,0);
   }
   halfBlit.expected.push(...words(b(v[1]),2));
  }else{
   add(format[fmt],fmt>=552?"ownedBlitXR":"ownedBlitByte",ls,centers(dw,dh),words(b(v[1]),fmt>=552?2:1));
   if(fmt!==80)add(format[fmt],"ownedEncodedFloat",ls,centers(dw,dh),words(b(v[2]),4));
  }
 }else{
  const n=+v[0],ls=levels(w,h,v.slice(1,1+n)),points=words(b(v[n+1]),4),exp=words(b(v[n+2]),4);
  if(fmt===115)productionCase(fmt,ls,points,exp);
  else{
   add(format[fmt],"ownedEncodedFloat",ls,points,exp);
   if(fmt===80){
    const f=b(v[n+2]),hp=Array.from({length:exp.length},(_,i)=>binary16Bits(f.readFloatLE(i*4)));
    add(0,"ownedEncodedHalf",ls,points,hp);
    productionCase(fmt,ls,points,hp);
   }
  }
 }
}
for(const row of read("encoded-vectors.txt")){
 const [kind,split,ff,ww,hh,nn,...v]=row.split(" "),fmt=+ff,w=+ww,h=+hh,n=+nn;
 const ls=levels(w,h,v.slice(0,n)),points=words(b(v[n]),4),exp=words(b(v[n+1]),4),hp=words(b(v[n+2]),2);
 if(fmt===115)productionCase(fmt,ls,points,exp);
 else{add(format[fmt],"ownedEncodedFloat",ls,points,exp);add(format[fmt],"ownedEncodedHalf",ls,points,hp);}
}
const native=process.env.LP_NATIVE==="1",server=await startServer();let browser;
try{
 browser=await chromium.launch({channel:"chromium",headless:!native,args:native?[]:["--enable-unsafe-webgpu","--use-angle=swiftshader","--no-sandbox"]});
 const page=await browser.newPage();await page.goto(server.url+"/demo/test.html");
 const result=await page.evaluate(async ({groups,halfBlit,production})=>{
  const {binary16Bits}=await import("/web/binary16.mjs");
  const adapter=await navigator.gpu.requestAdapter({powerPreference:"high-performance"});if(!adapter)throw Error("No adapter");
  const device=await adapter.requestDevice(),counts={};
  try{
   const modules={},pipelines=new Map();
   async function run(shader,entry,inputs,n,lanes){
    if(!modules[shader]){
     const m=device.createShaderModule({code:await (await fetch("/web/"+shader)).text()});
     const info=await m.getCompilationInfo();const errors=info.messages.filter(x=>x.type==="error");if(errors.length)throw Error(errors.map(e=>e.message).join("\n"));
     modules[shader]=m;
    }
    const key=shader+"/"+entry;
    if(!pipelines.has(key))pipelines.set(key,await device.createComputePipelineAsync({layout:"auto",compute:{module:modules[shader],entryPoint:entry}}));
    const pipeline=pipelines.get(key);
    const bufs=[];
    function input(a){const arr=Uint32Array.from(a),b=device.createBuffer({size:arr.byteLength,usage:GPUBufferUsage.STORAGE,mappedAtCreation:true});new Uint32Array(b.getMappedRange()).set(arr);b.unmap();bufs.push(b);return b;}
    try{
     const size=n*lanes*4,o=device.createBuffer({size,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_SRC}),r=device.createBuffer({size,usage:GPUBufferUsage.MAP_READ|GPUBufferUsage.COPY_DST});bufs.push(o,r);
     const bind=device.createBindGroup({layout:pipeline.getBindGroupLayout(0),entries:inputs.map(([binding,a])=>({binding,resource:{buffer:a===null?o:input(a)}}))});
     const enc=device.createCommandEncoder(),pass=enc.beginComputePass();pass.setPipeline(pipeline);pass.setBindGroup(0,bind);pass.dispatchWorkgroups(Math.ceil(n/64));pass.end();enc.copyBufferToBuffer(o,0,r,0,size);device.queue.submit([enc.finish()]);
     await r.mapAsync(GPUMapMode.READ);const result=new Uint32Array(r.getMappedRange()).slice();r.unmap();return result;
    }finally{bufs.forEach(b=>b.destroy());}
   }
   function cmp(actual,expected,label){if(actual.length!==expected.length)throw Error(label+" length");for(let i=0;i<actual.length;i++)if(actual[i]!==expected[i])throw Error(label+" lane "+i+" actual "+actual[i]+" expected "+expected[i]);counts[label]=(counts[label]||0)+actual.length;}
   for(const g of groups){
    const n=g.queries.length/8;
    const actual=await run("bgra8-trilinear.wgsl",g.entry,[[0,g.src],[2,null],[3,g.meta],[4,g.queries]],n,4);
    cmp(actual,g.expected,g.entry+"/"+g.fmt);
   }
   const out=await run("half-sampler.wgsl","publicBlitHalf",[[0,halfBlit.queries],[1,null]],halfBlit.expected.length,1);
   cmp(out,halfBlit.expected,"publicBlitHalf");
   for(const p of production){
    const n=p.q.length/92;
    const v=await run("air-optics.wgsl",p.entry,[[0,p.q],[1,p.src],[2,p.meta],[3,null]],n,12),a=new Uint32Array(n*4),f=new Float32Array(v.buffer);
    for(let i=0;i<n;i++)for(let c=0;c<4;c++)a[i*4+c]=p.entry==="halfSourceWitness"?v[i*12+c]:binary16Bits(f[i*12+c]);
    cmp(a,p.expected,p.entry);
   }
   return {adapter:{vendor:adapter.info.vendor,architecture:adapter.info.architecture,isFallbackAdapter:adapter.info.isFallbackAdapter},counts};
  }finally{device.destroy();}
 },{groups:[...groups.values()],halfBlit,production});
 if(native)assert.ok(!result.adapter.isFallbackAdapter&&/apple/i.test(JSON.stringify(result.adapter)));
 console.log(JSON.stringify(result));
}finally{await browser?.close();await server.close();}

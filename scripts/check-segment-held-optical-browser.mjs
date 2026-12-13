import assert from "node:assert/strict";
import {createServer} from "node:http";
import {readFile} from "node:fs/promises";
import {resolve,extname} from "node:path";
const root=resolve(import.meta.dirname,".."),{chromium}=await import("playwright"),base="/evidence/qualification/control-segment-lens-v39/",cases=JSON.parse(await readFile(root+base+"cases.json"));
const server=createServer(async(req,res)=>{try{const p=resolve(root,"."+new URL(req.url,"http://localhost").pathname);if(p===root){res.setHeader("Content-Type","text/html");res.end("<body></body>");return;}if(!p.startsWith(root+"/"))throw Error("outside root");res.setHeader("Content-Type",[".mjs",".js"].includes(extname(p))?"text/javascript":"application/octet-stream");res.end(await readFile(p));}catch{res.statusCode=404;res.end();}});
await new Promise(r=>server.listen(0,"127.0.0.1",r));let browser;
try{
 browser=await chromium.launch({channel:"chrome",headless:true,args:["--enable-unsafe-webgpu","--use-angle=metal","--no-sandbox"]});
 const page=await browser.newPage();await page.goto("http://127.0.0.1:"+server.address().port);
 const result=await page.evaluate(async({base,cases})=>{
  const {createSegmentTrackRasterEvaluatorV1}=await import("/web/segment-track-raster-gpu-v1.mjs"),{segmentLensHeldOpticalMeshV1}=await import("/web/segment-held-optical-mesh-v1.mjs"),{segmentHeldOpticalDrawsV1}=await import("/web/segment-track-optics-v1.mjs"),{segmentLensHeldMaterialV1}=await import("/web/segment-lens-v1.mjs"),{NativeHalfTexture,copyHalfTransport}=await import("/web/half-sampler.mjs");
  const e=await createSegmentTrackRasterEvaluatorV1(),outputs=[];
  const load=async(file)=>new Uint16Array(await new Response((await fetch(base+file)).body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer());
  const words=t=>{const a=new Uint16Array(t.width*t.height*4);t[copyHalfTransport](a,null,0);return a;};
  try{for(const c of cases){
   try{
    const m=segmentLensHeldOpticalMeshV1(c),meshBad=[];
    if(JSON.stringify(m.projection)!==JSON.stringify(c.projection))meshBad.push("projection");
    for(let i=0;i<m.draws.length;i++){const d=m.draws[i],q=c.draws[i];if(JSON.stringify(Array.from(d.vertices))!==JSON.stringify(q.vertices.flat()))meshBad.push("vertices"+i);if(JSON.stringify(d.indices&&Array.from(d.indices))!==JSON.stringify(q.indices))meshBad.push("indices"+i);}
    const b=Uint8Array.from(atob(c.draws[0].uniform),x=>x.charCodeAt(0)),dv=new DataView(b.buffer),flags={bleedDarken:c.kind==="background"&&dv.getUint16(232,true)===0x3c00,negativeShadowZero:c.kind==="background"&&dv.getUint32(112,true)===0x80000000};
    for(let j=0;j<m.draws.length;j++){const a=segmentLensHeldMaterialV1({kind:c.kind,width:c.rect[2],sourceSize:c.sourceSize,part:m.draws[j].part,...flags}).bytes,z=Uint8Array.from(atob(c.draws[j].uniform),x=>x.charCodeAt(0));if(a.some((v,i)=>v!==z[i]))meshBad.push("uniform"+j);}
    const src=await load(c.source),sourceValidity=new Uint8Array(src.length);let nonfinite=0;for(let i=0;i<src.length;i++)if((src[i]&0x7c00)===0x7c00){src[i]=0;nonfinite++;}else sourceValidity[i]=1;
    const draws=await e.evaluateHeld(c),r=segmentHeldOpticalDrawsV1({root:new NativeHalfTexture(...c.targetSize,await load(c.destination)),source:new NativeHalfTexture(...c.sourceSize,src),draws,kind:c.kind,width:c.rect[2],sourceValidity,...flags});
    const a=words(r),expected=await load(c.expected);let bad=0,ex=[];
    for(let i=0;i<a.length;i++)if(a[i]!==expected[i]){bad++;if(ex.length<8)ex.push([Math.floor(i/4)%r.width,Math.floor(i/4/r.width),i%4,a[i],expected[i]]);}
    outputs.push({name:c.name,kind:c.kind,meshBad,nonfinite,words:a.length,bad,ex});
   }catch(e){outputs.push({name:c.name,error:String(e)});}
  }return {adapter:e.adapter,outputs};}finally{e.dispose();}
 },{base,cases});
 console.log(JSON.stringify(result,null,2));assert.equal(result.adapter.vendor,"apple");assert.equal(result.adapter.isFallbackAdapter,false);for(const o of result.outputs){assert.equal(o.error,undefined,o.name);assert.deepEqual(o.meshBad,[],o.name);assert.equal(o.bad,0,o.name);}
}finally{await browser?.close();await new Promise(r=>server.close(r));}

import assert from "node:assert/strict";
import {createServer} from "node:http";
import {readFile} from "node:fs/promises";
import {resolve,extname} from "node:path";
const root=resolve(import.meta.dirname,".."),{chromium}=await import("playwright"),base="/evidence/qualification/control-segment-lens-v40/",cases=JSON.parse(await readFile(root+base+"cases.json"));
const server=createServer(async(req,res)=>{try{const p=resolve(root,"."+new URL(req.url,"http://localhost").pathname);if(p===root){res.setHeader("Content-Type","text/html");res.end("<body></body>");return;}if(!p.startsWith(root+"/"))throw Error("outside root");res.setHeader("Content-Type",[".mjs",".js"].includes(extname(p))?"text/javascript":"application/octet-stream");res.end(await readFile(p));}catch{res.statusCode=404;res.end();}});
await new Promise(r=>server.listen(0,"127.0.0.1",r));let browser;
try{
 browser=await chromium.launch({channel:"chrome",headless:true,args:["--enable-unsafe-webgpu","--use-angle=metal","--no-sandbox"]});
 const page=await browser.newPage();await page.goto("http://127.0.0.1:"+server.address().port);
 const result=await page.evaluate(async({base,cases})=>{
  const {createSegmentTrackRasterEvaluatorV1}=await import("/web/segment-track-raster-gpu-v1.mjs"),{segmentTrackHighlightMeshV1,segmentTrackHighlightMaterialV1,segmentTrackHighlightBindingV1,renderSegmentTrackHighlightsV1}=await import("/web/segment-track-highlight-v1.mjs"),{NativeHalfTexture,copyHalfTransport}=await import("/web/half-sampler.mjs");
  const e=await createSegmentTrackRasterEvaluatorV1(),outputs=[];
  const load=async(file)=>new Uint16Array(await new Response((await fetch(base+file)).body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer());
  try{for(const c of cases){
   const m=segmentTrackHighlightMeshV1(c,true),meshBad=[];
   const draws=await e.evaluateHeldHighlights(c);
   for(let j=0;j<2;j++){
    const d=m.draws[j],v=Array.from(d.vertices),q=c.draws[j];
    if(JSON.stringify(v.filter((_,i)=>i%8<6))!==JSON.stringify(q.vertices.flat()))meshBad.push("vertices"+j);
    if(JSON.stringify(Array.from(d.indices))!==JSON.stringify(q.indices))meshBad.push("indices"+j);
    const binding=segmentTrackHighlightMaterialV1({width:c.rect[2],branch:"held",part:d.part}),native=Uint8Array.from(atob(q.binding),x=>x.charCodeAt(0));
    if(JSON.stringify(segmentTrackHighlightBindingV1(binding,d.part))!==JSON.stringify(segmentTrackHighlightBindingV1(native,d.part)))meshBad.push("binding"+j);
   }
   const r=renderSegmentTrackHighlightsV1({root:new NativeHalfTexture(...c.targetSize,await load(c.input)),draws:draws.map(d=>({...d,binding:segmentTrackHighlightMaterialV1({width:c.rect[2],branch:"held",part:d.part})}))}),a=new Uint16Array(r.width*r.height*4);r[copyHalfTransport](a,null,0);
   const expected=await load(c.expected);let bad=0,ex=[];for(let i=0;i<a.length;i++)if(a[i]!==expected[i]){bad++;if(ex.length<8)ex.push([i,a[i],expected[i]]);}
   outputs.push({name:c.name,words:a.length,bad,ex,meshBad});
  }return {adapter:e.adapter,outputs};}finally{e.dispose();}
 },{base,cases});
 console.log(JSON.stringify(result,null,2));assert.equal(result.adapter.vendor,"apple");assert.equal(result.adapter.isFallbackAdapter,false);for(const o of result.outputs){assert.equal(o.error,undefined,o.name);assert.deepEqual(o.meshBad,[],o.name);assert.equal(o.bad,0,o.name);}
}finally{await browser?.close();await new Promise(r=>server.close(r));}

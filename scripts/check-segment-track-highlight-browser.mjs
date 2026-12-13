import assert from "node:assert/strict";
import {chromium} from "playwright";
import {createServer} from "node:http";
import {readFile} from "node:fs/promises";
import {resolve,extname} from "node:path";
const root=resolve(import.meta.dirname,".."),base="/evidence/qualification/control-segment-lens-v34/",cases=JSON.parse(await readFile(root+base+"cases.json"));
const server=createServer(async(req,res)=>{
 try{
  const p=resolve(root,"."+new URL(req.url,"http://localhost").pathname);
  if(p===root){res.setHeader("Content-Type","text/html");res.end("<body></body>");return;}
  if(!p.startsWith(root+"/"))throw Error("outside root");
  res.setHeader("Content-Type",[".mjs",".js"].includes(extname(p))?"text/javascript":"application/octet-stream");res.end(await readFile(p));
 }catch(e){res.statusCode=404;res.end();}
});
await new Promise(r=>server.listen(0,"127.0.0.1",r));let browser;
try{
 browser=await chromium.launch({channel:process.env.LP_CHROME_CHANNEL??"chrome",headless:true,args:["--enable-unsafe-webgpu","--use-angle=metal","--no-sandbox"]});
 const page=await browser.newPage();await page.goto("http://127.0.0.1:"+server.address().port);
 const result=await page.evaluate(async({base,cases})=>{
  const {createSegmentTrackRasterEvaluatorV1,segmentTrackHighlightBindingV1,segmentTrackHighlightMaterialV1,renderSegmentTrackHighlightsV1,NativeHalfTexture}=await import("/web/index.mjs");
  const {copyHalfTransport}=await import("/web/half-sampler.mjs");
  const e=await createSegmentTrackRasterEvaluatorV1();
  const hash=async b=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",b)),n=>n.toString(16).padStart(2,"0")).join("");
  try{
   const outputs=[];
   for(const c of cases){
    const raw=await new Response((await fetch(base+c.rootFile)).body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
    if(await hash(raw)!==c.rootSHA256)throw Error("root digest");
    const raster=await e.evaluateHighlights({geometry:c,size:c.rootSize}),draws=raster.map((r,j)=>{
     const binding=segmentTrackHighlightMaterialV1({width:c.rect[2],branch:c.branch,part:r.part});
     const expected=segmentTrackHighlightBindingV1(Uint8Array.from(atob(c.bindings[j]),x=>x.charCodeAt(0)),r.part);
     if(JSON.stringify(segmentTrackHighlightBindingV1(binding,r.part))!==JSON.stringify(expected))throw Error("highlight binding mismatch");
     return {...r,binding};
    });
    const t=renderSegmentTrackHighlightsV1({root:new NativeHalfTexture(...c.rootSize,new Uint16Array(raw)),draws}),words=new Uint16Array(c.rootSize[0]*c.rootSize[1]*4);
    t[copyHalfTransport](words,null,0);outputs.push({name:c.name,outputWords:words.length,sha256:await hash(words)});
   }
   return {adapter:e.adapter,outputs};
  }finally{e.dispose();}
 },{base,cases});
 assert.equal(result.adapter.vendor,"apple");assert.equal(result.adapter.isFallbackAdapter,false);
 for(const o of result.outputs)assert.equal(o.sha256,cases.find(c=>c.name===o.name).expectedSHA256);
 console.log(JSON.stringify(result,null,2));
}finally{await browser?.close();await new Promise(r=>server.close(r));}

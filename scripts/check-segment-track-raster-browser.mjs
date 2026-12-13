import assert from "node:assert/strict";
import {chromium} from "playwright";
import {createServer} from "node:http";
import {readFile} from "node:fs/promises";
import {resolve,extname} from "node:path";
const root=resolve(import.meta.dirname,".."),base="/evidence/qualification/control-segment-lens-v32/",cases=JSON.parse(await readFile(root+base+"cases.json"));
const server=createServer(async(req,res)=>{
 try{
  const p=resolve(root,"."+new URL(req.url,"http://localhost").pathname);
  if(p===resolve(root,"favicon.ico")){res.statusCode=204;res.end();return;}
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
  const {createSegmentTrackRasterEvaluatorV1,segmentTrackSourceV1,segmentTrackOpticalDrawsV1,NativeHalfTexture}=await import("/web/index.mjs");
  const {copyHalfTransport}=await import("/web/half-sampler.mjs");
  const e=await createSegmentTrackRasterEvaluatorV1();
  const hash=async b=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",b)),n=>n.toString(16).padStart(2,"0")).join("");
  const load=async f=>{const response=await fetch(base+f.file);const raw=await new Response(response.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();if(await hash(raw)!==f.sha256)throw Error("fixture digest");return raw};
  try{
   const outputs=[];
   for(const c of cases){
    const raster=await e.evaluate({geometry:c,size:c.rootSize}),draws=[],[w,h]=c.rootSize;
    let rasterWords=0;
    for(let j=0;j<3;j++){
     const d=raster[j],b=new DataView(await load(c.files["draw-"+j]));let mismatches=0,n=0;
     for(let k=0;k<b.byteLength;k+=36){const i=b.getUint32(k,true);if(!d.coverage[i])mismatches++;for(let z=0;z<4;z++){if(d.interpolants[i*4+z]!==b.getFloat32(k+4+z*4,true))mismatches++;if(d.derivatives[i*4+z]!==b.getFloat32(k+20+z*4,true))mismatches++;}n++;}
     if(n!==d.coverage.reduce((n,v)=>n+v,0)||mismatches)throw Error(c.name+" draw "+j+" raster discrepancies "+mismatches);
     rasterWords+=8*n;draws.push({...d,binding:Uint8Array.from(atob(c.draws[j].binding),x=>x.charCodeAt(0))});
    }
    const root=new NativeHalfTexture(w,h,new Uint16Array(await load(c.files.root))),{source}=segmentTrackSourceV1({...c,root}),out=segmentTrackOpticalDrawsV1({root,source,draws}),words=new Uint16Array(w*h*4);
    out[copyHalfTransport](words,null,0);
    outputs.push({name:c.name,rasterWords,outputWords:words.length,sha256:await hash(words)});
   }
   return {adapter:e.adapter,outputs};
  }finally{e.dispose();}
 },{base,cases});
 assert.equal(result.adapter.vendor,"apple");assert.equal(result.adapter.isFallbackAdapter,false);
 for(const o of result.outputs)assert.equal(o.sha256,cases.find(c=>c.name===o.name).expectedSHA256);
 console.log(JSON.stringify(result,null,2));
}finally{await browser?.close();await new Promise(r=>server.close(r));}

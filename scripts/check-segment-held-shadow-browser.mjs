import assert from "node:assert/strict";
import {chromium} from "playwright";
import {createServer} from "node:http";
import {readFile} from "node:fs/promises";
import {resolve,extname} from "node:path";
const root=resolve(import.meta.dirname,".."),base="/evidence/qualification/control-segment-lens-v15/",mesh=JSON.parse(await readFile(root+"/evidence/qualification/control-segment-lens-v18/mesh.json"));
const cases=mesh.filter(x=>["trace","rtl-trace","wide-trace"].includes(x.scope)).map(x=>({...x,name:{"trace":"original","rtl-trace":"rtl","wide-trace":"wide"}[x.scope]}));
const server=createServer(async(req,res)=>{try{const p=resolve(root,"."+new URL(req.url,"http://localhost").pathname);if(p===root){res.setHeader("Content-Type","text/html");res.end("<body></body>");return;}if(!p.startsWith(root+"/"))throw Error("outside root");res.setHeader("Content-Type",[".mjs",".js"].includes(extname(p))?"text/javascript":"application/octet-stream");res.end(await readFile(p));}catch{res.statusCode=404;res.end();}});
await new Promise(r=>server.listen(0,"127.0.0.1",r));let browser;
try{
 browser=await chromium.launch({channel:process.env.LP_CHROME_CHANNEL??"chrome",headless:true,args:["--enable-unsafe-webgpu","--use-angle=metal","--no-sandbox"]});
 const page=await browser.newPage();await page.goto("http://127.0.0.1:"+server.address().port);
 const result=await page.evaluate(async({base,cases})=>{
  const {createSegmentRestCoverageEvaluatorV1}=await import("/web/segment-rest-coverage-gpu-v1.mjs"),{renderSegmentHeldShadowCornerV1}=await import("/web/segment-held-shadow-v1.mjs"),{NativeHalfTexture,copyHalfTransport}=await import("/web/half-sampler.mjs");
  const src="/evidence/qualification/control-segment-lens-v45/",maskSource=new Uint8Array(await (await fetch(src+"mask.a8")).arrayBuffer()),noise=new Uint8Array(await (await fetch(src+"noise.bgra8")).arrayBuffer());
  const e=await createSegmentRestCoverageEvaluatorV1(),outputs=[];
  try{for(const c of cases){
   const load=async k=>new Uint16Array(await new Response((await fetch(base+c.name+"-"+k+".bin.gz")).body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer());
   const [before,after,expected,mask]=await Promise.all(["before","after","native","coverage"].map(load));
   const coverage=await e.evaluateHeldCorner({rect:c.rect}),r=renderSegmentHeldShadowCornerV1({rect:c.rect,before:new NativeHalfTexture(...c.size,before),mask:maskSource,noise,coverage}),actual=new Uint16Array(before.length),shadow=new Uint16Array(before.length);r.content[copyHalfTransport](actual,null,0);r.shadow[copyHalfTransport](shadow,null,0);let shadowBad=0;for(let i=0;i<shadow.length;i++)shadowBad+=shadow[i]!==after[i];
   let bad=0,maskBad=0,examples=[];for(let i=0;i<actual.length;i++){if(actual[i]!==expected[i]){bad++;if(examples.length<4)examples.push([i,actual[i],expected[i]]);}if(i%4===0&&coverage[i/4]!==mask[i])maskBad++;}
   outputs.push({name:c.name,words:actual.length,bad,maskBad,shadowBad,examples});
  }return {adapter:e.adapter,outputs};}finally{e.dispose();}
 },{base,cases});
 console.log(JSON.stringify(result,null,2));assert.equal(result.adapter.vendor,"apple");assert.equal(result.adapter.isFallbackAdapter,false);for(const o of result.outputs){assert.equal(o.bad,0,o.name);assert.equal(o.shadowBad,0,o.name);assert.equal(o.maskBad,0,o.name);}
}finally{await browser?.close();await new Promise(r=>server.close(r));}

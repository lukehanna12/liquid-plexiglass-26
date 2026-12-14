import assert from "node:assert/strict";
import {chromium} from "playwright";
import {createServer} from "node:http";
import {readFile} from "node:fs/promises";
import {resolve,extname} from "node:path";
const root=resolve(import.meta.dirname,".."),base="/evidence/qualification/control-segment-lens-v15/",src="/evidence/qualification/control-segment-lens-v50/",cases=JSON.parse(await readFile(root+src+"cases.json"));
const server=createServer(async(req,res)=>{try{const p=resolve(root,"."+new URL(req.url,"http://localhost").pathname);if(p===root){res.setHeader("Content-Type","text/html");res.end("<body></body>");return;}if(!p.startsWith(root+"/"))throw Error("outside root");res.setHeader("Content-Type",[".mjs",".js"].includes(extname(p))?"text/javascript":"application/octet-stream");res.end(await readFile(p));}catch{res.statusCode=404;res.end();}});
await new Promise(r=>server.listen(0,"127.0.0.1",r));let browser;
try{
 browser=await chromium.launch({channel:process.env.LP_CHROME_CHANNEL??"chrome",headless:true,args:["--enable-unsafe-webgpu","--use-angle=metal","--no-sandbox"]});
 const page=await browser.newPage();await page.goto("http://127.0.0.1:"+server.address().port);
 const result=await page.evaluate(async({base,cases})=>{
  const {renderSegmentHeldColdShadowSourceV1}=await import("/web/segment-held-shadow-v1.mjs"),{createSegmentRestCoverageEvaluatorV1}=await import("/web/segment-rest-coverage-gpu-v1.mjs"),{copyHalfTransport}=await import("/web/half-sampler.mjs");
  const asset="/evidence/qualification/control-segment-lens-v45/",mask=new Uint8Array(await (await fetch(asset+"mask.a8")).arrayBuffer()),noise=new Uint8Array(await (await fetch(asset+"noise.bgra8")).arrayBuffer()),e=await createSegmentRestCoverageEvaluatorV1(),outputs=[];
  const load=async p=>new Uint16Array(await new Response((await fetch(p)).body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer());
  try{for(const c of cases){
   const coverage=await e.evaluateHeldShadowSource(c),r=renderSegmentHeldColdShadowSourceV1({...c,mask,noise,coverage}),expected=await load("/evidence/qualification/control-segment-lens-v50/"+c.file),actual=new Uint16Array(expected.length);r[copyHalfTransport](actual,null,0);
   let bad=0,zeroBad=0,ex=[];for(let i=0;i<actual.length;i++)if(actual[i]!==expected[i]){bad++;if((actual[i]&32767)===0&&(expected[i]&32767)===0)zeroBad++;else if(ex.length<8)ex.push([i,actual[i],expected[i]]);}
   outputs.push({name:c.name,words:actual.length,bad,zeroBad,ex});
  }return {adapter:e.adapter,outputs};}finally{e.dispose();}
 },{base,cases});
 console.log(JSON.stringify(result,null,2));assert.equal(result.adapter.vendor,"apple");assert.equal(result.adapter.isFallbackAdapter,false);for(const o of result.outputs)assert.equal(o.bad,0,o.name);
}finally{await browser?.close();await new Promise(r=>server.close(r));}

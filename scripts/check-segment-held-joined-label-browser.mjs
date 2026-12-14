import assert from "node:assert/strict";
import {chromium} from "playwright";
import {createServer} from "node:http";
import {readFile} from "node:fs/promises";
import {resolve,extname} from "node:path";
const root=resolve(import.meta.dirname,".."),base="/evidence/qualification/control-segment-lens-v15/",src="/evidence/qualification/control-segment-lens-v49/",cases=JSON.parse(await readFile(root+src+"cases.json"));
const server=createServer(async(req,res)=>{try{const p=resolve(root,"."+new URL(req.url,"http://localhost").pathname);if(p===root){res.setHeader("Content-Type","text/html");res.end("<body></body>");return;}if(!p.startsWith(root+"/"))throw Error("outside root");res.setHeader("Content-Type",[".mjs",".js"].includes(extname(p))?"text/javascript":"application/octet-stream");res.end(await readFile(p));}catch{res.statusCode=404;res.end();}});
await new Promise(r=>server.listen(0,"127.0.0.1",r));let browser;
try{
 browser=await chromium.launch({channel:process.env.LP_CHROME_CHANNEL??"chrome",headless:true,args:["--enable-unsafe-webgpu","--use-angle=metal","--no-sandbox"]});
 const page=await browser.newPage();await page.goto("http://127.0.0.1:"+server.address().port);
 const result=await page.evaluate(async({base,cases})=>{
  const {renderSegmentHeldLabelCaptureV1}=await import("/web/segment-held-label-v1.mjs");
  const {createSegmentHeldWarmEvaluatorV1}=await import("/web/segment-held-warm-v1.mjs"),{NativeHalfTexture,copyHalfTransport}=await import("/web/half-sampler.mjs");
  const asset="/evidence/qualification/control-segment-lens-v45/",mask=new Uint8Array(await (await fetch(asset+"mask.a8")).arrayBuffer()),noise=new Uint8Array(await (await fetch(asset+"noise.bgra8")).arrayBuffer()),e=await createSegmentHeldWarmEvaluatorV1(),outputs=[];
  const load=async p=>new Uint16Array(await new Response((await fetch(p)).body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer());
  try{for(const c of cases){
   const root=new NativeHalfTexture(...c.rootSize,await load(c.root)),glyph=async l=>({...l,source:l.size[0]===74?new Uint8Array(await(await fetch("/evidence/qualification/control-segment-lens-v49/third.a8")).arrayBuffer()):new Uint8Array(await new Response((await fetch("/evidence/qualification/control-segment-lens-v48/"+(l.size[0]===100?"light":"dark")+"-source.gz")).body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer())}),labels=await Promise.all(c.labels.map(glyph));
   const r=await e.evaluate({...c,root,labels,mask,noise}),expected=await load("/evidence/qualification/control-segment-lens-v41/"+c.expected),actual=new Uint16Array(expected.length);r.final[copyHalfTransport](actual,null,0);
   let bad=0,ex=[];for(let i=0;i<actual.length;i++)if(actual[i]!==expected[i]){bad++;if(ex.length<4)ex.push([i,actual[i],expected[i]]);}
   outputs.push({name:c.name,words:actual.length,bad,ex});
  }return {adapter:e.adapter,outputs};}finally{e.dispose();}
 },{base,cases});
 console.log(JSON.stringify(result,null,2));assert.equal(result.adapter.vendor,"apple");assert.equal(result.adapter.isFallbackAdapter,false);for(const o of result.outputs)assert.equal(o.bad,0,o.name);
}finally{await browser?.close();await new Promise(r=>server.close(r));}

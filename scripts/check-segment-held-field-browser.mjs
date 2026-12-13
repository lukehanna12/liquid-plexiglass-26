import assert from "node:assert/strict";
import {createServer} from "node:http";
import {readFile} from "node:fs/promises";
import {resolve,extname} from "node:path";
const root=resolve(import.meta.dirname,".."),{chromium}=await import("playwright"),base="/evidence/qualification/control-segment-lens-v36/",dir=root+base,cases=JSON.parse(await readFile(dir+"cases.json"));
const server=createServer(async(req,res)=>{try{const p=resolve(root,"."+new URL(req.url,"http://localhost").pathname);if(p===root){res.setHeader("Content-Type","text/html");res.end("<body></body>");return;}if(!p.startsWith(root+"/")&&!p.startsWith(dir+"/"))throw Error("outside root");res.setHeader("Content-Type",[".mjs",".js"].includes(extname(p))?"text/javascript":"application/octet-stream");res.end(await readFile(p));}catch{res.statusCode=404;res.end();}});
await new Promise(r=>server.listen(0,"127.0.0.1",r));let browser;
try{
 browser=await chromium.launch({channel:"chrome",headless:true,args:["--enable-unsafe-webgpu","--use-angle=metal","--no-sandbox"]});
 const page=await browser.newPage();await page.goto("http://127.0.0.1:"+server.address().port);
 const result=await page.evaluate(async({base,cases})=>{
  const {createSegmentHeldFieldEvaluatorV1}=await import("/web/segment-held-field-v1.mjs"),{copyHalfTransport}=await import("/web/half-sampler.mjs");
  const e=await createSegmentHeldFieldEvaluatorV1(),outputs=[];
  try{for(const c of cases){
   const expected=new Uint16Array(await new Response((await fetch(base+c.file)).body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer());
   const t=await e.evaluate(c),actual=new Uint16Array(t.width*t.height*4);t[copyHalfTransport](actual,null,0);
   const [x,y,w,h]=c.scissor;let bad=[0,0,0,0],ex=[],n=0;
   for(let j=0;j<h;j++)for(let i=0;i<w;i++)for(let k=0;k<4;k++){let a=actual[((j+y)*t.width+x+i)*4+k],b=expected[n++];if(a!==b){bad[k]++;if(ex.length<6)ex.push([i+x,j+y,k,a,b]);}}
   outputs.push({name:c.name,stage:c.stage,words:n,bad,ex});
  }return {adapter:e.adapter,outputs};}finally{e.dispose();}
 },{base,cases});
 console.log(JSON.stringify(result,null,2));assert.equal(result.adapter.vendor,"apple");assert.equal(result.adapter.isFallbackAdapter,false);for(const o of result.outputs)assert.deepEqual(o.bad,[0,0,0,0],String(o.name));
}finally{await browser?.close();await new Promise(r=>server.close(r));}

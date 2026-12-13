import assert from "node:assert/strict";
import {chromium} from "playwright";
import {createServer} from "node:http";
import {readFile} from "node:fs/promises";
import {resolve,extname} from "node:path";
const root=resolve(import.meta.dirname,".."),base="/evidence/qualification/control-segment-lens-v15/",src="/evidence/qualification/control-segment-lens-v46/",cases=JSON.parse(await readFile(root+src+"cases.json"));
const server=createServer(async(req,res)=>{try{const p=resolve(root,"."+new URL(req.url,"http://localhost").pathname);if(p===root){res.setHeader("Content-Type","text/html");res.end("<body></body>");return;}if(!p.startsWith(root+"/"))throw Error("outside root");res.setHeader("Content-Type",[".mjs",".js"].includes(extname(p))?"text/javascript":"application/octet-stream");res.end(await readFile(p));}catch{res.statusCode=404;res.end();}});
await new Promise(r=>server.listen(0,"127.0.0.1",r));let browser;
try{
 browser=await chromium.launch({channel:process.env.LP_CHROME_CHANNEL??"chrome",headless:true,args:["--enable-unsafe-webgpu","--use-angle=metal","--no-sandbox"]});
 const page=await browser.newPage();await page.goto("http://127.0.0.1:"+server.address().port);
 const result=await page.evaluate(async({base,cases})=>{
  const {createSegmentHeldContentEvaluatorV1,segmentHeldContentPlanV1}=await import("/web/segment-held-content-v1.mjs"),{NativeHalfTexture,copyHalfTransport}=await import("/web/half-sampler.mjs");
  const src="/evidence/qualification/control-segment-lens-v46/",asset="/evidence/qualification/control-segment-lens-v45/",mask=new Uint8Array(await (await fetch(asset+"mask.a8")).arrayBuffer()),noise=new Uint8Array(await (await fetch(asset+"noise.bgra8")).arrayBuffer()),e=await createSegmentHeldContentEvaluatorV1(),outputs=[];
  const load=async p=>new Uint16Array(await new Response((await fetch(p)).body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer());
  try{for(const c of cases){
   const name={"trace":"original","rtl-trace":"rtl","wide-trace":"wide"}[c.name],plan=segmentHeldContentPlanV1(c),binding=["vertices","uniforms"].filter(k=>JSON.stringify(plan[k])!==JSON.stringify(c[k])),r=await e.evaluate({...c,labels:new NativeHalfTexture(...c.sourceSize,await load(src+c.file)),mask,noise});
   const bad=[],ex=[];for(const [k,ref] of [["warped","before"],["shadow","after"],["content","native"]]){const b=await load(base+name+"-"+ref+".bin.gz"),a=new Uint16Array(b.length);r[k][copyHalfTransport](a,null,0);let n=0,examples=[];for(let i=0;i<a.length;i++)if(a[i]!==b[i]){n++;if(examples.length<4)examples.push([i,a[i],b[i]]);}bad.push(n);ex.push(examples);}
   outputs.push({name,binding,bad,ex});
  }return {adapter:e.adapter,outputs};}finally{e.dispose();}
 },{base,cases});
 console.log(JSON.stringify(result,null,2));assert.equal(result.adapter.vendor,"apple");assert.equal(result.adapter.isFallbackAdapter,false);for(const o of result.outputs){assert.deepEqual(o.bad,[0,0,0],o.name);assert.deepEqual(o.binding,[],o.name);}
}finally{await browser?.close();await new Promise(r=>server.close(r));}

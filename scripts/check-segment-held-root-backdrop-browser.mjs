import assert from "node:assert/strict";
import {createServer} from "node:http";
import {readFile} from "node:fs/promises";
import {resolve,extname} from "node:path";
const root=resolve(import.meta.dirname,".."),{chromium}=await import("playwright"),base="/evidence/qualification/control-segment-lens-v43/",cases=JSON.parse(await readFile(root+base+"cases.json"));
const server=createServer(async(req,res)=>{try{const p=resolve(root,"."+new URL(req.url,"http://localhost").pathname);if(p===root){res.setHeader("Content-Type","text/html");res.end("<body></body>");return;}if(!p.startsWith(root+"/"))throw Error("outside root");res.setHeader("Content-Type",[".mjs",".js"].includes(extname(p))?"text/javascript":"application/octet-stream");res.end(await readFile(p));}catch{res.statusCode=404;res.end();}});
await new Promise(r=>server.listen(0,"127.0.0.1",r));let browser;
try{
 browser=await chromium.launch({channel:"chrome",headless:true,args:["--enable-unsafe-webgpu","--use-angle=metal","--no-sandbox"]});
 const page=await browser.newPage();await page.goto("http://127.0.0.1:"+server.address().port);
 const result=await page.evaluate(async({base,cases})=>{
  const {createSegmentHeldRootBackdropEvaluatorV1,segmentHeldBackdropCompositePlanV1}=await import("/web/segment-held-backdrop-composite-v1.mjs"),{NativeHalfTexture,copyHalfTransport}=await import("/web/half-sampler.mjs");
  const e=await createSegmentHeldRootBackdropEvaluatorV1(),outputs=[];
  const load=async(d)=>new Uint16Array(await new Response((await fetch(d)).body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer());
  const words=t=>{const a=new Uint16Array(t.width*t.height*4);t[copyHalfTransport](a,null,0);return a;};
  try{for(const c of cases){
   try{
    const plan=segmentHeldBackdropCompositePlanV1(c),binding=["vertices","indices","tex","clamp"].filter(k=>JSON.stringify(plan[k])!==JSON.stringify(c[k]));
    const r=await e.evaluate({...c,root:new NativeHalfTexture(...c.rootSize,await load(c.files.root))});
    const bad=[],counts=[],ex=[];
    for(const [key,rect] of [["composited",[0,0,...c.rootSize]],["backgroundCapture",c.captureRect],["background",[0,0,...c.rootSize]]]){
     const a=words(r[key]),b=await load(c.files[key]),[x,y,w,h]=rect;let n=0,m=0,errors=[];
     for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++)for(let k=0;k<4;k++){const q=(j*r[key].width+i)*4+k;n++;if(a[q]!==b[q]){m++;if(errors.length<5)errors.push([i,j,k,a[q],b[q]]);}}
     counts.push(n);bad.push(m);ex.push(errors);
    }
    outputs.push({name:c.name,binding,counts,bad,ex});
   }catch(e){outputs.push({name:c.name,error:String(e)});}
  }return {adapter:e.adapter,outputs};}finally{e.dispose();}
 },{base,cases});
 console.log(JSON.stringify(result,null,2));assert.equal(result.adapter.vendor,"apple");assert.equal(result.adapter.isFallbackAdapter,false);for(const o of result.outputs){assert.equal(o.error,undefined,o.name);assert.deepEqual(o.binding,[],o.name);assert.deepEqual(o.bad,[0,0,0],o.name);}
}finally{await browser?.close();await new Promise(r=>server.close(r));}

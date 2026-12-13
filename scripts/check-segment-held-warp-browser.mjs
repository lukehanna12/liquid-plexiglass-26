import assert from "node:assert/strict";
import {createServer} from "node:http";
import {readFile} from "node:fs/promises";
import {resolve,extname} from "node:path";
const root=resolve(import.meta.dirname,".."),{chromium}=await import("playwright"),base="/evidence/qualification/control-segment-lens-v37/",cases=JSON.parse(await readFile(root+base+"cases.json"));
const server=createServer(async(req,res)=>{try{const p=resolve(root,"."+new URL(req.url,"http://localhost").pathname);if(p===root){res.setHeader("Content-Type","text/html");res.end("<body></body>");return;}if(!p.startsWith(root+"/"))throw Error("outside root");res.setHeader("Content-Type",[".mjs",".js"].includes(extname(p))?"text/javascript":"application/octet-stream");res.end(await readFile(p));}catch{res.statusCode=404;res.end();}});
await new Promise(r=>server.listen(0,"127.0.0.1",r));let browser;
try{
 browser=await chromium.launch({channel:"chrome",headless:true,args:["--enable-unsafe-webgpu","--use-angle=metal","--no-sandbox"]});
 const page=await browser.newPage();await page.goto("http://127.0.0.1:"+server.address().port);
 const result=await page.evaluate(async({base,cases})=>{
  const {createSegmentHeldWarpEvaluatorV1,segmentLensHeldWarpPlanV1}=await import("/web/segment-held-warp-v1.mjs"),{NativeHalfTexture,copyHalfTransport}=await import("/web/half-sampler.mjs");
  const e=await createSegmentHeldWarpEvaluatorV1(),outputs=[];
  const load=async(d,T=Uint16Array)=>new T(await new Response((await fetch(base+d.file)).body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer());
  const tex=async(d,size)=>new NativeHalfTexture(...size,await load(d));
  const words=t=>{const a=new Uint16Array(t.width*t.height*4);t[copyHalfTransport](a,null,0);return a;};
  try{for(const c of cases){
   try{
   const plan=segmentLensHeldWarpPlanV1(c);
   const binding=["vertices","matrix","tex","uniforms"].filter(k=>JSON.stringify(plan[k])!==JSON.stringify(c[k]));
   const r=await e.evaluate({plan,source:await tex(c.files.source,c.sourceSize),field:await tex(c.files.field,c.fieldSize),destination:c.blend?await tex(c.files.destination,c.targetSize):null});
   const actual=[r.coords,words(r.isolated),words(r.composited)],expected=await Promise.all([load(c.files.coords,Float32Array),load(c.files.isolated),load(c.files.composited)]);
   const [x,y,w,h]=c.scissor,bad=[0,0,0],ex=[[],[],[]];let n=0;
   for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++)for(let k=0;k<4;k++){
    const q=(j*c.targetSize[0]+i)*4+k;n++;
    for(let z=0;z<3;z++)if(actual[z][q]!==expected[z][q]){bad[z]++;if(ex[z].length<8)ex[z].push([i,j,k,actual[z][q],expected[z][q]]);}
   }
   outputs.push({name:c.name,binding,bad,ex,words:n});
   }catch(e){outputs.push({name:c.name,error:String(e)});}
  }return {adapter:e.adapter,outputs};}finally{e.dispose();}
 },{base,cases});
 console.log(JSON.stringify(result,null,2));assert.equal(result.adapter.vendor,"apple");assert.equal(result.adapter.isFallbackAdapter,false);for(const o of result.outputs){assert.equal(o.error,undefined,o.name);assert.deepEqual(o.binding,[],o.name);assert.deepEqual(o.bad,[0,0,0],o.name);}
}finally{await browser?.close();await new Promise(r=>server.close(r));}

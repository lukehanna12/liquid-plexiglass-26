import assert from "node:assert/strict";
import {chromium} from "playwright";
import {createServer} from "node:http";
import {readFile} from "node:fs/promises";
import {resolve,extname} from "node:path";
const root=resolve(import.meta.dirname,".."),base="/evidence/qualification/control-segment-lens-v15/",src="/evidence/qualification/control-segment-lens-v51/",cases=JSON.parse(await readFile(root+src+"cases.json"));
const server=createServer(async(req,res)=>{try{const p=resolve(root,"."+new URL(req.url,"http://localhost").pathname);if(p===root){res.setHeader("Content-Type","text/html");res.end("<body></body>");return;}if(!p.startsWith(root+"/"))throw Error("outside root");res.setHeader("Content-Type",[".mjs",".js"].includes(extname(p))?"text/javascript":"application/octet-stream");res.end(await readFile(p));}catch{res.statusCode=404;res.end();}});
await new Promise(r=>server.listen(0,"127.0.0.1",r));let browser;
try{
 browser=await chromium.launch({channel:process.env.LP_CHROME_CHANNEL??"chrome",headless:true,args:["--enable-unsafe-webgpu","--use-angle=metal","--no-sandbox"]});
 const page=await browser.newPage();await page.goto("http://127.0.0.1:"+server.address().port);
 const result=await page.evaluate(async({base,cases})=>{
  const {createSegmentHeldColdMaterialEvaluatorV1}=await import("/web/segment-held-cold-material-v1.mjs"),{segmentLensHeldCapturePlanV1}=await import("/web/segment-lens-v1.mjs"),{NativeHalfTexture,copyHalfTransport}=await import("/web/half-sampler.mjs");
  const asset="/evidence/qualification/control-segment-lens-v45/",src="/evidence/qualification/control-segment-lens-v51/",mask=new Uint8Array(await (await fetch(asset+"mask.a8")).arrayBuffer()),noise=new Uint8Array(await (await fetch(asset+"noise.bgra8")).arrayBuffer()),e=await createSegmentHeldColdMaterialEvaluatorV1(),outputs=[];
  const load=async p=>new Uint16Array(await new Response((await fetch(p)).body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer());
  try{for(const c of cases){
   try{
   const r=await e.evaluate({...c,root:new NativeHalfTexture(...c.rootSize,await load(src+c.files.root)),mask,noise}),bad={},ex={},counts={};
   for(const k of ["composited","backgroundCapture","background","innerField","warped","foregroundCapture","final"]){const b=await load(src+c.files[k]),a=new Uint16Array(b.length);r[k][copyHalfTransport](a,null,0);let n=0,count=0,examples=[],[x,y,w,h]=k==="innerField"?r.plan.field.definedRect:k.endsWith("Capture")?segmentLensHeldCapturePlanV1({...c,stage:k==="backgroundCapture"?"background":"foreground",label:{rect:c.labelRect,size:c.targetSize}}).definedRect:[0,0,r[k].width,r[k].height];for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++)for(let ch=0;ch<4;ch++){let q=(j*r[k].width+i)*4+ch;count++;if(a[q]!==b[q]){n++;if(examples.length<4)examples.push([i,j,ch,a[q],b[q]]);}}bad[k]=n;ex[k]=examples;counts[k]=count;}
   outputs.push({name:c.name,bad,counts,ex});
   }catch(e){outputs.push({name:c.name,error:String(e)});}
  }return {adapter:e.adapter,outputs};}finally{e.dispose();}
 },{base,cases});
 console.log(JSON.stringify(result,null,2));assert.equal(result.adapter.vendor,"apple");assert.equal(result.adapter.isFallbackAdapter,false);for(const o of result.outputs){assert.equal(o.error,undefined,o.name);assert.ok(Object.values(o.bad).every(x=>x===0),o.name);}
}finally{await browser?.close();await new Promise(r=>server.close(r));}

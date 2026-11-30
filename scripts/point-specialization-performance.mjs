import {chromium} from "playwright";
import {readFile,writeFile} from "node:fs/promises";
import {startServer} from "./serve.mjs";
import {specializePointSampling} from "../benchmarks/point-specialization.mjs";
const fragment=process.env.LP_FRAGMENT==="1",interior=process.env.LP_INTERIOR==="1";
const baseline=await readFile("benchmarks/baseline-continuous.wgsl","utf8");
const source=fragment||interior?specializePointSampling(baseline):baseline;
const canvas=await readFile("web/canvas.wgsl","utf8");
const frag=fragment?(await import("../benchmarks/fragment-specialization.mjs")).specializeFragment(source,canvas):null;
const candidate=interior?(await import("../benchmarks/interior-point-specialization.mjs")).specializeInteriorPoint(source):fragment?frag.shader:specializePointSampling(source);
const server=await startServer();let browser;
try {
 browser=await chromium.launch({channel:"chromium",headless:false});
 const pages=[];
 for(const optimized of [false,true]){
  const page=await browser.newPage();
  await page.route("**/web/continuous.wgsl",r=>r.fulfill({status:200,contentType:"text/plain",body:optimized?candidate:source}));
  if(fragment)await page.route("**/web/canvas.wgsl",r=>r.fulfill({status:200,contentType:"text/plain",body:optimized?frag.canvas:canvas}));
  await page.goto(server.url+"/demo/test.html");
  const adapter=await page.evaluate(async()=>{
   const {ContinuousScene,Glass,glassEffect,createCanvasRenderer}=await import("/web/index.mjs");
   const w=512,h=384;
   const scene=new ContinuousScene(w,h,Float32Array.from({length:w*h*4},(_,i)=>i%4===3?1:((i*37)%257)/256));
   const canvas=document.createElement("canvas");canvas.width=640;canvas.height=128;
   const renderer=await createCanvasRenderer(canvas,scene,{offscreen:true});
   window.resize=(width,height)=>{canvas.width=width;canvas.height=height;};
   window.batch=async(n,width,height)=>{const s=glassEffect({rect:[0,0,width/2,height/2],shape:"capsule",glass:Glass.regular.appearance("light")});const view={density:2,samples:2};const t=performance.now();for(let i=0;i<n;i++){renderer.draw(s,view);}await renderer.idle();return (performance.now()-t)/n;};
   return {vendor:renderer.adapter.vendor,architecture:renderer.adapter.architecture,isFallbackAdapter:renderer.adapter.isFallbackAdapter};
  });
  if(adapter.isFallbackAdapter||adapter.vendor!=="apple")throw Error("Apple hardware unavailable");
  pages.push(page);
 }
 const rows=[];
 for(const [w,h] of [[640,128],[1024,512]]){
  for(const p of pages){await p.evaluate(([w,h])=>window.resize(w,h),[w,h]);await p.evaluate(([w,h])=>window.batch(3,w,h),[w,h]);}
  const original=[],optimized=[];
  for(let i=0;i<8;i++)for(const k of i%2?[1,0]:[0,1]){
   const v=await pages[k].evaluate(([w,h])=>window.batch(4,w,h),[w,h]);(k?optimized:original).push(v);
  }
  const median=v=>{v=[...v].sort((a,b)=>a-b);return (v[3]+v[4])/2;};
  rows.push({width:w,height:h,original,optimized,originalMedianMs:median(original),optimizedMedianMs:median(optimized)});
 }
 const report={native:true,method:"interleaved AB/BA; four queue submissions per batch; eight batches per route; two realistic viewports; equal optical work",rows};
 await writeFile(interior?"benchmark-output/interior-performance.json":fragment?"benchmark-output/fragment-performance.json":"benchmark-output/point-specialization-performance.json",JSON.stringify(report,null,2)+"\n");console.log(JSON.stringify(report));
}finally{await browser?.close();await server.close();}

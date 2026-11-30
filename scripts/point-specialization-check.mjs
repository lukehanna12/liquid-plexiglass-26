import {chromium} from "playwright";
import {readFile,mkdir,writeFile} from "node:fs/promises";
import {startServer} from "./serve.mjs";
import {specializePointSampling} from "../benchmarks/point-specialization.mjs";
const native=process.env.LP_NATIVE==="1";
if(native&&(process.platform!=="darwin"||process.arch!=="arm64"))throw Error("Native requires Apple silicon");
const source=await readFile(new URL("../benchmarks/baseline-continuous.wgsl",import.meta.url),"utf8");
const candidate=specializePointSampling(source);
const server=await startServer();let browser;
try{
 browser=await chromium.launch({channel:"chromium",headless:!native,args:native?[]:["--enable-unsafe-webgpu","--use-angle=swiftshader","--no-sandbox"]});
 async function run(optimized){
  const page=await browser.newPage();
  try{
   await page.route("**/web/continuous.wgsl",r=>r.fulfill({status:200,contentType:"text/plain",body:optimized?candidate:source}));
   await page.goto(server.url+"/demo/test.html");
   return await page.evaluate(async()=>{
    const {ContinuousScene,createCanvasRenderer,createEvaluator,Glass,glassEffect,makeQuery}=await import("/web/index.mjs");
    const scenes=[
     new ContinuousScene(40,32,Float32Array.from({length:40*32*4},(_,i)=>i%4===3?1:(i*23%257)/256),{step:[2,2]}),
     new ContinuousScene(1,32,Float32Array.from({length:32*4},(_,i)=>i%4===3?1:(i*37%251)/250),{origin:[-3,4],step:[1,3]}),
     new ContinuousScene(32,1,Float32Array.from({length:32*4},(_,i)=>i%4===3?1:(i*17%241)/240),{origin:[7,-2],step:[3,1]})
    ];
    const controls=[];const canvas=document.createElement("canvas");canvas.width=96;canvas.height=64;
    let adapter;
    for(const scene of scenes){
     const compute=await createEvaluator(scene,{kernel:"diamond",integrator:"direct"});
     try{
      const renderer=await createCanvasRenderer(canvas,scene,{offscreen:true});
      try{
       adapter={vendor:renderer.adapter.vendor,architecture:renderer.adapter.architecture,device:renderer.adapter.device,description:renderer.adapter.description,isFallbackAdapter:renderer.adapter.isFallbackAdapter};
       const surfaces=[
        glassEffect({id:"a",rect:[4,4,76,46],shape:"capsule",glass:Glass.clear}),
        glassEffect({id:"b",rect:[3,2,75,49],shape:"rounded-rectangle",radii:[7,9,15,12],glass:Glass.regular.appearance("light").tint([.2,.5,.7,.3]).interactive()}),
        glassEffect({id:"c",rect:[9,5,59,50],shape:"rounded-rectangle",radii:[12,12,12,12],glass:Glass.regular}),
        glassEffect({id:"d",rect:[12,5,48,48],shape:"circle",glass:Glass.clear,projection:"air-background"})
       ];
       const state={pointer:[23.4,24.7,.2,-.3],hover:.25,press:.4};
       const q=surfaces.flatMap(surface=>Array.from({length:121},(_,i)=>makeQuery(surface,((i%11)-1)*9.125,(Math.floor(i/11)-1)*7.25,state)));
       const data=await compute.evaluate(q);
       const bits=[...new Uint32Array(data.buffer,data.byteOffset,data.length)];
       const frames=[];const times=[];
       for(const surface of surfaces){
        for(const view of [{samples:1,density:1},{samples:2,density:1.5,origin:[-.125,.375]},{samples:3,density:2,magnification:1.25,origin:[12,9]}]){
         renderer.draw(surface,view,state);await renderer.idle();
         frames.push([...await renderer.readPixels()]);
        }
       }
       const view={samples:2,density:1.5,origin:[-.125,.375]};
       for(let i=0;i<5;i++){const start=performance.now();renderer.draw(surfaces[1],view,state);await renderer.idle();if(i>0)times.push(performance.now()-start);}
       controls.push({bits,frames,times});
      }finally{renderer.dispose();}
     }finally{compute.dispose();}
    }
    return {adapter,controls};
   });
  }finally{await page.close();}
 }
 const a=await run(false),b=await run(true);
 if(native&&(a.adapter.isFallbackAdapter||!/apple/i.test(JSON.stringify(a.adapter))))throw Error("Apple hardware not identified");
 const equal=(x,y)=>x.length===y.length&&x.every((v,i)=>v===y[i]);
 let floats=0,bytes=0,mismatchFloats=0,mismatchBytes=0;
 for(let i=0;i<a.controls.length;i++){
  const x=a.controls[i],y=b.controls[i];
  floats+=x.bits.length;mismatchFloats+=x.bits.filter((v,j)=>v!==y.bits[j]).length;
  for(let j=0;j<x.frames.length;j++){bytes+=x.frames[j].length;mismatchBytes+=x.frames[j].filter((v,k)=>v!==y.frames[j][k]).length;}
 }
 const median=v=>{v=v.slice().sort((a,b)=>a-b);return (v[(v.length-1)>>1]+v[v.length>>1])/2;};
 const original=a.controls.flatMap(c=>c.times),optimized=b.controls.flatMap(c=>c.times);
 const report={native,adapter:a.adapter,float32Words:floats,rgba8Bytes:bytes,mismatchFloats,mismatchBytes,original,optimized,originalMedianMs:median(original),optimizedMedianMs:median(optimized),scope:"same shader operations; finite A/B software or hardware controls, not universal proof"};
 await mkdir("benchmark-output",{recursive:true});await writeFile("benchmark-output/point-specialization.json",JSON.stringify(report,null,2)+"\n");console.log(JSON.stringify(report));
 if(mismatchFloats||mismatchBytes)throw Error("Point specialization changes pinned results");
}finally{await browser?.close();await server.close();}

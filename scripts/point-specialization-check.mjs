import assert from "node:assert/strict";
import {chromium} from "playwright";
import {readFile,mkdir,writeFile} from "node:fs/promises";
import {startServer} from "./serve.mjs";
import {specializePointSampling} from "../benchmarks/point-specialization.mjs";
const native=process.env.LP_NATIVE==="1",bundle=process.env.LP_BUNDLE==="1",fragment=process.env.LP_FRAGMENT==="1",interior=process.env.LP_INTERIOR==="1",faceBaseline=process.env.LP_FACE_BASELINE==="1",productionBaseline=process.env.LP_PRODUCTION_BASELINE==="1";
if([bundle,fragment,interior,faceBaseline,productionBaseline].filter(Boolean).length>1)throw Error("Choose one candidate");
if(bundle){const {buildBrowser}=await import("./build-browser.mjs");await buildBrowser("benchmark-output/capture/bundle");}
if(native&&(process.platform!=="darwin"||process.arch!=="arm64"))throw Error("Native requires Apple silicon");
const baseline=await readFile(new URL("../benchmarks/baseline-continuous.wgsl",import.meta.url),"utf8");
const source=fragment||interior?specializePointSampling(baseline):baseline;
const canvasSource=await readFile(new URL("../web/canvas.wgsl",import.meta.url),"utf8");
const frag=fragment?(await import("../benchmarks/fragment-specialization.mjs")).specializeFragment(source,canvasSource):null;
const candidate=interior?(await import("../benchmarks/interior-point-specialization.mjs")).specializeInteriorPoint(source):fragment?frag.shader:specializePointSampling(source);
const preFace=faceBaseline?await readFile("benchmarks/baselines/pre-native-face-index.mjs","utf8"):null;
const productionShader=faceBaseline||productionBaseline?await readFile("web/continuous.wgsl","utf8"):null;
const server=await startServer();let browser;
try{
 browser=await chromium.launch({channel:"chromium",headless:!native,args:native?[]:["--enable-unsafe-webgpu","--use-angle=swiftshader","--no-sandbox"]});
 async function run(optimized){
  const page=await browser.newPage();
  try{
   if(!bundle)await page.route("**/web/continuous.wgsl",r=>r.fulfill({status:200,contentType:"text/plain",body:faceBaseline||productionBaseline?productionShader:optimized?candidate:source}));
   // Historical baseline entry modules define their own Glass identity. Restore
   // the prior dependency routing for their consumers before any earlier
   // production-specific overlay is installed. Keep the numerical A/B checks.
   if((faceBaseline||productionBaseline)&&!optimized)for(const name of ["canvas.mjs","native-controls.mjs","shell-layout.mjs","window-appearance.mjs"]){
    const body=await readFile("benchmarks/baselines/stable-interface/web-"+name+".prior","utf8");
    await page.route("**/web/"+name,r=>r.fulfill({status:200,contentType:"text/javascript",body}));
   }
   if(productionBaseline&&!optimized)for(const name of ["index.mjs","canvas.mjs","gpu-evaluator.mjs","air-optics-gpu.mjs","half-sampler-gpu.mjs"]){
    const body=await readFile("benchmarks/baselines/production/"+name,"utf8");
    await page.route("**/web/"+name,r=>r.fulfill({status:200,contentType:"text/javascript",body}));
   }
   if(faceBaseline&&!optimized)await page.route("**/web/index.mjs",r=>r.fulfill({status:200,contentType:"text/javascript",body:preFace}));
   if(fragment)await page.route("**/web/canvas.wgsl",r=>r.fulfill({status:200,contentType:"text/plain",body:optimized?frag.canvas:canvasSource}));
   await page.goto(server.url+"/demo/test.html");
   return await page.evaluate(async entry=>{
    const {ContinuousScene,createCanvasRenderer,createEvaluator,Glass,glassEffect,makeQuery}=await import(entry);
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
    const resources=new Map();for(const e of performance.getEntriesByType("resource")){const u=new URL(e.name);if(u.origin===location.origin&&/\.(mjs|js|wgsl)$/.test(u.pathname))resources.set(u.pathname,e.encodedBodySize);}
    return {adapter,controls,encodedRuntimeBytes:[...resources.values()].reduce((a,b)=>a+b,0),runtimeRequests:resources.size};
   },bundle&&optimized?"/benchmark-output/capture/bundle/index.mjs":"/web/index.mjs");
  }finally{await page.close();}
 }
 const a=await run(false),b=await run(true);
 if(native&&(a.adapter.isFallbackAdapter||!/apple/i.test(JSON.stringify(a.adapter))))throw Error("Apple hardware not identified");
 assert.deepEqual(a.adapter,b.adapter,"Matched adapter");
 assert.equal(a.controls.length,3);assert.equal(b.controls.length,3);
 let floats=0,bytes=0,mismatchFloats=0,mismatchBytes=0;
 for(let i=0;i<a.controls.length;i++){
  const x=a.controls[i],y=b.controls[i];
  assert.equal(x.bits.length,7744);assert.equal(y.bits.length,x.bits.length);assert.equal(x.frames.length,12);assert.equal(y.frames.length,x.frames.length);
  floats+=x.bits.length;mismatchFloats+=x.bits.filter((v,j)=>v!==y.bits[j]).length;
  for(let j=0;j<x.frames.length;j++){assert.equal(x.frames[j].length,96*64*4);assert.equal(y.frames[j].length,x.frames[j].length);bytes+=x.frames[j].length;mismatchBytes+=x.frames[j].filter((v,k)=>v!==y.frames[j][k]).length;}
 }
 const median=v=>{v=v.slice().sort((a,b)=>a-b);return (v[(v.length-1)>>1]+v[v.length>>1])/2;};
 const original=a.controls.flatMap(c=>c.times),optimized=b.controls.flatMap(c=>c.times);
 assert.equal(floats,23232);assert.equal(bytes,884736);
 const report={native,adapter:a.adapter,float32Words:floats,rgba8Bytes:bytes,mismatchFloats,mismatchBytes,original,optimized,originalMedianMs:median(original),optimizedMedianMs:median(optimized),sourceRuntimeBytes:a.encodedRuntimeBytes,candidateRuntimeBytes:b.encodedRuntimeBytes,sourceRuntimeRequests:a.runtimeRequests,candidateRuntimeRequests:b.runtimeRequests,scope:productionBaseline?"Production host-routing and resource-lifecycle hardening; exact finite default-route A/B versus immediate prior runtime":faceBaseline?"Additive explicit native face binding default-route regression versus pinned previous public index":bundle?"Full API minified bundle versus source modules; unchanged shader assets; finite exact A/B controls":fragment?"Zero-coverage fragment candidate; finite exact A/B controls, not unrestricted source-value proof":"same shader operations; finite A/B software or hardware controls, not universal proof"};
 await mkdir("benchmark-output",{recursive:true});await writeFile(productionBaseline?"benchmark-output/production-default-"+(native?"apple":"swiftshader")+".json":faceBaseline?"benchmark-output/native-face-default-"+(native?"apple":"swiftshader")+".json":bundle?"benchmark-output/browser-bundle.json":interior?"benchmark-output/interior-specialization.json":fragment?"benchmark-output/fragment-specialization.json":"benchmark-output/point-specialization.json",JSON.stringify(report,null,2)+"\n");console.log(JSON.stringify(report));
 if(mismatchFloats||mismatchBytes)throw Error("A/B candidate changes pinned results");
}finally{await browser?.close();await server.close();}

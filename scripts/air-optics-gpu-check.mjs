import assert from "node:assert/strict";
import {chromium} from "playwright";
import {startServer} from "./serve.mjs";
import {mkdir,writeFile} from "node:fs/promises";
const native=process.env.LP_NATIVE==="1";if(native&&(process.platform!=="darwin"||process.arch!=="arm64"))throw Error("Apple silicon required");
const server=await startServer();let browser;
try{
 browser=await chromium.launch({channel:"chromium",headless:!native,args:native?[]:["--enable-unsafe-webgpu","--use-angle=swiftshader","--no-sandbox"]});
 const page=await browser.newPage();await page.goto(server.url+"/demo/test.html");
 const result=await page.evaluate(async()=>{
  const {makeSource,controls}=await import("/demo/air-fixtures.mjs");
  const {evaluateAirNoBleed,createAirOpticsEvaluator,renderAirFrame,glassEffect}=await import("/web/index.mjs");
  const source=makeSource(),{uniforms,points}=controls(),gpu=await createAirOpticsEvaluator(source);
  let maxColor=0,maxDiagnostic=0,cases=0,discarded=0;
  try{
   for(const u of uniforms){
    const a=await gpu.evaluate(points,u);
    for(let i=0;i<a.length;i++){
     const b=evaluateAirNoBleed(points[i],u,(uv,lod)=>source.sample(uv,lod)),v=a[i];
     if(b.discarded!==v.discarded)throw Error("Discard mismatch");
     if(b.discarded)discarded++;
     for(let k=0;k<4;k++){const e=Math.abs(v.rgba[k]-b.rgba[k]);maxColor=Math.max(maxColor,e);if(e>2e-4)throw Error("Color mismatch "+e);}
     for(const k of ["innerLOD","outerLOD","shadowLOD","shadowWeight"]){if((b[k]===null)!==(v[k]===null))throw Error("Diagnostic branch mismatch");if(b[k]!==null){const e=Math.abs(b[k]-v[k]);maxDiagnostic=Math.max(maxDiagnostic,e);if(e>2e-4)throw Error("Diagnostic mismatch "+e);}}
     cases++;
    }
   }
   const surface=glassEffect({id:"air",rect:[0,0,32,24],shape:"capsule"}),view={width:16,height:12,origin:[-4,4],samples:2},options={sourceRect:[-8,-8,64,48]};
   const cpu=await renderAirFrame(surface,source,uniforms[0],view,{...options,backend:"cpu"});
   const frame=await renderAirFrame(surface,source,uniforms[0],view,{...options,backend:"gpu"});
   let maxFrame=0;for(let i=0;i<cpu.rgba.length;i++){maxFrame=Math.max(maxFrame,Math.abs(cpu.rgba[i]-frame.rgba[i]));}if(maxFrame>2e-4)throw Error("Frame mismatch "+maxFrame);
   return {adapter:gpu.adapter,cases,discarded,maxColor,maxDiagnostic,framePixels:192,maxFrame,scope:"explicit no-bleed AIR continuous sampler and compositing parity, not executed native Glass"};
  }finally{gpu.dispose();}
 });
 if(native)assert.ok(!result.adapter.isFallbackAdapter&&/apple/i.test(JSON.stringify(result.adapter)));
 await mkdir("benchmark-output",{recursive:true});await writeFile("benchmark-output/"+(native?"native-":"")+"air-optics-gpu.json",JSON.stringify(result,null,2)+"\n");console.log(JSON.stringify(result));
}finally{await browser?.close();await server.close();}

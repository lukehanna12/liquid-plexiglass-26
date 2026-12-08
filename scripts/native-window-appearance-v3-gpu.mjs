import assert from "node:assert/strict";
import {chromium} from "playwright";
import {startServer} from "./serve.mjs";
import {frameCases,makeFrame} from "./native-window-appearance-fixtures.mjs";
import {readFileSync,writeFileSync} from "node:fs";
import {createHash} from "node:crypto";
const fixture=()=>JSON.parse(readFileSync(new URL("../evidence/qualification/native-window-appearance-v3/fixtures.json",import.meta.url),"utf8"));
const native=process.env.LP_NATIVE==="1";
if(native&&(process.platform!=="darwin"||process.arch!=="arm64"))throw Error("Apple silicon required");
const server=await startServer();let browser;
try{
 browser=await chromium.launch({channel:"chromium",headless:!native,args:native?[]:["--enable-unsafe-webgpu","--use-angle=swiftshader","--no-sandbox"]});
 const page=await browser.newPage();await page.goto(server.url+"/demo/test.html");
 const result=await page.evaluate(async({raw,select,build})=>{
  const api=await import("/web/index.mjs");
  const cases=Function("return ("+select+")")()(api,raw),make=Function("return ("+build+")")();
  let adapter,frames=0,channels=0,max=0,changedFrames=0,lagFrames=0;
  const previous=new Map();
  for(const c of cases)for(const pattern of [false,true]){
   const f=make(api,c,pattern);
   if(!adapter){const e=await api.createAirOpticsEvaluator(f.source);adapter=e.adapter;e.dispose();}
   const opts={sourceRect:f.sourceRect,bleed:f.binding.bleed};
   const cpu=await api.renderAirFrame(f.surface,f.source,f.binding.uniforms,f.view,{...opts,backend:"cpu"});
   const gpu=await api.renderAirFrame(f.surface,f.source,f.binding.uniforms,f.view,{...opts,backend:"gpu"});
   if(gpu.backend!=="gpu")throw Error("GPU route not exercised");
   for(let j=0;j<cpu.rgba.length;j++){const e=Math.abs(cpu.rgba[j]-gpu.rgba[j]);if(!Number.isFinite(e)||e>2e-4)throw Error(c.r.id+" discrepancy "+e);max=Math.max(max,e);channels++;}
   if(c.r.sequence){
    const k=c.r.sequence+"/"+pattern,prev=previous.get(k);
    if(prev&&c.s.requested.active!==c.s.committed.active){
     if(prev.some((x,i)=>x!==cpu.rgba[i]))throw Error("Uncommitted activation changed generated appearance");
     lagFrames++;
    }
    if(prev&&prev.some((x,i)=>Math.abs(x-cpu.rgba[i])>1e-5))changedFrames++;
    previous.set(k,cpu.rgba);
   }
   frames++;
  }
  return {adapter,frames,channels,maxAbsoluteError:max,changedFrames,lagFrames};
 },{raw:fixture(),select:frameCases.toString(),build:makeFrame.toString()});
 if(native)assert.ok(result.adapter.vendor==="apple"&&!result.adapter.isFallbackAdapter);
 assert.equal(result.frames,118);assert.equal(result.channels,9440);assert.ok(result.changedFrames>0);assert.equal(result.lagFrames,0);
 const paths=["evidence/qualification/native-window-appearance-v3/fixtures.json","scripts/native-window-appearance-fixtures.mjs","scripts/native-window-appearance-v3-gpu.mjs","scripts/native-window-appearance-v3-parity.mjs","tests/native_window_appearance_v3.rs","tests/native_window_appearance_v2.rs","web/window-appearance.mjs","web/native-filter.mjs","web/native-affine.mjs","rust/window_appearance.rs","rust/native_filter.rs","rust/public.rs","web/air-optics.wgsl"];
 const receipt={native,...result,scope:"Observed settled dark branch graph checkpoints, controlled neutral or directly observed mixed feedback targets and caller-owned source/Context, regenerated binding and existing optical GPU path; no original compositor draw, native solver elapsed time or fractional active claim",sourceSHA256:Object.fromEntries(paths.map(p=>[p,createHash("sha256").update(readFileSync(new URL("../"+p,import.meta.url))).digest("hex")]))};
 console.log(JSON.stringify(receipt));
 if(process.env.LP_WINDOW_APPEARANCE_V3_GPU_EVIDENCE)writeFileSync(process.env.LP_WINDOW_APPEARANCE_V3_GPU_EVIDENCE,JSON.stringify(receipt,null,2)+"\n");
}finally{await browser?.close();await server.close();}

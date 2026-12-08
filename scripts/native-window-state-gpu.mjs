import assert from "node:assert/strict";
import {chromium} from "playwright";
import {startServer} from "./serve.mjs";
import {rows,replay,frameCases} from "./native-window-state-fixtures.mjs";
import {readFileSync,writeFileSync} from "node:fs";
import {createHash} from "node:crypto";
const native=process.env.LP_NATIVE==="1";
if(native&&(process.platform!=="darwin"||process.arch!=="arm64"))throw Error("Apple silicon required");
const server=await startServer();let browser;
try{
 browser=await chromium.launch({channel:"chromium",headless:!native,args:native?[]:["--enable-unsafe-webgpu","--use-angle=swiftshader","--no-sandbox"]});
 const page=await browser.newPage();await page.goto(server.url+"/demo/test.html");
 const result=await page.evaluate(async({raw,build,select})=>{
  const api=await import("/web/index.mjs"),{makeSource}=await import("/demo/air-fixtures.mjs");
  const cases=Function("return ("+select+")")()(Function("return ("+build+")")()(api,raw));
  const source=makeSource(),sourceRect=[-16,-16,320,160];
  const gpu=await api.createAirOpticsEvaluator(source);const adapter=gpu.adapter;gpu.dispose();
  let frames=0,channels=0,max=0,changedFrames=0,lagFrames=0,previous=new Map();
  for(const {suite,style,state} of cases){
   const s=api.glassEffect({rect:[0,0,240,48],shape:"capsule",glass:new api.Glass({style,scheme:state.committed.scheme})});
   const b=api.nativeWindowStateBinding(state,{style,size:[240,48],sourceRect});
   const view=[{width:5,height:4,origin:[1,22],density:1,magnification:1,samples:2},{width:3,height:2,origin:[2.125,23.75],density:2,magnification:4,samples:2}];
   for(const [i,v] of view.entries()){
    const opts={sourceRect,bleed:b.bleed};
    const cpu=await api.renderAirFrame(s,source,b.uniforms,v,{...opts,backend:"cpu"});
    const got=await api.renderAirFrame(s,source,b.uniforms,v,{...opts,backend:"gpu"});
    if(got.backend!=="gpu")throw Error("GPU route not exercised");
    for(let j=0;j<cpu.rgba.length;j++){const e=Math.abs(cpu.rgba[j]-got.rgba[j]);if(!Number.isFinite(e)||e>2e-4)throw Error("State frame discrepancy "+e);max=Math.max(max,e);channels++;}
    const k=suite+"/"+i,prev=previous.get(k);
    const lag=state.requested.active!==state.committed.active||state.requested.scheme!==state.committed.scheme;
    if(lag){if(!prev||prev.some((x,j)=>x!==cpu.rgba[j]))throw Error("Uncommitted request changed endpoint");lagFrames++;}
    if(prev&&prev.some((x,j)=>Math.abs(x-cpu.rgba[j])>1e-5))changedFrames++;
    previous.set(k,cpu.rgba);frames++;
   }
  }
  return {adapter,frames,channels,maxAbsoluteError:max,changedFrames,lagFrames};
 },{raw:rows("state"),build:replay.toString(),select:frameCases.toString()});
 if(native)assert.ok(result.adapter.vendor==="apple"&&!result.adapter.isFallbackAdapter);
 assert.ok(result.frames>40&&result.changedFrames>0&&result.lagFrames>0);
 const paths=["evidence/qualification/native-window-state-v1/state.tsv","scripts/native-window-state-fixtures.mjs","scripts/native-window-state-gpu.mjs","benchmarks/baselines/native-window-state-v1/web-window-appearance.mjs.reviewed","benchmarks/baselines/native-window-state-v1/rust-window_appearance.rs.reviewed","web/air-optics.wgsl"];
 const receipt={native,...result,scope:"Actual observed state selects explicit retained endpoint; no native display output or fractional active claim",sourceSHA256:Object.fromEntries(paths.map(p=>[p,createHash("sha256").update(readFileSync(new URL("../"+p,import.meta.url))).digest("hex")]))};
 console.log(JSON.stringify(receipt));
 if(process.env.LP_WINDOW_STATE_GPU_EVIDENCE)writeFileSync(process.env.LP_WINDOW_STATE_GPU_EVIDENCE,JSON.stringify(receipt,null,2)+"\n");
}finally{await browser?.close();await server.close();}

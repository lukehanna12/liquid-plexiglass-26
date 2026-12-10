import assert from "node:assert/strict";
import {chromium} from "playwright";
import {startServer} from "../../scripts/serve.mjs";
import {createHash} from "node:crypto";
import {readFile,writeFile} from "node:fs/promises";
import {chosen,view,sourceRect} from "./fixtures.mjs";
const native=process.env.LP_NATIVE==="1";
if(native)assert.ok(process.platform==="darwin"&&process.arch==="arm64");
const server=await startServer();let browser;
try{
 browser=await chromium.launch({channel:"chromium",headless:!native,args:native?[]:["--enable-unsafe-webgpu","--use-angle=swiftshader","--no-sandbox"]});
 const page=await browser.newPage();await page.goto(server.url+"/demo/test.html");
 const result=await page.evaluate(async({cases,view,sourceRect})=>{
  const {nativeControlState:state,nativeControlLayout:layout,renderNativeControlFrame,AirMipSource}=await import("/web/index.mjs");
  const {createControlSolidEvaluator}=await import("/web/control-gpu.mjs");
  const g=await createControlSolidEvaluator(),adapter=g.adapter;g.dispose();
  const source={source:new AirMipSource([{width:2,height:2,values:[.12,.2,.3,1,.6,.42,.3,1,.08,.1,.25,1,.55,.62,.5,1]},{width:1,height:1,values:[.3375,.335,.3375,1]}]),sourceRect};
  let frames=0,channels=0,max=0;
  for(const r of cases){
   const l=layout(state(r.kind,{scheme:r.dark?"dark":"light",rtl:!!r.rtl,value:1,selected:1,count:3}),{rect:[0,0,r.width,r.height],windowActive:!!r.active,wrapperFeedback:{notification:r.notification,contextGamma:2.4,freshMount:true,settled:true}});
   const a=await renderNativeControlFrame(l,null,view,{backend:"cpu",source}),b=await renderNativeControlFrame(l,null,view,{backend:"gpu",source});
   a.forEach((x,i)=>{const e=Math.abs(x-b[i]);if(!Number.isFinite(e)||e>2e-4)throw Error(JSON.stringify({run:r.run,stage:r.stage,i,e}));max=Math.max(max,e);channels++;});frames++;
  }
  return {adapter,frames,channels,maxAbsoluteError:max,scope:"Independent WGSL and JS resolved wrapper projection; physical native GPU is not native framebuffer equivalence"};
 },{cases:chosen,view,sourceRect});
 assert.equal(result.frames,24);assert.equal(result.channels,1152);
 if(native){assert.equal(result.adapter.vendor,"apple");assert.equal(result.adapter.isFallbackAdapter,false);}
 const paths=["web/native-controls.mjs","web/native-filter.mjs","web/native-appearance.mjs","web/control-gpu.mjs","web/air-optics.mjs","native/control-feedback-v3/gpu.mjs","native/control-feedback-v3/fixtures.mjs","evidence/qualification/control-feedback-v3/appearance.tsv"];
 const sourceSHA256=Object.fromEntries(await Promise.all(paths.map(async p=>[p,createHash("sha256").update(await readFile(p)).digest("hex")])));
 const r={native,...result,sourceSHA256};
 if(process.env.LP_WRAPPER_GPU_RECEIPT)await writeFile(process.env.LP_WRAPPER_GPU_RECEIPT,JSON.stringify(r,null,2)+"\n");
 console.log(JSON.stringify(r));
}finally{await browser?.close();await server.close();}

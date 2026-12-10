import assert from "node:assert/strict";
import {chromium} from "playwright";
import {startServer} from "../../scripts/serve.mjs";
import {createHash} from "node:crypto";
import {readFile,writeFile} from "node:fs/promises";
const cases=JSON.parse(await readFile(new URL("../../evidence/qualification/control-segment-motion-v4/layout.json",import.meta.url),"utf8")).filter(r=>r.qualifiedWidths);
const native=process.env.LP_NATIVE==="1";
if(native)assert.ok(process.platform==="darwin"&&process.arch==="arm64");
const server=await startServer();let browser;
try{
 browser=await chromium.launch({channel:"chromium",headless:!native,args:native?[]:["--enable-unsafe-webgpu","--use-angle=swiftshader","--no-sandbox"]});
 const page=await browser.newPage();await page.goto(server.url+"/demo/test.html");
 const result=await page.evaluate(async cases=>{
  const {nativeControlState:state,advanceNativeControl:advance,nativeControlLayout:layout,renderNativeControlFrame,AirMipSource}=await import("/web/index.mjs");
  const {createControlSolidEvaluator}=await import("/web/control-gpu.mjs");
  const g=await createControlSolidEvaluator(),adapter=g.adapter;g.dispose();
  const source={source:new AirMipSource([{width:1,height:1,values:[.3,.4,.5,1]}]),sourceRect:[-12,-8,380,80]};
  let frames=0,channels=0,max=0;
  for(const r of cases){
   const s=advance(state(r.kind,{scheme:r.dark?"dark":"light",rtl:r.rtl,enabled:r.enabled,count:4}),"set",.03,{index:r.selected,animate:true});
   const l=layout(s,{rect:r.rect,appKitGeometry:{kind:"segmented",widths:r.widths}});
   const view={width:4,height:3,origin:[r.dividers[0][0]-1,r.rect[3]/2-1.5],density:1,magnification:1,samples:2};
   const a=await renderNativeControlFrame(l,null,view,{backend:"cpu",source}),b=await renderNativeControlFrame(l,null,view,{backend:"gpu",source});
   a.forEach((x,i)=>{const e=Math.abs(x-b[i]);if(!Number.isFinite(e)||e>2e-4)throw Error(JSON.stringify({run:r.run,selected:r.selected,i,e}));max=Math.max(max,e);channels++;});frames++;
  }
  return {adapter,frames,channels,maxAbsoluteError:max,scope:"Independent JS/WGSL portable segment projections; not native framebuffer equivalence"};
 },cases);
 assert.equal(result.frames,32);assert.equal(result.channels,1536);
 if(native){assert.equal(result.adapter.vendor,"apple");assert.equal(result.adapter.isFallbackAdapter,false);}
 const paths=["web/native-controls.mjs","web/native-appearance.mjs","web/control-gpu.mjs","web/air-optics.mjs","native/control-segment-motion-v4/gpu.mjs","evidence/qualification/control-segment-motion-v4/layout.json"];
 const sourceSHA256=Object.fromEntries(await Promise.all(paths.map(async p=>[p,createHash("sha256").update(await readFile(p)).digest("hex")])));
 const r={native,...result,sourceSHA256};
 if(process.env.LP_SEGMENT_GPU_RECEIPT)await writeFile(process.env.LP_SEGMENT_GPU_RECEIPT,JSON.stringify(r,null,2)+"\n");
 console.log(JSON.stringify(r));
}finally{await browser?.close();await server.close();}

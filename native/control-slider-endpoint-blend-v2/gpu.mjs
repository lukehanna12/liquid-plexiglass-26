import assert from "node:assert/strict";
import {chromium} from "playwright";
import {startServer} from "../../scripts/serve.mjs";
import {createHash} from "node:crypto";
import {readFile,writeFile} from "node:fs/promises";
const native=process.env.LP_NATIVE==="1";
if(native)assert.ok(process.platform==="darwin"&&process.arch==="arm64");
const server=await startServer();let browser;
try{
 browser=await chromium.launch({channel:"chromium",headless:!native,args:native?[]:["--enable-unsafe-webgpu","--use-angle=swiftshader","--no-sandbox"]});
 const page=await browser.newPage();await page.goto(server.url+"/demo/test.html");
 const result=await page.evaluate(async()=>{
  const {nativeControlState:state,nativeControlLayout:layout,advanceNativeControl:advance,nativeControlHitTest:hit,renderNativeControlFrame,AirMipSource}=await import("/web/index.mjs");
  const {createControlSolidEvaluator}=await import("/web/control-gpu.mjs");
  const g=await createControlSolidEvaluator(),adapter=g.adapter;g.dispose();
  const source={source:new AirMipSource([{width:1,height:1,values:[.3,.4,.5,1]}]),sourceRect:[-16,-16,320,160]};
  let frames=0,channels=0,max=0,precisionRejections=0,autoFrames=0,autoMax=0;
  for(const scheme of ["light","dark"])for(const rtl of [false,true])for(const value of [.002,.011,.989,.998])for(const pressed of [false,true]){
   const rect=[0,0,240,16];let s=state("slider",{scheme,rtl,value});
   if(pressed)s=advance(s,"down",0,hit(layout(s,{rect}),[10+220*(rtl?1-value:value),8]));
   const l=layout(s,{rect,windowActive:true,time:pressed?1:0});
   const f=l.solid.find(x=>x.id.startsWith("fill-"));
   assertLocal(f);
   const edge=rtl?f.rect[0]:f.rect[0]+f.rect[2];
   for(const magnification of [1,10,100,1000]){
    const origin=[edge+.15-.5/magnification,f.rect[1]+f.rect[3]/2-.5/magnification];
    const v={width:1,height:1,origin,samples:1,magnification};
    const a=await renderNativeControlFrame(l,null,v,{backend:"cpu",source});
    if(magnification===1000){
     try{await renderNativeControlFrame(l,null,v,{backend:"gpu",source});throw Error("expected explicit GPU precision rejection");}
     catch(e){if(e.message!=="Control GPU coordinate precision exhausted")throw e;precisionRejections++;}
     const auto=await renderNativeControlFrame(l,null,v,{backend:"auto",source});
     a.forEach((x,i)=>{const e=Math.abs(x-auto[i]);if(!Number.isFinite(e)||e>2e-4)throw Error(JSON.stringify({scheme,rtl,value,pressed,magnification,i,e,backend:"auto"}));autoMax=Math.max(autoMax,e);});autoFrames++;continue;
    }
    const b=await renderNativeControlFrame(l,null,v,{backend:"gpu",source});
    a.forEach((x,i)=>{const e=Math.abs(x-b[i]);if(!Number.isFinite(e)||e>2e-4)throw Error(JSON.stringify({scheme,rtl,value,pressed,magnification,i,e}));max=Math.max(max,e);channels++;});frames++;
   }
  }
  function assertLocal(x){if(!x)throw Error("missing fill constituent");}
  return {adapter,frames,channels,maxAbsoluteError:max,precisionRejections,autoFrames,autoMaxAbsoluteError:autoMax,scope:"Independent WGSL and JS constituent composition; native GPU adapter is not native framebuffer equivalence"};
 });
 assert.equal(result.frames,96);assert.equal(result.channels,384);
 assert.equal(result.precisionRejections,32);assert.equal(result.autoFrames,32);
 if(native){assert.equal(result.adapter.vendor,"apple");assert.equal(result.adapter.isFallbackAdapter,false);}
 const paths=["web/native-controls.mjs","web/native-appearance.mjs","web/control-gpu.mjs","web/air-optics.mjs","native/control-slider-endpoint-blend-v2/gpu.mjs"];
 const sourceSHA256=Object.fromEntries(await Promise.all(paths.map(async p=>[p,createHash("sha256").update(await readFile(p)).digest("hex")])));
 const r={native,...result,sourceSHA256};
 if(process.env.LP_ENDPOINT_GPU_RECEIPT)await writeFile(process.env.LP_ENDPOINT_GPU_RECEIPT,JSON.stringify(r,null,2)+"\n");
 console.log(JSON.stringify(r));
}finally{await browser?.close();await server.close();}

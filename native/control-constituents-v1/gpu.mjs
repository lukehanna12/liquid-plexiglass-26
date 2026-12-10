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
  const {nativeControlState:state,nativeControlLayout:layout,renderNativeControlFrame,AirMipSource}=await import("/web/index.mjs");
  const {createControlSolidEvaluator}=await import("/web/control-gpu.mjs");
  const g=await createControlSolidEvaluator(),adapter=g.adapter;g.dispose();
  const source={source:new AirMipSource([{width:1,height:1,values:[.3,.4,.5,1]}]),sourceRect:[-16,-16,320,160]};
  let frames=0,channels=0,max=0;
  for(const kind of ["slider","toggle","glass-toggle","segmented","glass-segmented"])for(const scheme of ["light","dark"])for(const windowActive of [false,true])for(const enabled of [false,true]){
   const rect=[0,0,kind==="slider"?240:kind.includes("toggle")?54:90,kind==="slider"?16:24];
   const s=state(kind,{scheme,enabled,value:kind==="slider"?.37:1,selected:1});
   const l=layout(s,{rect,windowActive}),origin=kind==="slider"?[29,6]:kind.includes("toggle")?[4,11]:[40,11];
   const v={width:4,height:3,origin,samples:2};
   const a=await renderNativeControlFrame(l,null,v,{backend:"cpu",source}),b=await renderNativeControlFrame(l,null,v,{backend:"gpu",source});
   a.forEach((x,i)=>{const e=Math.abs(x-b[i]);if(!Number.isFinite(e)||e>2e-4)throw Error(JSON.stringify({kind,scheme,windowActive,enabled,i,e}));max=Math.max(max,e);channels++;});frames++;
  }
  return {adapter,frames,channels,maxAbsoluteError:max,scope:"Independent WGSL and JS constituent composition; native GPU adapter is not native framebuffer equivalence"};
 });
 assert.equal(result.frames,40);assert.equal(result.channels,1920);
 if(native){assert.equal(result.adapter.vendor,"apple");assert.equal(result.adapter.isFallbackAdapter,false);}
 const paths=["web/native-controls.mjs","web/native-appearance.mjs","web/control-gpu.mjs","web/air-optics.mjs","native/control-constituents-v1/gpu.mjs"];
 const sourceSHA256=Object.fromEntries(await Promise.all(paths.map(async p=>[p,createHash("sha256").update(await readFile(p)).digest("hex")])));
 const r={native,...result,sourceSHA256};
 if(process.env.LP_CONSTITUENT_GPU_RECEIPT)await writeFile(process.env.LP_CONSTITUENT_GPU_RECEIPT,JSON.stringify(r,null,2)+"\n");
 console.log(JSON.stringify(r));
}finally{await browser?.close();await server.close();}

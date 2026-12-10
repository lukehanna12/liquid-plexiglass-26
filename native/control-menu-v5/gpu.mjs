import assert from "node:assert/strict";
import {chromium} from "playwright";
import {startServer} from "../../scripts/serve.mjs";
import {createHash} from "node:crypto";
import {readFile,writeFile} from "node:fs/promises";
const cases=JSON.parse(await readFile(new URL("../../evidence/qualification/control-menu-v5/layout.json",import.meta.url),"utf8"));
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
  const source={source:new AirMipSource([{width:1,height:1,values:[.3,.4,.5,1]}]),sourceRect:[-30,-40,300,300]};
  let frames=0,channels=0,max=0;
  for(const r of cases){
   const s=advance(state("dropdown",{scheme:r.dark?"dark":"light",rtl:r.rtl,count:r.rows.length,disabledItems:r.disabled}),"open",0);
   const n=r.highlight<0?s:advance(s,"move",0,{index:r.highlight});
   const l=layout(n,{rect:[-30,-40,r.button[2],r.button[3]],menuWidth:r.width,appKitGeometry:{kind:"menu-rows",separators:r.separators,origin:[0,0],separatorColor:[.1,.2,.3,.5]}});
   const view={width:4,height:3,origin:r.lines.length?[r.lines[0][1][0]+1,r.lines[0][1][1]-1]:[6,6],density:1,magnification:1,samples:2};
   const a=await renderNativeControlFrame(l,null,view,{backend:"cpu",source}),b=await renderNativeControlFrame(l,null,view,{backend:"gpu",source});
   a.forEach((x,i)=>{const e=Math.abs(x-b[i]);if(!Number.isFinite(e)||e>2e-4)throw Error(JSON.stringify({run:r.run,case:r.case,i,e}));max=Math.max(max,e);channels++;});frames++;
  }
  return {adapter,frames,channels,maxAbsoluteError:max,scope:"Independent JS/WGSL portable menu projections; not native framebuffer equivalence"};
 },cases);
 assert.equal(result.frames,48);assert.equal(result.channels,2304);
 if(native){assert.equal(result.adapter.vendor,"apple");assert.equal(result.adapter.isFallbackAdapter,false);}
 const paths=["web/native-controls.mjs","web/native-appearance.mjs","web/control-gpu.mjs","web/air-optics.mjs","native/control-menu-v5/gpu.mjs","evidence/qualification/control-menu-v5/layout.json"];
 const sourceSHA256=Object.fromEntries(await Promise.all(paths.map(async p=>[p,createHash("sha256").update(await readFile(p)).digest("hex")])));
 const r={native,...result,sourceSHA256};
 if(process.env.LP_MENU_GPU_RECEIPT)await writeFile(process.env.LP_MENU_GPU_RECEIPT,JSON.stringify(r,null,2)+"\n");
 console.log(JSON.stringify(r));
}finally{await browser?.close();await server.close();}

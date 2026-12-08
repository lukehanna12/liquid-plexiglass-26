import assert from "node:assert/strict";
import {chromium} from "playwright";
import {readFileSync,writeFileSync,mkdirSync} from "node:fs";
import {createHash} from "node:crypto";
import {startServer} from "./serve.mjs";
const native=process.env.LP_NATIVE==="1";
if(native&&(process.platform!=="darwin"||process.arch!=="arm64"))throw Error("Apple silicon required");
const path="evidence/qualification/native-control-declarations-v1/fixtures.json";
const rows=JSON.parse(readFileSync(path,"utf8"));
const server=await startServer();let browser;
try{
 browser=await chromium.launch({channel:"chromium",headless:!native,args:native?[]:["--enable-unsafe-webgpu","--use-angle=swiftshader","--no-sandbox"]});
 const page=await browser.newPage();await page.goto(server.url+"/demo/test.html");
 const result=await page.evaluate(async(rows)=>{
  const {AirMipSource,nativeControlState:state,nativeControlLayout:layout,renderNativeControlFrame}=await import("/web/index.mjs");
  const {createControlSolidEvaluator}=await import("/web/control-gpu.mjs");
  const g=await createControlSolidEvaluator(),adapter=g.adapter;g.dispose();
  const source={source:new AirMipSource([{width:1,height:1,values:[.3,.4,.5,1]}]),sourceRect:[-16,-16,320,160]};
  let si=0,li=0,frames=0,channels=0,max=0;const unique=new Set();
  for(const x of rows){
   let l,origin;
   if(x.case==="segment-layout"){
    if(si++%5!==0)continue;
    l=layout(state("segmented",{scheme:x.scheme,rtl:x.rtl,count:x.widths.length,selected:x.selected}),{rect:x.rect,appKitGeometry:{kind:"segmented",widths:x.widths}});
    const r=l.regions.items[x.selected];origin=[r[0]+.125,r[3]/2-1.5];
   }else if(x.case==="slider-layout"){
    if(li++%38!==0)continue;
    l=layout(state("slider",{scheme:x.scheme,rtl:x.rtl,value:x.input}),{rect:x.rect,appKitGeometry:{kind:"slider-rest",displayScale:2}});
    const r=l.regions.thumb;origin=[r[0]-1.125,r[3]/2-1.5];
   }else continue;
   const viewport={width:4,height:3,origin,samples:2};
   const a=await renderNativeControlFrame(l,null,viewport,{backend:"cpu",source});
   const b=await renderNativeControlFrame(l,null,viewport,{backend:"gpu",source});
   unique.add(JSON.stringify([...b]));
   if(a.length!==48||b.length!==48)throw Error("Unexpected frame shape");
   for(let j=0;j<48;j++){const e=Math.abs(a[j]-b[j]);if(!Number.isFinite(e)||e>2e-4)throw Error(JSON.stringify({x,j,e}));max=Math.max(max,e);channels++;}
   frames++;
  }
  return {adapter,frames,channels,distinctFrames:unique.size,maxAbsoluteError:max};
 },rows);
 assert.equal(result.frames,32);assert.equal(result.channels,1536);assert.ok(result.distinctFrames>=8);
 if(native){assert.equal(result.adapter.vendor,"apple");assert.equal(result.adapter.isFallbackAdapter,false);}
 const files=[path,"scripts/native-control-declarations-v1-gpu-check.mjs","web/native-controls.mjs","web/control-gpu.mjs","web/control-solids.wgsl"];
 const sourceSHA256=Object.fromEntries(files.map(p=>[p,createHash("sha256").update(readFileSync(p)).digest("hex")]));
 const report={native,...result,sourceSHA256,scope:"Independent GPU projection of readback geometry; not native framebuffer or private binding identity"};
 mkdirSync("benchmark-output",{recursive:true});writeFileSync("benchmark-output/native-control-declarations-v1-gpu.json",JSON.stringify(report,null,2)+"\n");console.log(JSON.stringify(report));
}finally{await browser?.close();await server.close();}

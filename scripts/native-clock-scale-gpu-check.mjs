import assert from "node:assert/strict";
import {chromium} from "playwright";
import {startServer} from "./serve.mjs";
import {nativeClockGlassVibrancyQuery,nativeClockGlassVibrantLayer} from "../web/index.mjs";
import {mkdir,writeFile} from "node:fs/promises";
const native=process.env.LP_NATIVE==="1";
if(native&&(process.platform!=="darwin"||process.arch!=="arm64"))throw Error("Apple silicon required");
const rows=[],expected=[];
for(const variant of ["settled","alternate"])for(const layer of ["gradient","highlight"])
 for(const sourceAlpha of [0,.15,.5,.9,1])for(const preserveHue of [false,true])
  for(const sampled of [[0,0,0,0],[.05,.2,.4,.5],[.1,.5,.8,1],[1.8,.4,.3,1],[.8,1.4,2,1]]){
   const operands={sourceAlpha,sampled,destination:[.17,.31,.43,1],clampLimit:0,preserveHue};
   rows.push(nativeClockGlassVibrancyQuery(variant,layer,operands));expected.push(nativeClockGlassVibrantLayer(variant,layer,operands));
  }
const server=await startServer();let browser;
try{
 const path=process.env.LP_BROWSER;
 browser=await chromium.launch({...(path?{executablePath:path}:{channel:"chromium"}),headless:true,args:native?["--enable-unsafe-webgpu"]:["--enable-unsafe-webgpu","--use-angle=swiftshader","--no-sandbox"]});
 const page=await browser.newPage();await page.goto(server.url+"/demo/test.html");
 const result=await page.evaluate(async rows=>{
  const {createNativeAppearanceEvaluator}=await import("/web/index.mjs"),gpu=await createNativeAppearanceEvaluator();
  try{return {adapter:gpu.adapter,values:await gpu.evaluate(rows)};}finally{gpu.dispose();}
 },rows);
 assert.equal(result.values.length,rows.length);let max=0;
 for(const [i,v] of result.values.entries()){
  assert.equal(v.discarded,false);
  for(let j=0;j<4;j++){const d=Math.abs(v.rgba[j]-expected[i][j]);max=Math.max(max,d);assert.ok(d<2e-4,JSON.stringify({i,j,d,v,expected:expected[i]}));}
 }
 if(native)assert.ok(result.adapter.vendor==="apple"&&!result.adapter.isFallbackAdapter);
 const report={native,adapter:result.adapter,cases:rows.length,channels:rows.length*4,maxAbsoluteError:max,scope:"Explicit captured clock matrix operands; continuous WGSL parity, not native compositor equivalence"};
 await mkdir("benchmark-output",{recursive:true});await writeFile("benchmark-output/native-clock-scale-"+(native?"apple":"swiftshader")+".json",JSON.stringify(report,null,2)+"\n");console.log(JSON.stringify(report));
}finally{await browser?.close();await server.close();}

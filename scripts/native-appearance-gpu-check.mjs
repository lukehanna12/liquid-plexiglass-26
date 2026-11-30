import assert from "node:assert/strict";
import {chromium} from "playwright";
import {startServer} from "./serve.mjs";
import {appearanceCases,appearanceExpected} from "./native-appearance-cases.mjs";
import {mkdir,writeFile} from "node:fs/promises";
const native=process.env.LP_NATIVE==="1";
if(native&&(process.platform!=="darwin"||process.arch!=="arm64"))throw Error("Apple silicon required");
const rows=appearanceCases(),expected=rows.map(appearanceExpected),server=await startServer();let browser;
try{
 const path=process.env.LP_BROWSER;
 browser=await chromium.launch({...(path?{executablePath:path}:{channel:"chromium"}),headless:!native,args:native?[]:["--enable-unsafe-webgpu","--use-angle=swiftshader","--no-sandbox"]});
 const page=await browser.newPage();await page.goto(server.url+"/demo/test.html");
 const result=await page.evaluate(async rows=>{
  const {createNativeAppearanceEvaluator}=await import("/web/index.mjs"),gpu=await createNativeAppearanceEvaluator();
  try{return {adapter:gpu.adapter,values:await gpu.evaluate(rows)};}finally{gpu.dispose();}
 },rows);
 assert.equal(result.values.length,rows.length);let max=0,discarded=0;
 result.values.forEach((v,i)=>{const e=expected[i];assert.equal(v.discarded,e.discarded,"discard "+i);if(v.discarded)discarded++;for(let k=0;k<4;k++){const d=Math.abs(v.rgba[k]-e.rgba[k]);max=Math.max(max,d);assert.ok(d<2e-4,JSON.stringify({i,k,d,v,e}));}});
 if(native)assert.ok(result.adapter.vendor==="apple"&&!result.adapter.isFallbackAdapter);
 const report={native,adapter:result.adapter,cases:rows.length,channels:rows.length*4,discarded,maxAbsoluteError:max,scope:"independent WGSL continuous appearance AIR algebra; not native half execution"};
 await mkdir("benchmark-output",{recursive:true});await writeFile("benchmark-output/native-appearance-"+(native?"apple":"swiftshader")+".json",JSON.stringify(report,null,2)+"\n");console.log(JSON.stringify(report));
}finally{await browser?.close();await server.close();}

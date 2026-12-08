import assert from "node:assert/strict";
import {chromium} from "playwright";
import {startServer} from "./serve.mjs";
import {halfCases,mipCases} from "./half-sampler-cases.mjs";
import {nativeHalfBlendBits,nativeHalfTrilinearBits} from "../web/half-sampler.mjs";
import {mkdir,writeFile} from "node:fs/promises";
const native=process.env.LP_NATIVE==="1";
if(native&&(process.platform!=="darwin"||process.arch!=="arm64"))throw Error("Native Apple silicon required");
const rows=[...halfCases(),...mipCases()],want=rows.map(r=>r.tapsB?nativeHalfTrilinearBits(r.taps,r.tapsB,r.kx,r.ky,r.bx,r.by,r.r):nativeHalfBlendBits(r.taps,r.kx,r.ky)),server=await startServer();
let browser;
try{
 const browserPath=process.env.LP_BROWSER;
 browser=await chromium.launch({...(browserPath?{executablePath:browserPath}:{channel:"chromium"}),headless:!native,args:native?[]:["--enable-unsafe-webgpu","--use-angle=swiftshader","--no-sandbox"]});
 const page=await browser.newPage();await page.goto(server.url+"/demo/test.html");
 const result=await page.evaluate(async rows=>{
  const {createHalfSamplerEvaluator}=await import("/web/index.mjs");const gpu=await createHalfSamplerEvaluator();
  try{return {words:Array.from(await gpu.evaluate(rows)),adapter:gpu.adapter};}finally{gpu.dispose();}
 },rows);
 assert.deepEqual(result.words,want);
 if(native)assert.ok(!result.adapter.isFallbackAdapter&&/apple/i.test(JSON.stringify(result.adapter)));
 const report={cases:rows.length,exactWords:rows.length,adapter:result.adapter,scope:"owned integer WebGPU compatibility operator; not native Glass instruction equivalence"};
 await mkdir("benchmark-output",{recursive:true});await writeFile("benchmark-output/half-sampler-gpu.json",JSON.stringify(report,null,2)+"\n");console.log(JSON.stringify(report));
}finally{await browser?.close();await server.close();}

// Additional exact, independently dispatched source-optimization witnesses.
await import("./shared-integer-gpu-check.mjs");
await import("./native-sampling-performance.mjs");

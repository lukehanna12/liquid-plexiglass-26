import assert from "node:assert/strict";
import {chromium} from "playwright";
import {readFile,writeFile} from "node:fs/promises";
import {startServer} from "./serve.mjs";
const native=process.env.LP_NATIVE==="1";
if(native&&(process.platform!=="darwin"||process.arch!=="arm64"))throw Error("Apple silicon required");
const rows=JSON.parse(await readFile("evidence/qualification/native-tint-v3/replay.json","utf8"));
const server=await startServer();let browser;
try{
 browser=await chromium.launch({channel:"chromium",headless:!native||process.env.LP_NATIVE_HEADLESS==="1",args:native?[]:["--enable-unsafe-webgpu","--use-angle=swiftshader","--no-sandbox"]});
 const page=await browser.newPage();await page.goto(server.url+"/demo/test.html");
 const result=await page.evaluate(async rows=>{
  const {createNativeCompositorEvaluator,resolvedMaterialColor,nativeInactiveUniformTintHalf}=await import("/web/index.mjs");
  const e=await createNativeCompositorEvaluator();
  try{
   const queries=rows.map(r=>({kind:"inactiveUniformTint",...r.options}));
   const out=await e.evaluate(queries);
   let nativeWords=0,composedWords=0;
   for(const [i,r] of rows.entries()){
    if(out[i].color0.some((w,j)=>w!==r.expected[j])||out[i].color1.some(w=>w!==0))throw Error("exact native tint half mismatch "+i+" "+JSON.stringify(out[i]));
    nativeWords+=4;
   }
   const composed=rows.filter(r=>r.input).map(r=>{
    const i=r.input,color=resolvedMaterialColor(i.space,i.rgba,i.factors,i.headroom);
    return {query:{kind:"inactiveUniformTint",...r.options,color},expected:r.expected};
   });
   const joined=await e.evaluate(composed.map(r=>r.query));
   for(const [i,r] of composed.entries()){
    if(joined[i].color0.some((w,j)=>w!==r.expected[j]))throw Error("composed public color join mismatch "+i);
    composedWords+=4;
   }
   return {adapter:e.adapter,cases:rows.length,nativeWords,composedWords};
  }finally{e.dispose()}
 },rows);
 if(native)assert.ok(result.adapter.vendor==="apple"&&!result.adapter.isFallbackAdapter);
 assert.equal(result.cases,288);assert.equal(result.nativeWords,1152);
 console.log(JSON.stringify({native,...result}));if(process.env.LP_TINT_EVIDENCE)await writeFile(process.env.LP_TINT_EVIDENCE,JSON.stringify({native,...result},null,2)+"\n");
}finally{await browser?.close();await server.close();}

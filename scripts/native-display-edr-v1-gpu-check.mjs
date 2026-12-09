import assert from "node:assert/strict";
import {readFileSync,writeFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {chromium} from "playwright";
import {startServer} from "./serve.mjs";
const native=process.env.LP_NATIVE==="1",dir=new URL("../evidence/qualification/native-display-edr-v1/",import.meta.url);
const data=readFileSync(new URL("consumer.bin",dir)),v=new DataView(data.buffer,data.byteOffset,data.byteLength);
const rows=[];for(let i=0;i<data.length;i+=92){const a=Array.from({length:20},(_,j)=>v.getFloat32(i+j*4,true));rows.push({rgb:a.slice(0,3),state:a.slice(3)});}
const sha=b=>createHash("sha256").update(b).digest("hex");
const server=await startServer();let browser;
try{
 browser=await chromium.launch({channel:"chromium",headless:!native,args:native?[]:["--enable-unsafe-webgpu","--use-angle=swiftshader","--no-sandbox"]});
 const page=await browser.newPage();await page.goto(server.url+"/demo/test.html");
 const result=await page.evaluate(async rows=>{
  const {createReferenceWhiteToneMapEvaluator}=await import("/web/index.mjs");const e=await createReferenceWhiteToneMapEvaluator();
  try{const first=await e.evaluate(rows),second=await e.evaluate(rows);if(JSON.stringify(first)!==JSON.stringify(second))throw Error("GPU repeat mismatch");
   if((await e.evaluate([])).length)throw Error("empty batch");
   let refused=false;try{await e.evaluate([{rgb:[1,2,3],state:[]}]);}catch{refused=true;}if(!refused)throw Error("Invalid state accepted");
   return {adapter:e.adapter,first};
  }finally{e.dispose();}
 },rows);
 if(native)assert.ok(result.adapter.vendor==="apple"&&!result.adapter.isFallbackAdapter);
 const w=new DataView(new ArrayBuffer(4));let residuals=0,maxULP=0;const counts={};
 for(let i=0;i<rows.length;i++)for(let k=0;k<3;k++){
  w.setFloat32(0,result.first[i][k],true);const actual=w.getUint32(0,true),expected=v.getUint32(i*92+80+k*4,true);
  assert.equal(actual>>>31,expected>>>31,"sign mismatch");
  const ulp=Math.abs(actual-expected);if(ulp){residuals++;counts[ulp]=(counts[ulp]??0)+1;maxULP=Math.max(maxULP,ulp);}
 }
 const report={native,adapter:result.adapter,calls:rows.length,words:rows.length*3,residuals,maxULP,counts,consumerSHA256:sha(data),shaderSHA256:sha(readFileSync(new URL("../web/reference-white-tone-map.wgsl",import.meta.url))),runtimeSHA256:sha(readFileSync(new URL("../web/native-display-edr.mjs",import.meta.url))),scope:"Resolved finite ColorSync consumer; independent integer Float32 and dyadic 48-bit power arithmetic; not an active display transform."};
 if(process.env.LP_EDR_EVIDENCE)writeFileSync(process.env.LP_EDR_EVIDENCE,JSON.stringify(report,null,2)+"\n");
 console.log(JSON.stringify(report));
 // All retained controls must reproduce exact target words.
 assert.equal(residuals,0,"WGSL retained reference-white words");
}finally{await browser?.close();await server.close();}

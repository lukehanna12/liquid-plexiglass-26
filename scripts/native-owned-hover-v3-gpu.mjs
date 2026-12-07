import assert from "node:assert/strict";
import {chromium} from "playwright";
import {startServer} from "./serve.mjs";
import {rows,shaderInputs} from "./owned-hover-v3-fixtures.mjs";
import {readFileSync,writeFileSync} from "node:fs";
import {createHash} from "node:crypto";
const native=process.env.LP_NATIVE==="1";
if(native&&(process.platform!=="darwin"||process.arch!=="arm64"))throw Error("Apple silicon required");
const server=await startServer();let browser;
try{
 browser=await chromium.launch({channel:"chromium",headless:!native,args:native?[]:["--enable-unsafe-webgpu","--use-angle=swiftshader","--no-sandbox"]});
 const page=await browser.newPage();await page.goto(server.url+"/demo/test.html");
 const result=await page.evaluate(async({optical,shader,build})=>{
  const api=await import("/web/index.mjs"),{binary16Bits,decodeBinary16}=await import("/web/binary16.mjs");
  const inputs=Function("return ("+build+")")()({...api,decodeBinary16},optical,shader);
  const gpu=await api.createNativeAppearanceEvaluator();
  try{
   let words=0,residuals=0,first=null;
   for(let i=0;i<inputs.length;i+=4096){
    const part=inputs.slice(i,i+4096),got=await gpu.evaluate(part.map(r=>r.q));
    for(let j=0;j<part.length;j++){
     const a=got[j].rgba.map(binary16Bits),want=part[j].want;
     if(got[j].discarded||a.some((v,k)=>v!==want[k])){residuals++;first??={index:i+j,a,want};}
     words+=4;
    }
   }
   return {adapter:gpu.adapter,words,residuals,first};
  }finally{gpu.dispose();}
 },{optical:rows("optical"),shader:rows("shader-runtime"),build:shaderInputs.toString()});
 if(native)assert.ok(result.adapter.vendor==="apple"&&!result.adapter.isFallbackAdapter);
 assert.equal(result.words,53248);assert.equal(result.residuals,0,JSON.stringify(result.first));
 const paths=["evidence/qualification/native-owned-hover-v3/optical.tsv","evidence/qualification/native-owned-hover-v3/shader-runtime.tsv","scripts/owned-hover-v3-fixtures.mjs","scripts/native-owned-hover-v3-gpu.mjs","benchmarks/baselines/native-owned-hover-v3/web-native-interaction.mjs.reviewed","benchmarks/baselines/native-owned-hover-v3/rust-native_interaction.rs.reviewed","web/native-appearance.wgsl"];
 const receipt={native,...result,sourceSHA256:Object.fromEntries(paths.map(p=>[p,createHash("sha256").update(readFileSync(new URL("../"+p,import.meta.url))).digest("hex")]))};
 console.log(JSON.stringify(receipt));
 if(process.env.LP_HOVER_GPU_EVIDENCE)writeFileSync(process.env.LP_HOVER_GPU_EVIDENCE,JSON.stringify(receipt,null,2)+"\n");
}finally{await browser?.close();await server.close();}

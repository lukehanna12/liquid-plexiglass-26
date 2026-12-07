import assert from "node:assert/strict";
import {chromium} from "playwright";
import {startServer} from "./serve.mjs";
import {fixtures} from "./appearance-finite-v1-fixtures.mjs";
import {readFileSync,writeFileSync} from "node:fs";
import {createHash} from "node:crypto";
const native=process.env.LP_NATIVE==="1";
if(native&&(process.platform!=="darwin"||process.arch!=="arm64"))throw Error("Apple silicon required");
const refined=process.env.LP_HIGHLIGHT_REFINEMENT==="1";
const rows=fixtures(refined),server=await startServer();let browser;
assert.equal(rows.length,refined?31744:50176);
try{
 browser=await chromium.launch({channel:"chromium",headless:true,args:native?[]:["--enable-unsafe-webgpu","--use-angle=swiftshader","--no-sandbox"]});
 const page=await browser.newPage();await page.goto(server.url+"/demo/test.html");
 const result=await page.evaluate(async rows=>{
  const {createNativeAppearanceEvaluator}=await import("/web/index.mjs"),{binary16Bits}=await import("/web/binary16.mjs"),gpu=await createNativeAppearanceEvaluator();
  try{
   const residuals=[];let words=0,discarded=0;
   for(let k=0;k<rows.length;k+=4096){
    const part=rows.slice(k,k+4096),got=await gpu.evaluate(part.map(r=>r.q));
    for(let i=0;i<part.length;i++){
     const r=part[i],v=got[i],a=v.rgba.map(binary16Bits);
     if(v.discarded!==r.discarded||a.some((x,j)=>x!==r.want[j]))residuals.push([r.name,r.index,v.discarded,a,r.discarded,r.want]);
     words+=4;discarded+=Number(v.discarded);
    }
   }
   return {adapter:gpu.adapter,words,discarded,residuals};
  }finally{gpu.dispose();}
 },rows);
 if(native)assert.ok(result.adapter.vendor==="apple"&&!result.adapter.isFallbackAdapter);
 const receipt={native,points:rows.length,...result,shaderSHA256:createHash("sha256").update(readFileSync(new URL("../web/native-appearance.wgsl",import.meta.url))).digest("hex")};
 console.log(JSON.stringify({...receipt,residuals:receipt.residuals.slice(0,12),residualCount:receipt.residuals.length}));
 if(process.env.LP_APPEARANCE_FINITE_EVIDENCE)writeFileSync(process.env.LP_APPEARANCE_FINITE_EVIDENCE,JSON.stringify(receipt,null,2)+"\n");
 assert.equal(receipt.words,refined?126976:200704);assert.equal(receipt.residuals.length,0);
}finally{await browser?.close();await server.close();}

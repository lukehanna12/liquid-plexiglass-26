import assert from "node:assert/strict";
import {chromium} from "playwright";
import {startServer} from "./serve.mjs";
import {fixtures} from "./refraction-v2-fixtures.mjs";
import {writeFileSync,readFileSync} from "node:fs";
import {createHash} from "node:crypto";
const native=process.env.LP_NATIVE==="1",server=await startServer();let browser;
try{
 browser=await chromium.launch({channel:"chromium",headless:true,args:native?[]:["--enable-unsafe-webgpu","--use-angle=swiftshader","--no-sandbox"]});
 const page=await browser.newPage();await page.goto(server.url+"/demo/test.html");
 const cases=fixtures();let words=0,residuals=[],adapter;
 // One evaluator per immutable source; reuse across bound material changes.
 const groups=new Map();
 for(const r of cases){const key=JSON.stringify(r.levels);if(!groups.has(key))groups.set(key,[]);groups.get(key).push(r);}
 for(const rs of groups.values()){
  const report=await page.evaluate(async({levels,cases,format})=>{
   const {AirMipSource,createAirOpticsEvaluator}=await import("/web/index.mjs");
   const {binary16Bits}=await import("/web/binary16.mjs");
   const gpu=await createAirOpticsEvaluator(format==="bgra8"?AirMipSource.fromBGRA8Bytes(levels.map(l=>({...l,values:Uint8Array.from(l.values)}))):AirMipSource.fromHalfWords(levels));let words=0,residuals=[];
   try{
    for(const r of cases){
     const bytes=Uint8Array.from(r.hex.match(/../g),x=>parseInt(x,16));
     const out=await gpu.evaluateBinding(r.points,bytes,{layout:"sdf272",edrWord:15360,bleedPositive:false,nativeFiniteRefraction:true});
     for(let i=0;i<out.length;i++)for(let j=0;j<4;j++){const a=binary16Bits(out[i].rgba[j]),b=r.want[i][j];words++;if(a!==b)residuals.push([r.name,i,j,a,b]);}
    }
    return {words,residuals,adapter:gpu.adapter};
   }finally{gpu.dispose();}
  },{format:rs[0].format,levels:rs[0].levels,cases:rs.map(({levels,...r})=>r)});
  words+=report.words;residuals.push(...report.residuals);adapter=report.adapter;
 }
 if(native)assert.ok(adapter.vendor==="apple"&&!adapter.isFallbackAdapter);
 const result={native,adapter,shaderSHA256:createHash("sha256").update(readFileSync(new URL("../web/air-optics.wgsl",import.meta.url))).digest("hex"),cases:cases.length,words,exact:words-residuals.length,residuals,scope:"Explicit bound identity-face refraction with independently resolved finite points; no automatic capture claim"};
 console.log(JSON.stringify({...result,residuals:residuals.slice(0,20),residualCount:residuals.length}));
 if(process.env.LP_REFRACTION_V2_EVIDENCE)writeFileSync(process.env.LP_REFRACTION_V2_EVIDENCE,JSON.stringify(result,null,2)+"\n");
 assert.equal(words,564032);assert.equal(residuals.length,0);
}finally{await browser?.close();await server.close();}

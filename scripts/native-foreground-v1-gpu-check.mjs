import assert from "node:assert/strict";
import {chromium} from "playwright";
import {startServer} from "./serve.mjs";
import {gpuFixtures} from "./foreground-v1-fixtures.mjs";
import {readFileSync,writeFileSync,mkdirSync} from "node:fs";
import {createHash} from "node:crypto";
const native=process.env.LP_NATIVE==="1";
if(native&&(process.platform!=="darwin"||process.arch!=="arm64"))throw Error("Apple silicon required");
const server=await startServer();let browser;
try{
 browser=await chromium.launch({channel:"chromium",headless:true,args:native?[]:["--enable-unsafe-webgpu","--use-angle=swiftshader","--no-sandbox"]});
 const page=await browser.newPage();await page.goto(server.url+"/demo/test.html");
 const groups=new Map();
 for(const r of gpuFixtures()){
  const k=JSON.stringify(r.levels);
  if(!groups.has(k))groups.set(k,[]);groups.get(k).push(r);
 }
 let words=0,cases=0,adapter,residuals=[];
 for(const rs of groups.values()){
  const report=await page.evaluate(async({levels,rows})=>{
   const {AirMipSource,createAirOpticsEvaluator,decodeNativeBindingV1,unpackNativeBindingV1}=await import("/web/index.mjs");
   const {binary16Bits}=await import("/web/binary16.mjs");
   const gpu=await createAirOpticsEvaluator(AirMipSource.fromHalfWords(levels));
   let words=0,residuals=[];
   try{
    for(const r of rows){
     const bytes=Uint8Array.from(r.hex.match(/../g),x=>parseInt(x,16));
     const route={layout:"sdf128",edrWord:r.edrWord,bleedPositive:null,nativeFiniteForeground:true};
     const out=await gpu.evaluateBinding(r.points,bytes,route);
     const u=decodeNativeBindingV1(unpackNativeBindingV1(bytes,"sdf128"),route).foreground;
     const normalized=await gpu.evaluateForeground(r.points,u);
     for(let i=0;i<out.length;i++)for(let j=0;j<4;j++){
      const a=binary16Bits(out[i].rgba[j]),b=r.want[i][j],n=binary16Bits(normalized[i][j]);
      if(a!==b||n!==b)residuals.push([r.name,i,j,a,n,b]);words++;
     }
    }
    return {words,residuals,adapter:gpu.adapter};
   }finally{gpu.dispose();}
  },{levels:rs[0].levels,rows:rs.map(({levels,...r})=>r)});
  words+=report.words;cases+=rs.length;residuals.push(...report.residuals);adapter=report.adapter;
 }
 if(native)assert.ok(adapter.vendor==="apple"&&!adapter.isFallbackAdapter);
 const result={native,adapter,cases,words,exact:words-residuals.length,residuals,shaderSHA256:createHash("sha256").update(readFileSync(new URL("../web/air-optics.wgsl",import.meta.url))).digest("hex"),scope:"Explicit resolved finite foreground, raw binding and normalized GPU path; not automatic geometry or compositor lineage"};
 console.log(JSON.stringify({...result,residuals:residuals.slice(0,20),residualCount:residuals.length}));
 if(process.env.LP_FOREGROUND_V1_EVIDENCE)writeFileSync(process.env.LP_FOREGROUND_V1_EVIDENCE,JSON.stringify(result,null,2)+"\n");
 assert.equal(cases,112);assert.equal(words,100408);assert.equal(residuals.length,0);
}finally{await browser?.close();await server.close();}

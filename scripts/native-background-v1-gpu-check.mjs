import assert from "node:assert/strict";
import {chromium} from "playwright";
import {startServer} from "./serve.mjs";
import {backgroundGroups} from "./background-v1-fixtures.mjs";
import {readFileSync,writeFileSync,mkdirSync} from "node:fs";
import {createHash} from "node:crypto";
const native=process.env.LP_NATIVE==="1",constant=process.argv.includes("--constant");
if(native&&(process.platform!=="darwin"||process.arch!=="arm64"))throw Error("Apple silicon required");
const sharded=process.env.LP_BACKGROUND_SHARD!==undefined||process.env.LP_BACKGROUND_SHARDS!==undefined;
const shard=sharded?Number(process.env.LP_BACKGROUND_SHARD):0,shardCount=sharded?Number(process.env.LP_BACKGROUND_SHARDS):1;
if(!Number.isInteger(shardCount)||shardCount<1||shardCount>(constant?8:12)||!Number.isInteger(shard)||shard<0||shard>=shardCount)throw Error("Invalid background shard");
const groups=backgroundGroups(constant),totalCases=constant?320:886,totalWords=constant?327680:907264;
assert.equal(groups.length,constant?8:12);
assert.equal(groups.flat().length,totalCases);assert.equal(groups.flat().reduce((n,r)=>n+4*r.points.length,0),totalWords);
const selected=groups.filter((_,i)=>i%shardCount===shard),expected=selected.flat();
const server=await startServer();let browser;
try{
 browser=await chromium.launch({channel:"chromium",headless:true,args:native?[]:["--enable-unsafe-webgpu","--use-angle=swiftshader","--no-sandbox"]});
 const page=await browser.newPage();await page.goto(server.url+"/demo/test.html");
 let words=0,cases=0,adapter,residuals=[],caseIds=[];
 for(const rs of selected){
  const report=await page.evaluate(async({levels,rows})=>{
   const {AirMipSource,createAirOpticsEvaluator,decodeNativeBindingV1,unpackNativeBindingV1}=await import("/web/index.mjs");
   const {binary16Bits}=await import("/web/binary16.mjs");
   const gpu=await createAirOpticsEvaluator(AirMipSource.fromHalfWords(levels));let words=0,residuals=[];
   try{
    for(const r of rows){
     const bytes=Uint8Array.from(r.hex.match(/../g),x=>parseInt(x,16));
     const route={layout:"sdf272",edrWord:r.edrWord,bleedPositive:r.bleedPositive,nativeFiniteBackground:true};
     const b=decodeNativeBindingV1(unpackNativeBindingV1(bytes,route.layout),route);
     const raw=await gpu.evaluateBinding(r.points,bytes,route);
     const norm=await gpu.evaluate(r.points,b.uniforms,b.bleed,b.finiteRefraction);
     for(let i=0;i<raw.length;i++)for(let j=0;j<4;j++){
      const x=binary16Bits(raw[i].rgba[j]),y=binary16Bits(norm[i].rgba[j]),w=r.want[i][j];
      if(x!==w||y!==w)residuals.push([r.name,i,j,x,y,w]);words++;
     }
    }
    return {words,residuals,adapter:gpu.adapter};
   }finally{gpu.dispose();}
  },{levels:rs[0].levels,rows:rs.map(({levels,...r})=>r)});
  words+=report.words;cases+=rs.length;caseIds.push(...rs.map(r=>r.name));residuals.push(...report.residuals);adapter=report.adapter;
 }
 if(native)assert.ok(adapter.vendor==="apple"&&!adapter.isFallbackAdapter);
 const result={native,adapter,cases,words,exact:words-residuals.length,residuals,shaderSHA256:createHash("sha256").update(readFileSync(new URL("../web/air-optics.wgsl",import.meta.url))).digest("hex"),scope:"Explicit resolved finite half-source background; raw bound and normalized WGSL paths."};
 console.log(JSON.stringify({...result,residuals:residuals.slice(0,20),residualCount:residuals.length}));
 if(sharded){
  mkdirSync("benchmark-output",{recursive:true});
  writeFileSync("benchmark-output/native-background-v1-gpu.json",JSON.stringify({...result,constant,shard,shardCount,caseIds,totalCases,totalWords},null,2)+"\n");
 }
 if(process.env.LP_BACKGROUND_V1_EVIDENCE)writeFileSync(process.env.LP_BACKGROUND_V1_EVIDENCE,JSON.stringify(result,null,2)+"\n");
 assert.equal(cases,expected.length);assert.equal(words,expected.reduce((n,r)=>n+4*r.points.length,0));assert.deepEqual(caseIds,expected.map(r=>r.name));assert.equal(residuals.length,0);
}finally{await browser?.close();await server.close();}

import assert from "node:assert/strict";
import {chromium} from "playwright";
import {startServer} from "./serve.mjs";
import {sourceGroups} from "./optical-bgra-v1-fixtures.mjs";
import {readFileSync,writeFileSync,mkdirSync} from "node:fs";
import {createHash} from "node:crypto";
const native=process.env.LP_NATIVE==="1",family=process.argv[2];
assert.ok(["background","foreground"].includes(family));
const fg=family==="foreground";
if(native&&(process.platform!=="darwin"||process.arch!=="arm64"))throw Error("Apple silicon required");
const groups=sourceGroups(family),all=groups.flat();
assert.equal(all.length,fg?98:412);
const count=Number(process.env.LP_BGRA_SHARDS||1),shard=Number(process.env.LP_BGRA_SHARD||0);
assert.ok(Number.isInteger(count)&&count>0&&count<=groups.length&&Number.isInteger(shard)&&shard>=0&&shard<count);
const selected=groups.filter((_,i)=>i%count===shard);
const server=await startServer();let browser;
try{
 browser=await chromium.launch({channel:"chromium",headless:true,args:native?[]:["--enable-unsafe-webgpu","--use-angle=swiftshader","--no-sandbox"]});
 const page=await browser.newPage();await page.goto(server.url+"/demo/test.html");
 let words=0,cases=0,adapter,residuals=[],caseIds=[];
 for(const rs of selected){
  const report=await page.evaluate(async({levels,rows,fg})=>{
   const {AirMipSource,createAirOpticsEvaluator,decodeNativeBindingV1,unpackNativeBindingV1}=await import("/web/index.mjs");
   const {binary16Bits}=await import("/web/binary16.mjs");
   const gpu=await createAirOpticsEvaluator(AirMipSource.fromBGRA8Bytes(levels.map(l=>({...l,values:Uint8Array.from(l.values)}))));
   let words=0,residuals=[];
   try{
    for(const r of rows){
     const bytes=Uint8Array.from(r.hex.match(/../g),x=>parseInt(x,16));
     const route={layout:fg?"sdf128":"sdf272",edrWord:r.edrWord,bleedPositive:r.bleedPositive,...(fg?{nativeFiniteForeground:true}:{nativeFiniteBackground:true})};
     const b=decodeNativeBindingV1(unpackNativeBindingV1(bytes,route.layout),route);
     const raw=await gpu.evaluateBinding(r.points,bytes,route);
     const norm=fg?await gpu.evaluateForeground(r.points,b.foreground):await gpu.evaluate(r.points,b.uniforms,b.bleed,b.finiteRefraction);
     for(let i=0;i<raw.length;i++)for(let j=0;j<4;j++){
      const x=binary16Bits(raw[i].rgba[j]),y=binary16Bits(fg?norm[i][j]:norm[i].rgba[j]),w=r.want[i][j];
      if(x!==w||y!==w)residuals.push([r.name,i,j,x,y,w]);words++;
     }
    }
    return {words,residuals,adapter:gpu.adapter};
   }finally{await gpu.dispose();}
  },{levels:rs[0].levels,rows:rs.map(({levels,...r})=>r),fg});
  words+=report.words;cases+=rs.length;caseIds.push(...rs.map(r=>r.name));residuals.push(...report.residuals);adapter=report.adapter;
 }
 if(native)assert.ok(adapter.vendor==="apple"&&!adapter.isFallbackAdapter);
 const result={native,adapter,family,shard,count,cases,words,exact:words-residuals.length,residuals,caseIds,shaderSHA256:createHash("sha256").update(readFileSync(new URL("../web/air-optics.wgsl",import.meta.url))).digest("hex")};
 console.log(JSON.stringify({...result,residuals:residuals.slice(0,20),residualCount:residuals.length}));
 if(process.env.LP_BGRA_EVIDENCE)writeFileSync(process.env.LP_BGRA_EVIDENCE,JSON.stringify(result,null,2)+"\n");
 assert.deepEqual(caseIds,selected.flat().map(r=>r.name));assert.equal(words,selected.flat().reduce((n,r)=>n+r.points.length*4,0));assert.equal(residuals.length,0);
}finally{await browser?.close();await server.close();}

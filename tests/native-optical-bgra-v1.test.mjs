import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import assert from "node:assert/strict";
import {test} from "node:test";
import {AirMipSource,evaluateAirForeground,evaluateAirBackground,decodeNativeBindingV1,unpackNativeBindingV1} from "../web/index.mjs";
import {binary16Bits} from "../web/binary16.mjs";
import {fixtures} from "../scripts/optical-bgra-v1-fixtures.mjs";
for(const [family,expected] of [["foreground",100352],["background",421888]])test("native finite "+family+" encoded BGRA8 source exact independent replay",()=>{
 let words=0;const sources=new Map();
 for(const r of fixtures(family)){
  let src=sources.get(r.key);if(!src){src=AirMipSource.fromBGRA8Bytes(r.levels.map(l=>({...l,values:Uint8Array.from(l.values)})));sources.set(r.key,src);}
  const fg=family==="foreground",route={layout:fg?"sdf128":"sdf272",edrWord:r.edrWord,bleedPositive:r.bleedPositive,...(fg?{nativeFiniteForeground:true}:{nativeFiniteBackground:true})};
  const b=decodeNativeBindingV1(unpackNativeBindingV1(Buffer.from(r.hex,"hex"),route.layout),route);
  for(let i=0;i<r.points.length;i++){
   const sample=(uv,z)=>src.sample(uv,z);
   const got=fg?evaluateAirForeground(r.points[i],b.foreground,sample):evaluateAirBackground(r.points[i],b.uniforms,sample,b.bleed,b.finiteRefraction).rgba;
   assert.deepEqual(got.map(binary16Bits),r.want[i],r.name+" "+i);words+=4;
  }
 }
 assert.equal(words,expected);
});

test("strengthened source-qualified physical receipts",()=>{
 const read=p=>readFileSync(new URL("../"+p,import.meta.url));
 const sha=createHash("sha256").update(read("web/air-optics.wgsl")).digest("hex");
 for(const [file,cases,words] of [
  ["native-optical-bgra-v1/foreground/webgpu-apple.json",98,100352],
  ["native-optical-bgra-v1/background/webgpu-apple.json",412,421888],
  ["native-foreground-v1/webgpu-apple-strengthened.json",112,100408],
  ["native-background-v1/webgpu-apple-strengthened-constant.json",320,327680],
  ["native-background-v1/webgpu-apple-strengthened-spatial.json",886,907264],
  ["native-refraction-v2/webgpu-apple-pass19-strengthened.json",552,564032]
 ]){
  const r=JSON.parse(read("evidence/qualification/"+file));
  assert.equal(r.native,true);assert.equal(r.adapter.vendor,"apple");assert.equal(r.adapter.isFallbackAdapter,false);
  assert.equal(r.cases,cases);assert.equal(r.words,words);assert.equal(r.exact,words);assert.deepEqual(r.residuals,[]);assert.equal(r.shaderSHA256,sha);
  if(file.includes("native-optical-bgra")){const e=JSON.parse(read("evidence/qualification/"+file.replace("webgpu-apple.json","runtime-receipt.json")));assert.equal(e.fixtureSHA256,createHash("sha256").update(read("evidence/qualification/"+file.replace("webgpu-apple.json","runtime.tsv"))).digest("hex"));assert.deepEqual(e.residuals,[]);}
  if(r.accumulationWitness){assert.equal(r.accumulationWitness.cases,8193);assert.equal(r.accumulationWitness.exact,8193);assert.deepEqual(r.accumulationWitness.residuals,[]);}
 }
});

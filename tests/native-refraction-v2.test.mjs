import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {AirMipSource,decodeNativeBindingV1,unpackNativeBindingV1,evaluateAirBackground} from "../web/index.mjs";
import {binary16Bits} from "../web/binary16.mjs";
import {fixtures} from "../scripts/refraction-v2-fixtures.mjs";
const route={layout:"sdf272",edrWord:15360,bleedPositive:false,nativeFiniteRefraction:true};
test("finite bound refraction consumer matches retained native output words",()=>{
 let words=0;
 for(const r of fixtures()){
  const source=r.format==="bgra8"?AirMipSource.fromBGRA8Bytes(r.levels.map(l=>({...l,values:Uint8Array.from(l.values)}))):AirMipSource.fromHalfWords(r.levels),b=decodeNativeBindingV1(unpackNativeBindingV1(Buffer.from(r.hex,"hex"),route.layout),route);
  for(let i=0;i<r.points.length;i++){
   const a=evaluateAirBackground(r.points[i],b.uniforms,(uv,lod)=>source.sample(uv,lod),b.bleed,b.finiteRefraction);
   assert.deepEqual(a.rgba.map(binary16Bits),r.want[i],r.name+" "+i);words+=4;
  }
 }
 assert.equal(words,564032);
});

test("explicit native route retains counterexamples and refuses unqualified stages",()=>{
 const r=fixtures().find(r=>r.name.includes("wide")),raw=Buffer.from(r.hex,"hex");
 assert.throws(()=>decodeNativeBindingV1(unpackNativeBindingV1(raw,route.layout),{...route,nativeFiniteRefraction:false}));
 const b=decodeNativeBindingV1(unpackNativeBindingV1(raw,route.layout),route),p=r.points[0];
 assert.throws(()=>evaluateAirBackground(p,{...b.uniforms,faceOpacity:1},()=>[0,0,0,1],b.bleed,b.finiteRefraction));
 assert.throws(()=>evaluateAirBackground({...p,distance:-.1234567},b.uniforms,()=>[0,0,0,1],b.bleed,b.finiteRefraction));
 const e=JSON.parse(readFileSync(new URL("../evidence/qualification/native-refraction-v2/webgpu-apple-bgra-inclusive.json",import.meta.url)));
 assert.equal(e.native,true);assert.equal(e.adapter.vendor,"apple");assert.equal(e.adapter.isFallbackAdapter,false);
 assert.equal(e.words,564032);assert.equal(e.exact,e.words);assert.deepEqual(e.residuals,[]);
 assert.equal(e.shaderSHA256,createHash("sha256").update(readFileSync(new URL("../benchmarks/baselines/native-foreground-v1/web-air-optics.wgsl.prior",import.meta.url))).digest("hex"));
 const current=JSON.parse(readFileSync(new URL("../evidence/qualification/native-refraction-v2/webgpu-apple-pass19.json",import.meta.url)));
 assert.equal(current.native,true);assert.equal(current.adapter.vendor,"apple");assert.equal(current.adapter.isFallbackAdapter,false);assert.equal(current.words,564032);assert.equal(current.exact,current.words);assert.deepEqual(current.residuals,[]);
 assert.equal(current.shaderSHA256,createHash("sha256").update(readFileSync(new URL("../benchmarks/baselines/native-background-v1/web-air-optics.wgsl.prior",import.meta.url))).digest("hex"));
 const fused=JSON.parse(readFileSync(new URL("../evidence/qualification/native-refraction-v2/webgpu-apple-pass19-fused.json",import.meta.url)));
 assert.equal(fused.native,true);assert.equal(fused.adapter.vendor,"apple");assert.equal(fused.adapter.isFallbackAdapter,false);assert.equal(fused.words,564032);assert.equal(fused.exact,fused.words);assert.deepEqual(fused.residuals,[]);
 assert.equal(fused.shaderSHA256,createHash("sha256").update(readFileSync(new URL("../benchmarks/baselines/native-optical-strengthening/web-air-optics.wgsl.prior",import.meta.url))).digest("hex"));
 const prior=JSON.parse(readFileSync(new URL("../evidence/qualification/native-refraction-v2/webgpu-apple-initial.json",import.meta.url)));
 assert.equal(prior.residuals.length,18595);
});

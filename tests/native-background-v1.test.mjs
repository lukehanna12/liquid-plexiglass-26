import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import assert from "node:assert/strict";
import {test} from "node:test";
import {AirMipSource,evaluateAirBackground,decodeNativeBindingV1,unpackNativeBindingV1} from "../web/index.mjs";
import {binary16Bits} from "../web/binary16.mjs";
import {fixtures} from "../scripts/background-v1-fixtures.mjs";
test("Pass19 finite bound background matches independent native words",()=>{
 let words=0;const sources=new Map();
 for(const c of fixtures()){
  let s=sources.get(c.key);if(!s){s=AirMipSource.fromHalfWords(c.levels);sources.set(c.key,s);}
  const b=decodeNativeBindingV1(unpackNativeBindingV1(Buffer.from(c.hex,"hex"),"sdf272"),{layout:"sdf272",edrWord:c.edrWord,bleedPositive:c.bleedPositive,nativeFiniteBackground:true});
  for(let i=0;i<c.points.length;i++){
   const got=evaluateAirBackground(c.points[i],b.uniforms,(uv,z)=>s.sample(uv,z),b.bleed,b.finiteRefraction);
   assert.deepEqual(got.rgba.map(binary16Bits),c.want[i],c.name+" "+i);words+=4;
  }
 }
 assert.equal(words,1234944);
});

test("finite background receipts are bound to their exact measured shader layers and unsupported state fails closed",()=>{
 const root=new URL("../",import.meta.url);
 const read=p=>readFileSync(new URL(p,root));
 const receipt=JSON.parse(read("evidence/qualification/native-background-v1/webgpu-apple-initial.json"));
 assert.equal(receipt.native,true);assert.equal(receipt.adapter.vendor,"apple");assert.equal(receipt.adapter.isFallbackAdapter,false);
 assert.equal(receipt.cases,886);assert.equal(receipt.words,907264);assert.equal(receipt.exact,receipt.words);assert.deepEqual(receipt.residuals,[]);
 assert.equal(receipt.shaderSHA256,createHash("sha256").update(read("benchmarks/baselines/native-optical-route-pipelines/web-air-optics.wgsl.prior")).digest("hex"));
 const constant=JSON.parse(read("evidence/qualification/native-background-v1/webgpu-apple-constant.json"));
 assert.equal(constant.native,true);assert.equal(constant.adapter.vendor,"apple");assert.equal(constant.adapter.isFallbackAdapter,false);
 assert.equal(constant.cases,320);assert.equal(constant.words,327680);assert.equal(constant.exact,constant.words);assert.deepEqual(constant.residuals,[]);
 assert.equal(constant.shaderSHA256,receipt.shaderSHA256);
 for(const [name,cases,words] of [["constant",320,327680],["spatial",886,907264]]){
  const r=JSON.parse(read("evidence/qualification/native-background-v1/webgpu-apple-route-"+name+".json"));
  assert.equal(r.native,true);assert.equal(r.adapter.vendor,"apple");assert.equal(r.adapter.isFallbackAdapter,false);
  assert.equal(r.cases,cases);assert.equal(r.words,words);assert.equal(r.exact,words);assert.deepEqual(r.residuals,[]);
  assert.equal(r.shaderSHA256,createHash("sha256").update(read("benchmarks/baselines/native-foreground-fused/web-air-optics.wgsl.prior")).digest("hex"));
  const fused=JSON.parse(read("evidence/qualification/native-background-v1/webgpu-apple-fused-"+name+".json"));
  assert.equal(fused.native,true);assert.equal(fused.adapter.vendor,"apple");assert.equal(fused.adapter.isFallbackAdapter,false);assert.equal(fused.cases,cases);assert.equal(fused.words,words);assert.equal(fused.exact,words);assert.deepEqual(fused.residuals,[]);
  assert.equal(fused.shaderSHA256,createHash("sha256").update(read("benchmarks/baselines/native-optical-strengthening/web-air-optics.wgsl.prior")).digest("hex"));
 }
 assert.ok(read("benchmarks/baselines/native-foreground-fused/web-air-optics.wgsl.prior").toString().startsWith(read("benchmarks/baselines/native-optical-route-pipelines/web-air-optics.wgsl.prior").toString()));

 const independent=JSON.parse(read("evidence/qualification/native-background-v1/runtime-receipt.json"));
 assert.equal(independent.fixtureSHA256,createHash("sha256").update(read("evidence/qualification/native-background-v1/runtime.tsv")).digest("hex"));
 assert.deepEqual(independent.residuals,[]);
 assert.equal(Object.values(independent.stats).reduce((s,v)=>s+v.cases,0),1206);
 assert.equal(Object.values(independent.stats).reduce((s,v)=>s+v.exact,0),1234944);

 const earlier=JSON.parse(read("evidence/qualification/native-foreground-v1/webgpu-apple-initial.json"));
 assert.equal(earlier.native,true);assert.equal(earlier.adapter.vendor,"apple");assert.equal(earlier.adapter.isFallbackAdapter,false);
 assert.equal(earlier.words,100408);assert.equal(earlier.exact,earlier.words);assert.deepEqual(earlier.residuals,[]);
 assert.equal(earlier.shaderSHA256,createHash("sha256").update(read("benchmarks/baselines/native-background-v1/web-air-optics.wgsl.prior")).digest("hex"));
 const c=fixtures().find(x=>x.name.startsWith("wide/")&&x.bleedPositive);
 const raw=unpackNativeBindingV1(Buffer.from(c.hex,"hex"),"sdf272");
 const route={layout:"sdf272",edrWord:c.edrWord,bleedPositive:c.bleedPositive,nativeFiniteBackground:true};
 const b=decodeNativeBindingV1(raw,route),p=c.points.find(p=>p.coverage===1);
 assert.throws(()=>decodeNativeBindingV1(raw,{...route,nativeFiniteRefraction:true}));
 assert.throws(()=>evaluateAirBackground({...p,distance:-.1234567},b.uniforms,()=>[0,0,0,1],b.bleed,b.finiteRefraction));
 assert.throws(()=>evaluateAirBackground({...p,shadowShapeOpacity:.5},b.uniforms,()=>[0,0,0,1],b.bleed,b.finiteRefraction));
 assert.throws(()=>evaluateAirBackground(p,b.uniforms,()=>[.1234567,0,0,1],b.bleed,b.finiteRefraction));
});

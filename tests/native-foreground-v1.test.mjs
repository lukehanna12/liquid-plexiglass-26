import assert from "node:assert/strict";
import {test} from "node:test";
import {AirMipSource,evaluateAirForeground,decodeNativeBindingV1,unpackNativeBindingV1} from "../web/index.mjs";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {nativeFma32} from "../web/native-field.mjs";
import {binary16Bits,decodeBinary16} from "../web/binary16.mjs";
import {fixtures,raw} from "../scripts/foreground-v1-fixtures.mjs";
test("Pass 19 explicit finite foreground matches retained native half words",()=>{
 let words=0,points=0;
 const sources=new Map();
 for(const c of fixtures()){
  let source=sources.get(c.key);
  if(!source){source=AirMipSource.fromHalfWords(c.levels);sources.set(c.key,source);}
  const {foreground:u}=decodeNativeBindingV1(unpackNativeBindingV1(raw(c.hex),"sdf128"),{layout:"sdf128",bleedPositive:null,edrWord:c.edrWord,nativeFiniteForeground:true});
  for(let i=0;i<c.points.length;i++){
   const got=evaluateAirForeground(c.points[i],u,(uv,z)=>source.sample(uv,z)).map(binary16Bits);
   assert.deepEqual(got,c.want[i],c.name+" point "+i);points++;words+=4;
  }
 }
 assert.equal(points,25784);assert.equal(words,103136);
});
test("explicit finite foreground rejects unresolved point/source state",()=>{
 const c=fixtures().find(r=>r.name==="spatial/combined-0");
 const {foreground:u}=decodeNativeBindingV1(unpackNativeBindingV1(raw(c.hex),"sdf128"),{bleedPositive:null,edrWord:c.edrWord,nativeFiniteForeground:true});
 const p=c.points[0];
 assert.throws(()=>evaluateAirForeground({...p,distance:-1.00001},u,()=>[1,1,1,1]),/finite foreground/);
 assert.throws(()=>evaluateAirForeground(p,u,()=>[.123456,1,1,1]),/Finite half/);
 const ordinary=decodeNativeBindingV1(unpackNativeBindingV1(raw(c.hex),"sdf128"),{bleedPositive:null,edrWord:c.edrWord}).foreground;
 assert.equal(ordinary.nativeFiniteForeground,undefined);
});

test("foreground exact fused accumulation discriminant and physical receipt",()=>{
 const read=p=>readFileSync(new URL("../"+p,import.meta.url));
 const e=JSON.parse(read("evidence/qualification/native-foreground-v1/portable-fma-counterexample.json")),d=e.discriminatingTap;
 const w=new Float32Array(new Uint32Array([Number(d.weightFloat32Bits)]).buffer)[0],v=decodeBinary16(d.sampleHalfWord),c=decodeBinary16(d.accumulatorHalfWord);
 assert.equal(binary16Bits(nativeFma32(w,v,c)),d.fusedThenHalf);
 assert.equal(binary16Bits(Math.fround(Math.fround(w*v)+c)),d.separateThenHalf);
 assert.notEqual(d.fusedThenHalf,d.separateThenHalf);
 const row=fixtures().find(r=>r.name===e.case);
 assert.equal(row.want[e.point][e.channel],e.expectedNative);
 const r=JSON.parse(read("evidence/qualification/native-foreground-v1/webgpu-apple-fused.json"));
 assert.equal(r.shaderSHA256,createHash("sha256").update(read("benchmarks/baselines/native-optical-strengthening/web-air-optics.wgsl.prior")).digest("hex"));
 assert.equal(r.native,true);assert.equal(r.adapter.vendor,"apple");assert.equal(r.adapter.isFallbackAdapter,false);
 assert.equal(r.words,100408);assert.equal(r.exact,r.words);assert.deepEqual(r.residuals,[]);
 assert.equal(r.accumulationWitness.cases,8193);assert.equal(r.accumulationWitness.exact,8193);assert.deepEqual(r.accumulationWitness.residuals,[]);
});

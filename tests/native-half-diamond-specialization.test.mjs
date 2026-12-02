import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {half} from "../web/native-field.mjs";
import * as optimized from "../web/native-diamond.mjs";
import {specializeHalfDiamond} from "../benchmarks/half-diamond-specialization.mjs";
const root=new URL("../",import.meta.url);
const source=readFileSync(new URL("benchmarks/baselines/pre-half-diamond.mjs",root),"utf8");
const previous=await import("data:text/javascript;base64,"+Buffer.from(source.replace(/from "\.\/([^"]+)"/g,(_,name)=>'from "'+new URL("web/"+name,root).href+'"')).toString("base64"));
test("unrolled half diamond preserves original arithmetic and sampled coordinates",()=>{
 assert.equal(specializeHalfDiamond(source),readFileSync(new URL("benchmarks/baselines/lossless-transport/web-native-diamond.mjs.prior",root),"utf8"));
 let seed=912345;const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32);
 const edge=[-0,0,2**-24,-(2**-24),65504,-65504,NaN,Infinity,-Infinity,0.5,1,-1];
 let cases=0;
 for(let i=0;i<50000;i++){
  const a=Array.from({length:13},()=>i%5===0?edge[Math.floor(rand()*edge.length)]:i%3?half((rand()-.5)*2):half((rand()-.5)*1e5));
  let p=[],q=[];
  const x=previous.halfDiamond((a0,b)=>{p.push([a0,b]);return a[p.length-1]});
  const y=optimized.halfDiamond((a0,b)=>{q.push([a0,b]);return a[q.length-1]});
  assert.ok(Object.is(x,y));assert.deepEqual(p,q);assert.equal(p.length,13);cases++;
 }
 assert.equal(cases,50000);
 let words=0;
 for(const [w,h] of [[2,2],[3,5],[1,7],[7,1],[32,16],[31,33],[128,64],[63,127]]){
  const v=Uint8Array.from({length:w*h*4},()=>Math.floor(rand()*256));
  const f=Float64Array.from(v,x=>half(x/255));
  const a=optimized.nativeBGRA8Downsample(v,w,h),b=optimized.nativeHalfDownsample(f,w,h);
  assert.deepEqual(a,previous.nativeBGRA8Downsample(v,w,h));
  assert.deepEqual(b,previous.nativeHalfDownsample(f,w,h));words+=a.values.length+b.values.length;
 }
 assert.equal(words,35024);
});
test("native copy and complete finite mip chains preserve all output words",()=>{
 const w=32,h=24,v=Uint8Array.from({length:w*h*4},(_,i)=>(i*137+41)%256),f=Float64Array.from(v,x=>half(x/255));
 for(const unorm of [true,false])for(const noBaseMip of [false,true]){
  const o={base:[-4,-2],limits:[0,0,w-1,h-1],baseSize:[32,24],mipSize:[16,12],unorm,noBaseMip,levelCount:4};
  const src=unorm?v:f;
  assert.deepEqual(optimized.nativeFixedMipChain(src,w,h,o),previous.nativeFixedMipChain(src,w,h,o));
 }
});

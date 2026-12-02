import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import * as cur from "../web/half-sampler.mjs";
import {specializeHalfAlign} from "../benchmarks/half-align-specialization.mjs";
const root=new URL("../",import.meta.url);
const source=readFileSync(new URL("benchmarks/baselines/pre-half-align.mjs",root),"utf8");
const old=await import("data:text/javascript;base64,"+Buffer.from(source.replace(/from "\.\/([^"]+)"/g,(_,n)=>'from "'+new URL("web/"+n,root).href+'"')).toString("base64"));
test("scalar sampler alignment retains exact finite word arithmetic",()=>{
 const prior=readFileSync(new URL("benchmarks/baselines/oracle-public-blit/web-half-sampler.mjs.prior",root),"utf8");
 assert.equal(specializeHalfAlign(source),prior);
 assert.ok(readFileSync(new URL("benchmarks/baselines/oracle-public-blit/web-half-sampler.mjs.reviewed",root),"utf8").startsWith(prior));
 let state=395157;const next=()=>state=(Math.imul(state,1664525)+1013904223)>>>0;
 const word=()=>{let x=(next()>>>8)&65535;return (x&0x7c00)===0x7c00?x^0x400:x};
 const weights=[0,1,127,128,255,256],edge=[0,32768,1,32769,1023,1024,31743,64511,15360,48128];
 let comparisons=0;
 for(let i=0;i<100000;i++){
  const tap=()=>i%3===0?edge[(next()>>>8)%edge.length]:word();
  const weight=()=>i%3===0?weights[(next()>>>8)%weights.length]:(next()>>>8)%257;
  const a=Array.from({length:4},tap),b=Array.from({length:4},tap),x=weight(),y=weight(),z=weight(),w=weight(),r=(next()>>>8)%64;
  for(const [fn,args] of [["nativeHalfBlendBits",[a,x,y]],["nativeHalfTrilinearBits",[a,b,x,y,z,w,r]]]){
   let expected;try{expected=old[fn](...args)}catch(e){assert.throws(()=>cur[fn](...args),{name:e.name,message:e.message});comparisons++;continue;}
   assert.equal(cur[fn](...args),expected);comparisons++;
  }
 }
 assert.equal(comparisons,200000);
});

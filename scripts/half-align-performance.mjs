import assert from "node:assert/strict";
import {readFileSync,writeFileSync} from "node:fs";
import {createHash} from "node:crypto";
import * as cur from "../web/half-sampler.mjs";
const root=new URL("../",import.meta.url);
const source=readFileSync(new URL("benchmarks/baselines/pre-half-align.mjs",root),"utf8");
const old=await import("data:text/javascript;base64,"+Buffer.from(source.replace(/from "\.\/([^"]+)"/g,(_,n)=>'from "'+new URL("web/"+n,root).href+'"')).toString("base64"));
let state=395157;const next=()=>state=(Math.imul(state,1664525)+1013904223)>>>0;
const word=()=>{let x=(next()>>>8)&65535;return (x&0x7c00)===0x7c00?x^0x400:x};
const rows=Array.from({length:4096},()=>[Array.from({length:4},word),Array.from({length:4},word),next()%257,next()%257,next()%257,next()%257,next()%64]);
let sink=0;
const median=a=>{const b=[...a].sort((x,y)=>x-y);return (b[5]+b[6])/2;};
const report=[];
for(const name of ["nativeHalfBlendBits","nativeHalfTrilinearBits"]){
 const input=rows.map(([a,b,x,y,z,w,r])=>name==="nativeHalfBlendBits"?[a,x,y]:[a,b,x,y,z,w,r]);
 for(const args of input)assert.equal(old[name](...args),cur[name](...args));
 const timings=[[],[]],fs=[old[name],cur[name]],calls=200000;
 for(let i=-4;i<12;i++)for(const k of i%2?[1,0]:[0,1]){
  const t=performance.now(),f=fs[k];for(let j=0;j<calls;j++)sink+=f(...input[j%input.length]);
  if(i>=0)timings[k].push((performance.now()-t)*1e6/calls);
 }
 report.push({name,callsPerBatch:calls,originalNs:timings[0],optimizedNs:timings[1],originalMedianNs:median(timings[0]),optimizedMedianNs:median(timings[1])});
}
assert.ok(Number.isFinite(sink));
const sha=s=>createHash("sha256").update(s).digest("hex");
const result={target:"25F80 / Apple M2",node:process.version,referenceSHA256:sha(source),optimizedSHA256:sha(readFileSync(new URL("web/half-sampler.mjs",root))),comparisonCount:200000,scope:"Matched finite CPU sampler operations, same operands and validation; not actual GPU render or peer benchmark.",rows:report};
writeFileSync(new URL("benchmark-output/half-align/receipt.json",root),JSON.stringify(result,null,2)+"\n");
console.log(JSON.stringify(result));

import assert from "node:assert/strict";
import {readFileSync,writeFileSync,mkdirSync} from "node:fs";
import {createHash} from "node:crypto";
import {half} from "../web/native-field.mjs";
import * as optimized from "../web/native-diamond.mjs";
const root=new URL("../",import.meta.url);
const oldSource=readFileSync(new URL("benchmarks/baselines/pre-half-diamond.mjs",root),"utf8");
const newSource=readFileSync(new URL("web/native-diamond.mjs",root),"utf8");
const previous=await import("data:text/javascript;base64,"+Buffer.from(oldSource.replace(/from "\.\/([^"]+)"/g,(_,n)=>'from "'+new URL("web/"+n,root).href+'"')).toString("base64"));
const sha=s=>createHash("sha256").update(s).digest("hex");
let state=912345;const rand=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/2**32);
const inputs=Array.from({length:1024},()=>Array.from({length:25},()=>rand()));
const textures=[[128,64],[127,65]].map(([w,h])=>{const v=Uint8Array.from({length:w*h*4},()=>Math.floor(rand()*256));return {w,h,v,f:Float64Array.from(v,x=>half(x/255))}});
const paths=[previous,optimized];let sink=0;
const med=a=>{const b=[...a].sort((x,y)=>x-y);return (b[5]+b[6])/2};
function compare(name,units,calls,fn){
 const t=[[],[]];
 for(let i=-2;i<12;i++)for(const k of i%2?[1,0]:[0,1]){
  const start=performance.now();
  for(let j=0;j<calls;j++)sink+=fn(paths[k],j);
  if(i>=0)t[k].push((performance.now()-start)/calls*(units==="us"?1000:1));
 }
 return {name,units,callsPerBatch:calls,original:t[0],optimized:t[1],originalMedian:med(t[0]),optimizedMedian:med(t[1])};
}
const rows=[compare("binary16 diamond","us",25000,(m,j)=>{const a=inputs[j%inputs.length];return m.halfDiamond((x,y)=>a[(y+2)*5+x+2]);})];
for(const {w,h,v,f} of textures){
 for(const [name,src] of [["nativeBGRA8Downsample",v],["nativeHalfDownsample",f]]){
  assert.deepEqual(previous[name](src,w,h),optimized[name](src,w,h));
  rows.push(compare(name+" "+w+"x"+h,"ms",4,m=>m[name](src,w,h).values[0]));
 }
}
assert.ok(Number.isFinite(sink));
const report={target:"25F80 / Apple M2",node:process.version,referenceSHA256:sha(oldSource),optimizedSHA256:sha(newSource),kernelCases:50000,downsampleWords:35024,scope:"Interleaved matched CPU finite binary16 compatibility kernel and texture operations, not continuous optical geometry, GPU rendering or peer superiority.",rows};
mkdirSync(new URL("benchmark-output/",root),{recursive:true});
writeFileSync(new URL("benchmark-output/half-diamond-performance.json",root),JSON.stringify(report,null,2)+"\n");
console.log(JSON.stringify(report));

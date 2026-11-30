import assert from "node:assert/strict";
import {readFileSync,writeFileSync,mkdtempSync,cpSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {fileURLToPath,pathToFileURL} from "node:url";
import {createHash} from "node:crypto";
import {half} from "../web/native-field.mjs";
import * as optimized from "../web/native-diamond.mjs";
const root=new URL("../",import.meta.url);
assert.equal(typeof Math.f16round,"function");
const oldSource=readFileSync(new URL("benchmarks/baselines/pre-half-round.mjs",root));
const tmp=mkdtempSync(join(tmpdir(),"lp26-half-round-"));
try{
 cpSync(fileURLToPath(new URL("web/",root)),tmp,{recursive:true});
 writeFileSync(join(tmp,"native-field.mjs"),oldSource);
 const {half:old}=await import(pathToFileURL(join(tmp,"native-field.mjs")).href);
 const previous=await import(pathToFileURL(join(tmp,"native-diamond.mjs")).href);
 let state=987321;const rand=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/2**32);
 const inputs=Array.from({length:4096},(_,i)=>(rand()-.5)*2**(i%40-24));
 for(const v of inputs)assert.ok(Object.is(old(v),half(v)));
 let sink=0;
 const median=a=>{const b=[...a].sort((x,y)=>x-y);return (b[5]+b[6])/2};
 function measure(name,units,calls,fs){
  const timings=[[],[]];
  for(let i=-4;i<12;i++)for(const k of i%2?[1,0]:[0,1]){
   const f=fs[k],t=performance.now();for(let j=0;j<calls;j++)sink+=f(j);
   if(i>=0)timings[k].push((performance.now()-t)/calls*(units==="ns"?1e6:1));
  }
  return {name,units,callsPerBatch:calls,original:timings[0],optimized:timings[1],originalMedian:median(timings[0]),optimizedMedian:median(timings[1])};
 }
 const rows=[measure("binary16 rounding","ns",200000,[j=>old(inputs[j%inputs.length]),j=>half(inputs[j%inputs.length])])];
 let outputWords=0;
 for(const [w,h] of [[128,64],[127,65]]){
  const v=Uint8Array.from({length:w*h*4},()=>Math.floor(rand()*256)),f=Float64Array.from(v,x=>half(x/255));
  for(const [name,src] of [["nativeBGRA8Downsample",v],["nativeHalfDownsample",f]]){
   const before=previous[name](src,w,h),after=optimized[name](src,w,h);assert.deepEqual(before,after);outputWords+=after.values.length;
   rows.push(measure(name+" "+w+"x"+h,"ms",4,[()=>previous[name](src,w,h).values[0],()=>optimized[name](src,w,h).values[0]]));
  }
 }
 assert.ok(Number.isFinite(sink));
 const sha=s=>createHash("sha256").update(s).digest("hex");
 const report={target:"25F80 / Apple M2",node:process.version,referenceSHA256:sha(oldSource),optimizedSHA256:sha(readFileSync(new URL("web/native-field.mjs",root))),boundaryControls:253952,outputWords,scope:"Matched portable CPU rounding and finite texture paths on platform with Math.f16round. Fallback retains original arithmetic. Not native G14G execution or a peer render benchmark.",rows};
 writeFileSync(new URL("benchmark-output/half-round/receipt.json",root),JSON.stringify(report,null,2)+"\n");
 console.log(JSON.stringify(report));
}finally{rmSync(tmp,{recursive:true,force:true});}

import assert from "node:assert/strict";
import {readFile,writeFile,mkdtemp,rm,mkdir} from "node:fs/promises";
import {join,resolve} from "node:path";
import {tmpdir} from "node:os";
import {pathToFileURL} from "node:url";
import {spawnSync} from "node:child_process";
import {createHash} from "node:crypto";
import {build} from "esbuild";
const peer=resolve(process.argv[2]??"");
const affine=process.env.LP_AFFINE==="1";
const revision="c87b06546329bc25f71a019664d728731d44813b",blob="0d97e8d90638bb176c95e07b90efdb4cf15a7cc8";
const path="src/glass/material/colour.ts";
const run=(command,args)=>{const r=spawnSync(command,args,{encoding:"utf8",timeout:30000});if(r.status!==0)throw Error(r.stderr||command);return r.stdout.trim();};
assert.equal(run("git",["-C",peer,"rev-parse","HEAD"]),revision);
const source=await readFile(join(peer,path));
assert.equal(createHash("sha1").update("blob "+source.length+"\0").update(source).digest("hex"),blob);
const witness=JSON.parse(await readFile("evidence/qualification/native-matrix/receipt.json","utf8"));
const rows=witness.runs.flatMap(r=>r.rows).filter(r=>r.premultipliedFill==="00".repeat(16));
assert.equal(rows.length,60);
const decode=h=>Array.from({length:h.length/8},(_,i)=>Buffer.from(h.slice(8*i,8*i+8),"hex").readFloatLE());
const inputs=rows.map(r=>r.operands.flatMap(decode)),expected=rows.map(r=>Buffer.from(r.matrix,"hex"));
const temp=await mkdtemp(join(tmpdir(),"lp26-ycc-peer-"));
const sourceSpecs=[
 {id:"lp26",source:affine?"export {nativeAffineMatrix as evaluate} from './web/native-affine.mjs';":"import {nativeFaceMatrix} from './web/index.mjs';export function evaluate(w,b,s){return nativeFaceMatrix({white:w,black:b,saturation:s,premultipliedFill:[0,0,0,0]}).matrix}",resolveDir:process.cwd()},
 {id:"peer",source:"import {yccMatrix} from './src/glass/material/colour.ts';export function evaluate(w,b,s){return yccMatrix(b,w,s)}",resolveDir:peer}
];
try{
 const entries=[];
 for(const spec of sourceSpecs){
  const out=join(temp,spec.id+".mjs");
  await build({stdin:{contents:spec.source,resolveDir:spec.resolveDir,loader:"js"},bundle:true,treeShaking:true,platform:"node",format:"esm",target:"node22",minify:true,outfile:out,logLevel:"silent"});
  const bytes=(await readFile(out)).length,mod=await import(pathToFileURL(out).href);
  let mismatches=0,abs=0,squared=0,max=0;
  for(let i=0;i<inputs.length;i++){
   const m=mod.evaluate(...inputs[i]);assert.equal(m.length,20);
   for(let k=0;k<20;k++){
    const b=Buffer.alloc(4);b.writeFloatLE(m[k]);
    if(!b.equals(expected[i].subarray(4*k,4*k+4)))mismatches++;
    const e=Math.abs(m[k]-expected[i].readFloatLE(4*k));
    abs+=e;squared+=e*e;max=Math.max(max,e);
   }
  }
  entries.push({id:spec.id,out,fn:mod.evaluate,bytes,mismatches,mae:abs/(inputs.length*20),rmse:Math.sqrt(squared/(inputs.length*20)),max});
 }
 const median=a=>{const v=[...a].sort((a,b)=>a-b);return (v[(v.length-1)>>1]+v[v.length>>1])/2;};
 let sink=0;
 const measure=e=>{const t=performance.now();for(let i=0;i<2000;i++)sink+=e.fn(...inputs[i%inputs.length])[i%20];return (performance.now()-t)*1000/2000;};
 for(let i=0;i<5;i++)for(const e of entries)measure(e);
 for(const e of entries){e.drawUs=[];e.startupMs=[];}
 for(let i=0;i<12;i++){
  for(const e of i%2?entries.slice().reverse():entries){
   e.drawUs.push(measure(e));
   const script="const t=performance.now();const m=await import("+JSON.stringify(pathToFileURL(e.out).href)+");const v=m.evaluate("+inputs[0].join(",")+");if(v.length!==20)throw Error();console.log(performance.now()-t)";
   e.startupMs.push(Number(run(process.execPath,["--input-type=module","-e",script])));
  }
 }
 assert.ok(Number.isFinite(sink));assert.equal(entries[0].mismatches,0);
 const report={target:"macOS 25F80 / Apple M2",node:process.version,peer:{repository:"robinWongM/liquid-glass",revision,path,blob},nativeWitnesses:rows.length,distinctInputs:new Set(inputs.map(x=>JSON.stringify(x))).size,words:rows.length*20,scope:affine?"Matched unfilled 20-lane affine constructor on identical independently witnessed valid input triples; isolated minified operator entrypoints; Node import plus first call, warmed CPU operator latency, not browser startup or full renderer.":"Unfilled affine YCC operator, native CPU words; actual pinned peer function and LP26 public resolved constructor. LP26 also validates inputs and encodes half rows. Timing and isolated bundle bytes are diagnostic and do not establish an equivalent full material workload, cold browser startup or full library storage.",entries:entries.map(({id,bytes,mismatches,mae,rmse,max,drawUs,startupMs})=>({id,bytes,mismatches,mae,rmse,max,drawUs,startupMs,medianUs:median(drawUs),medianStartupMs:median(startupMs)}))};
 await mkdir("benchmark-output",{recursive:true});
 await writeFile(affine?"benchmark-output/native-affine-peer.json":"benchmark-output/native-matrix-peer.json",JSON.stringify(report,null,2)+"\n");
 console.log(JSON.stringify(report));
}finally{await rm(temp,{recursive:true,force:true});}

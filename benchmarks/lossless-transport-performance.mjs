// Paired benchmark against the exact reviewed prior runtime layer; no timing gates.
import {performance} from "node:perf_hooks";
import assert from "node:assert/strict";
import {mkdtemp,cp,readFile,copyFile,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {pathToFileURL,fileURLToPath} from "node:url";
const root=fileURLToPath(new URL("../",import.meta.url)),dir=await mkdtemp(join(tmpdir(),"lp26-perf-"));
try{
 const manifest=JSON.parse(await readFile(join(root,"evidence/release-baseline.json")));
 await cp(join(root,"web"),join(dir,"web"),{recursive:true});
 for(const r of manifest.losslessTransportChanges)await copyFile(join(root,r.baselineSource),join(dir,r.path));
 const old=await import(pathToFileURL(join(dir,"web/index.mjs")).href),cur=await import("../web/index.mjs");
 const {gpuTransport}=await import("../web/air-mip-source.mjs");
 const rgba=Float64Array.from({length:64*64*4},(_,i)=>i%4===3?1:((Math.imul(i+193,2654435761)>>>0)%1024)/1023);
 const points=Array.from({length:16384},(_,i)=>[100+(i%256)/255*300,100+Math.floor(i/256)/63*80]);
 const prepare=(sdk,style)=>{const scene=new sdk.ContinuousScene(64,64,rgba,{step:[8,6]});const s=sdk.glassEffect({rect:[100,100,300,80],glass:new sdk.Glass({style})});return ()=>{let checksum=0;for(const p of points){const c=sdk.sample(s,scene,...p);checksum+=c[0]+c[1]+c[2]+c[3];}return checksum;}};
 const median=a=>a.slice().sort((a,b)=>a-b)[Math.floor(a.length/2)];
 const pair=(a,b)=>{const x=[],y=[];for(let i=0;i<9;i++)for(const [fn,v] of i%2?[[b,y],[a,x]]:[[a,x],[b,y]]){const t=performance.now();fn();v.push(performance.now()-t);}return {oldMs:median(x),newMs:median(y),oldSamples:x,newSamples:y};};
 const cpu=[];
 for(const style of ["regular","clear"]){const a=prepare(old,style),b=prepare(cur,style);assert.equal(a(),b());a();b();cpu.push({style,queries:points.length,...pair(a,b)});}
 const width=512,height=512,words=Uint16Array.from({length:width*height*4},(_,i)=>i%4===3?0x3c00:(i*197)&0x3fff);
 const construct=sdk=>sdk.AirMipSource.fromHalfWords([{width,height,words}]),a=construct(old),b=construct(cur);
 assert.deepEqual(a.transport(),b.transport());assert.deepEqual(a.transport().words,b[gpuTransport]().words);
 const half={texels:width*height,constructor:pair(()=>construct(old),()=>construct(cur)),transport:pair(()=>a.transport(),()=>b[gpuTransport]()),retainedBytesOld:words.length*10,retainedBytesNew:words.length*2,uploadStagingOld:words.length*8,uploadStagingNew:words.length*4};
 console.log(JSON.stringify({schema:1,scope:"Same-machine paired Node logical sampling and texture construction/upload preparation; excludes GPU allocation, shader compilation, network and final presentation. Timing is diagnostic, not a release threshold.",platform:process.platform,arch:process.arch,node:process.version,sourceBlobs:manifest.losslessTransportChanges.map(({path,priorGitBlob,gitBlob})=>({path,priorGitBlob,gitBlob})),cpu,half},null,2));
}finally{await rm(dir,{recursive:true,force:true});}

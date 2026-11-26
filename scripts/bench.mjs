import {performance} from "node:perf_hooks";import {mkdir,writeFile} from "node:fs/promises";import {Glass,glassEffect,sample,ContinuousScene} from "../web/index.mjs";
const src=Float64Array.from({length:64*64*4},(_,i)=>i%4===3?1:((Math.imul(i+193,2654435761)>>>0)%1024)/1023);
const scene=new ContinuousScene(64,64,src,{step:[8,6]});const out=[];
for(const style of ["regular","clear"])for(const scale of [1,2,8,32]){
 const s=glassEffect({id:"bench",rect:[100,100,300,80],glass:new Glass({style})});const n=8192,points=Array.from({length:n},(_,i)=>[100+(i%256)/255*300,100+Math.floor(i/256)/31*80]);let checksum=0;
 for(let i=0;i<512;i++)sample(s,scene,...points[i]);
 const start=performance.now();for(const p of points){const c=sample(s,scene,...p);checksum+=c[0]+c[1]+c[2]+c[3];}
 const elapsed=performance.now()-start;out.push({style,logicalMagnification:scale,queries:n,elapsedMs:elapsed,queriesPerSecond:n*1000/elapsed,checksum});
}
await mkdir("benchmark-output",{recursive:true});await writeFile("benchmark-output/own-reference.json",JSON.stringify({kind:"CPU JS logical query throughput; not a native comparison; magnification labels repeat identical logical points",node:process.version,platform:process.platform,arch:process.arch,results:out},null,2)+"\n");console.log(JSON.stringify(out));

import {readFileSync} from "node:fs";
const base=new URL("../",import.meta.url);
export function fixtures(){
 const rows=readFileSync(new URL("evidence/qualification/native-foreground-v1/runtime.tsv",base),"utf8").trimEnd().split("\n");
 const cases=[],sources=new Map();
 let current;
 for(const line of rows){
  const r=line.split("\t");
  if(r[0]==="C"){
   const key=r[4];
   let levels=sources.get(key);
   if(!levels){
    const b=readFileSync(new URL(key,base));
    const d=new DataView(b.buffer,b.byteOffset,b.byteLength);
    levels=[{width:32,height:32,words:Array.from({length:b.length/2},(_,i)=>d.getUint16(2*i,true))}];
    sources.set(key,levels);
   }
   current={name:r[1],hex:r[2],edrWord:Number(r[3]),key,levels,points:[],want:[]};cases.push(current);
  }else{
   const f=r.slice(1).map(Number);
   current.points.push({uv:f.slice(0,2),normal:f.slice(2,4),distance:f[4],fwidth:f[5],fieldOpacity:f[6]});
   current.want.push(f.slice(7,11));
  }
 }
 return cases;
}
export function raw(hex){return Uint8Array.from(hex.match(/../g),x=>parseInt(x,16));}
// All spatial and edge inputs, independently preselected constant/tap cases
// for physical GPU transport. All 794 cases are checked by both CPU paths.
export function gpuFixtures(){
 return fixtures().filter(r=>r.name.startsWith("spatial/")||r.name.startsWith("edge/")||
 ["constant/c0-0","constant/c6-2","constant/c15-3",
 "taps/isolated-0-0-0.25","taps/isolated-3-1-0.625","taps/isolated-6-2-0.625",
 "taps/isolated-2-3-0.25","taps/pattern-17","taps/pattern-32","taps/pattern-47",
 "paired-taps/pattern-1-base","paired-taps/pattern-17-base-edr",
 "paired-taps/pattern-34-base-atten","paired-taps/pattern-47-base-both"].includes(r.name));
}

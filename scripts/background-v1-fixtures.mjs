import {readFileSync} from "node:fs";
const base=new URL("../",import.meta.url);
export function fixtures(path="evidence/qualification/native-background-v1/runtime.tsv"){
 const rows=readFileSync(new URL(path,base),"utf8").trimEnd().split("\n");
 const cases=[],sources=new Map();let c;
 for(const line of rows){
  const r=line.split("\t");
  if(r[0]==="C"){
   const key=r[5];let levels=sources.get(key);
   if(!levels){levels=key.split(",").map((path,i)=>{const b=readFileSync(new URL(path,base));const d=new DataView(b.buffer,b.byteOffset,b.byteLength);return {width:32>>i,height:32>>i,words:Array.from({length:b.length/2},(_,j)=>d.getUint16(j*2,true))};});sources.set(key,levels);}
   c={name:r[1],hex:r[2],edrWord:Number(r[3]),bleedPositive:r[4]==="1",key,levels,points:[],want:[]};cases.push(c);
  }else{const p=r.slice(1).map(Number);c.points.push({uv:p.slice(0,2),normal:p.slice(2,4),distance:p[4],coverage:p[5],shadowDistance:p[6],shadowShapeOpacity:p[7]});c.want.push(p.slice(8,12));}
 }
 return cases;
}
export function gpuFixtures(){return fixtures().filter(c=>!c.name.startsWith("constant/"));}

// Group by exact immutable source bytes to avoid repeated pipeline creation.
export function backgroundGroups(constant){
 const groups=new Map();
 for(const r of constant?fixtures().filter(c=>c.name.startsWith("constant/")):gpuFixtures()){
  const key=JSON.stringify(r.levels);if(!groups.has(key))groups.set(key,[]);groups.get(key).push(r);
 }
 return [...groups.values()];
}

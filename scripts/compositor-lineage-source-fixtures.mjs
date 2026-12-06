import {readFileSync} from "node:fs";
const root=new URL("../evidence/qualification/native-compositor-lineage-v1/",import.meta.url);
const read=n=>readFileSync(new URL(n,root));
const lines=n=>read(n).toString().trim().split("\n").map(r=>r.split("\t"));
const src=read("runtime-source-words.bin"),index=new Map(lines("runtime-source-index.tsv").map(([k,a,b])=>[k,[+a,+b]]));
const words=b=>Array.from({length:b.length/2},(_,i)=>b.readUInt16LE(i*2));
const source=k=>{const [o,n]=index.get(k);return words(src.subarray(o,o+n));};
export function sampleFixtures(){
 const cases=[];let c;
 for(const r of lines("sample-runtime.tsv")){
  if(r[0]==="C"){const [w,h]=r.slice(2,4).map(Number);c={name:r[1],levels:r[4].split(",").map((k,i)=>({width:Math.max(1,w>>i),height:Math.max(1,h>>i),words:source(k)})),points:[]};cases.push(c);}
  else c.points.push({uv:r.slice(1,4).map(Number),want:r.slice(4).map(Number)});
 }
 return cases;
}
export function mipFixtures(){
 const cases=[];let c;
 for(const r of lines("mip-runtime.tsv")){
  if(r[0]==="C"){const [w,h,x,y,dw,dh,noBase]=r.slice(2,9).map(Number);c={name:r[1],w,h,x,y,dw,dh,noBase:!!noBase,src:source(r[9]),levels:[]};cases.push(c);}
  else c.levels.push({width:+r[1],height:+r[2],words:words(Buffer.from(r[3],"hex"))});
 }
 return cases;
}

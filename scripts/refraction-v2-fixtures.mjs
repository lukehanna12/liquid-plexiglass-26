import {readFileSync} from "node:fs";
export function fixtures(){
 const cases=[];
 for(const format of ["half","bgra8"])for(const line of readFileSync(new URL("../evidence/qualification/native-refraction-v2/"+(format==="half"?"runtime.tsv":"runtime-bgra.tsv"),import.meta.url),"utf8").trim().split("\n")){
  const [type,...r]=line.split("\t");
  if(type==="C"){const [name,hex,files]=r;cases.push({name,hex,format,levels:files.split(",").map((file,i)=>{const b=readFileSync(new URL("../"+file,import.meta.url)),n=32>>i;return format==="bgra8"?{width:n,height:n,values:Array.from(b)}:{width:n,height:n,words:Array.from({length:b.length/2},(_,j)=>b.readUInt16LE(j*2))};}),points:[],want:[]});}
  else {const v=r.map(Number),c=cases.at(-1);c.points.push({uv:v.slice(0,2),normal:v.slice(2,4),distance:v[4],coverage:v[5],shadowDistance:0,shadowShapeOpacity:0});c.want.push(v.slice(6));}
 }
 return cases;
}

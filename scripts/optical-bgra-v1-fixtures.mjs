import {readFileSync} from "node:fs";
const base=new URL("../",import.meta.url);
export function fixtures(family){
 if(!["foreground","background"].includes(family))throw RangeError("Unknown family");
 const rows=readFileSync(new URL("evidence/qualification/native-optical-bgra-v1/"+family+"/runtime.tsv",base),"utf8").trimEnd().split("\n");
 const cases=[],sources=new Map();let c;
 for(const line of rows){
  const r=line.split("\t");
  if(r[0]==="C"){
   const key=r[5];let levels=sources.get(key);
   if(!levels){levels=key.split(",").map((path,i)=>({width:32>>i,height:32>>i,values:Array.from(readFileSync(new URL(path,base)))}));sources.set(key,levels);}
   c={name:r[1],hex:r[2],edrWord:Number(r[3]),bleedPositive:family==="foreground"?null:r[4]==="1",key,levels,points:[],want:[]};cases.push(c);
  }else{
   const p=r.slice(1).map(Number);
   c.points.push(family==="foreground"?{uv:p.slice(0,2),normal:p.slice(2,4),distance:p[4],fwidth:p[5],fieldOpacity:p[6]}:{uv:p.slice(0,2),normal:p.slice(2,4),distance:p[4],coverage:p[5],shadowDistance:p[6],shadowShapeOpacity:p[7]});
   c.want.push(p.slice(family==="foreground"?7:8));
  }
 }
 return cases;
}
export function sourceGroups(family){
 const groups=new Map();
 for(const r of fixtures(family)){if(!groups.has(r.key))groups.set(r.key,[]);groups.get(r.key).push(r);}
 return [...groups.values()];
}

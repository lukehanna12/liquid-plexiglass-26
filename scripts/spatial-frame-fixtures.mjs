import {readFileSync} from "node:fs";
const words=s=>{const b=Buffer.from(s,"hex");return Array.from({length:b.length/2},(_,i)=>b.readUInt16LE(i*2));};
export function spatialFrameFixtures(){
 let c;const out=[];
 for(const line of readFileSync(new URL("../evidence/qualification/native-spatial-frame-v1/runtime.tsv",import.meta.url),"utf8").trimEnd().split("\n")){
  const r=line.split("\t");
  if(r[0]==="C"){c={name:r[1],initial:words(r[2]),sources:[words(r[3]),words(r[4])],stages:[]};out.push(c);}
  else c.stages.push({sourceIndex:+r[1],kind:r[2],bytes:Array.from(Buffer.from(r[3],"hex")),edr:+r[4],bleedPositive:r[2]==="foreground"?null:r[5]==="1",sdfRect:r.slice(6,10).map(Number),scissor:r.slice(10,14).map(Number),want:words(r[14])});
 }
 return out;
}
export function feedbackFrameFixtures(density=false){
 let c;const out=[];
 for(const line of readFileSync(new URL("../evidence/qualification/"+(density?"native-spatial-density-v1":"native-spatial-feedback-v1")+"/runtime.tsv",import.meta.url),"utf8").trimEnd().split("\n")){
  const r=line.split("\t");
  if(r[0]==="C"){c={name:r[1],initial:words(r[2]),sources:[words(r[3])],width:+(r[4]??64),height:+(r[5]??4),stages:[]};out.push(c);}
  else c.stages.push({kind:r[1],bytes:Array.from(Buffer.from(r[2],"hex")),uniform:words(r[2]),edr:+r[3],bleedPositive:r[1]==="foreground"?null:r[4]==="1",sdfRect:r.slice(5,9).map(Number),scissor:r.slice(9,13).map(Number),coverage:+r[13],normal:r.slice(14,16).map(Number),captureCurrent:r[16]==="-"?null:{base:r.slice(16,18).map(Number)},want:words(r[18])});
 }
 return out;
}

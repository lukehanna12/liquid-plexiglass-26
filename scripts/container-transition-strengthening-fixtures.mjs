import {readFileSync} from "node:fs";
const base="../evidence/qualification/native-container-transition-strengthening-v1/";
export const lines=name=>readFileSync(new URL(base+name+".tsv",import.meta.url),"utf8").trim().split("\n");
const reader=line=>{const a=line.split(" ");let i=0;const s=()=>a[i++],n=()=>Number(s()),v=k=>Array.from({length:k},n);return {s,n,v,end:()=>{if(i!==a.length)throw Error("Unexpected fixture extent");}}};
const registration=s=>({viewId:s(),effectId:s(),namespace:s()});
const owner=(s,n)=>({parentId:s(),groupId:s(),sourceId:s(),index:n()});
export const morphFixtures=()=>lines("morph").map(line=>{
 const {s,n,v,end}=reader(line),name=s(),stage=n(),frame=n(),scheme=s(),spacing=n(),o=owner(s,n),count=n(),previous=[],target=[],observed=[];
 for(let i=0;i<count;i++){
  const reg=registration(s),elementId=s(),rect=v(4),priorTarget=v(4),priorPhase=n(),targetRect=v(4),phase=n(),cornerRadius=n();
  previous.push({...reg,rect,cornerRadius});target.push({...reg,rect:targetRect,elementId,priorTarget,priorPhase,phase,cornerRadius});observed.push({id:elementId,rect:v(4)});
 }
 const bounds=v(4),fields=v(18);end();return {name,stage,frame,owner:o,previous,target,scheme,spacing,edgeScale:2,bounds,fields,observed};
});
export const orderedTransferFixtures=()=>lines("transfer").map(line=>{
 const {s,n,v,end}=reader(line),name=s(),frame=n(),scheme=s(),style=["regular","clear"][n()],spacing=n(),time=n(),duration=n(),from=owner(s,n),to=owner(s,n),count=n();
 const members=Array.from({length:count},()=>({id:s(),fromId:s(),toId:s(),rect:v(4),cornerRadius:n()}));
 const observed=Array.from({length:2},()=>({face:n(),refraction:v(2),bleed:v(2),bounds:v(4),fields:v(18),blur:v(5),elements:Array.from({length:count},()=>({id:s(),rect:v(4)}))}));
 const targetOrder=Array.from({length:count},s);end();return {name,frame,scheme,style,spacing,phase:time/duration,from,to,members,observed,targetOrder};
});
export const registrationFixtures=()=>lines("registration").map(line=>{
 const {s,n,end}=reader(line),name=s(),stage=n(),style=n(),previous=Array.from({length:n()},()=>registration(s)),current=Array.from({length:n()},()=>registration(s)),expected=Array.from({length:current.length},()=>registration(s));end();return {name,stage,style,previous,current,expected};
});
export const materialFixtures=()=>lines("material").map(line=>{
 const {s,n,v,end}=reader(line),name=s(),style=["regular","clear"][n()],phase=n(),rects=Array.from({length:n()},()=>v(4)),dimensions=v(2),fields=v(18),residuals=n();end();return {name,style,phase,rects,dimensions,fields,residuals};
});
export const alphaFixtures=()=>lines("alpha").map(line=>{const {s,n,v,end}=reader(line),name=s(),phase=n(),alphas=v(4);end();return {name,phase,alphas};});

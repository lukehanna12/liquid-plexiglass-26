import {readFileSync} from "node:fs";
export const transferFixtures=()=>readFileSync(new URL("../evidence/qualification/native-container-transfer-v1/transfer.tsv",import.meta.url),"utf8").trim().split("\n").map(line=>{
 const a=line.split(" ");let i=0;const s=()=>a[i++],n=()=>Number(s()),v=k=>Array.from({length:k},n);
 const name=s(),frame=n(),scheme=s(),style=["regular","clear"][n()],spacing=n(),time=n(),duration=n();
 const owner=()=>({parentId:s(),groupId:s(),sourceId:s(),index:n()}),from=owner(),to=owner();
 const count=n(),members=Array.from({length:count},()=>({id:s(),fromId:s(),toId:s(),rect:v(4),cornerRadius:n()}));
 const observed=Array.from({length:2},()=>({face:n(),refraction:v(2),bleed:v(2),bounds:v(4),fields:v(18),blur:v(5),elements:Array.from({length:count},()=>({id:s(),rect:v(4)}))}));
 if(i!==a.length)throw Error("Transfer fixture trailing fields");
 return {name,frame,time,duration,from,to,members,style,scheme,spacing,phase:Math.min(1,time/duration),observed};
});

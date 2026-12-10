import {readFileSync} from "node:fs";
import {nativeControlOptics,nativeControlLayout,nativeControlState,AirMipSource} from "../../web/index.mjs";
const lines=readFileSync(new URL("../../evidence/qualification/control-feedback-v3/appearance.tsv",import.meta.url),"utf8").trim().split("\n").map(x=>x.split("\t"));
export const cases=lines.slice(1).map(r=>Object.fromEntries(lines[0].map((k,i)=>[k,[0,1,3].includes(i)?r[i]:Number(r[i])])));
export const feedback=n=>({notification:n,contextGamma:2.4,freshMount:true,settled:true});
export const sourceRect=[-12,-8,128,80],sourceDimensions=[2,2];
export const binding=r=>nativeControlOptics("control-wrapper",r.dark?"dark":"light",{size:[r.width,r.height],sourceRect,sourceDimensions,windowActive:!!r.active,wrapperFeedback:feedback(r.notification)});
export const chosen=cases.filter(r=>r.stage===2||r.stage===5);
export const view={width:4,height:3,origin:[10,4],density:1,magnification:1,samples:2};
export const source={source:new AirMipSource([{width:2,height:2,values:[.12,.2,.3,1,.6,.42,.3,1,.08,.1,.25,1,.55,.62,.5,1]},{width:1,height:1,values:[.3375,.335,.3375,1]}]),sourceRect};
export function layout(r,include=true){
 return nativeControlLayout(nativeControlState(r.kind,{scheme:r.dark?"dark":"light",rtl:!!r.rtl,value:1,selected:1,count:3}),{rect:[0,0,r.width,r.height],windowActive:!!r.active,...(include?{wrapperFeedback:feedback(r.notification)}:{})});
}

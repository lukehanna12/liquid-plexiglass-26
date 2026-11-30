// Corresponding outward normal stages, preserving the actual difference steps.
import {circularField,pnormField} from "./operators.mjs";
function normalized(v,fallback=[0,-1],threshold=0){const l=Math.hypot(...v);return l>0&&l>=threshold?v.map(x=>x/l):fallback;}
function diff(op,x,y,w,h,r,e,forward=false){
 const d=(x,y)=>op(x,y,w,h,r).distance,base=d(x,y);
 return [d(x+e,y)-(forward?base:d(x-e,y)),d(x,y+e)-(forward?base:d(x,y-e))];
}
export function normalProfile(name,x,y,w,h,r){
 if(name==="circular-central-0.5")return normalized(diff(circularField,x,y,w,h,r,.5),[0,0],1e-8);
 if(name==="circular-forward-0.5")return normalized(diff(circularField,x,y,w,h,r,.5,true),[0,0]);
 if(name==="pnorm-central-1")return normalized(diff(pnormField,x,y,w,h,r,1),[0,-1],.0001);
 if(name==="circular-central-1")return normalized(diff(circularField,x,y,w,h,r,1),normalized([x+.001,y]),.001);
 if(name==="normalized-center-radial")return normalized([x/w,y/h],[0,0]);
 throw Error("Unknown normal profile");
}

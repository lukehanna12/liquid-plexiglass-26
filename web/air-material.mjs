// Real-arithmetic counterparts of the pinned no-bleed LPH AIR shader.
// SSA source lines 453-524, 528-698. Half dot/FMA execution semantics remain open.
// No screenshot fitting, authored rim, lighting, tint or final display transform.
// 0xH068E is the retained half literal, not the LPF epsilon.
export const AIR_LPH_EPSILON=1678/16777216;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const valid=(v,n)=>v?.length===n&&Array.from(v).every(Number.isFinite);
const mix=(a,b,t)=>a+(b-a)*t;
export function airLPHFace(sample,rows,opacity=1){
 if(!valid(sample,4)||!valid(rows,12)||!Number.isFinite(opacity)||opacity<0||opacity>1)throw RangeError("Invalid explicit AIR face operands");
 const alpha=Math.max(AIR_LPH_EPSILON,sample[3]);
 const rgb=Array.from(sample.slice(0,3),v=>(Math.abs(v)<AIR_LPH_EPSILON?0:v)/alpha);
 if(opacity===0)return [...rgb,1];
 return [...rgb.map((v,i)=>mix(v,rows[4*i]*rgb[0]+rows[4*i+1]*rgb[1]+rows[4*i+2]*rgb[2]+rows[4*i+3],opacity)),1];
}
// Inputs are the separately evaluated premultiplied shadow/face stages and
// explicit AIR state. Neither the source of the uniforms nor final Q output
// is inferred by this operation.
export function airLPHComposite(shadow,face,coverage,{distance=0,holdingOpacity=0,holdingStart=0,holdingEnd=0,holdingWhite=1,clampLimit=0,preserveHue=false,edr=1}={}){
 if(!valid(shadow,4)||!valid(face,4)||![coverage,distance,holdingOpacity,holdingStart,holdingEnd,holdingWhite,clampLimit,edr].every(Number.isFinite)||coverage<0||coverage>1||holdingOpacity<0||holdingOpacity>1||holdingEnd<holdingStart||edr<0)throw RangeError("Invalid explicit AIR composite operands");
 let m=Array.from(shadow,(v,i)=>mix(v,face[i],coverage));
 if(holdingOpacity>0){const ramp=distance<holdingStart?1:distance<holdingEnd?1-(distance-holdingStart)/(holdingEnd-holdingStart):0;
  const alpha=clamp(m[3],0,1),den=Math.max(m[3],AIR_LPH_EPSILON);
  const candidate=[...m.slice(0,3).map(v=>holdingWhite*v*alpha/den),alpha];
  m=m.map((v,i)=>mix(v,candidate[i],ramp*holdingOpacity));
 }
 if(clampLimit>0){const alpha=m[3],rgb=m.slice(0,3).map(v=>v/Math.max(alpha,AIR_LPH_EPSILON));
  if(preserveHue){const peak=Math.max(...rgb);if(peak>clampLimit)for(let k=0;k<3;k++)rgb[k]*=clampLimit/peak;}
  else for(let k=0;k<3;k++)rgb[k]=clamp(rgb[k],-.75,clampLimit);
  m=[...rgb.map(v=>v*alpha),alpha];
 }
 const result=[...m.slice(0,3).map(v=>v*edr),m[3]];
 if(!result.every(Number.isFinite))throw RangeError("Nonfinite AIR composite");return result;
}
export function airLPHBackground(sample,rows){return airLPHComposite([0,0,0,0],airLPHFace(sample,rows),1,{clampLimit:1});}

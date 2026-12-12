// Native UIKit glass style, free-sliding path. Target geometry is admitted
// independently of C2 presentation animation, optical replay, and hit policy.
// Preserve the binary64 instruction order of the two native edge branches.
export const segmentLensV1Parameters=Object.freeze({
 edgeLimit:12,edgeCoefficient:.55,restInset:4,liftX:12,liftY:8,controlHeight:48,
 trackingResponse:.2,settlingResponse:.4,selectionDampingRatio:.85,
 liftResponse:.25,liftDampingRatio:1,hangTime:.22,
 backdropDisplacement:9,contentDisplacement:-17.5
});
export function segmentLensTargetV1({centers,widths,initial,target,offset,lifted}){
 if(!Array.isArray(centers)||!Array.isArray(widths)||centers.length<2||centers.length!==widths.length||
 !centers.every(Number.isFinite)||new Set(centers).size!==centers.length||!widths.every(x=>Number.isFinite(x)&&x>8)||
 !Number.isInteger(initial)||initial<0||initial>=centers.length||!Number.isInteger(target)||target<0||target>=centers.length||
 !Number.isFinite(offset)||typeof lifted!=="boolean")throw RangeError("Invalid UIKit segment lens target");
 const raw=centers[initial]+offset,c=centers[target];let x=c;
 if(lifted){
  if(c===Math.min(...centers)){const b=Math.max(raw,c);x=b-(1-1/(1+(raw-b)/12*(-.55)))*12;}
  else if(c===Math.max(...centers)){const b=Math.min(raw,c);x=b+(1-1/(1+(raw-b)/12*.55))*12;}
  else x=raw;
 }
 const width=widths[target]-8+(lifted?24:0),height=40+(lifted?16:0);
 if(![x,width,height].every(Number.isFinite))throw RangeError("Segment lens coordinate overflow");
 return Object.freeze({center:Object.freeze([x,24]),size:Object.freeze([width,height]),radius:height/2});
}

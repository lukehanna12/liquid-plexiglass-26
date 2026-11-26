// Direct finite public relations from DoFinances' sidebar-glass-oracle.js.
// The general final blur scale is open in the Oracle.
export function nativePublicBlurRadius(style,width,height){
 if(!["regular","clear"].includes(style)||![width,height].every(v=>Number.isFinite(v)&&v>=0))throw RangeError("Invalid public dimensions/material");
 const m=Math.min(width,height);
 return style==="regular"?Math.min(4,Math.max(2,2+((m-48)/112)*2)):Math.min(10,Math.max(5,5+((m-48)/72)*5));
}
export function observedBlurWord(radius,transformScale=1,surfaceScale=.25){
 if(![radius,transformScale,surfaceScale].every(v=>Number.isFinite(v)&&v>=0))throw RangeError("Invalid explicit blur inputs");
 const f=Math.fround;return f(f(radius)*f(f(transformScale*surfaceScale)*f(1.6)));
}
export function airTextureMipLOD(blurWord,distribution){
 if(![blurWord,distribution].every(v=>Number.isFinite(v)&&v>=0))throw RangeError("Invalid blur distribution");
 const f=Math.fround,t=f(f(blurWord)*f(distribution));return Math.max(0,Math.log2(t<2?f(f(.5*t)+1):t));
}

// Public CAFilter input layer scale and selected cached Surface scale are
// different quantities. The default below is the independently observed
// untransformed public offscreen branch, not a universal scale-selection law.
export function publicFilterScalars(style,width,height,{selectedSurfaceScale=.25,transformScale=1}={}){
 const radius=nativePublicBlurRadius(style,width,height),d=Math.min(width,height);
 if(!(d>0)||!Number.isFinite(selectedSurfaceScale)||selectedSurfaceScale<=0||!Number.isFinite(transformScale)||transformScale<=0)throw RangeError("Invalid filter geometry or selected scale");
 const regular=style==="regular";
 return Object.freeze({
  minDimension:d,innerAmount:Math.max(-60,regular?-.8*d:-d),innerHeight:Math.min(20,(regular?.25:.36)*d),
  outerAmount:0,outerHeight:0,bleedAmount:regular?.35*d:0,bleedHeight:regular?.35*d:0,
  shadowAmount:Math.min(75,.625*d),shadowHeight:.4*d,backdropScale:regular?.25:.5,
  radius,selectedSurfaceScale,transformScale,blurWord:observedBlurWord(radius,transformScale,selectedSurfaceScale),
  scope:"finite public SwiftUI CAFilter relations; selected Surface scale supplied or finite offscreen default; unresolved general producer"
 });
}

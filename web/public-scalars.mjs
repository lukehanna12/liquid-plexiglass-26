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

// Target helper body 1524c3ab...; 100 public cases, two independent runs.
// Inputs are the actual helper dimensions and two Float32 operands, not
// display pixel dimensions or zoom. The retained positive domain is finite.
export function nativeMipSelection(width,height,radiusOperand,otherOperand){
 if(![width,height].every(v=>Number.isInteger(v)&&v>0&&v<=4096)||![radiusOperand,otherOperand].every(v=>Number.isFinite(v)&&v>0&&v<10000))throw RangeError("Outside retained helper input domain");
 const f=Math.fround,p=f(f(otherOperand)*f(1.6)),q=f(f(radiusOperand)*f(1.6));
 if(!(p>0&&q>0&&Number.isFinite(p)&&Number.isFinite(q)))throw RangeError("Invalid f32 helper products");
 const available=Math.min(Math.floor(Math.log2(Math.max(width,height)))+1,Math.max(2,Math.max(0,Math.ceil(Math.log2(p)))+1));
 if(available>7)throw RangeError("Unqualified mip-count branch");
 const maximum=Math.max(0,available-1),level=Math.min(maximum,Math.max(0,Math.floor(Math.log2(q))));
 return Object.freeze({available,maximum,level,product:q,otherProduct:p,surfaceFlags:2+(level?128:0)});
}
// Explicit native caller ABI. Capture scale is a supplied renderer operand,
// not inferred from browser zoom. The observed mip flag-to-scale branch is finite.
export function nativeBlurCaller({helperWidth,helperHeight,radius,otherRadius,captureScale,transformScale}){
 if(![radius,otherRadius,captureScale,transformScale].every(v=>Number.isFinite(v)&&v>0)||captureScale>1)throw RangeError("Invalid native caller operands");
 const f=Math.fround,factor=f(transformScale*captureScale),radiusOperand=f(f(radius)*factor),otherOperand=f(f(otherRadius)*factor);
 const mip=nativeMipSelection(helperWidth,helperHeight,radiusOperand,otherOperand);
 const selectedSurfaceScale=captureScale*(mip.level?.5:1);
 return Object.freeze({...mip,factor,radiusOperand,otherOperand,captureScale,selectedSurfaceScale,transformScale,blurWord:observedBlurWord(radius,transformScale,selectedSurfaceScale)});
}
export function nativeBlurContext(style,width,height,{helperWidth,helperHeight,otherRadius,transformScale=1}){
 const radius=nativePublicBlurRadius(style,width,height),captureScale=style==="regular"?.25:.5;
 return nativeBlurCaller({helperWidth,helperHeight,radius,otherRadius,captureScale,transformScale});
}
// Exact CPU packing relation, separate from the continuous shader algebra.
export function nativeBlurAlpha([a0,a1,a2,a3]){
 const f=Math.fround;return [f(a0),f(f(a0)-f(a1)),f(f(a1)-f(a2)),f(f(a2)-f(a3))];
}
export function nativeComplexRefraction(inner,outer,[a0,a1,a2,a3]){
 const f=Math.fround;return Number(f(inner)!==0||f(outer)!==0||f(a0)!==f(a1)||f(a1)!==f(a2)||f(a2)!==f(a3));
}

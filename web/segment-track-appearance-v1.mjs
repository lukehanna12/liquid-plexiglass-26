// UIKit track callback/descriptor boundary, qualified 25F80. Do not
// substitute the SwiftUI observer's 1/32 lattice for UIKit's 32 levels.
import {nativeWindowFaceClamp} from "./window-appearance.mjs";
import {segmentTrackBindingV1} from "./segment-track-v1.mjs";
const f=Math.fround,clip=(x,a,b)=>Math.max(f(a),Math.min(f(b),x));
export function segmentTrackLumaTargetV1(notification){
 if(!Number.isFinite(notification)||notification<0||notification>1||!Number.isInteger(notification*64))throw RangeError("Expected native UIKit 1/64 luma notification");
 return f(Math.min(31,Math.floor(notification*32))/31);
}
export function segmentTrackAppearanceV1({notification,branch,active}){
 if(!["dark","light"].includes(branch)||typeof active!=="boolean")throw RangeError("Explicit native UIKit material branch and activation required");
 const q=segmentTrackLumaTargetV1(notification),light=branch==="light";
 // The currently qualified inactive descriptor witnesses are only at the
 // endpoint for each branch; do not generalize their arithmetic silently.
 if(!active&&(light?q!==1:q!==0))throw RangeError("Intermediate subdued UIKit appearance not qualified");
 const white=active?clip(f(q+.45),.45,light?1.03:.9):f(light?.97:.5);
 const black=active?clip(f(q-f(.15)),.1,.85):f(light?.8:.1);
 const alpha=light?clip(f(.25+f(f(1-f(q-.3)/.7)*(f(.6)-.25))),.25,.6):clip(f(.25+f(q*f(5/14))),.25,.5);
 const rawShadowAlpha=light?(q>f(.95)?f(.05):clip(f(f(.18)+f((1-f(q-f(.4))/f(f(.95)-f(.4)))*(f(.3)-f(.18)))),.18,.3)):0;
 const sdrShadowOpacity=active?f(.08):0,shadowOpacity=active?f(light?.5:.4):0;
 const matrix=(white,black,saturation,a=0,whiteFill=false)=>Object.freeze({white:f(white),black:f(black),saturation:f(saturation),premultipliedFill:Object.freeze([whiteFill?a:0,whiteFill?a:0,whiteFill?a:0,a].map(f))});
 return Object.freeze({notification,target:q,active,branch,face:matrix(white,black,1,alpha,light),shadow:matrix(light?1:.5,0,light?1.8:1,f(rawShadowAlpha+sdrShadowOpacity)),bleed:matrix(light?1:.5,light?.9:0,light?1.2:1),rawShadowAlpha,sdrShadowOpacity,shadowOpacity,bleedDarken:light,clamp:nativeWindowFaceClamp(white)});
}
export function segmentTrackResolvedBindingV1({width,sourceSize,part=0,notification,branch,active}){
 const appearance=segmentTrackAppearanceV1({notification,branch,active});
 return Object.freeze({...segmentTrackBindingV1({width,sourceSize,part,active,appearance,shadowOpacity:appearance.shadowOpacity}),appearance});
}

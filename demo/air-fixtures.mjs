// Authored analytic controls for testing independent implementations, not native witnesses.
import {AirMipSource} from "../web/air-mip-source.mjs";
export function makeSource(){
 return new AirMipSource([[8,6],[4,3],[2,1],[1,1]].map(([width,height],l)=>({width,height,values:Array.from({length:width*height},(_,i)=>{
  const a=((i*13+l*7)%19+1)/20;
  return [a*((i*29+l*11)%97)/96,a*((i*31+l*13)%89)/88,a*((i*37+l*17)%83)/82,a];
 }).flat()})));
}
export function controls(){
 const base={displacementMatrix:[.014,.002,-.003,.009],faceRows:[.8,-.1,.05,.1,.03,.9,-.03,.05,-.01,.12,.75,.08],shadowRows:[.1,.2,.05,.025,.03,.15,.05,.01,.1,.05,.2,.015],
 blurWeights:[1,.12,.1,.2],blurDistances:[-15,-8,-2,3],innerAmount:-12,innerHeight:8,outerAmount:3,outerHeight:5,blurWord:3.25,shadowAmount:4,shadowHeight:6,shadowDistanceOffset:-1,shadowCoverageScale:.4,shadowBlurWord:1.75,
 faceOpacity:.8,shadowOpacity:.7,shadowFaceOpacity:.65,shadowBaseAlpha:.3,outerOpacity:.45,outerStart:-4,outerEnd:1,complex:true,holdingOpacity:.55,holdingStart:-5,holdingEnd:4,holdingWhite:.9,clampLimit:1,preserveHue:false,edr:1.2};
 const uniforms=[base,{...base,complex:false},{...base,outerOpacity:0,shadowFaceOpacity:0},{...base,shadowOpacity:0,outerOpacity:0,faceOpacity:0},{...base,blurWeights:[1,0,0,0],blurDistances:[0,0,0,0],holdingOpacity:0,preserveHue:true,edr:2},{...base,outerStart:1,outerEnd:-4,clampLimit:0,edr:.5}];
 const points=[];
 for(const d of [-16,-7,-2,-.2,.2,2,8])for(const coverage of [0,.25,.75,1]){
  points.push({uv:[.4+d*.023,.55+coverage*.15],normal:[.6,.8],distance:d,shadowDistance:d-1.2,coverage,shadowShapeOpacity:.85});
 }
 return {uniforms,points};
}

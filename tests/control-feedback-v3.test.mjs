import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {nativeControlOptics,nativeControlLayout,nativeControlState,renderNativeControlFrame,AirMipSource} from "../web/index.mjs";
import {cases,feedback,binding,chosen,view,source,layout,sourceRect,sourceDimensions} from "../native/control-feedback-v3/fixtures.mjs";
function fields(a){
 const m=a.scalars,p=m.filter;
 const out={inputBlurRadius:p.blurRadius,inputInnerRefractionAmount:p.innerAmount,inputInnerRefractionHeight:p.innerHeight,inputOuterRefractionAmount:p.outerAmount,inputOuterRefractionHeight:p.outerHeight,inputBleedAmount:p.bleedAmount,inputBleedHeight:p.bleedHeight,inputBleedBlurRadius:p.bleedBlurRadius,inputBleedOpacity:p.bleedOpacity,inputShadowAmount:p.shadowAmount,inputShadowHeight:p.shadowHeight,inputShadowRadius:p.shadowRadius,inputShadowBlurRadius:p.shadowBlurRadius,inputShadowOpacity:p.shadowOpacity,inputShadowVibrancyContribution:p.shadowVibrancyContribution,inputSDRShadowOpacity:p.sdrShadowOpacity,inputRefractionDistance0:m.refractionDistance0,inputRefractionDistance1:m.refractionDistance1,inputRefractionOpacity:m.refractionOpacity,inputSDRGradientDistance0:m.sdrGradientDistances[0],inputSDRGradientDistance1:m.sdrGradientDistances[1],inputSDRHoldingToneEnabled:+m.sdrHoldingToneEnabled,inputSDRHoldingToneWhite:m.sdrHoldingToneWhite,inputShadowDistanceOffset:m.shadowDistanceOffset,inputFaceOpacity:m.faceOpacity,inputBleedDistance0:m.bleedDistances[0],inputBleedDistance1:m.bleedDistances[1],inputClampPreserveHue:+m.clampPreserveHue,inputMaxHeadroom:m.maxHeadroom,inputClamp:a.clamp};
 m.blurDistances.forEach((v,i)=>out["inputBlurDistance"+i]=v);m.blurOpacities.forEach((v,i)=>out["inputBlurOpacity"+i]=v);out.inputBleedDarkenBlend=+(a.branch==="light");
 for(const [k,m] of [["Face",a.face],["Shadow",a.shadow],["Bleed",a.bleed]])for(const [n,v] of [["White",m.white],["Black",m.black],["Saturation",m.saturation]])out["input"+k+"ColorMatrix"+n]=v;
 return out;
}
test("settled wrapper observer input reproduces all native scalar and fill words",()=>{
 let n=0;
 for(const r of cases){
  const b=binding(r),a=b.resolvedWrapper;
  const id=r.run+"/"+r.stage;
  assert.equal(a.notification,r.notification,id);assert.equal(a.target,r.target,id);assert.equal(a.active,!!r.active,id);
  assert.equal(a.branch,r.lightBranch?"light":"dark",id);
  assert.deepEqual(a.face.premultipliedFill,[r.lightBranch?r.faceAlpha:0,r.lightBranch?r.faceAlpha:0,r.lightBranch?r.faceAlpha:0,r.faceAlpha],id);
  assert.equal(a.rawShadowAlpha,r.rawShadowAlpha,id);
  assert.deepEqual(a.shadow.premultipliedFill,[0,0,0,Math.fround(r.rawShadowAlpha+r.inputSDRShadowOpacity)],id);
  const f=fields(a);assert.equal(Object.keys(f).length,50);
  for(const [k,v] of Object.entries(f)){assert.equal(v,r[k],id+" "+k);n++;}
  assert.equal(b.captured,false);
  assert.deepEqual(b.uniforms.displacementMatrix,[1/sourceRect[2],0,0,-1/sourceRect[3]]);
  assert.equal(b.uniforms.holdingOpacity,r.active);
  assert.equal(b.bleed.opacity,0);
  assert.equal(b.uniforms.outerOpacity,r.active?0.300048828125:0);
 }
 assert.equal(cases.length,104);assert.equal(n,5200);
});
test("ordinary renderer consumes settled wrapper feedback without an explicit custom binding",async()=>{
 assert.equal(chosen.length,24);let different=0;
 for(const r of chosen){
  const l=layout(r),base=layout(r,false),explicit=binding(r);
  const actual=await renderNativeControlFrame(l,null,view,{backend:"cpu",source});
  const expected=await renderNativeControlFrame(base,null,view,{backend:"cpu",source,bindings:{[base.backdrop.id]:explicit}});
  assert.deepEqual(actual,expected,r.run+"/"+r.stage);
  assert.ok(actual.every(Number.isFinite));
  const legacy=await renderNativeControlFrame(base,null,view,{backend:"cpu",source});
  if(actual.some((x,i)=>x!==legacy[i]))different++;
  // A caller-supplied binding remains authoritative even if feedback exists.
  const override=nativeControlOptics("control-wrapper",base.scheme,{sourceRect,size:[r.width,r.height]});
  assert.deepEqual(await renderNativeControlFrame(l,null,view,{backend:"cpu",source,bindings:{[base.backdrop.id]:override}}),await renderNativeControlFrame(base,null,view,{backend:"cpu",source,bindings:{[base.backdrop.id]:override}}));
 }
 assert.ok(different>0);
});
test("wrapper feedback rejects unqualified context, timing, geometry and mixed routes",()=>{
 const base={sourceRect,sourceDimensions,size:[54,24],wrapperFeedback:feedback(.5)};
 const f=(opts={},profile="control-wrapper")=>nativeControlOptics(profile,"light",{...base,...opts});
 for(const opts of [{sourceDimensions:undefined},{size:[54,30]},{size:[201,24]},{size:[10,24]},{wrapperFeedback:{...feedback(.5),freshMount:false}},{wrapperFeedback:{...feedback(.5),settled:false}},{wrapperFeedback:feedback(.1)},{wrapperFeedback:{...feedback(.5),contextGamma:"2.4"}},{wrapperFeedback:{...feedback(.5),contextGamma:0}},{face:{white:1,black:.1,saturation:1,fill:[0,0,0,0]}},{windowActive:1}])assert.throws(()=>f(opts));
 assert.throws(()=>f({},"toolbar-wrapper"));
 assert.throws(()=>nativeControlLayout(nativeControlState("toggle"),{rect:[0,0,54,24],wrapperFeedback:feedback(.5)}));
});

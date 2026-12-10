import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {cases,binding,chosen,layout,source,view} from "./fixtures.mjs";
import {renderNativeControlFrame} from "../../web/index.mjs";
const out=execFileSync("cargo",["test","--quiet","--test","control_feedback_v3","native_graph_and_portable_binding","--","--nocapture"],{encoding:"utf8",maxBuffer:4*1024*1024});
const words=new Map(),frames=new Map();
for(const line of out.split("\n")){
 const a=line.split(" ");if(a[0]==="WRAPPER_WORDS")words.set(Number(a[1]),a.slice(2));else if(a[0]==="WRAPPER_FRAME")frames.set(Number(a[1]),a.slice(2).map(Number));
}
const d=new DataView(new ArrayBuffer(4)),word=x=>{d.setFloat32(0,x,true);return d.getUint32(0,true).toString(16).padStart(8,"0");};
let n=0,channels=0,max=0;
assert.equal(words.size,104);assert.equal(frames.size,24);
for(const [i,r] of cases.entries()){
 const b=binding(r),u=b.uniforms,bl=b.bleed;
 const v=[...u.displacementMatrix,...u.faceRows,...u.shadowRows,...u.blurWeights,...u.blurDistances,
 u.innerAmount,u.innerHeight,u.outerAmount,u.outerHeight,u.blurWord,u.shadowAmount,u.shadowHeight,u.shadowDistanceOffset,u.shadowCoverageScale,u.shadowBlurWord,
 u.faceOpacity,u.shadowOpacity,u.shadowFaceOpacity,u.shadowBaseAlpha,u.outerOpacity,u.outerStart,u.outerEnd,+u.complex,u.holdingOpacity,u.holdingStart,u.holdingEnd,u.holdingWhite,u.clampLimit,+u.preserveHue,u.edr,
 ...u.shadowOffset,...bl.rows,...bl.darken,bl.amount,bl.height,bl.blurWord,bl.start,bl.end,bl.opacity].map(word);
 assert.deepEqual(v,words.get(i),r.run+"/"+r.stage);n+=v.length;
 if(frames.has(i)){
  assert.ok(chosen.includes(r));
  const a=await renderNativeControlFrame(layout(r),null,view,{backend:"cpu",source}),expected=frames.get(i);
  assert.equal(a.length,expected.length);
  for(let k=0;k<a.length;k++){const e=Math.abs(a[k]-expected[k]);assert.ok(e<=2e-6,r.run+"/"+r.stage+" channel "+k+" "+e);max=Math.max(max,e);channels++;}
 }
}
console.log(JSON.stringify({bindings:words.size,exactFloat32BindingWords:n,frames:frames.size,channels,maxAbsoluteError:max,scope:"Independent Rust/JS resolved wrapper projection, not native framebuffer equality"}));

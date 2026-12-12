import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {sliderThumbOptics,nativeControlOptics} from "../web/native-controls.mjs";
import {decodeBinary16} from "../web/binary16.mjs";
import {evaluateAirNoBleed,validateAirUniforms} from "../web/air-optics.mjs";
import {packAirQuery} from "../web/air-optics-gpu.mjs";
const evidence=JSON.parse(readFileSync(new URL("../evidence/qualification/control-lift-portal-v1/bindings.json",import.meta.url)));
const point={uv:[.5,.5],normal:[.6,.8],distance:-1,shadowDistance:0,coverage:.5,shadowShapeOpacity:1};
test("native LiftPortal thumb background words are selected by the ordinary optics route",()=>{
 let count=0;
 for(const c of evidence.cases)for(const e of c.bindings){
  const b=Buffer.from(e.base64,"base64");
  assert.equal(b.length,264);
  const f=i=>b.readFloatLE(48+i),h=i=>decodeBinary16(b.readUInt16LE(48+i));
  const hv=(i,n)=>Array.from({length:n},(_,j)=>h(i+2*j));
  const d=-2*f(16),scheme=c.case.includes("dark")||c.case.includes("off")?"dark":"light";
  const size=[d*1.6,d],sourceRect=[0,0,64,64];
  const u=nativeControlOptics("slider-thumb",scheme,{size,sourceRect}).uniforms;
  assert.equal(u.blurWord,f(40));
  assert.equal(u.innerAmount,f(16));
  assert.ok(Math.abs(1/u.innerHeight-f(20))<3e-8);
  assert.equal(u.shadowAmount,f(56));
  assert.equal(u.shadowCoverageScale,f(76));
  assert.equal(u.shadowBaseAlpha,f(156));
  assert.equal(u.shadowFaceOpacity,f(152));
  assert.deepEqual(u.faceRows,hv(80,12));
  assert.deepEqual(u.shadowRows,hv(128,12));
  assert.deepEqual(u.blurWeights,hv(160,4));
  assert.deepEqual(u.blurDistances,hv(168,4));
  assert.equal(u.shadowOpacity,h(190));
  assert.equal(f(60),Infinity);
  assert.equal(h(180),0);
  assert.equal(u.holdingWhite,h(204));
  assert.ok(evaluateAirNoBleed(point,u,()=>[.2,.3,.4,1]).rgba.every(Number.isFinite));
  assert.ok(packAirQuery(point,u).every(Number.isFinite));
  count++;
 }
 assert.equal(count,42);
});
test("observed degenerate lift intervals do not admit nearby unsupported tuples",()=>{
 const u=sliderThumbOptics("light",[25,20],[0,0,64,64]).uniforms;
 assert.throws(()=>validateAirUniforms({...u,blurWeights:[0,-.25,-.35,-.2]}));
 assert.throws(()=>validateAirUniforms({...u,shadowBaseAlpha:1.09}));
 assert.throws(()=>validateAirUniforms({...u,shadowFaceOpacity:.01}));
 assert.throws(()=>packAirQuery(point,{...u,blurDistances:[-10,0,0,1e-50]}));
});

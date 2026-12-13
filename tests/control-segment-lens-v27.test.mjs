import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {segmentTrackAppearanceV1,segmentTrackResolvedBindingV1,segmentTrackLumaTargetV1} from "../web/segment-track-appearance-v1.mjs";
const load=(n,f)=>JSON.parse(fs.readFileSync(new URL("../evidence/qualification/control-segment-lens-v"+n+"/"+f,import.meta.url)));
test("UIKit callback-to-track descriptor on naturally delivered and controlled notifications",()=>{
 const rows=load(27,"appearance.json");assert.equal(rows.length,15);
 for(const r of rows){
  const a=segmentTrackAppearanceV1(r),q=r.graph;
  for(const role of ["Face","Shadow","Bleed"])for(const k of ["White","Black","Saturation"])assert.equal(a[role.toLowerCase()][k.toLowerCase()],q["input"+role+"ColorMatrix"+k],r.case+" "+role+k);
  assert.equal(a.face.premultipliedFill[3],q.inputFaceColorMatrixFillColor.components[3]);
  assert.equal(a.rawShadowAlpha,q.inputShadowColorMatrixFillColor?.components[3]??0);
  assert.equal(a.shadowOpacity,q.inputShadowOpacity);assert.equal(a.sdrShadowOpacity,q.inputSDRShadowOpacity);assert.equal(a.clamp,q.inputClamp);
  assert.equal(a.bleedDarken,!!q.inputBleedDarkenBlend);
 }
 assert.throws(()=>segmentTrackLumaTargetV1(.33));assert.throws(()=>segmentTrackAppearanceV1({notification:.5,branch:"light",active:false}));
});
test("UIKit resolved appearance generates all 15 independently captured track blocks",()=>{
 const map={"render-dark-trace":0,"render-light-trace":1,"render-red-dark-trace":19/64,"render-subdued-dark-trace":0,"render-subdued-light-trace":1};
 const rows=load(19,"track-bindings.json");assert.equal(rows.length,15);
 for(const c of rows){const a=segmentTrackResolvedBindingV1({...c,notification:map[c.case],branch:c.appearance.bleedDarken?"light":"dark"});assert.equal(Buffer.from(a.bytes).toString("hex"),c.expected,c.case+" "+c.part);}
});

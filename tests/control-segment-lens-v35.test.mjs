import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {segmentTrackAppearanceV1} from "../web/segment-track-appearance-v1.mjs";
const rows=JSON.parse(fs.readFileSync(new URL("../evidence/qualification/control-segment-lens-v35/subdued-sweep.json",import.meta.url)));
test("Subdued dark UIKit notification sweep reproduces graph descriptors",()=>{
 assert.equal(rows.length,10);
 for(const r of rows){
  const a=segmentTrackAppearanceV1(r),g=r.graph;
  for(const role of ["Face","Shadow","Bleed"])for(const key of ["White","Black","Saturation"])assert.equal(a[role.toLowerCase()][key.toLowerCase()],g["input"+role+"ColorMatrix"+key]);
  assert.equal(a.face.premultipliedFill[3],g.inputFaceColorMatrixFillColor.components[3]);assert.equal(a.shadowOpacity,g.inputShadowOpacity);assert.equal(a.sdrShadowOpacity,g.inputSDRShadowOpacity);
 }
});

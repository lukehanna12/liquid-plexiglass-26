import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {conditionalFace,faceErrors,latticePolarity} from "../benchmarks/adaptive-face.mjs";
const root=new URL("../evidence/qualification/adaptive-face/",import.meta.url);
const receipt=JSON.parse(readFileSync(new URL("observations.json",root)));
test("adaptive face probe provenance and finite observation counts",()=>{
 const expected={series:40,heldout:48,grid:42,colors:18,boundaries:24};
 for(const [name,s] of Object.entries(receipt.series)){
  assert.equal(s.observations.length,expected[name]);
  assert.equal(createHash("sha256").update(readFileSync(new URL(s.probe,root))).digest("hex"),s.probeSHA256);
  assert.ok(s.observations.every(r=>r.filters.length===1));
 }
});
test("conditional face arithmetic predicts independent native grid controls within two f32 ULP",()=>{
 const rows=receipt.series.grid.observations.filter(r=>r.frame===7);
 assert.equal(rows.length,14);
 for(const r of rows){
  assert.equal(r.gray,r.green);assert.equal(r.gray,r.blue);assert.equal(r.dimension,64);
  const p=conditionalFace(r.gray,latticePolarity(r.gray,r.scheme));
  const e=faceErrors(p,r.filters[0]);
  assert.ok(Math.max(...e.float32ULP)<=2,JSON.stringify({r,p,e}));
  assert.deepEqual(p.fillRGBA.slice(0,3),r.filters[0].fillRGBA.slice(0,3));
 }
});
test("finite geometry controls distinguish adaptive small and static large Regular faces",()=>{
 const rows=receipt.series.boundaries.observations.filter(r=>r.frame===7&&[60,65].includes(r.dimension));
 assert.equal(rows.length,4);
 for(const r of rows){
  const f=r.filters[0];
  if(r.dimension===60)assert.ok(Math.max(...faceErrors(conditionalFace(r.gray,latticePolarity(r.gray,r.scheme)),f).float32ULP)<=2);
  else{
   assert.equal(f.inputFaceColorMatrixBlack,Math.fround(r.scheme==="light"?.5:.2));
   assert.equal(f.inputFaceColorMatrixWhite,Math.fround(r.scheme==="light"?.95:.6));
   assert.equal(f.fillRGBA[3],Math.fround(.35));
  }
 }
 assert.throws(()=>conditionalFace(NaN,"white"));
 assert.throws(()=>conditionalFace(.5,"unknown"));
 assert.throws(()=>latticePolarity(.31,"light"));
});

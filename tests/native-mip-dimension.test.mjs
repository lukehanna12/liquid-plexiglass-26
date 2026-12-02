import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {nativeMipCaptureBounds} from "../web/index.mjs";
import {bits,value,blurHelperDimensionFrontier} from "../scripts/blur-helper-cases.mjs";
const witness=JSON.parse(readFileSync(new URL("../evidence/qualification/native-mip-dimension/witness.json",import.meta.url)));
test("native uint32 dimension converts to Float32 before log2f",()=>{
 assert.equal(witness.target.build,"25F80");
 assert.equal(witness.helper.sha256,"1524c3ababb78bb6ab618c8ce9cf3479655f8b9e644f063cad2c57dfed3d66b7");
 assert.ok(witness.helper.dimensionInstructions.hex.includes("0001231e"));
 assert.equal(witness.cases,94126);
 assert.equal(witness.replicates,2);
 assert.equal(witness.mismatches,0);
 assert.equal(witness.discriminating.length,10);
 for(const {inputs,native,oldAvailable} of witness.discriminating){
  const [w,h,r,o,...bounds]=inputs,m=nativeMipCaptureBounds(w,h,value(r),value(o),bounds);
  assert.deepEqual([bits(m.product),bits(m.otherProduct),m.level,m.available,m.alignment,...m.paddedBounds,...m.paddedBounds],native);
  assert.notEqual(oldAvailable,m.available);
  assert.equal(Math.floor(Math.fround(Math.log2(Math.max(w,h))))+1,oldAvailable);
 }
 assert.equal(blurHelperDimensionFrontier().length,witness.cases);
});

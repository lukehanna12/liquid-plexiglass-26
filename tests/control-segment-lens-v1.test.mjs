import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {segmentLensTargetV1,segmentLensV1Parameters} from "../web/segment-lens-v1.mjs";
const rows=JSON.parse(await readFile(new URL("../evidence/qualification/control-segment-lens-v1/drag.json",import.meta.url)));
test("UIKit free-sliding model target is binary64 exact on equal, unequal and RTL witnesses",()=>{
 assert.equal(rows.length,66);
 for(const r of rows){
  const result=segmentLensTargetV1({...r,lifted:true});
  assert.equal(result.center[0],r.position,r.case+" "+r.offset);
  assert.deepEqual(result.size,[r.width,r.height]);
  assert.equal(result.radius,28);
 }
});
test("UIKit resting target, native parameters and fail-closed operands",()=>{
 assert.deepEqual(segmentLensTargetV1({centers:[38,142,254],widths:[76,132,92],initial:0,target:1,offset:99,lifted:false}),{center:[142,24],size:[124,40],radius:20});
 assert.equal(segmentLensV1Parameters.hangTime,.22);
 assert.throws(()=>segmentLensTargetV1({centers:[0,0],widths:[20,20],initial:0,target:1,offset:0,lifted:true}),RangeError);
});

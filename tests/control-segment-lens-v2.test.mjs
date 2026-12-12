import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {segmentLensSpringV1} from "../web/segment-lens-v1.mjs";
const receipt=JSON.parse(await readFile(new URL("../evidence/qualification/control-segment-lens-v2/spring.json",import.meta.url)));
test("native coherent scalar phases and exact velocity carry across four retargets",()=>{
 assert.ok(receipt.rows.length>60);
 for(const r of receipt.rows){
  const v=segmentLensSpringV1(r);
  assert.ok(Math.abs(v.position-r.expectedPosition)<1e-9);
  assert.ok(Math.abs(v.velocity-r.expectedVelocity)<1e-8);
 }
 for(const {before,after} of receipt.retargets){
  assert.equal(before.position,after.position);assert.equal(before.velocity,after.velocity);
 }
 assert.equal(receipt.rejected.length,1);
 assert.equal(receipt.rejected[0].sample.position,receipt.rejected[0].previous.position);
 assert.equal(receipt.rejected[0].sample.velocity,receipt.rejected[0].following.velocity);
});
test("spring flow composes elapsed intervals and preserves interrupted state",()=>{
 const a={position:42,velocity:-15,target:80,elapsed:.03,response:.2,dampingRatio:.85};
 const b=segmentLensSpringV1(a),c=segmentLensSpringV1({...a,...b,elapsed:.04}),d=segmentLensSpringV1({...a,elapsed:.07});
 assert.ok(Math.abs(c.position-d.position)<1e-12);assert.ok(Math.abs(c.velocity-d.velocity)<1e-12);
 assert.deepEqual(segmentLensSpringV1({...a,...b,target:22,elapsed:0}),b);
 assert.throws(()=>segmentLensSpringV1({...a,response:.33}),RangeError);
});

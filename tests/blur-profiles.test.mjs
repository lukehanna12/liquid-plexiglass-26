import test from "node:test";
import assert from "node:assert/strict";
import {measureBlur} from "../benchmarks/blur-profiles.mjs";
test("isolated blur operators use matched support and finite normalized impulse metrics",()=>{
 for(const name of ["separable-integer-gaussian","separable-fractional-gaussian"]){
  const m=measureBlur(name);
  assert.equal(m.metrics.length,3);
  for(const row of m.metrics){
   assert.ok(Math.abs(row.peerMass-1)<1e-12);
   assert.ok(Math.abs(row.nativeMass-1)<.002);
   assert.ok(row.l1>0&&row.l1<=2&&row.max>=row.rmse&&row.rmse>0);
  }
 }
 assert.throws(()=>measureBlur("unknown"),/Unknown/);
});

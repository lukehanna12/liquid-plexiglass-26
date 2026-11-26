import test from "node:test";
import assert from "node:assert/strict";
import {cases,circularDistance,measure} from "../scripts/operator-bench.mjs";
test("matched source-expression benchmark uses logical coordinates and finite radius-normalized errors",()=>{
 assert.equal(cases().length,1156);
 assert.equal(circularDistance(60,0,120,60,12),0);
 const m=measure(circularDistance);
 assert.ok(m.normalizedRmse>0&&m.normalizedMaxError>=m.normalizedRmse);
 assert.ok(Number.isInteger(m.signMismatch)&&m.signMismatch>=0&&m.signMismatch<=m.points);
 assert.ok(measure(()=>1).signMismatch>0);
});
test("nonfinite operator measurements cannot be silently ranked",()=>{
 assert.throws(()=>measure(()=>NaN),/Nonfinite/);
});

test("stronger competing analytic models retain distinct operator arithmetic",async()=>{
 const {OPERATORS}=await import("../benchmarks/operators.mjs");const {measureNormal}=await import("../scripts/operator-bench.mjs");
 const reports=Object.values(OPERATORS).map(op=>measure((...a)=>op(...a).distance));
 assert.equal(reports.length,4);assert.ok(new Set(reports.map(r=>r.normalizedRmse)).size===4);
 const robin=reports[2];assert.ok(robin.normalizedRmse<reports[0].normalizedRmse);
 assert.ok(measureNormal(OPERATORS["air-mode4-half-normalized"]).rmsRadians<1e-12);
});

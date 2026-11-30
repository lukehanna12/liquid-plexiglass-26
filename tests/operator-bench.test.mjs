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
 assert.equal(reports.length,6);assert.ok(new Set(reports.map(r=>r.normalizedRmse)).size===6);
 const robin=reports[2];assert.ok(robin.normalizedRmse<reports[0].normalizedRmse);
 assert.ok(measureNormal(OPERATORS["air-mode4-half-normalized"]).rmsRadians<1e-12);
});

test("additional pinned refraction stages retain their documented scalar formulas",async()=>{
 const {profile,measureRefraction}=await import("../benchmarks/refraction-profiles.mjs");
 const q=profile("smoothstep-edge-intensity",20,8),p=profile("shallow-refraction-power",20,8);
 assert.equal(q(0),1);assert.equal(q(.5),.5);assert.equal(q(1),0);
 assert.equal(p(0),1);assert.equal(p(.5),.5**2.2);assert.equal(p(1),0);
 const a=profile("squircle-snell-table-256",20,8,1.5);
 const q0=1-.002,b=1-q0**4,theta=Math.atan(q0**3/Math.max(1e-4,b**.75));
 const expected=Math.fround(Math.tan(theta-Math.asin(Math.sin(theta)/1.5))*8*(.35+.65*b**.25));
 assert.equal(a(0),expected);assert.equal(a(1),0);
 for(const name of ["smoothstep-edge-intensity","shallow-refraction-power","squircle-snell-table-256"]){
  const result=measureRefraction(name);assert.equal(result.points,384);
  assert.ok(result.metrics.every(m=>Number.isFinite(m.normalizedRms)&&m.normalizedMax>=m.normalizedRms));
 }
});

test("expanded pinned displacement components retain their explicit branch arithmetic",async()=>{
 const {profile,measureRefraction}=await import("../benchmarks/refraction-profiles.mjs");
 const e=profile("elliptical-ray-v2",20,8);assert.ok(e(0)<0);assert.equal(e(1),-0);
 const r=profile("rim-nearest-table",20,8);assert.equal(r(0),Math.fround((1-1/1024)**2));assert.equal(r(1),0);
 const c=profile("center-coordinate-contraction",20,8);assert.equal(c(0),1);assert.equal(c(1),1-Math.sin(1.57));
 const b=profile("smoothstep-edge-bevel-component",20,8);assert.equal(b(0),2);assert.equal(b(.5),.5+.5**10);assert.equal(b(1),0);
 for(const name of ["hyalite-squircle-raw","elliptical-ray-v2","superellipse-snell-component","rim-nearest-table","center-coordinate-contraction","smoothstep-edge-bevel-component"]){
  const q=measureRefraction(name);assert.equal(q.points,384);assert.ok(q.metrics.every(m=>Number.isFinite(m.normalizedRms)&&m.normalizedMax>=m.normalizedRms));
 }
});

test("all reviewed scale and optical component functions evaluate finite controls",async()=>{
 const {measureScaleCovariance}=await import("../scripts/operator-bench.mjs");
 const {OPERATORS}=await import("../benchmarks/operators.mjs");
 const {mode4Field}=await import("../web/native-field.mjs");
 const {measureRefraction}=await import("../benchmarks/refraction-profiles.mjs");
 const m=measureScaleCovariance((...a)=>mode4Field(...a).distance);
 assert.equal(m.length,6);assert.ok(m.every(x=>x.points===1156&&x.normalizedMax<3e-15));
 for(const op of Object.values(OPERATORS))assert.ok(measureScaleCovariance((...a)=>op(...a).distance).every(x=>Number.isFinite(x.normalizedRms)));
 for(const p of ["squircle-forward-snell-tangent-difference","rounded-edge-power-mask","biconvex-straight-edge-component"])assert.equal(measureRefraction(p).points,384);
});

test("native public path diagnostic has an independent geometric reference",async()=>{
 const {pathDistance,measurePublicPath}=await import("../benchmarks/native-public-path.mjs");
 const {readFile}=await import("node:fs/promises");
 const {rows}=JSON.parse(await readFile(new URL("../benchmarks/native-public-paths.json",import.meta.url),"utf8"));
 for(const r of rows){assert.ok(Math.abs(pathDistance(r,r.width/2,0))<1e-10);assert.ok(Math.abs(pathDistance(r,0,r.height/2))<1e-10);assert.ok(pathDistance(r,0,0)<0);assert.ok(pathDistance(r,r.width,r.height)>0);}
 assert.equal(measurePublicPath(circularDistance,cases(),rows).points,1156);
 const {mode4Field}=await import("../web/native-field.mjs");const m=measurePublicPath((...a)=>mode4Field(...a).distance,cases(),rows);assert.ok(m.normalizedRmse>0&&Number.isFinite(m.normalizedRmse));
});

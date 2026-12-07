import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import test from "node:test";
import assert from "node:assert/strict";
import {fixtures} from "../scripts/appearance-finite-v1-fixtures.mjs";
import {vibrantColorMatrix,keyFillHighlight} from "../web/index.mjs";
import {binary16Bits} from "../web/binary16.mjs";
test("direct target finite appearance independent CPU replay",()=>{
 const rows=fixtures();assert.equal(rows.length,50176);
 for(const r of rows){
  const got=r.q.kind==="highlight"?keyFillHighlight(r.q):{rgba:vibrantColorMatrix(r.q),discarded:false};
  assert.equal(got.discarded,r.discarded,r.name+" "+r.index);
  assert.deepEqual(got.rgba.map(binary16Bits),r.want,r.name+" "+r.index);
 }
 const h=rows.find(r=>r.q.kind==="highlight").q,v=rows.find(r=>r.q.kind==="vibrant").q;
 assert.throws(()=>keyFillHighlight({...h,quadNormalConstant:false}));
 assert.throws(()=>vibrantColorMatrix({...v,sourceAlpha:.1234567}));
});

test("appearance physical receipt, signed-zero counterexample and unresolved curved quad frontier",()=>{
 const read=p=>readFileSync(new URL("../"+p,import.meta.url)),dir="evidence/qualification/native-appearance-finite-v1/";
 const e=JSON.parse(read(dir+"runtime-receipt.json")),r=JSON.parse(read(dir+"webgpu-apple.json")),z=JSON.parse(read(dir+"portable-zero-counterexample.json"));
 assert.equal(e.fixtureSHA256,createHash("sha256").update(read(dir+"runtime.tsv")).digest("hex"));
 assert.equal(e.residuals.reduce((n,x)=>n+x[2].filter((w,i)=>w!==x[3][i]).length,0),497);
 assert.equal(r.native,true);assert.equal(r.adapter.vendor,"apple");assert.equal(r.adapter.isFallbackAdapter,false);assert.equal(r.points,50176);assert.equal(r.words,200704);assert.equal(r.discarded,14211);assert.deepEqual(r.residuals,[]);
 assert.equal(r.shaderSHA256,createHash("sha256").update(read("benchmarks/baselines/native-optical-strengthening/web-native-appearance.wgsl.reviewed")).digest("hex"));
 assert.equal(z.shaderSHA256,createHash("sha256").update(read("benchmarks/baselines/native-optical-strengthening/web-native-appearance.wgsl.zero-candidate")).digest("hex"));
 assert.equal(z.residuals.length,345);
});

test("resolved varying-normal derivative replay",()=>{
 const rows=fixtures(true);assert.equal(rows.length,31744);
 for(const r of rows){
  const got=keyFillHighlight(r.q);
  assert.equal(got.discarded,r.discarded,r.name+" "+r.index);
  assert.deepEqual(got.rgba.map(binary16Bits),r.want,r.name+" "+r.index);
 }
});

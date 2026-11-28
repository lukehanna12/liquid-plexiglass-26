import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {nativeBlurCaller,nativeStaticTintGraph} from "../web/index.mjs";
const data=name=>JSON.parse(readFileSync(new URL("../evidence/"+name,import.meta.url)));
test("160 retained exact blur-caller joins, from original renderer operands",()=>{
 const rows=data("blur-caller-fixtures.json");assert.equal(rows.length,160);
 for(const r of rows){const a=nativeBlurCaller(r);
  for(const key of ["radiusOperand","otherOperand","available","level","surfaceFlags","blurWord","selectedSurfaceScale"])assert.equal(a[key],r[key],r.group+"/"+r.run+"/"+r.case+"/"+key);
 }
});
test("104 native static tint graph cases including explicit zero-opacity tint",()=>{
 const rows=data("tint-graph-fixtures.json");assert.equal(rows.length,104);
 const hex=a=>a===null?null:Buffer.from(Float32Array.from(a).buffer).toString("hex");
 for(const r of rows){const a=nativeStaticTintGraph(r);
  for(const key of ["layerCount","filterCount","baseScale"])assert.equal(a[key],r[key]);
  assert.equal(hex(a.tintMatrix),r.tintMatrix);assert.equal(hex(a.vibrancy),r.vibrancy);
 }
});

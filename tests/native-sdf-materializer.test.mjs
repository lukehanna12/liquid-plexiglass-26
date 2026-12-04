import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {nativeSdfMaterialize} from "../web/index.mjs";
const receipt=JSON.parse(readFileSync(new URL("../evidence/qualification/native-sdf-materializer/receipt.json",import.meta.url)));
const f32=x=>{const b=Buffer.alloc(4);b.writeFloatLE(x);return b.toString("hex")};
const f64=x=>{const b=Buffer.alloc(8);b.writeDoubleLE(x);return b.toString("hex")};
test("captured native materializer register words, both modes and curve families",()=>{
 let count=0;
 for(const runs of Object.values(receipt.runs))for(const run of runs)for(const row of run.rows){
  const actual=nativeSdfMaterialize(row);
  assert.equal(actual.mode,row.modeOut);
  assert.deepEqual(actual.lanes.map(f32),row.lanes.map(f32));
  assert.equal(f64(actual.extent),f64(row.extent));
  count++;
 }
 assert.equal(count,24);
});
test("materializer finite domain and scale ordering",()=>{
 const a=nativeSdfMaterialize({mode:5,normalized:[8,3,12,6],halfExtents:[30,20],scale:1.25,shapeFlags:1});
 assert.deepEqual(a.lanes,[-10,-3.75,-15,-7.5]);assert.equal(a.extent,15*1.528665);
 assert.throws(()=>nativeSdfMaterialize({mode:5,normalized:[1,1,1,1],halfExtents:[30,20],scale:1,shapeFlags:1}));
 assert.throws(()=>nativeSdfMaterialize({mode:4,radius:1,halfExtents:[30,20],scale:0,shapeFlags:0}));
});

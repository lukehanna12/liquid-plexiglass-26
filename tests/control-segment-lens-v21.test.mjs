import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {gunzipSync} from "node:zlib";
import {createHash} from "node:crypto";
import {decodeBinary16} from "../web/binary16.mjs";
import {segmentRestMatrixBindingV1,segmentRestMatrixSampleV1} from "../web/segment-rest-matrix-v1.mjs";
const root=new URL("../evidence/qualification/control-segment-lens-v21/",import.meta.url);
const read=name=>fs.readFileSync(new URL(name,root));
const hash=b=>createHash("sha256").update(b).digest("hex");
test("G14G native resting matrix: per-channel FMA order",()=>{
 const r=JSON.parse(read("receipt.json"));let count=0;
 for(const c of r.fixtures){
  const before=gunzipSync(read(c.case+"-before.bin.gz")),after=gunzipSync(read(c.case+"-after.bin.gz"));
  assert.equal(hash(before),c.beforeSHA256);assert.equal(hash(after),c.afterSHA256);
  assert.deepEqual(segmentRestMatrixBindingV1(c),c.coefficients);
  const actual=Buffer.alloc(before.length);
  for(let i=0;i<before.length;i+=8){const rgba=Array.from({length:4},(_,j)=>decodeBinary16(before.readUInt16LE(i+j*2)));segmentRestMatrixSampleV1({rgba,coefficients:c.coefficients}).forEach((w,j)=>actual.writeUInt16LE(w,i+j*2));}
  assert.deepEqual(actual,after,c.case);count+=actual.length/2;
 }
 assert.equal(count,2592);
});

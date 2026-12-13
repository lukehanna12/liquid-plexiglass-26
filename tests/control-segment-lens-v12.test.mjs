import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {segmentLensHeldMaterialV1} from "../web/index.mjs";
const dir=new URL("../evidence/qualification/control-segment-lens-v12/",import.meta.url);
const read=n=>JSON.parse(readFileSync(new URL(n,dir)));
test("generated held material matches all original and independent native argument bytes",()=>{
 const rows=read("bindings.json");assert.equal(rows.length,30);let count=0;
 for(const r of rows){const v=segmentLensHeldMaterialV1(r);assert.equal(Buffer.from(v.bytes).toString("hex"),r.hex,r.case);assert.equal(v.kind,r.kind);count+=v.bytes.length;}
 assert.equal(count,6288);
 const receipt=read("receipt.json");assert.equal(receipt.reduce((s,r)=>s+r.words,0),3025088);for(const r of receipt)assert.equal(r.originalSHA256,r.normalizedSHA256);
});

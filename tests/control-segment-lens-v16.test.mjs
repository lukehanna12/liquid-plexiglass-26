import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {gunzipSync} from "node:zlib";
import {createHash} from "node:crypto";
import {segmentLensHeldFieldPlanV1 as plan} from "../web/index.mjs";
import {binary16Bits} from "../web/binary16.mjs";
const root=new URL("../evidence/qualification/control-segment-lens-v16/",import.meta.url);
const read=n=>readFileSync(new URL(n,root));
const floats=values=>{const b=Buffer.alloc(values.length*4);values.forEach((x,i)=>b.writeFloatLE(x,i*4));return b.toString("hex");};
const words=values=>{const b=Buffer.alloc(values.length*2);values.forEach((x,i)=>b.writeUInt16LE(x,i*2));return b.toString("hex");};
test("generated held field plans match native operands and independently authored native output",()=>{
 const cases=JSON.parse(read("receipt.json"));assert.equal(cases.length,40);
 let count=0;
 for(const r of cases){
  const p=plan(r);assert.deepEqual(p.size,r.size);assert.deepEqual(p.definedRect,r.definedRect);
  for(let j=0;j<2;j++){
   const d=r.draws[j],part=p.parts[j];
   assert.equal(floats(p.vertices.slice(0,j===0?16:15).flat()),d.vertices);
   assert.equal(floats(p.matrix),d.matrix);
   assert.equal(floats(part.prefix),d.prefix);
   assert.equal(words(p.profile.map(binary16Bits)),d.profile);
   assert.equal(words(part.indices),d.indices);
   assert.equal(part.op,d.op);
  }
  const b=gunzipSync(read(r.nativeFile));assert.equal(b.length,r.words*2);
  assert.equal(createHash("sha256").update(b).digest("hex"),r.nativeSHA256);assert.equal(r.generatedSHA256,r.nativeSHA256);
  count+=r.words;
 }
 assert.equal(count,1233840);
});
test("rejects unsupported held geometry and distinguishes fractional atlas coverage",()=>{
 for(const rect of [[0,0,85,56],[0,0,100,55],[0,.5,100,56],[.25,0,100,56]])assert.throws(()=>plan({rect,stage:"backdrop"}),RangeError);
 const p=plan({rect:[150.5,68,157,56],stage:"content"});assert.deepEqual(p.size,[256,128]);assert.deepEqual(p.definedRect,[18,18,158,56]);
 assert.deepEqual(plan({rect:[150.5,68,157,56],stage:"innerWarm"}).definedRect,[32,32,157,56]);
});

import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {gunzipSync} from "node:zlib";
import {createHash} from "node:crypto";
import {segmentLensHeldCornerPlanV1 as plan,segmentLensCornerMixV1 as mix} from "../web/index.mjs";
const dir=new URL("../evidence/qualification/control-segment-lens-v18/",import.meta.url);
const floats=a=>{const b=Buffer.alloc(a.length*4);a.forEach((v,i)=>b.writeFloatLE(v,i*4));return b;};
const words=a=>{const b=Buffer.alloc(a.length*2);a.forEach((v,i)=>b.writeUInt16LE(v,i*2));return b;};
test("generated held corner mesh matches eight native bindings",()=>{
 const rows=JSON.parse(readFileSync(new URL("mesh.json",dir)));assert.equal(rows.length,8);
 for(const c of rows){const p=plan(c),v=Buffer.concat(p.vertices.map(v=>Buffer.concat([floats(v),words([15360,15360,15360,15360])])));
  assert.deepEqual(p.size,c.size);assert.deepEqual(p.scissor,c.scissor);
  for(const [name,b] of [["vertex1",v],["vertex2",floats(p.matrix)],["vertex3",floats(p.tex)],["indices",words(p.indices)]])assert.equal(b.toString("hex"),c[name],c.scope+" "+name);
 }
});
test("portable two-half-FMA corner mix matches all native surface words",()=>{
 const rows=JSON.parse(readFileSync(new URL("receipt.json",dir)));let count=0;
 for(const c of rows){
  const read=k=>{const b=gunzipSync(readFileSync(new URL("../control-segment-lens-v15/"+c.name+"-"+k+".bin.gz",dir)));return Uint16Array.from({length:b.length/2},(_,i)=>b.readUInt16LE(i*2));};
  const before=read("before"),after=read("after"),mask=read("coverage"),native=read("native");
  const coverage=Uint16Array.from({length:mask.length/4},(_,i)=>{const v=mask[i*4];assert.ok(mask.subarray(i*4,i*4+4).every(x=>x===v));return v;});
  assert.deepEqual(mix({before,after,coverage}),native,c.name);
  assert.equal(createHash("sha256").update(words(native)).digest("hex"),c.generatedSHA256);assert.equal(c.generatedSHA256,c.nativeSHA256);count+=native.length;
 }
 assert.equal(count,327680);
});

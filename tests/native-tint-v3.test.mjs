import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {nativeInactiveUniformTintHalf,nativeInactiveTintPlan,resolvedMaterialColor} from "../web/index.mjs";
const rows=JSON.parse(readFileSync(new URL("../evidence/qualification/native-tint-v3/replay.json",import.meta.url)));
test("native inactive automatic uniform face and positive tint",()=>{
 const counts={discovery:0,heldout:0};
 for(const row of rows){
  const o=row.options,plan=nativeInactiveTintPlan(o);
  assert.deepEqual(plan.color,o.color);
  assert.equal(plan.matrixHalf===null,o.color===null);
  assert.deepEqual(nativeInactiveUniformTintHalf(o),row.expected,row.case);
  if(row.input){
   const i=row.input,resolved=resolvedMaterialColor(i.space,i.rgba,i.factors,i.headroom);
   assert.equal(resolved.linearRGBA[3],o.color.linearRGBA[3],row.case);
   assert.equal(resolved.headroom,o.color.headroom);
   assert.deepEqual(nativeInactiveUniformTintHalf({...o,color:resolved}),row.expected,row.case);
  }
  counts[row.phase]+=3;
 }
 assert.deepEqual(counts,{discovery:384,heldout:480});
});
test("uniform handoff rejects unqualified source and geometry",()=>{
 const o=rows[0].options;
 for(const q of [{...o,active:true},{...o,size:[128,48]},{...o,source:[0x3c01,0,0,0x3c00]},{...o,source:[0x8000,0,0,0x3c00]},{...o,source:[0,0,0,0x3800]}])assert.throws(()=>nativeInactiveUniformTintHalf(q));
});

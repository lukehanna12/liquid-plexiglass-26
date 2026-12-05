import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {nativeInactiveTintHalf,nativeInactiveTintPlan,resolvedMaterialColor} from "../web/index.mjs";
const rows=JSON.parse(readFileSync(new URL("../evidence/qualification/native-tint-v2/replay.json",import.meta.url)));
test("native inactive positive tint half words: independent discovery, held-out and same-frame mutation",()=>{
 const counts={discovery:0,heldout:0,dynamic:0};
 for(const row of rows){
  const o=row.options,plan=nativeInactiveTintPlan(o);
  assert.deepEqual(plan.color,o.color);
  assert.equal(plan.matrixHalf===null,o.color===null);
  assert.deepEqual(nativeInactiveTintHalf(o),row.expected,row.case);
  if(row.input){
   const i=row.input,resolved=resolvedMaterialColor(i.space,i.rgba,i.factors,i.headroom);
   assert.equal(resolved.linearRGBA[3],o.color.linearRGBA[3],row.case);
   assert.equal(resolved.headroom,o.color.headroom);
   assert.deepEqual(nativeInactiveTintHalf({...o,color:resolved}),row.expected,row.case);
  }
  counts[row.phase]+=3;
 }
 assert.deepEqual(counts,{discovery:576,heldout:2304,dynamic:432});
});
test("half tint gates active, geometry, invalid format/alpha and preserves zero descriptor",()=>{
 const o=rows.find(x=>x.options.color?.linearRGBA[3]>0).options;
 for(const q of [{...o,active:true},{...o,size:[129,84]},{...o,style:"identity"},{...o,background:[0,0,0,0x3800]},{...o,background:[0x7e00,0,0,0x3c00]},{...o,color:{linearRGBA:[0,0,0,1.1],headroom:null}}])assert.throws(()=>nativeInactiveTintHalf(q));
 const background=[0x8000,0x0000,0x3c00,0x3c00],color={linearRGBA:[1,0,0,0],headroom:null};
 assert.deepEqual(nativeInactiveTintHalf({...o,background,color}),background);
 assert.deepEqual(nativeInactiveTintHalf({...o,background,color:null}),background);
 assert.notEqual(nativeInactiveTintPlan({...o,color}).matrixHalf,null);
 assert.equal(nativeInactiveTintPlan({...o,color:null}).matrixHalf,null);
});

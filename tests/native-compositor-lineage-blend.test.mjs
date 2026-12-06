import assert from "node:assert/strict";
import test from "node:test";
import {nativeFiniteBlend} from "../web/index.mjs";
import {blendFixtures} from "../scripts/compositor-lineage-blend-fixtures.mjs";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
test("ordered native blend sequence exact independent CPU replay",()=>{
 let words=0,covered=0,clipped=0;
 const cases=blendFixtures();assert.equal(cases.length,72);
 for(const [name,stages] of cases){
  let dst=stages[0].map(r=>r.destination),secondary=stages[0].map(r=>r.secondary);
  for(const [i,rows] of stages.entries()){
   const next=[];
   for(const r of rows){
    const p=r.pixel;assert.deepEqual(dst[p],r.destination);
    const got=nativeFiniteBlend(r.mode,r.source,dst[p],secondary[p],r.covered);
    assert.deepEqual(got.color0,r.want,name+" "+i+" "+p);
    assert.deepEqual(got.color1,secondary[p]);
    next[p]=got.color0;words+=8;
    if(r.covered)covered+=4;else clipped+=4;
   }
   dst=next;
  }
 }
 assert.equal(words,287744);assert.equal(covered+clipped,143872);
 assert.throws(()=>nativeFiniteBlend("unknown",[0,0,0,0],[0,0,0,0],[0,0,0,0]));
 const base=new URL("../evidence/qualification/native-compositor-lineage-v1/",import.meta.url);
 const receipt=JSON.parse(readFileSync(new URL("blend-receipt.json",base)));
 assert.equal(createHash("sha256").update(readFileSync(new URL("blend-runtime.tsv",base))).digest("hex"),receipt.fixtureSHA256);
});

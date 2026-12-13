import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {binary16Bits,decodeBinary16} from "../web/binary16.mjs";
import {segmentLensOpacityPairV1} from "../web/index.mjs";
const read=f=>readFileSync(new URL("../evidence/qualification/control-segment-lens-v8/"+f,import.meta.url),"utf8");
test("active opacityPair selector 85 exact CPU and authored Metal on 1024 native words",()=>{
 let count=0;
 for(const name of ["pair-probe","pair-holdout","pair-threshold"]){
  for(const l of read(name+".tsv.replay.tsv").trim().split("\n")){
   const a=l.split("\t").map(Number);
   const out=segmentLensOpacityPairV1({rgba:a.slice(1,5).map(decodeBinary16),amount:decodeBinary16(a[0])}).map(binary16Bits);
   assert.deepEqual(out,a.slice(5,9));assert.deepEqual(out,a.slice(9,13));count+=4;
  }
 }
 assert.equal(count,1024);
 assert.throws(()=>segmentLensOpacityPairV1({rgba:[1,1,1,1],amount:1}));
 assert.throws(()=>segmentLensOpacityPairV1({rgba:[1,1,1,1],amount:.99999}));
});
test("host endpoint pruning is separate from active filter",()=>{
 const rows=JSON.parse(read("trace-receipt.json")).cases;
 assert.equal(rows.length,7);
 assert.ok(rows.slice(1,6).every(r=>r.pipelines.includes("TopaA2Xhfcu_IsrcM1")));
 assert.ok(!rows[6].pipelines.includes("TopaA2Xhfcu_IsrcM1"));
 for(const l of read("pair-threshold.tsv").trim().split("\n")){
  const [,p,...rgba]=l.split(" ");
  if(Number(p)>=.9985)assert.ok(rgba.every(w=>w==="0000000000000000"));
 }
});

import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {binary16Bits,decodeBinary16} from "../web/binary16.mjs";
import {segmentLensHeldHighlightV1} from "../web/index.mjs";
const read=f=>readFileSync(new URL("../evidence/qualification/control-segment-lens-v9/"+f,import.meta.url),"utf8");
test("held lens captured key/fill coverage composites 2288 active words exactly",()=>{
 let n=0;
 for(const l of read("active.tsv").trim().split("\n")){
  const a=l.split("\t").map(Number);
  const result=segmentLensHeldHighlightV1({sourceAlpha:decodeBinary16(a[4]),destination:a.slice(5,9).map(decodeBinary16)}).map(binary16Bits);
  assert.deepEqual(result,a.slice(9,13),l);n+=4;
 }
 assert.equal(n,2288);
 const r=JSON.parse(read("receipt.json"));assert.equal(r.cases.reduce((a,b)=>a+b.words,0),498720);
 for(const c of r.cases){assert.equal(c.hashes.nativeBefore,c.hashes.replayedBefore);assert.equal(c.hashes.nativeAfter,c.hashes.portableAfter);}
 assert.equal(r.cases.reduce((a,b)=>a+b.genericResidualWords,0),179);
});

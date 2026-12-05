import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {nativeCaptureGridRect} from "../web/index.mjs";
const vectors=readFileSync(new URL("../evidence/qualification/native-capture-grid/vectors.tsv",import.meta.url),"utf8").trim().split("\n");
const value=s=>Buffer.from(s,"hex").readDoubleBE();
const word=n=>{const b=Buffer.alloc(8);b.writeDoubleBE(n);return b.toString("hex");};
test("resolved native capture-grid local Double sequence against independent exact dyadic controls",()=>{
 assert.equal(vectors.length,773);
 for(const line of vectors){
  const [split,x,y,w,h,step,bypass,...expected]=line.split("\t");
  const r=nativeCaptureGridRect([x,y,w,h].map(value),value(step),bypass==="1");
  assert.deepEqual(r.map(word),expected,line);
 }
});
test("resolved grid refuses unsupported transport and leaves bypass and unit grid unchanged",()=>{
 const rect=[13.25,-7.125,85.4,31.01];
 assert.deepEqual(nativeCaptureGridRect(rect,2.5,true),rect);
 assert.deepEqual(nativeCaptureGridRect(rect,1),rect);
 for(const step of [0,-1,NaN,Infinity,Number.MIN_VALUE])assert.throws(()=>nativeCaptureGridRect(rect,step),RangeError);
 assert.throws(()=>nativeCaptureGridRect([0,0,0,1],2),RangeError);
 assert.throws(()=>nativeCaptureGridRect([0,0,Number.MAX_VALUE,1],2),RangeError);
 assert.throws(()=>nativeCaptureGridRect(rect,2,1),RangeError);
});

import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {nativeReferenceWhiteToneMap,normalizeOwnedEDRTarget} from "../web/index.mjs";
import * as color from "../web/api-compositing-color.mjs";
const data=readFileSync(new URL("../evidence/qualification/native-display-edr-v1/consumer.bin",import.meta.url));
const v=new DataView(data.buffer,data.byteOffset,data.byteLength);
const word=new DataView(new ArrayBuffer(4));
test("resolved reference-white consumer matches both repeated native palettes",()=>{
 assert.equal(data.length,768*92);
 assert.equal(color.nativeReferenceWhiteToneMap,nativeReferenceWhiteToneMap);
 for(let i=0;i<data.length;i+=92){
  const values=Array.from({length:20},(_,j)=>v.getFloat32(i+j*4,true));
  const out=nativeReferenceWhiteToneMap(values.slice(0,3),values.slice(3));
  for(let j=0;j<3;j++){word.setFloat32(0,out[j],true);assert.equal(word.getUint32(0,true),v.getUint32(i+80+j*4,true),`${i/92}/${j}`);}
 }
});
test("explicit owned headroom requests and finite guards",()=>{
 for(const [request,expected] of [[-1,0],[0,0],[.5,1],[1,1],[1.0490882396697998,1.0490882396697998],[2,2],[4,4]])assert.equal(normalizeOwnedEDRTarget(request),expected);
 for(const x of [NaN,Infinity,-Infinity,1e99])assert.throws(()=>normalizeOwnedEDRTarget(x),RangeError);
 assert.throws(()=>nativeReferenceWhiteToneMap([1,2,3],[]),RangeError);
 assert.throws(()=>nativeReferenceWhiteToneMap([1,2,3],Array(17).fill(0)),RangeError);
});

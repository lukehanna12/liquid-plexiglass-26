import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {nativeSdfBounds,nativeSdfScissor,nativeSdfHalfExtents} from "../web/index.mjs";
const d=new DataView(new ArrayBuffer(8));
const word=x=>{d.setFloat64(0,x===0?0:x);return d.getBigUint64(0).toString(16).padStart(16,"0")};
test("resolved rectangle and integer coverage branches",()=>{
 const r=nativeSdfBounds({bounds:[10,20,40,30],offset:[5,-3],areaScale:2,faceOutset:4,shiftedOutset:6});
 assert.deepEqual(r.faceBounds,[8,18,44,34]);
 assert.deepEqual(r.shiftedBounds,[12,14,46,36]);
 assert.deepEqual(r.unionBounds,[8,14,50,38]);
 assert.deepEqual(nativeSdfHalfExtents(r.faceBounds.slice(2),2,4),[40,30]);
 assert.deepEqual(nativeSdfScissor([.2,-.7,3.1,5.4]),[0,-1,4,6]);
 assert.deepEqual(nativeSdfScissor([-536870912,-536870912,1073741825,1073741825]),[-536870911,-536870911,1073741823,1073741823]);
 assert.deepEqual(nativeSdfScissor([1,1,0,2]),[0,0,0,0]);
 assert.throws(()=>nativeSdfScissor([536870913,0,1,1]));
 const c=nativeSdfBounds({bounds:[0,0,4,4],offset:[1,2],areaScale:1,faceOutset:-3,shiftedOutset:0});
 assert.deepEqual(c.faceBounds,[3,3,0,0]);assert.deepEqual(c.unionBounds,c.shiftedBounds);
});
test("independent binary64 rectangle and integer coverage witness",{skip:!process.env.LP_SDF_BOUNDS_CASES},()=>{
 let n=0;
 for(const line of readFileSync(process.env.LP_SDF_BOUNDS_CASES,"utf8").trim().split("\n")){
  const a=line.split(" "),v=a.slice(0,9).map(Number),r=nativeSdfBounds({bounds:v.slice(0,4),offset:v.slice(4,6),areaScale:v[6],faceOutset:v[7],shiftedOutset:v[8]});
  assert.deepEqual([...r.faceBounds,...r.shiftedBounds,...r.unionBounds].map(word),a.slice(9,21).map(x=>x==="8000000000000000"?"0000000000000000":x));
  assert.deepEqual(nativeSdfScissor(r.unionBounds),a.slice(21).map(Number));n++;
 }
 assert.equal(n,40000);
});

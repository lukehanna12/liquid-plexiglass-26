import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {nativePublicRectRelations,nativePublicRectTransform,nativeSdfBounds,nativeSdfScissor} from "../web/index.mjs";
import {nativePublicRectRelations as leaf,nativePublicRectTransform as transformLeaf} from "../web/api-geometry-field.mjs";
const view=new DataView(new ArrayBuffer(8));
function parse(v){view.setBigUint64(0,BigInt("0x"+v));return view.getFloat64(0);}
function rect(s){return s.split(",").map(parse);}
function word(v){view.setFloat64(0,v);return view.getBigUint64(0).toString(16).padStart(16,"0");}
test("public same-space rectangles: direct native and transformed witnesses",()=>{
 assert.equal(leaf,nativePublicRectRelations);
 assert.equal(transformLeaf,nativePublicRectTransform);
 let count=0;
 for(const line of readFileSync(new URL("../evidence/qualification/native-public-rectangles/replay.tsv",import.meta.url),"utf8").trim().split("\n")){
  const [a,b,t,s,i,u,p,ti,tu,intersects,empty]=line.split("\t"),r=nativePublicRectRelations(rect(a),rect(b));
  assert.deepEqual(r.standardizedA.map(word),s.split(","),line);
  assert.deepEqual(r.intersection?.map(word)??null,i==="null"?null:i.split(","),line);
  assert.deepEqual(r.union.map(word),u.split(","),line);
  assert.equal(r.intersects,intersects==="1",line);
  assert.equal(r.intersectionEmpty,empty==="1",line);
  const projected=nativePublicRectTransform(rect(a),rect(t)),other=nativePublicRectTransform(rect(b),rect(t));
  assert.deepEqual(projected.map(word),p.split(","),line);
  const rr=nativePublicRectRelations(projected,other);
  assert.deepEqual(rr.intersection?.map(word)??null,ti==="null"?null:ti.split(","),line);
  assert.deepEqual(rr.union.map(word),tu.split(","),line);
  count++;
 }
 assert.equal(count,17313);
});
test("public empty and private resolved clip remain different domains",()=>{
 const a=[-1,-2,4,3],b=[3,-2,0,3];
 const r=nativePublicRectRelations(a,b);
 assert.deepEqual(r.intersection,[3,-2,0,3]);
 assert.equal(r.intersects,false);
 assert.equal(r.intersectionEmpty,true);
 assert.deepEqual(nativeSdfScissor(r.intersection),[0,0,0,0]);
 assert.equal(nativePublicRectRelations(a,[-1,-2,0,3]).intersects,true);
 const privateBounds=nativeSdfBounds({bounds:[0,0,4,4],offset:[20,20],areaScale:1,faceOutset:-3,shiftedOutset:0});
 assert.deepEqual(privateBounds.unionBounds,privateBounds.shiftedBounds);
 assert.notDeepEqual(nativePublicRectRelations(privateBounds.faceBounds,privateBounds.shiftedBounds).union,privateBounds.unionBounds);
 assert.throws(()=>nativePublicRectRelations([Number.MAX_VALUE,0,1,1],a));
 assert.throws(()=>nativePublicRectRelations([0,0,Infinity,1],a));
 assert.throws(()=>nativePublicRectRelations([0,0,Number.MAX_VALUE,1],a));
});

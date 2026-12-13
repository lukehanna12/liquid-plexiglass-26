import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {gunzipSync} from "node:zlib";
import {createHash} from "node:crypto";
import {NativeHalfTexture,copyHalfTransport} from "../web/half-sampler.mjs";
import {segmentRestFiniteAtlasV1,renderSegmentRestFiniteV1} from "../web/segment-rest-pipeline-v1.mjs";
import {segmentRestMatrixBindingV1} from "../web/segment-rest-matrix-v1.mjs";
const evidence=n=>new URL("../evidence/qualification/control-segment-lens-v"+n+"/",import.meta.url);
const cases=n=>JSON.parse(fs.readFileSync(new URL("cases.json",evidence(n))));
const words=b=>Uint16Array.from({length:b.length/2},(_,i)=>b.readUInt16LE(i*2));
test("joined native resting thumb, from track attachment without captured filtered atlas",()=>{
 let n=0,active=0;
 for(const r of cases(23)){
  const g=cases(22).find(x=>x.name===r.name);assert.ok(g);
  const load=k=>{const b=gunzipSync(fs.readFileSync(new URL(g.name+"-"+k+".gz",evidence(22))));assert.equal(createHash("sha256").update(b).digest("hex"),g.files[k]);return words(b)};
  assert.deepEqual(segmentRestMatrixBindingV1(r),r.matrixWords);
  const before=load("before"),coverage=load("coverage"),input={...r,geometry:g,root:new NativeHalfTexture(...g.size,before)},expectedAtlas=load("source");
  const atlas=segmentRestFiniteAtlasV1(input),actual=new Uint16Array(expectedAtlas.length);atlas[copyHalfTransport](actual,null,0);
  const [w,h]=g.definedSize,[sw]=g.sourceSize;for(let y=0;y<h;y++)assert.deepEqual(actual.subarray(y*sw*4,(y*sw+w)*4),expectedAtlas.subarray(y*sw*4,(y*sw+w)*4));
  const out=renderSegmentRestFiniteV1({...input,coverage});assert.deepEqual(out,load("after"));
  n+=out.length;active+=coverage.filter(x=>(x&0x7fff)!==0).length;
  const malformed=coverage.slice();malformed[0]=0x3c00;assert.throws(()=>renderSegmentRestFiniteV1({...input,coverage:malformed}),/outside submitted geometry/);
  assert.throws(()=>segmentRestFiniteAtlasV1({...input,downsampleSize:[w-1,h]}),/draw size/);
 }
 assert.equal(n,1250400);assert.ok(active>9000);
});

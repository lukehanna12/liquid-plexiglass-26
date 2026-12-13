import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {gunzipSync} from "node:zlib";
import {createHash} from "node:crypto";
import {NativeHalfTexture,copyHalfTransport} from "../web/half-sampler.mjs";
import {segmentRestFiniteAtlasV1} from "../web/segment-rest-pipeline-v1.mjs";
import {segmentRestMatrixBindingV1} from "../web/segment-rest-matrix-v1.mjs";
import {segmentRestCompositePlanV1} from "../web/segment-rest-composite-v1.mjs";
const root=new URL("../evidence/qualification/control-segment-lens-v25/",import.meta.url);
const read=n=>fs.readFileSync(new URL(n,root));
test("native active generic resting thumb: actual configuration, generated mesh and filtered atlas",()=>{
 let count=0;
 for(const c of JSON.parse(read("cases.json"))){
  assert.equal(c.config.length,52);
  assert.deepEqual([c.config[1],c.config[16],c.config[33],c.config[34]],[5,10,5,3]);
  const p=segmentRestCompositePlanV1(c);
  for(const key of ["vertices","indices","tex","clamp"])assert.deepEqual(p[key],c[key]);
  assert.deepEqual(segmentRestMatrixBindingV1(c),c.matrixWords);
  const load=k=>{const b=gunzipSync(read(c.name+"-"+k+".gz"));assert.equal(createHash("sha256").update(b).digest("hex"),c.files[k]);return Uint16Array.from({length:b.length/2},(_,i)=>b.readUInt16LE(i*2));};
  const ref=load("source"),atlas=segmentRestFiniteAtlasV1({...c,geometry:c,root:new NativeHalfTexture(...c.size,load("before"))});
  const out=new Uint16Array(ref.length);atlas[copyHalfTransport](out,null,0);
  const [w,h]=c.definedSize,[sw]=c.sourceSize;
  for(let y=0;y<h;y++){const start=y*sw*4;assert.deepEqual(out.subarray(start,start+w*4),ref.subarray(start,start+w*4));count+=w*4;}
  load("after");
 }
 assert.equal(count,3504);
});

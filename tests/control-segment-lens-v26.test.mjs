import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {gunzipSync} from "node:zlib";
import {createHash} from "node:crypto";
import {NativeHalfTexture} from "../web/half-sampler.mjs";
import {renderSegmentRestLabelsV1,segmentRestLabelMatrixV1} from "../web/segment-rest-label-v1.mjs";
const root=new URL("../evidence/qualification/control-segment-lens-v26/",import.meta.url);
const read=(name,hash)=>{const b=gunzipSync(fs.readFileSync(new URL(name,root)));assert.equal(createHash("sha256").update(b).digest("hex"),hash);return b};
test("native resting A8 labels and destination vibrancy",()=>{
 const rows=JSON.parse(fs.readFileSync(new URL("cases.json",root)));let count=0;
 for(const c of rows){
  const words=k=>{const b=read(c.name+"-"+k+".gz",c.files[k]);return Uint16Array.from({length:b.length/2},(_,i)=>b.readUInt16LE(i*2));};
  const labels=c.labels.map(l=>{assert.deepEqual(segmentRestLabelMatrixV1(c),l.matrix);return {...l,source:new Uint8Array(read(l.file,l.sha256))}});
  const actual=renderSegmentRestLabelsV1({...c,root:new NativeHalfTexture(...c.size,words("before")),labels});
  assert.deepEqual(actual,words("after"));count+=actual.length;
 }
 assert.equal(count,833600);
});

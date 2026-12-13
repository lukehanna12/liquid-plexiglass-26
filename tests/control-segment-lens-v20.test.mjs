import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {gunzipSync} from "node:zlib";
import {createHash} from "node:crypto";
import {NativeHalfTexture} from "../web/half-sampler.mjs";
import {segmentRestFilterSampleV1} from "../web/segment-rest-filter-v1.mjs";
const root=new URL("../evidence/qualification/control-segment-lens-v20/",import.meta.url);
const read=name=>fs.readFileSync(new URL(name,root));
const hash=b=>createHash("sha256").update(b).digest("hex");
test("V20 finite native downsample and narrow-blur replay",()=>{
 const rows=JSON.parse(read("cases.json"));assert.equal(rows.length,9);
 let count=0;const f=Math.fround;
 for(const r of rows){
  const raw=gunzipSync(read(r.key+"-source.bin.gz")),expected=gunzipSync(read(r.key+"-expected.bin.gz"));
  assert.equal(hash(raw),r.sourceFixtureSHA256);assert.equal(hash(expected),r.expectedSHA256);
  const source=new NativeHalfTexture(...r.sourceSize,Uint16Array.from({length:raw.length/2},(_,i)=>raw.readUInt16LE(2*i)));
  const [x,y,w,h]=r.destinationRect;const result=Buffer.alloc(w*h*8);
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
   const uv=[f(f(r.uvOrigin[0]+(x+i-r.quadOrigin[0]+.5)*r.stride)*r.uvScale[0]),f(f(r.uvOrigin[1]+(y+j-r.quadOrigin[1]+.5)*r.stride)*r.uvScale[1])];
   const words=segmentRestFilterSampleV1({...r,source,uv});words.forEach((v,k)=>result.writeUInt16LE(v,((j*w+i)*4+k)*2));
  }
  assert.deepEqual(result,expected,r.key);count+=result.length/2;
 }
 assert.equal(count,24312);
});

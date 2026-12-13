import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {segmentLensSourceCaptureV1} from "../web/index.mjs";
const dir=new URL("../evidence/qualification/control-segment-lens-v10/",import.meta.url);
const read=n=>readFileSync(new URL(n,dir));
const words=n=>{const b=read(n);return Uint16Array.from({length:b.length/2},(_,i)=>b.readUInt16LE(i*2));};
const sha=b=>createHash("sha256").update(b).digest("hex");
test("aligned source capture is exact on original and independent dark RTL gradient traces",()=>{
 const cases=JSON.parse(read("cases.json"));let n=0;
 assert.equal(cases.length,12);
 for(const c of cases){
  const draws=c.draws.map(d=>({...d,words:words(d.source)}));
  for(const d of draws)assert.equal(sha(read(d.source)),d.sourceSHA256);
  const got=segmentLensSourceCaptureV1({...c,draws});
  assert.deepEqual(got.definedRect,c.definedRect);assert.deepEqual(got.words,words(c.expected),c.scope+" "+c.encoder);
  assert.equal(sha(read(c.expected)),c.sha256);n+=got.words.length;
 }
 assert.equal(n,1489192);
});
test("clipped copy preserves exact words and does not read unreachable padding",()=>{
 const src=new Uint16Array([0x7e00,0,0,0,0x8000,0x3800,0,0x3c00,0x7c00,0,0,0]);
 const d={sourceSize:[3,1],sourceOrigin:[1,0],targetRect:[2,0,1,1],operation:"copy",words:src};
 const got=segmentLensSourceCaptureV1({size:[4,2],definedRect:[1,0,2,1],draws:[d]});
 assert.deepEqual(Array.from(got.words),[0,0,0,0,0x8000,0x3800,0,0x3c00]);
 assert.throws(()=>segmentLensSourceCaptureV1({size:[4,2],definedRect:[1,0,2,1],draws:[{...d,sourceOrigin:[2,0]}]}));
 assert.throws(()=>segmentLensSourceCaptureV1({size:[4,2],definedRect:[1,0,2,1],draws:[{...d,sourceOrigin:[3,0]}]}));
});

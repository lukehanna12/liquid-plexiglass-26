import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {gunzipSync} from "node:zlib";
import {createHash} from "node:crypto";
import {NativeHalfTexture,copyHalfTransport} from "../web/half-sampler.mjs";
import {segmentTrackSourceV1} from "../web/segment-track-source-v1.mjs";
const dir=new URL("../evidence/qualification/control-segment-lens-v28/",import.meta.url);
const cases=JSON.parse(fs.readFileSync(new URL("cases.json",dir)));
const hash=b=>createHash("sha256").update(b).digest("hex");
const bytes=words=>{const b=Buffer.alloc(words.length*2);for(let i=0;i<words.length;i++)b.writeUInt16LE(words[i],i*2);return b;};
test("Native UIKit track capture and copy-base mip source, three independent states",()=>{
 for(const c of cases){
  const raw=gunzipSync(fs.readFileSync(new URL(c.name+"-root.gz",dir)));assert.equal(hash(raw),c.hashes.root);
  const root=new NativeHalfTexture(...c.rootSize,Uint16Array.from({length:raw.length/2},(_,i)=>raw.readUInt16LE(i*2)));
  const {capture,source}=segmentTrackSourceV1({...c,root});
  const [w,h]=c.sourceSize,[x,y,cw,ch]=c.definedRect,all=new Uint16Array(w*h*4);capture[copyHalfTransport](all,null,0);
  const crop=new Uint16Array(cw*ch*4);
  for(let j=0;j<ch;j++)crop.set(all.subarray(((y+j)*w+x)*4,((y+j)*w+x+cw)*4),j*cw*4);
  assert.equal(hash(bytes(crop)),c.hashes.capture,c.name+" capture");
  const {words}=source.transport(),split=w*h*4;
  assert.equal(hash(bytes(words.subarray(0,split))),c.hashes.mips[0],c.name+" base");
  assert.equal(hash(bytes(words.subarray(split))),c.hashes.mips[1],c.name+" mip1");
  assert.throws(()=>segmentTrackSourceV1({...c,root,copyLimits:[x,y,w-1,h-1]}),/defined capture/);
 }
});

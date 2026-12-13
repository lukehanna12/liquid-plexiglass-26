import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {gunzipSync} from "node:zlib";
import {createHash} from "node:crypto";
import {NativeHalfTexture,copyHalfTransport} from "../web/half-sampler.mjs";
import {segmentTrackSourceV1} from "../web/segment-track-source-v1.mjs";
import {segmentTrackOpticalDrawsV1} from "../web/segment-track-optics-v1.mjs";
const dir=new URL("../evidence/qualification/control-segment-lens-v32/",import.meta.url);
const rows=JSON.parse(fs.readFileSync(new URL("cases.json",dir)));
const hash=b=>createHash("sha256").update(b).digest("hex");
const bytes=words=>{const b=Buffer.alloc(words.length*2);words.forEach((x,i)=>b.writeUInt16LE(x,i*2));return b;};
const read=f=>{const b=gunzipSync(fs.readFileSync(new URL(f.file,dir)));assert.equal(hash(b),f.sha256);return b;};
test("UIKit three native track draws from root, generated mip atlas, explicit raster operands",()=>{
 let n=0;
 for(const c of rows){
  const [w,h]=c.rootSize,b=read(c.files.root),root=new NativeHalfTexture(w,h,Uint16Array.from({length:b.length/2},(_,i)=>b.readUInt16LE(i*2)));
  const {source}=segmentTrackSourceV1({...c,root}),{words}=source.transport(),split=c.sourceSize[0]*c.sourceSize[1]*4;
  assert.equal(hash(bytes(words.subarray(0,split))),c.mipSHA256[0]);assert.equal(hash(bytes(words.subarray(split))),c.mipSHA256[1]);
  const draws=c.draws.map((v,j)=>{
   const b=read(c.files["draw-"+j]),interpolants=new Float32Array(w*h*4),derivatives=new Float32Array(w*h*4),coverage=new Uint8Array(w*h);
   assert.equal(b.length,v.count*36);
   for(let k=0;k<b.length;k+=36){
    const i=b.readUInt32LE(k);assert.ok(i<w*h&&!coverage[i]);coverage[i]=1;
    for(let z=0;z<4;z++){interpolants[i*4+z]=b.readFloatLE(k+4+z*4);derivatives[i*4+z]=b.readFloatLE(k+20+z*4);}
   }
   return {binding:Buffer.from(v.binding,"base64"),interpolants,derivatives,coverage};
  });
  const out=segmentTrackOpticalDrawsV1({root,source,draws}),actual=new Uint16Array(w*h*4);out[copyHalfTransport](actual,null,0);assert.equal(hash(bytes(actual)),c.expectedSHA256,c.name);n+=actual.length;
 }
 assert.equal(n,1667200);
});

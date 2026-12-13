import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {gunzipSync} from "node:zlib";
import {createHash} from "node:crypto";
import {NativeHalfTexture,copyHalfTransport} from "../web/half-sampler.mjs";
import {segmentTrackPortalPlanV1,segmentTrackPortalCaptureV1} from "../web/segment-track-portal-v1.mjs";
const dir=new URL("../evidence/qualification/control-segment-lens-v30/",import.meta.url);
const cases=JSON.parse(fs.readFileSync(new URL("cases.json",dir)));
const hash=b=>createHash("sha256").update(b).digest("hex");
test("UIKit native root-to-portal copy, rest and held",()=>{
 for(const c of cases){
  const plan=segmentTrackPortalPlanV1(c);assert.deepEqual(plan.vertices,c.vertices);assert.deepEqual(plan.indices,c.indices);
  const raw=gunzipSync(fs.readFileSync(new URL(c.name+"-root.gz",dir)));assert.equal(hash(raw),c.rootSHA256);
  const root=new NativeHalfTexture(...c.rootSize,Uint16Array.from({length:raw.length/2},(_,i)=>raw.readUInt16LE(i*2)));
  const at=segmentTrackPortalCaptureV1({root,plan}),words=new Uint16Array(at.width*at.height*4);at[copyHalfTransport](words,null,0);
  const b=Buffer.alloc(words.length*2);words.forEach((x,i)=>b.writeUInt16LE(x,i*2));assert.equal(hash(b),c.atlasSHA256,c.name);
  assert.throws(()=>segmentTrackPortalPlanV1({...c,rootSize:[10,10]}),/outside/);
 }
});

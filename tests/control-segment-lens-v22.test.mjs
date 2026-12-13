import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {gunzipSync} from "node:zlib";
import {createHash} from "node:crypto";
import {NativeHalfTexture} from "../web/half-sampler.mjs";
import {decodeBinary16} from "../web/binary16.mjs";
import {segmentRestCompositePlanV1,segmentRestCompositeSampleV1} from "../web/segment-rest-composite-v1.mjs";
const root=new URL("../evidence/qualification/control-segment-lens-v22/",import.meta.url);
const read=name=>fs.readFileSync(new URL(name,root));
test("resting native root composite: exact mesh, clamped source, explicit coverage",()=>{
 let n=0;
 for(const r of JSON.parse(read("cases.json"))){
  const p=segmentRestCompositePlanV1(r);for(const k of ["vertices","indices","tex","clamp"])assert.deepEqual(p[k],r[k],r.name+" "+k);
  const files=Object.fromEntries(Object.entries(r.files).map(([k,sha])=>{const b=gunzipSync(read(r.name+"-"+k+".gz"));assert.equal(createHash("sha256").update(b).digest("hex"),sha);return [k,b];}));
  const source=new NativeHalfTexture(...r.sourceSize,Uint16Array.from({length:files.source.length/2},(_,i)=>files.source.readUInt16LE(i*2))),actual=Buffer.from(files.before);
  const [w,h]=r.size,[x,y,rw,rh]=r.rect;
  for(let j=y;j<y+rh;j++)for(let i=x;i<x+rw;i++){
   const k=j*w+i,coverage=decodeBinary16(files.coverage.readUInt16LE(k*2));if(!coverage)continue;
   const destination=Array.from({length:4},(_,c)=>decodeBinary16(files.before.readUInt16LE(k*8+c*2)));
   segmentRestCompositeSampleV1({source,plan:p,point:[i+.5,j+.5],destination,coverage}).forEach((v,c)=>actual.writeUInt16LE(v,k*8+c*2));
  }
  assert.deepEqual(actual,files.after,r.name);n+=w*h*4;
 }
 assert.equal(n,1250400);
});

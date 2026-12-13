import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {segmentTrackMeshV1} from "../web/segment-track-mesh-v1.mjs";
const rows=JSON.parse(fs.readFileSync(new URL("../evidence/qualification/control-segment-lens-v29/geometry.json",import.meta.url)));
test("UIKit split-shifted mode 4/-4/0 native track draw transport",()=>{
 let words=0,indices=0;
 for(const c of rows){
  const m=segmentTrackMeshV1(c);
  for(let i=0;i<3;i++){
   const a=m.draws[i],b=c.draws[i],v=Buffer.alloc(a.vertices.length*4);a.vertices.forEach((x,j)=>v.writeFloatLE(x,j*4));
   assert.equal(a.part,b.part);assert.equal(v.toString("hex"),b.vertices,c.name+" part "+b.part);
   if(b.indices){const q=Buffer.from(b.indices,"base64");assert.deepEqual([...a.indices],Array.from({length:q.length/2},(_,j)=>q.readUInt16LE(j*2)));indices+=a.indices.length;}else assert.equal(a.indices,null);
   words+=a.vertices.length;
  }
 }
 assert.equal(words,2160);assert.equal(indices,288);
});

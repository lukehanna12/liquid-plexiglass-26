import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {gunzipSync} from "node:zlib";
import {createHash} from "node:crypto";
const root=new URL("../evidence/qualification/control-segment-lens-v15/",import.meta.url);
const read=n=>readFileSync(new URL(n,root));
test("content corner compositor closes on three independent held frames",()=>{
 const cases=JSON.parse(read("receipt.json"));assert.equal(cases.length,3);
 let count=0;
 for(const c of cases){
  const images={};
  for(const [k,v] of Object.entries(c.inputs)){
   const b=gunzipSync(read(v.file));assert.equal(b.length,2*c.words);
   assert.equal(createHash("sha256").update(b).digest("hex"),v.sha256);images[k]=b;
  }
  assert.equal(c.generatedSHA256,c.inputs.native.sha256);
  let changed=0;for(let i=0;i<images.native.length;i+=2)if(images.native.readUInt16LE(i)!==images.after.readUInt16LE(i))changed++;
  assert.equal(changed,c.clipChangedWords);assert.ok(changed>0);
  for(const u of c.upstream){assert.equal(u.hashes[0],u.hashes[1]);if(!u.signedZeroOnly)assert.equal(u.hashes[0],u.hashes[2]);}
  count+=c.words;
 }
 assert.equal(count,327680);
});

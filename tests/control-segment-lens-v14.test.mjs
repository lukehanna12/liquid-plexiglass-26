import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {gunzipSync} from "node:zlib";
import {createHash} from "node:crypto";
const root=new URL("../evidence/qualification/control-segment-lens-v14/",import.meta.url);
const read=n=>readFileSync(new URL(n,root));
test("native storage route and generic zero handling close all fifteen field passes",()=>{
 const rows=JSON.parse(read("receipt.json"));assert.equal(rows.length,15);
 let n=0,lossy=0,changes=0;
 for(const r of rows){
  const b=gunzipSync(read(r.nativeFile));assert.equal(b.length,r.words*2);
  assert.equal(createHash("sha256").update(b).digest("hex"),r.nativeSHA256);
  assert.equal(r.generatedSHA256,r.nativeSHA256);
  assert.equal(r.words,r.scissor[2]*r.scissor[3]*4);
  if(r.compression===1){lossy++;assert.ok(r.storageChangedWords>0);assert.notEqual(r.preStorageSHA256,r.nativeSHA256);}
  else {assert.equal(r.storageChangedWords,0);assert.equal(r.preStorageSHA256,r.nativeSHA256);}
  n+=r.words;changes+=r.storageChangedWords;
 }
 assert.equal(n,490176);assert.equal(lossy,3);assert.ok(changes>0);
});

import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {gunzipSync} from "node:zlib";
import {createHash} from "node:crypto";
import {segmentLensHeldCapturePlanV1 as plan,segmentLensSourceCaptureV1 as capture} from "../web/index.mjs";
const dir=new URL("../evidence/qualification/control-segment-lens-v17/",import.meta.url);
const sha=b=>createHash("sha256").update(b).digest("hex");
const load=r=>{const b=gunzipSync(readFileSync(new URL(r.file,dir)));assert.equal(sha(b),r.sha256);return b;};
test("generated held source capture schedule matches all 48 native passes",()=>{
 const cases=JSON.parse(readFileSync(new URL("receipt.json",dir)));assert.equal(cases.length,48);
 let lossless=0,lossy=0;
 for(const c of cases){
  const p=plan(c),name=c.scope+" "+c.encoder;
  assert.deepEqual(p.size,c.size,name);assert.deepEqual(p.definedRect,c.definedRect,name);
  assert.deepEqual(p.draws,c.draws.map(({sourceSize,sourceOrigin,targetRect,operation})=>({sourceSize,sourceOrigin,targetRect,operation})),name);
  const got=capture({...p,draws:p.draws.map((q,i)=>{const b=load(c.draws[i].source);return {...q,words:Uint16Array.from({length:b.length/2},(_,j)=>b.readUInt16LE(j*2))};})});
  const actual=Buffer.alloc(got.words.length*2);got.words.forEach((v,i)=>actual.writeUInt16LE(v,i*2));
  const expected=load(c.expected);assert.equal(expected.length/2,c.expectedWords);
  if(c.compression===0){assert.deepEqual(actual,expected,name);lossless+=got.words.length;}
  else {assert.deepEqual(actual,load(c.preStorage),name);assert.equal(c.nativeStorageSHA256,sha(expected));lossy+=got.words.length;}
 }
 assert.equal(lossless,5432080);assert.equal(lossy,729992);
});
test("held capture remains bounded and excludes unsupported geometry",()=>{
 const rect=[228,73,116,56],rootSize=[521,200];
 assert.throws(()=>plan({rect,rootSize:[521,201],stage:"background"}));
 assert.throws(()=>plan({rect:[20,73,116,56],rootSize,stage:"foreground"}));
 assert.throws(()=>plan({rect,rootSize,stage:"backdrop",label:{rect:[125,77,286,48],size:[320,64]}}));
 assert.equal(plan({rect,rootSize,stage:"foreground",label:{rect:[125,77,286,48],size:[320,64]}}).draws[1].operation,"over");
});

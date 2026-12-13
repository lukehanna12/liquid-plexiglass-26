import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {segmentLensOpticalPhaseV1,segmentLensHeldBindingV1} from "../web/index.mjs";
const read=n=>readFileSync(new URL("../evidence/qualification/control-segment-lens-v7/"+n,import.meta.url),"utf8");
test("independent native optical phase matches original and held-out presentation lanes",()=>{
 const {lanes,endpoints,rows}=JSON.parse(read("phases.json"));
 assert.equal(rows.length,114);
 assert.equal(new Set(rows.map(r=>r[0])).size,2);
 for(const [file,sample,p,...native] of rows){
  const v=segmentLensOpticalPhaseV1(p);
  lanes.forEach((k,i)=>assert.ok(Math.abs(v[k]-native[i])<=1e-14*Math.abs(endpoints[i][1]-endpoints[i][0]),file+" "+sample+" "+k));
 }
 for(const p of [-1,1.001,NaN,Infinity])assert.throws(()=>segmentLensOpticalPhaseV1(p));
});
test("all ten held native draw bindings decode without changing input; unobserved words fail closed",()=>{
 for(const line of read("bindings.tsv").trim().split("\n")){
  const [enc,hex]=line.split("\t"),bytes=Buffer.from(hex,"hex");
  const b=segmentLensHeldBindingV1(bytes);
  assert.equal(bytes.toString("hex"),hex);
  if(enc==="51"||enc==="85"){
   assert.equal(b.kind,"background");assert.equal(b.uniforms.innerAmount,-14);assert.equal(b.uniforms.shadowHeight,1);assert.equal(b.bleed.opacity,0);
  }else{
   assert.equal(b.kind,"foreground");assert.equal(b.uniforms.aberrationInvHeight,0);
  }
  bytes[0]^=1;assert.throws(()=>segmentLensHeldBindingV1(bytes));
 }
 const receipt=JSON.parse(read("replay-receipt.json"));
 assert.equal(receipt.reduce((a,b)=>a+b.words,0),997440);
 for(const r of receipt)assert.equal(r.sha256.original,r.sha256.normalized);
});

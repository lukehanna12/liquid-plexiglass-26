import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {gunzipSync} from "node:zlib";
import {nativePositiveNormalPowf} from "../web/backdrop-feedback.mjs";
import {resolvedMaterialColor} from "../web/index.mjs";
const evidence=new URL("../evidence/qualification/",import.meta.url);
const raw=p=>gunzipSync(readFileSync(new URL(p,evidence)));
const buf=new DataView(new ArrayBuffer(4));
const f=w=>{buf.setUint32(0,w);return buf.getFloat32(0);};
const w=x=>{buf.setFloat32(0,x);return buf.getUint32(0);};
test("target libm reduction reproduces old and held-out power words",()=>{
 const rows=raw("native-output-producer-v1/power-replay.tsv.gz").toString().trim().split("\n");
 assert.equal(rows.length,111912);
 for(const line of rows){
  const [x,y,z]=line.split(" ").map(x=>parseInt(x,16));
  assert.equal(w(nativePositiveNormalPowf(f(x),f(y))),z,line);
 }
 assert.throws(()=>nativePositiveNormalPowf(0,2),RangeError);
 assert.throws(()=>nativePositiveNormalPowf(-1,2),RangeError);
});
test("ordinary public resolution removes all retained nonlinear and cancellation residuals",()=>{
 const cases=raw("native-output-boundary-v1/public-cases.bin.gz"),want=raw("native-output-boundary-v1/public-resolved.bin.gz");
 const premul=raw("native-output-boundary-v1/public-input.bin.gz");
 assert.equal(cases.length,6144*36);
 for(let i=0;i<6144;i++){
  const k=i*36,space=["srgb","linear","p3"][cases.readUInt32LE(k)];
  const rgba=Array.from({length:4},(_,j)=>Math.fround(cases.readDoubleLE(k+4+8*j)));
  const v=resolvedMaterialColor(space,rgba).linearRGBA;
  for(let j=0;j<4;j++){
   assert.equal(w(v[j]),want.readUInt32LE(16*i+4*j),i+" "+j);
   assert.equal(w(j===3?v[j]:Math.fround(v[j]*v[3])),premul.readUInt32LE(16*i+4*j),i+" premul "+j);
  }
 }
});

import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {gunzipSync} from "node:zlib";
import {createHash} from "node:crypto";
import {float} from "../scripts/xr-frontier-cases.mjs";
import {bgra8OutputFrontierCases} from "../scripts/bgra8-output-frontier-cases.mjs";
import {encodeFixedOutput} from "../web/output-color.mjs";
const root=new URL("../evidence/qualification/native-bgra8-output-frontier/",import.meta.url);
const w=JSON.parse(readFileSync(new URL("witness.json",root)));
test("native BGRA8 sRGB: every measured transition and full mixed-word frontier",()=>{
 assert.equal(w.thresholds.length,255);
 assert.equal(w.replicates,2);
 assert.equal(w.newMismatch,0);
 for(let i=0;i<255;i++){
  const t=w.thresholds[i];
  if(i)assert.ok(t>w.thresholds[i-1]);
  for(const [v,expected] of [[t-1,i],[t,i+1]]){
   const x=float(v);
   assert.deepEqual([...encodeFixedOutput([x,x,x,1],"bgra8Unorm_sRGB")],[expected,expected,expected,255]);
  }
 }
 const {rows,grayscale}=bgra8OutputFrontierCases(w.thresholds);
 const codes=gunzipSync(readFileSync(new URL("bgra8Unorm_sRGB.bin.gz",root)));
 assert.equal(rows.length,354557);assert.equal(rows.length,w.rows);assert.equal(grayscale,w.grayscale);
 assert.equal(codes.length,rows.length*4);assert.equal(createHash("sha256").update(codes).digest("hex"),w.codeSHA256);
 for(let i=0;i<rows.length;i++)assert.deepEqual(Buffer.from(encodeFixedOutput(rows[i].map(float),"bgra8Unorm_sRGB")),codes.subarray(i*4,i*4+4),"row "+i);
});

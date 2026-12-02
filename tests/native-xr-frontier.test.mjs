import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {gunzipSync} from "node:zlib";
import {createHash} from "node:crypto";
import {xrFrontierCases,float} from "../scripts/xr-frontier-cases.mjs";
import {decodeBinary16} from "../web/binary16.mjs";
import {encodeFixedOutput} from "../web/output-color.mjs";
const root=new URL("../evidence/qualification/native-xr-frontier/",import.meta.url);
const witness=JSON.parse(readFileSync(new URL("witness.json",root)));
const hash=b=>createHash("sha256").update(b).digest("hex");
test("native XR frontier exhausts finite half words and adjacent Float32 midpoints; mixed colors and alpha also replay",()=>{
 const {rows,grayscale}=xrFrontierCases();
 assert.equal(witness.target.build,"25F80");assert.equal(witness.target.chip,"Apple M2");assert.equal(witness.replicates,2);
 assert.equal(rows.length,286726);assert.equal(grayscale,253958);assert.equal(witness.mixed,32768);
 for(const [format,r] of Object.entries(witness.formats)){
  const native=gunzipSync(readFileSync(new URL(format+".bin.gz",root)));
  assert.equal(native.length,rows.length*8);assert.equal(hash(native),r.codeSHA256);
  assert.equal(r.candidateMismatch,0);assert.equal(r.candidateAlphaMismatch,0);
  assert.equal(r.oldMismatch,format==="bgra10XR_sRGB"?621:0);
  assert.equal(r.thresholds.length,639);
  for(let i=0;i<r.thresholds.length;i++){
   const h=r.thresholds[i],x=decodeBinary16(h),before=decodeBinary16(h-1);
   assert.ok(h>0&&h<0x7c00&&(i===0||h>=r.thresholds[i-1]));
   const code=v=>new DataView(encodeFixedOutput([v,v,v,1],format).buffer).getUint16(0,true)>>6;
   assert.ok(code(x)>=385+i);assert.ok(code(before)<385+i);
  }
  for(let i=0;i<rows.length;i++){
   const rgba=rows[i].map(float),bytes=encodeFixedOutput(rgba,format),v=new DataView(bytes.buffer);
   for(let j=0;j<4;j++)assert.equal(v.getUint16(j*2,true)>>6,native.readUInt16LE(i*8+j*2),format+" "+i+" "+j);
  }
 }
});

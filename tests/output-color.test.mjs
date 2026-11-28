import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {decodeSRGB,encodeSRGB,encodeFixedOutput,standaloneDisplayConversion,halfTowardZeroBits} from "../web/output-color.mjs";
import {decodeBinary16} from "../web/binary16.mjs";
const root=new URL("../evidence/",import.meta.url);
const fixtures=JSON.parse(readFileSync(new URL("output-encoding-fixtures.json",root)));
const rgba=bits=>{const b=Buffer.alloc(16);bits.forEach((x,i)=>b.writeUInt32LE(x,i*4));return Array.from({length:4},(_,i)=>b.readFloatLE(i*4));};
test("signed extended sRGB reference is invertible without clamping",()=>{
 for(const x of [-4,-1,-.5,-.04,0,.04,.5,1,4])assert.ok(Math.abs(encodeSRGB(decodeSRGB(x))-x)<1e-7);
});
test("fixed target encoding witnesses: exact half, BGRA8 and linear XR, bounded sRGB XR residuals",()=>{
 const counts={};
 for(const r of fixtures.rows){
  const got=Buffer.from(encodeFixedOutput(rgba(r.input_bits),r.format)),expected=Buffer.from(r.pixel_hex,"hex");
  const c=counts[r.format]??={n:0,exact:0,maxCodeError:0};c.n++;
  if(got.equals(expected))c.exact++;
  if(r.format.startsWith("bgra10"))for(let i=0;i<8;i+=2)c.maxCodeError=Math.max(c.maxCodeError,Math.abs(got.readUInt16LE(i)-expected.readUInt16LE(i))/64);
 }
 assert.equal(fixtures.rows.length,300);
 for(const f of ["rgba16Float","bgra8Unorm","bgra8Unorm_sRGB"])assert.deepEqual(counts[f],{n:60,exact:60,maxCodeError:0});
 assert.deepEqual(counts.bgra10XR,{n:60,exact:60,maxCodeError:0});
 assert.deepEqual(counts.bgra10XR_sRGB,{n:60,exact:57,maxCodeError:1});
});
test("half render-target truncation differs explicitly from IEEE nearest-even",()=>{
 assert.equal(halfTowardZeroBits(.18),0x31c2);assert.equal(halfTowardZeroBits(-.18),0xb1c2);
 assert.ok(Math.abs(decodeBinary16(halfTowardZeroBits(1.0009)))<=1.0009);
});
test("standalone ColorSync real arithmetic model matches retained conversion within explicit tolerance",()=>{
 const src=readFileSync(new URL("oracle/model/primary_evidence/output_chain/source_rgba32f.bin",root)),dst=readFileSync(new URL("oracle/model/primary_evidence/output_chain/destination_rgba32f.bin",root));
 assert.equal(src.length,dst.length);assert.equal(src.length,160);
 let max=0;
 for(let i=0;i<src.length;i+=16){
  const x=Array.from({length:4},(_,k)=>src.readFloatLE(i+4*k));const y=standaloneDisplayConversion(x);
  for(let k=0;k<4;k++)max=Math.max(max,Math.abs(y[k]-dst.readFloatLE(i+4*k)));
 }
 assert.ok(max<2e-5,"max error "+max);
});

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
test("fixed target encoding witnesses: all five finite format controls reproduce",()=>{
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
 assert.deepEqual(counts.bgra10XR_sRGB,{n:60,exact:60,maxCodeError:0});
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
test("XR candidate preserves signed extended values, alpha and saturation",()=>{
 const code=(x,a=1)=>{const b=Buffer.from(encodeFixedOutput([x,x,x,a],"bgra10XR_sRGB"));return [b.readUInt16LE(0)>>6,b.readUInt16LE(6)>>6];};
 assert.deepEqual(code(.001),[390,894]);
 assert.deepEqual(code(0,0),[384,384]);
 assert.deepEqual(code(1),[894,894]);
 assert.deepEqual(code(-1e30,1e30),[0,894]);
 assert.deepEqual(code(1e30,-1e30),[1023,384]);
 for(const format of ["bgra10XR","bgra10XR_sRGB"])for(const [alpha,want] of [[-0.5,384],[0,384],[1,894],[1.5,894]])assert.equal(Buffer.from(encodeFixedOutput([0,0,0,alpha],format)).readUInt16LE(6)>>6,want);
 // Independent Metal residuals are not corrected with a lookup table.
 for(const [x,native] of [[-.3749000132083893,54],[-.014982044696807861,318],[.08704197406768799,551],[.21315497159957886,639],[1.525296926498413,997]])assert.ok(Math.abs(code(x)[0]-native)<=1);
});

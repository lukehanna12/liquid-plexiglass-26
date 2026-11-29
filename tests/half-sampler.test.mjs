import test from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {nativeHalfBlendBits,nativeHalfAxis,NativeHalfTexture,nativeHalfDownsample} from "../web/index.mjs";
import {binary16Bits} from "../web/binary16.mjs";
test("finite native half arithmetic, including cancellation, subnormal ties and native coordinate midpoint",()=>{
 assert.equal(nativeHalfBlendBits([0x3c00,0x3c00,0x3c00,0x3c00],123,87),0x3c00);
 assert.equal(nativeHalfBlendBits([0x3c00,0xbc00,0,0],128,0),0);
 assert.equal(nativeHalfBlendBits([1,0,0,0],128,0),1);
 assert.equal(nativeHalfBlendBits([0x8001,0,0,0],128,0),0x8001);
 assert.deepEqual(nativeHalfAxis(.12548828125,4),[0,1,1]);
 assert.throws(()=>nativeHalfBlendBits([0x7c00,0,0,0],0,0),/finite/i);
 const a=NativeHalfTexture.fromValues(1,1,[1,0,-1,.5]);assert.equal(a.sample(-8,12,2),-1);
});
test("three independent retained native odd RGBA16Float downsample hashes",()=>{
 const cases=[[4,9,7,"52661f1aedbc21b2780d23c5cf101677ce6d929daf23cbcbdd62137921cefab5"],[5,17,11,"980d5b60dab1c60f34a61819a853f9a6a12ef6bf3f6e992cf25ccf90abea0c58"],[6,63,31,"594fa98ac6e08bab550c3037c20d4e41035374e06f79127ec094e1a2fb0adeec"]];
 for(const [i,w,h,hash] of cases){
  const src=Float64Array.from({length:w*h*4},(_,j)=>{const x=Math.floor(j/4)%w,y=Math.floor(j/(4*w)),c=j%4;return ((17*x*x+13*y*y+11*x*y+7*c*x+19*c*y+23*c+3*i)%127-61)/32;});
  const out=nativeHalfDownsample(src,w,h),bytes=Buffer.alloc(out.values.length*2);
  out.values.forEach((v,j)=>bytes.writeUInt16LE(binary16Bits(v),j*2));
  assert.equal(createHash("sha256").update(bytes).digest("hex"),hash);
 }
});

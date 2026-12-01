import test from "node:test";
import assert from "node:assert/strict";
import {AirMipSource} from "../web/index.mjs";
test("explicit BGRA8 source preserves encoded bytes, channel order and immutable storage",()=>{
 const bytes=[0,128,255,255],s=AirMipSource.fromBGRA8Bytes([{width:1,height:1,values:bytes}]);
 assert.equal(s.sampling,"native-bgra8");const sample=s.sample([.5,.5],0);
 assert.equal(sample[0],1);assert.equal(sample[2],0);assert.equal(sample[3],1);
 assert.ok(Math.abs(sample[1]-128/255)<.001);
 bytes[2]=0;assert.deepEqual(s.sample([.5,.5],0),sample);
 const transport=s.transport();assert.deepEqual([...transport.words],[0,128,255,255]);transport.words.fill(0);assert.deepEqual(s.sample([.5,.5],0),sample);
 for(const x of [-1,256,.5,NaN])assert.throws(()=>AirMipSource.fromBGRA8Bytes([{width:1,height:1,values:[x,0,0,255]}]),/BGRA8/);
 assert.throws(()=>AirMipSource.fromBGRA8Bytes([]));assert.throws(()=>AirMipSource.fromBGRA8Bytes([{width:1,height:1,values:[0,0,0,255]},{width:2,height:1,values:Array(8).fill(0)}]));
});

test("native BGRA8 mip LOD uses Float32 before half ties-to-even",()=>{
 const s=AirMipSource.fromBGRA8Bytes([
  {width:2,height:2,values:Array.from({length:16},(_,i)=>i%4===3?255:0)},
  {width:1,height:1,values:[255,255,255,255]}
 ]);
 const mid=1/64-2**-18,below=mid-2**-36,above=mid+2**-36;
 assert.equal(Math.fround(below),mid);
 assert.equal(Math.fround(above),mid);
 assert.deepEqual(s.sample([.5,.5],below),[0.01568603515625,0.01568603515625,0.01568603515625,1]);
 assert.deepEqual(s.sample([.5,.5],above),s.sample([.5,.5],mid));
 assert.deepEqual(s.sample([.5,.5],mid-2**-29),[0,0,0,1]);
});

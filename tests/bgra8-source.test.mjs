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

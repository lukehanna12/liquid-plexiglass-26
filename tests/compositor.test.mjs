import test from "node:test";
import assert from "node:assert/strict";
import {nativeFirstSuccessor,nativeSecondSuccessor} from "../web/index.mjs";
const s=[0x3800,0x3400,0,0x3800],d=[0x3400,0x3800,0x3c00,0x3c00],other=[0x8000,1,0x3c00,0];
test("retained first successor and explicit masked second successor",()=>{
 assert.deepEqual(nativeFirstSuccessor(s,d),[0x3900,0x3800,0x3800,0x3c00]);
 assert.deepEqual(nativeSecondSuccessor(s,d,other,0x3c00),{color0:nativeFirstSuccessor(s,d),color1:other});
 assert.deepEqual(nativeSecondSuccessor(s,d,other,0x3800,{covered:false}),{color0:d,color1:other});
 assert.deepEqual(nativeSecondSuccessor(s,d,other,0x3800).color1,other);
 assert.throws(()=>nativeSecondSuccessor(s,d,other,0x4000),RangeError);
 assert.throws(()=>nativeFirstSuccessor([0x7c00,0,0,0],d),RangeError);
});

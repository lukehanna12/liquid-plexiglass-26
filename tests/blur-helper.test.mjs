import test from "node:test";
import assert from "node:assert/strict";
import {nativeMipSelection,nativeMipCaptureBounds,nativeMipSurfaceFlags,nativeBlurCaller} from "../web/index.mjs";
import {value} from "../scripts/blur-helper-cases.mjs";
test("native mip alignment cap and zero input remain distinct from selected level",()=>{
 const m=nativeMipSelection(4096,2048,1000,1000);assert.equal(m.available,12);assert.equal(m.alignment,128);assert.equal(m.level,10);
 const z=nativeMipSelection(512,256,0,0);assert.equal(z.available,1);assert.equal(z.level,0);assert.equal(z.alignment,2);
 assert.equal(nativeMipSurfaceFlags(1,0),130);assert.equal(nativeMipSurfaceFlags(1,1),2);assert.equal(nativeMipSurfaceFlags(1,2),130);
});
test("native capture expansion uses explicit other radius and aligned bounds",()=>{
 assert.deepEqual(nativeMipCaptureBounds(512,256,4,3,[13,-7,85,31]).paddedBounds,[0,-16,112,64]);
 assert.deepEqual(nativeMipCaptureBounds(512,256,4,1000,[-20,2,0,4]).paddedBounds,[-20,2,0,4]);
 assert.deepEqual(nativeMipCaptureBounds(512,256,4,1000,[0,0,256,256]).paddedBounds,[-2816,-2816,5888,5888]);
 const c={helperWidth:128,helperHeight:128,radius:10,otherRadius:12,captureScale:.5,transformScale:1};
 assert.equal(nativeBlurCaller(c).selectedSurfaceScale,.25);assert.equal(nativeBlurCaller({...c,globalMipGate:1}).selectedSurfaceScale,.5);
 // Native Float32 log2 can round a below-threshold product to the power.
 const m=nativeMipSelection(4096,4096,value(0x409fffff),20);
 assert.equal(m.level,3);assert.equal(m.product,value(0x40ffffff));
});

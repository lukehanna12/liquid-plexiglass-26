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

test("helper dimensions use uint32 ABI rather than texture allocation limits",()=>{
 const m=nativeMipSelection(0xffffffff,1,1e8,1e8);
 assert.equal(m.available,29);assert.equal(m.level,27);assert.equal(m.alignment,128);
 assert.deepEqual(nativeMipCaptureBounds(0xffffffff,1,1e8,1e8,[0,0,1,1]).paddedBounds,[-280000000,-280000000,560000128,560000128]);
 assert.throws(()=>nativeMipSelection(0x100000000,1,1,1),RangeError);
 assert.throws(()=>nativeMipSelection(100,100,1e9,1),RangeError);
});

test("explicit cache transport preserves native Float32 before widening and Surface bit7",()=>{
 const c={helperWidth:128,helperHeight:128,radius:2/3,otherRadius:1,captureScale:1/1001,transformScale:8/13};
 const f=Math.fround,a=nativeBlurCaller(c);
 assert.notEqual(f(c.transformScale*c.captureScale),f(c.transformScale*f(c.captureScale)));
 assert.equal(a.captureScale,f(c.captureScale));assert.equal(a.factor,f(c.transformScale*f(c.captureScale)));
 assert.equal(a.blurWord,f(f(c.radius)*f(f(c.transformScale*a.selectedSurfaceScale)*f(1.6))));
 const b=nativeBlurCaller({...c,radius:1000,otherRadius:1000,captureScale:.3,transformScale:2});
 assert.equal(b.surfaceFlags,130);assert.equal(b.selectedSurfaceScale,f(f(.3)*.5));
 assert.throws(()=>nativeBlurCaller({...c,captureScale:1e-100}),/transport exhausted/);
});

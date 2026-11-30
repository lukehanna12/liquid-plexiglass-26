import test from "node:test";
import assert from "node:assert/strict";
import {roiError,replicateRange} from "../benchmarks/offscreen-fidelity.mjs";
test("matched native witness errors preserve ROI and replicate boundaries",()=>{
 const a=Uint8Array.from([1,2,3,255,10,20,30,255]),b=Uint8Array.from([255,255,255,255,13,24,30,255]);
 assert.deepEqual(roiError(a,b,2,1,[1,0,1,1]),{rgbChannels:3,maeCodes:7/3,rmseCodes:Math.sqrt(25/3),maxCodeError:4});
 assert.deepEqual(replicateRange(a,[a,b],2,1,[1,0,1,1]).rmseRange,[0,Math.sqrt(25/3)]);
 assert.throws(()=>roiError(a,b,2,1,[2,0,1,1]));
 assert.throws(()=>replicateRange(a,[a],2,1,[1,0,1,1]));
 b[7]=0;assert.throws(()=>roiError(a,b,2,1,[1,0,1,1]));
});

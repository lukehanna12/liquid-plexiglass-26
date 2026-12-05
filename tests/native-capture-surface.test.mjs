import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {nativeCaptureSurfaceDescriptor,nativeCaptureDescriptor,nativeMipSelection,nativeResolvedBlur} from "../web/index.mjs";
const base={rawLayerScale:.5,preMipmapScale:.5,radius:4,otherRadius:12,readbackAffine:[1,0,0,1],surfaceFlags:130};
test("surface-entry guards and actual copied rectangle width plus separately loaded height",()=>{
 const surface={gateWords:[3,1],heightWord:31,bounds:[13,-7,85,31]};
 const a=nativeCaptureSurfaceDescriptor({...base,surface});
 assert.deepEqual(a,{...nativeCaptureDescriptor({...base,helperWidth:85,helperHeight:31,bounds:surface.bounds}),preMipmapScale:.5});
 const reset=nativeCaptureSurfaceDescriptor({...base,surface,preMipmapScale:1});
 assert.equal(reset.captureScale,.5);assert.equal(reset.radiusOperand,a.radiusOperand);assert.deepEqual(reset.paddedBounds,a.paddedBounds);
 assert.equal(reset.selectedSurfaceScale,.5);assert.equal(reset.blurWord,nativeResolvedBlur(4,{readbackAffine:base.readbackAffine,preMipmapScale:1,surfaceFlags:130}).blurWord);
 assert.notEqual(reset.blurWord,a.blurWord);
 assert.throws(()=>nativeCaptureSurfaceDescriptor({...base,surface,preMipmapScale:undefined}),RangeError);
 for(const g of [null,{...surface,gateWords:[0,1]},{...surface,gateWords:[1,0]}])assert.equal(nativeCaptureSurfaceDescriptor({...base,surface:g}),null);
 for(const otherRadius of [0,-0,Number.MIN_VALUE])assert.equal(nativeCaptureSurfaceDescriptor({...base,surface,otherRadius}),null);
 assert.throws(()=>nativeCaptureSurfaceDescriptor({...base,surface:{...surface,gateWords:[-1,1]}}),RangeError);
 assert.throws(()=>nativeCaptureSurfaceDescriptor({...base,surface:{...surface,heightWord:0}}),RangeError);
 assert.throws(()=>nativeCaptureSurfaceDescriptor({...base,surface:{...surface,bounds:[0,0,-1,1]}}),RangeError);
 const tiny={gateWords:[1,1],heightWord:1,bounds:[0,0,1,1]};
 const b=nativeCaptureSurfaceDescriptor({...base,surface:tiny,surfaceFlags:2});
 assert.equal(b.available,1);assert.equal(b.level,0);
 // The instruction loads height separately before copying the bounds.
 // Synthetic divergent read words exercise the explicit execution-state API.
 const alternate={...tiny,heightWord:64};
 const c=nativeCaptureSurfaceDescriptor({...base,surface:alternate});
 assert.ok(c.available>1);assert.equal(c.surfaceFlags,130);
 assert.deepEqual(c,{...nativeCaptureDescriptor({...base,helperWidth:1,helperHeight:64,bounds:tiny.bounds}),preMipmapScale:.5});
});
const value=s=>Buffer.from(s,"hex").readFloatLE();
const rows=readFileSync(new URL("../evidence/qualification/native-capture-grid/surface-helper-words.tsv",import.meta.url),"utf8").trim().split("\n");
test("160 retained native helper input dimension words and same-Surface flag branches",()=>{
 assert.equal(rows.length,160);
 for(const row of rows){
  const [group,run,k,w,h,s0,s1,available,level,flag]=row.split("\t");
  const a=nativeMipSelection(+w,+h,value(s0),value(s1));
  assert.equal(a.available,+available,row);assert.equal(a.level,+level,row);assert.equal(a.surfaceFlags,+flag,row);
 }
});

import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {nativeCaptureScale,nativeCaptureDescriptor,nativeResolvedBlur,nativeMipCaptureBounds} from "../web/index.mjs";
const witness=JSON.parse(readFileSync(new URL("../evidence/qualification/native-capture-descriptor/cache-mipmap.json",import.meta.url)));
const f32=s=>Buffer.from(s,"hex").readFloatLE();
const word=x=>{const b=Buffer.alloc(4);b.writeFloatLE(x);return b.toString("hex");};
test("retained actual capture/cache/Surface scale joins",()=>{
 assert.equal(witness.rows.length,20);
 for(const r of witness.rows){
  assert.equal(r.surface_pointer,r.consumer_surface_pointer);
  assert.equal(r.cache_pointer,r.consumer_cache_pointer);
  assert.equal(r.same_thread,true);
  const scale=nativeCaptureScale(f32(r.raw_layer_scale_f32_le),r.capture_control_u32);
  assert.equal(word(scale),r.capture_after_control_f32_le);
  assert.equal(word(scale),r.mipmap_scale_before_f32_le);
  const out=nativeResolvedBlur(1,{readbackAffine:[1,0,0,1],preMipmapScale:scale,surfaceFlags:r.surface_flag_u16});
  assert.equal(word(out.selectedSurfaceScale),r.consumer_selected_f32_le);
 }
});
test("resolved scale instruction branches and input domain",()=>{
 for(const [raw,ctl,w] of [[-4,0,.01],[0,0,.01],[.005,0,.01],[.25,0,.25],[.5,0,.5],[2,0,1],[.5,3,1/3],[.25,0xffffffff,1/4294967296]])assert.equal(nativeCaptureScale(raw,ctl),Math.fround(w));
 for(const [raw,ctl] of [[NaN,0],[Infinity,0],[1e100,0],[".5",0],[.5,-1],[.5,1.5],[.5,0x100000000]])assert.throws(()=>nativeCaptureScale(raw,ctl),RangeError);
});
test("resolved crop and scale composition, not inferred texture allocation",()=>{
 const base={rawLayerScale:.5,helperWidth:512,helperHeight:256,bounds:[13,-7,85,31],radius:4,otherRadius:12,readbackAffine:[1,0,0,1],surfaceFlags:130};
 const a=nativeCaptureDescriptor(base);
 assert.deepEqual(a.paddedBounds,[-32,-32,160,96]);
 assert.equal(a.captureScale,.5);assert.equal(a.selectedSurfaceScale,.25);
 assert.equal(a.blurWord,nativeResolvedBlur(4,{readbackAffine:base.readbackAffine,preMipmapScale:.5,surfaceFlags:130}).blurWord);
 const b=nativeCaptureDescriptor({...base,rawLayerScale:.25,surfaceFlags:2});
 assert.deepEqual(b.paddedBounds,[0,-16,112,64]);
 assert.equal(b.selectedSurfaceScale,.25);
 assert.notDeepEqual(a.paddedBounds,b.paddedBounds);
 const c=nativeCaptureDescriptor({...base,globalMipGate:1,surfaceFlags:2});
 assert.deepEqual(c.paddedBounds,a.paddedBounds);assert.equal(c.selectedSurfaceScale,.5);
 const d=nativeCaptureDescriptor({...base,bounds:[-20,2,0,4]});
 assert.deepEqual(d.paddedBounds,[-20,2,0,4]);
 assert.throws(()=>nativeCaptureDescriptor({...base,surfaceFlags:2}),RangeError);
 const transformed=nativeCaptureDescriptor({...base,readbackAffine:[1,0,1,1]});
 assert.equal(transformed.transformScale,Math.sqrt(2));
 assert.deepEqual(transformed.paddedBounds,nativeMipCaptureBounds(512,256,transformed.radiusOperand,transformed.otherOperand,base.bounds).paddedBounds);
 assert.deepEqual(nativeCaptureDescriptor({...base,viewportDensity:4}),a);
});

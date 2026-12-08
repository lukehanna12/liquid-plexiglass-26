import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import test from "node:test";
import assert from "node:assert/strict";
import * as api from "../web/index.mjs";
import {rows,replay,frameCases} from "../scripts/native-window-state-fixtures.mjs";
const fields=["blurRadius","innerAmount","innerHeight","outerAmount","outerHeight","bleedAmount","bleedHeight","bleedBlurRadius","bleedOpacity","shadowAmount","shadowHeight","shadowRadius","shadowBlurRadius","shadowOpacity","shadowVibrancyContribution","sdrShadowOpacity","blurDistance0","blurDistance4"];
const values=m=>[...fields.map(k=>m.filter[k]),m.refractionDistance0,m.refractionDistance1,...m.blurDistances.slice(1,4),...m.blurOpacities,m.refractionOpacity,...m.sdrGradientDistances,Number(m.sdrHoldingToneEnabled),m.sdrHoldingToneWhite,m.shadowDistanceOffset,m.faceOpacity,...m.bleedDistances,Number(m.clampPreserveHue),m.maxHeadroom];
const f64=v=>{const b=Buffer.alloc(8);b.writeDoubleLE(v);return b.toString("hex");};
const matrixHex=m=>{const b=Buffer.alloc(80);m.forEach((x,i)=>b.writeFloatLE(x,i*4));return b.toString("hex");};
test("retained and independent native owned state, all scalar and matrix words",()=>{
 const retained=rows("retained");assert.equal(retained.length,286);
 for(const [s,i,style,scheme,active,d,...words] of retained){
  const q=api.nativeMaterialScalars(style,scheme,active==="1"?"active":"inactive",+d,+d,2);
  assert.deepEqual(values(q).map(f64),words.slice(0,39),s+"/"+i);
  const fg=api.windowGlassForeground({style,scheme,active:active==="1"});
  assert.equal(matrixHex(fg.vibrancy),words[39]);assert.equal(fg.vibrancyOpacity,+active);
 }
 const cases=replay(api,rows("state"));assert.equal(cases.length,567);
 for(const {suite,index,style,d,state,words} of cases){
  const q=api.nativeWindowStateScalars(state,style,d,d);
  assert.deepEqual(values(q).map(f64),words.slice(0,39),suite+"/"+index);
  const fg=api.nativeWindowStateForeground(state,style);
  assert.equal(matrixHex(fg.vibrancy),words[39]);assert.equal(fg.vibrancyOpacity,Number(state.committed.active));
  if(d===48){
   const b=api.nativeWindowStateBinding(state,{style,size:[240,48]});
   assert.deepEqual(b.bytes,api.nativeWindowCapturedBinding({style,...state.committed}).bytes);
  }
 }
 assert.ok(frameCases(cases).length>20);
});
test("explicit commit guard, independent scheme and key/main, stale interruption",()=>{
 const o={appActive:true,frontmost:true,key:true,main:true,visible:true,scheme:"dark",displayScale:2};
 let s=api.nativeWindowMaterialState(o);
 assert.deepEqual(api.requestNativeWindowMaterial(s,{...o,key:false}),s);
 s=api.requestNativeWindowMaterial(s,{...o,key:false,main:false});
 assert.equal(s.committed.active,true);
 const old=s.revision;
 s=api.requestNativeWindowMaterial(s,{...o,scheme:"light"});
 assert.deepEqual(api.commitNativeWindowMaterial(s,old).committed,{active:true,scheme:"dark"});
 s=api.commitNativeWindowMaterial(s,s.revision);
 assert.deepEqual(s.committed,{active:true,scheme:"light"});
 assert.ok(Object.isFrozen(s.committed)&&Object.isFrozen(s.requested));
 assert.throws(()=>api.nativeWindowMaterialState({...o,displayScale:1.5}),/qualified/);
 assert.throws(()=>api.nativeWindowMaterialState({...o,frontmost:false}),/qualified/);
 assert.throws(()=>api.nativeWindowMaterialState({...o,main:false}),/qualified/);
 assert.throws(()=>api.nativeWindowMaterialState({...o,appActive:false,frontmost:false}),/qualified/);
 assert.throws(()=>api.nativeWindowStateBinding(s,{style:"clear",size:[160,72]}),/geometry/);
 assert.throws(()=>api.commitNativeWindowMaterial(s,s.revision+1));
 assert.throws(()=>api.requestNativeWindowMaterial({...s,revision:Number.MAX_SAFE_INTEGER},{...o,scheme:"dark"}));
});
test("physical state replay source-bound receipt",()=>{
 const r=JSON.parse(readFileSync(new URL("../evidence/qualification/native-window-state-v1/physical-gpu.json",import.meta.url)));
 assert.equal(r.native,true);assert.equal(r.adapter.vendor,"apple");assert.equal(r.adapter.isFallbackAdapter,false);
 assert.ok(r.frames>40&&r.maxAbsoluteError<2e-4&&r.changedFrames>0);
 for(const [p,h] of Object.entries(r.sourceSHA256))assert.equal(createHash("sha256").update(readFileSync(new URL("../"+p,import.meta.url))).digest("hex"),h,p);
});

import assert from "node:assert/strict";
import test from "node:test";
import * as api from "../web/index.mjs";
import {fixture,frameCases,makeFrame} from "../scripts/native-window-appearance-fixtures.mjs";
const data=fixture();
const hex=a=>Buffer.from(a).toString("hex");
const f32=x=>{const b=Buffer.alloc(4);b.writeFloatLE(x);return b.toString("hex")};
const f64=x=>{const b=Buffer.alloc(8);b.writeDoubleLE(x);return b.toString("hex")};
const matrix=m=>[m.white,m.black,m.saturation,...m.premultipliedFill].map(f32).join("");
const fields=["blurRadius","innerAmount","innerHeight","outerAmount","outerHeight","bleedAmount","bleedHeight","bleedBlurRadius","bleedOpacity","shadowAmount","shadowHeight","shadowRadius","shadowBlurRadius","shadowOpacity","shadowVibrancyContribution","sdrShadowOpacity","blurDistance0","blurDistance4"];
const values=m=>[...fields.map(k=>m.filter[k]),m.refractionDistance0,m.refractionDistance1,...m.blurDistances.slice(1,4),...m.blurOpacities,m.refractionOpacity,...m.sdrGradientDistances,Number(m.sdrHoldingToneEnabled),m.sdrHoldingToneWhite,m.shadowDistanceOffset,m.faceOpacity,...m.bleedDistances,Number(m.clampPreserveHue),m.maxHeadroom];
const state=(r,active=r.active)=>api.nativeWindowMaterialState({appActive:true,frontmost:true,key:active,main:active,visible:true,scheme:r.scheme,displayScale:2});
const opts=r=>({style:r.style,dimension:r.dimension,feedback:r.q===null?null:{luminance:r.q,...(r.freshMount?{freshMount:true}:{branch:r.branch}),shadowFillAlpha:r.shadowAlpha,inactiveFaceBlack:r.inactiveFaceBlack}});
test("retained and fresh resolved white -> clamp pairs",()=>{
 assert.equal(data.clamps.length,62);
 for(const [w,c] of data.clamps)assert.equal(f32(api.nativeWindowFaceClamp(w)),f32(c),String(w));
});
test("state/material/face/shadow/bleed and existing scalar joins",()=>{
 assert.equal(data.rows.length,97);assert.equal(data.bindings.length,8);
 for(const r of [...data.rows,...data.bindings]){
  const s=state(r),o=opts(r),a=api.nativeWindowResolvedAppearance(s,o);
  assert.equal(a.branch,r.branch,r.id);
  for(const k of ["face","shadow","bleed"])assert.equal(matrix(a[k]),r[k],r.id+":"+k);
  assert.equal(f32(a.clamp),r.clamp,r.id);assert.equal(f32(a.rawShadowAlpha),r.rawShadow,r.id);
  assert.equal(a.bleedDarken,r.darken,r.id);
  assert.equal(a.foreground.vibrancy.map(f32).join(""),r.vibrancy,r.id);
  assert.equal(a.foreground.vibrancyOpacity,Number(r.active),r.id);
  assert.deepEqual(values(a.scalars).map(f64),r.scalar,r.id);
  const bytes=r.capture?Uint8Array.from(Buffer.from(r.capture,"hex")):new Uint8Array(264);
  const before=hex(bytes),b=api.nativeWindowAppearanceBytes(bytes,"sdf264",s,o,2.2);
  assert.equal(hex(bytes),before,"mutated input");
  for(const [i,offset] of [128,152,176].entries())assert.equal(hex(b.slice(offset,offset+24)),r.rows[i],r.id);
  if(r.capture)assert.equal(hex(b),r.capture,r.id);
  else for(let i=0;i<b.length;i++)if(!(i>=128&&i<200||i>=204&&i<208||i>=232&&i<236||i>=248&&i<250))assert.equal(b[i],0,r.id+" opaque "+i);
 }
});
test("full explicit binding, alternate geometry, original-source controls",()=>{
 const cases=frameCases(api,data);assert.equal(cases.length,97);
 for(const c of cases){
  const {binding}=makeFrame(api,c);
  for(const [i,offset] of [128,152,176].entries())assert.equal(hex(binding.bytes.slice(offset,offset+24)),c.r.rows[i],c.r.id);
 }
});
test("preserve prior guards and explicit unknowns",()=>{
 const r=data.rows.find(x=>x.q===.5&&x.branch==="dark"&&x.active),s=state(r);
 assert.throws(()=>api.nativeWindowResolvedAppearance(s,{style:"regular",dimension:48}));
 assert.throws(()=>api.nativeWindowResolvedAppearance(s,{style:"regular",dimension:64.25}));
 assert.throws(()=>api.nativeWindowResolvedAppearance(s,{style:"regular",dimension:48,feedback:{luminance:.501,branch:"dark"}}));
 assert.throws(()=>api.nativeWindowResolvedAppearance(s,{style:"regular",dimension:48,feedback:{luminance:.5,branch:"light"}}));
 assert.throws(()=>api.nativeWindowResolvedAppearance(state(r,false),{style:"regular",dimension:48,feedback:{luminance:.5,branch:"dark"}}));
 assert.throws(()=>api.nativeWindowResolvedAppearance(s,{style:"clear",dimension:48,feedback:{luminance:.5,branch:"dark"}}));
 assert.throws(()=>api.nativeWindowFaceClamp(1.2));
 assert.throws(()=>api.nativeFaceMatrix(Math.fround(1.15),0,1,[0,0,0,0]));
});

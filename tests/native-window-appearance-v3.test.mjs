import assert from "node:assert/strict";
import test from "node:test";
import * as api from "../web/index.mjs";
import {readFileSync} from "node:fs";
import {frameCases,makeFrame} from "../scripts/native-window-appearance-fixtures.mjs";
const fixture=JSON.parse(readFileSync(new URL("../evidence/qualification/native-window-appearance-v3/fixtures.json",import.meta.url),"utf8"));
const f32=x=>{const b=Buffer.alloc(4);b.writeFloatLE(x);return b.toString("hex")};
const f64=x=>{const b=Buffer.alloc(8);b.writeDoubleLE(x);return b.toString("hex")};
const matrix=m=>[m.white,m.black,m.saturation,...m.premultipliedFill].map(f32).join("");
const fields=["blurRadius","innerAmount","innerHeight","outerAmount","outerHeight","bleedAmount","bleedHeight","bleedBlurRadius","bleedOpacity","shadowAmount","shadowHeight","shadowRadius","shadowBlurRadius","shadowOpacity","shadowVibrancyContribution","sdrShadowOpacity","blurDistance0","blurDistance4"];
const values=m=>[...fields.map(k=>m.filter[k]),m.refractionDistance0,m.refractionDistance1,...m.blurDistances.slice(1,4),...m.blurOpacities,m.refractionOpacity,...m.sdrGradientDistances,Number(m.sdrHoldingToneEnabled),m.sdrHoldingToneWhite,m.shadowDistanceOffset,m.faceOpacity,...m.bleedDistances,Number(m.clampPreserveHue),m.maxHeadroom];
test("59 active/inactive graph checkpoints with independently observed or controlled neutral targets",()=>{
 const cases=frameCases(api,fixture);
 assert.equal(cases.length,59);
 for(const c of cases){
  const {r,s,options}=c,a=api.nativeWindowResolvedAppearance(s,options);
  assert.equal(a.branch,r.branch,r.id);
  for(const k of ["face","shadow","bleed"])assert.equal(matrix(a[k]),r[k],r.id+":"+k);
  assert.equal(f32(a.clamp),r.clamp);
  assert.equal(f32(a.rawShadowAlpha),r.rawShadow);
  assert.equal(a.bleedDarken,r.darken);
  assert.equal(a.foreground.vibrancy.map(f32).join(""),r.vibrancy);
  assert.equal(a.foreground.vibrancyOpacity,Number(r.active));
  assert.deepEqual(values(a.scalars).map(f64),r.scalar);
  const {binding}=makeFrame(api,c);
  for(const [i,offset] of [128,152,176].entries())assert.equal(Buffer.from(binding.bytes.slice(offset,offset+24)).toString("hex"),r.rows[i],r.id);
 }
});
test("old explicit fallback retained, automatic q=.5 limited to observed dimensions",()=>{
 const s=api.nativeWindowMaterialState({appActive:true,frontmost:true,key:false,main:false,visible:true,scheme:"dark",displayScale:2});
 const feedback={luminance:.5,branch:"dark"};
 for(const dimension of [48,52]){
  const o={style:"regular",dimension,feedback};
  assert.equal(f32(api.nativeWindowResolvedAppearance(s,o).face.black),"cccccc3e");
  assert.equal(f32(api.nativeWindowResolvedAppearance(s,{...o,feedback:{...feedback,inactiveFaceBlack:Math.fround(.4)}}).face.black),f32(.4));
 }
 assert.throws(()=>api.nativeWindowResolvedAppearance(s,{style:"regular",dimension:49,feedback}));
});

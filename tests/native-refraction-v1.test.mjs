import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {resolveNativeMaterialBackgroundBindingV1,unpackNativeBindingV1,evaluateAirBackground,AirMipSource,nativeMaterialScalars} from "../web/index.mjs";
import {filterInputs} from "../scripts/resolved-filter-fixtures.mjs";
const rows=JSON.parse(readFileSync(new URL("../evidence/qualification/native-refraction-v1/active-handoff/bindings.json",import.meta.url)));
const refraction=b=>Buffer.concat([b.subarray(64,88),b.subarray(240,242),b.subarray(256,258)]).toString("hex");
test("bounded active material producer automatically writes exact optical operands into existing renderer binding",()=>{
 let count=0,active=0;
 for(const r of rows){
  const b=unpackNativeBindingV1(Buffer.from(r.hex,"hex"),"sdf264"),ctx={style:r.style,scheme:r.scheme,profile:r.profile,minDimension:r.dimension,maxDimension:r.dimension,displayScale:r.scale};
  // Explicit diagnostic remaining context, not an inferred original source.
  const got=resolveNativeMaterialBackgroundBindingV1(b,{...filterInputs(0),layout:"sdf264",sourceDimensions:[2,2],gamma:1,clamp:1},ctx);
  assert.equal(refraction(got.bytes),r.refractionHex,r.id);
  assert.equal(got.uniforms.outerOpacity>0,r.activeOuter,r.id);
  const m=nativeMaterialScalars(ctx.style,ctx.scheme,ctx.profile,ctx.minDimension,ctx.maxDimension,ctx.displayScale);
  assert.deepEqual(got.uniforms.blurWeights,[1,...m.blurOpacities.slice(1,4).map((v,i)=>Math.fround(m.blurOpacities[i]-v))]);
  const source=new AirMipSource([{width:2,height:2,values:[.25,.5,.75,1,.75,.5,.25,1,.25,.25,.25,1,.75,.75,.75,1]}]);
  const coords=[];
  const point={uv:[.5,.5],normal:[.75,-.5],distance:-.75,shadowDistance:0,coverage:1,shadowShapeOpacity:0};
  const out=evaluateAirBackground(point,got.uniforms,(uv,lod)=>{coords.push([uv,lod]);return source.sample(uv,lod);},got.bleed);
  assert.equal(coords.length,r.activeOuter?2:1);
  assert.ok(out.rgba.every(Number.isFinite));
  if(r.activeOuter){assert.notDeepEqual(coords[0][0],coords[1][0]);active++;}
  count+=28;
 }
 assert.equal(count,560);assert.equal(active,10);
});
test("material binding rejects unresolved activation and scale",()=>{
 const b=unpackNativeBindingV1(Buffer.from(rows[0].hex,"hex"),"sdf264"),q={...filterInputs(0),layout:"sdf264"};
 const ctx={style:"regular",scheme:"dark",profile:"active",minDimension:48,maxDimension:48,displayScale:2};
 assert.throws(()=>resolveNativeMaterialBackgroundBindingV1(b,q,{...ctx,profile:"unknown"}));
 assert.throws(()=>resolveNativeMaterialBackgroundBindingV1(b,q,{...ctx,displayScale:1.5}));
});
test("physical coordinate and material-consumer receipt retains explicit limits",async()=>{
 const {createHash}=await import("node:crypto");
 const e=JSON.parse(readFileSync(new URL("../evidence/qualification/native-refraction-v1/webgpu-apple.json",import.meta.url)));
 assert.equal(e.native,true);assert.equal(e.adapter.vendor,"apple");assert.equal(e.adapter.isFallbackAdapter,false);
 assert.equal(e.shaderSHA256,createHash("sha256").update(readFileSync(new URL("../native/refraction-v1/coordinate-reference.wgsl",import.meta.url))).digest("hex"));
 assert.equal(e.exact,16128);assert.equal(e.words,16128);assert.deepEqual(e.residuals,[]);
 assert.equal(e.production.bindings,20);assert.equal(e.production.active,10);assert.equal(e.production.points,260);
 assert.equal(e.production.maxNormalized,0);assert.ok(e.production.maxCPU<2e-4);
 assert.match(e.scope,/not native Glass lowering/);
});

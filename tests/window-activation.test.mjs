import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {Glass,glassEffect,prepareVectorPath,inactiveWindowProfile,inactiveWindowUniforms,nativeWindowCapturedBinding,nativeFaceMatrix,windowActivationState,requestWindowActivation,commitWindowActivation,windowAppearanceWeight,windowGlassForeground,windowGlassForegroundQuery,windowGlassForegroundLayer,renderInactiveWindowFrame,renderWindowGlassFrame,renderAirFrame} from "../web/index.mjs";
import {makeSource,controls} from "../demo/air-fixtures.mjs";
const receipt=JSON.parse(readFileSync(new URL("../evidence/qualification/window-activation/receipt.json",import.meta.url)));
const captures=JSON.parse(readFileSync(new URL("../evidence/qualification/window-activation/bindings.json",import.meta.url)));
const sourceRect=[-16,-16,320,160],source=makeSource(),view={width:5,height:4,origin:[1,22],samples:2};
const graph=d=>d.graph.flatMap(x=>x.filters).find(x=>x.type==="glassBackground").inputs;
const faceOf=d=>{const a=graph(d),f=a.inputFaceColorMatrixFillColor.components;return {white:a.inputFaceColorMatrixWhite,black:a.inputFaceColorMatrixBlack,saturation:a.inputFaceColorMatrixSaturation,premultipliedFill:[...f.slice(0,3).map(v=>v*f[3]),f[3]]};};
const surface=(style,scheme,rect=[0,0,240,48],shape="capsule")=>glassEffect({rect,shape,glass:new Glass({style,scheme})});
const sha=b=>createHash("sha256").update(b).digest("hex");
test("owned native window state and optical endpoint controls",()=>{
 assert.equal(receipt.runs.length,22);
 let observations=0;
 for(const run of receipt.runs){
  const rows=run.observations;assert.equal(rows.length,13);observations+=rows.length;
  for(const d of rows){assert.equal(d.appActive,true,run.id);assert.equal(d.key,d.stage!=="inactive",run.id);assert.equal(d.main,d.key,run.id);assert.ok(d.elapsed>=0);assert.ok(d.graph.every(g=>g.animations.length===0));}
  const a=graph(rows[0]),b=graph(rows[6]),c=graph(rows.at(-1));
  assert.equal(a.inputInnerRefractionAmount,b.inputInnerRefractionAmount);
  assert.equal(a.inputInnerRefractionHeight,b.inputInnerRefractionHeight);
  for(const k of ["OuterRefractionAmount","OuterRefractionHeight","RefractionOpacity","ShadowOpacity","ShadowRadius","SDRShadowOpacity","SDRGradientDistance0","SDRGradientDistance1"])assert.equal(b["input"+k],0,run.id+" "+k);
  assert.equal(b.inputSDRHoldingToneEnabled,false);assert.equal(b.inputSDRHoldingToneWhite,1);assert.equal(b.inputClamp,1);
  assert.equal(b.inputFaceColorMatrixSaturation,1);assert.equal(b.inputFaceOpacity,1);
  for(let i=0;i<5;i++){assert.equal(b["inputBlurDistance"+i],0);assert.equal(b["inputBlurOpacity"+i],1);}
  assert.equal(c.inputOuterRefractionAmount,a.inputOuterRefractionAmount);
  const p=inactiveWindowProfile({style:rows[0].style,scheme:rows[0].scheme,size:rows[0].size,face:faceOf(rows[6])});
  assert.ok(Math.abs(p.blurRadius-b.inputBlurRadius)<1e-12,run.id);
  const vibrancy=d=>d.graph.filter(g=>g.class==="CASDFLayer"&&g.filters.some(f=>f.type==="vibrantColorMatrix")).at(-1);
  assert.equal(vibrancy(rows[6]).opacity,0);assert.equal(vibrancy(rows.at(-1)).opacity,1);
 }
 assert.equal(observations,286);
});
test("exact native central bindings and independent face constructor",()=>{
 assert.equal(captures.runs.length,8);let joins=0;
 for(const r of captures.runs){
  const b=nativeWindowCapturedBinding(r);assert.equal(b.bytes.length,264);assert.equal(sha(b.bytes),r.central.sha256);assert.equal(Buffer.from(b.bytes).toString("hex"),r.central.hex);
  assert.equal(r.trace.errors.length,0);assert.equal(r.trace.pending,0);joins+=r.trace.rows.length;
  for(const row of r.trace.rows)assert.equal(sha(Buffer.from(row.hex,"hex")),row.sha256);
  assert.equal(b.uniforms.complex,true);
  const raw=b.bytes;raw.fill(0);assert.equal(sha(b.bytes),r.central.sha256);
  if(!r.active){
   const q=nativeFaceMatrix(faceOf(r.observation));assert.equal(q.nativeFaceBinding,Buffer.from(b.bytes.slice(128,152)).toString("hex"));
   assert.deepEqual(b.uniforms.blurWeights,[1,0,0,0]);assert.equal(b.uniforms.outerOpacity,0);assert.equal(b.uniforms.shadowOpacity,0);assert.equal(b.uniforms.holdingOpacity,0);
   const a=inactiveWindowUniforms(surface(r.style,r.scheme),{sourceRect,face:faceOf(r.observation)});
   assert.deepEqual(a.faceRows,b.uniforms.faceRows);assert.equal(a.blurWord,b.uniforms.blurWord);
  }else assert.deepEqual(b.uniforms.blurWeights,[1,.5,0,-.5]);
 }
 assert.equal(joins,152);
});
test("fallback controls agree with native matched geometry and profile; explicit adaptive override",()=>{
 for(const id of ["appkit-dark","appkit-light","clear-dark","clear-light","dark-width-100-height-100","light-width-100-height-100","dark-width-320-height-64","light-width-240-height-65"]){
  const d=receipt.runs.find(r=>r.id===id).observations[6],p=inactiveWindowProfile({style:d.style,scheme:d.scheme,size:d.size});
  assert.deepEqual(p.face,faceOf(d),id);
 }
 const d=receipt.runs.find(r=>r.id==="dark-gray-0.1").observations[6],face=faceOf(d);
 const p=inactiveWindowProfile({style:"regular",scheme:"dark",size:d.size,face});
 assert.deepEqual(p.face,face);face.premultipliedFill[3]=0;assert.notEqual(p.face.premultipliedFill[3],0);
 assert.ok(Object.isFrozen(p.faceRows));assert.throws(()=>inactiveWindowProfile({style:"identity",scheme:"dark",size:[10,10]}));
});
test("native graph visibility and host transaction commit, including interruption",()=>{
 let s=windowActivationState();s=requestWindowActivation(s,false);assert.equal(s.committedActive,true);const stale=s.revision;
 s=requestWindowActivation(s,true);s=commitWindowActivation(s,stale);assert.equal(s.committedActive,true);
 s=requestWindowActivation(s,false);s=commitWindowActivation(s,s.revision);assert.equal(s.committedActive,false);
 s=requestWindowActivation(s,true);s=commitWindowActivation(s,s.revision);assert.equal(s.committedActive,true);
 assert.throws(()=>commitWindowActivation(s,s.revision+1));assert.throws(()=>requestWindowActivation({...s,revision:Number.MAX_SAFE_INTEGER},false));
 assert.equal(windowAppearanceWeight(true,false,.25),.25);assert.equal(windowAppearanceWeight(false,true,.25),.75);
 const r=receipt.runs.find(r=>r.id==="dark-tint").observations[6],fg=windowGlassForeground({style:"regular",scheme:"dark",active:false,tintOpacity:.4});
 const matrixHex=a=>Buffer.from(Float32Array.from(a).buffer).toString("hex");
 const native=r.graph.filter(g=>g.class==="CASDFLayer"&&g.filters.length);
 assert.equal(matrixHex(fg.tintMatrix),native[0].filters[0].inputs.inputColorMatrix);
 assert.equal(matrixHex(fg.vibrancy),native[1].filters[0].inputs.inputColorMatrix);
 const operands={sampled:[.2,.3,.4,1],destination:[.4,.3,.2,1],sourceAlpha:.6,clampLimit:1};
 assert.equal(windowGlassForegroundQuery(fg,"vibrancy",operands),null);
 assert.equal(windowGlassForegroundLayer(fg,"vibrancy",operands),null);
 assert.ok(windowGlassForegroundLayer(fg,"tint",operands).every(Number.isFinite));
});
test("endpoint rendering, optional continuous blend, source immutability and fail-closed budgets",async()=>{
 for(const style of ["regular","clear"])for(const scheme of ["dark","light"]){
  const s=surface(style,scheme),a=nativeWindowCapturedBinding({style,scheme,active:true,sourceRect}),b=nativeWindowCapturedBinding({style,scheme,active:false,sourceRect});
  const options={sourceRect,backend:"cpu",active:a.uniforms,inactive:b.uniforms,activeBleed:a.bleed,inactiveBleed:b.bleed};
  const x=await renderWindowGlassFrame(s,source,view,{...options,inactiveWeight:0});
  const y=await renderWindowGlassFrame(s,source,view,{...options,inactiveWeight:1});
  const z=await renderWindowGlassFrame(s,source,view,{...options,inactiveWeight:.4});
  assert.deepEqual(x.rgba,(await renderAirFrame(s,source,a.uniforms,view,{sourceRect,backend:"cpu",bleed:a.bleed})).rgba);
  assert.deepEqual(y.rgba,(await renderInactiveWindowFrame(s,source,view,{...options,inactive:b.uniforms})).rgba);
  assert.ok(x.rgba.some((v,i)=>Math.abs(v-y.rgba[i])>1e-5));
  assert.ok(z.rgba.every((v,i)=>Math.abs(v-(x.rgba[i]*.6+y.rgba[i]*.4))<1e-7));
  await assert.rejects(renderWindowGlassFrame(s,source,{width:4096,height:4096,samples:1},{...options,inactiveWeight:.5}),/budget/);
  await assert.rejects(renderWindowGlassFrame(s,source,view,{...options,inactiveWeight:NaN}));
 }
 const s=surface("clear","dark",[0,0,100,100],"circle");
 const p=[50.125,49.75];let before;
 for(const magnification of [1,2,100,1e6]){
  const v={width:1,height:1,origin:p.map(x=>x-.5/magnification),magnification,samples:1};
  const a=await renderInactiveWindowFrame(s,source,v,{sourceRect,backend:"cpu"});
  if(before)assert.ok(a.rgba.every((x,i)=>Math.abs(x-before[i])<1e-7));else before=a.rgba;
 }
 const path=prepareVectorPath([[[[-20,-20],[20,-20]],[[20,-20],[20,20]],[[20,20],[-20,20]],[[-20,20],[-20,-20]]]]);
 const vector=glassEffect({rect:[0,0,40,40],shape:"path",path,glass:Glass.regular.tint([1,0,0,.4]).interactive()});
 assert.ok((await renderInactiveWindowFrame(vector,source,{width:1,height:1,origin:[20,20],samples:1},{sourceRect,backend:"cpu"})).rgba.every(Number.isFinite));
 const invalid={...controls().uniforms[0],blurDistances:[0,0,0,0]};
 await assert.rejects(renderWindowGlassFrame(s,source,view,{sourceRect,active:invalid,backend:"cpu"}));
});

test("window evidence and replay inputs have a source-bound integrity manifest",()=>{
 const manifest=JSON.parse(readFileSync(new URL("../evidence/qualification/window-activation/manifest.json",import.meta.url)));
 assert.equal(manifest.schema,1);
 // Preserve the historical window receipt against its actual tested bytes.
 // The later oracle-clock-binding overlay is independently checked by the
 // release-baseline, source-provenance and current endpoint parity tests.
 const prior={"web/air-optics.wgsl":"benchmarks/baselines/native-source-v1/web-air-optics.wgsl.prior","web/window-appearance.mjs":"benchmarks/baselines/stable-interface/web-window-appearance.mjs.prior","web/air-optics-gpu.mjs":"benchmarks/baselines/window-activation/web-air-optics-gpu.mjs.reviewed","rust/window_appearance.rs":"benchmarks/baselines/oracle-window-scale/rust-window_appearance.rs.prior","web/air-optics.mjs":"benchmarks/baselines/oracle-clock-binding/web-air-optics.mjs.prior","rust/air_optics.rs":"benchmarks/baselines/oracle-clock-binding/rust-air_optics.rs.prior"};
 for(const [path,digest] of Object.entries(manifest.sha256))assert.equal(sha(readFileSync(new URL("../"+(prior[path]??path),import.meta.url))),digest,path);
 const gpu=JSON.parse(readFileSync(new URL("../evidence/qualification/window-activation/apple-m2.json",import.meta.url)));
 assert.equal(gpu.native,true);assert.equal(gpu.adapter.isFallbackAdapter,false);assert.equal(gpu.frames,25);assert.equal(gpu.foregroundCases,12);assert.ok(gpu.maxAbsoluteError<1e-6);
});

test("inactive window preserves resolved Double transform product",()=>{
 const f=Math.fround,transformScale=1/13,selectedSurfaceScale=f(1/101);
 const got=inactiveWindowUniforms(surface("regular","dark"),{sourceRect,transformScale,selectedSurfaceScale});
 const expected=f(2*f(f(transformScale*selectedSurfaceScale)*f(1.6)));
 const former=f(2*f(f(f(transformScale)*selectedSurfaceScale)*f(1.6)));
 assert.notEqual(expected,former);
 assert.equal(got.blurWord,expected);
 assert.equal(got.blurWord,0.0024371666368097067);
});

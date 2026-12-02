import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {Glass,glassEffect,ContinuousScene,decodeSRGB,resolveSceneMaterial,nativeRegularCapsuleEffect,nativeFaceMatrix,renderReference,renderRebasedReference,sample,GlassEffectContainer,renderContainerReference} from "../web/index.mjs";
const rows=readFileSync(new URL("../evidence/qualification/adaptive-lattice/half-rows.txt",import.meta.url),"utf8").trim().split("\n");
const grayCodes=new Map(readFileSync(new URL("../evidence/qualification/native-gray-working-space/source-codes.txt",import.meta.url),"utf8").trim().split("\n").map(line=>{const [v,r]=line.split(" ").map(Number);return [v,r];}));
const nativeGray=(s,k,v)=>{const c=grayCodes.get(v);assert.notEqual(c,undefined);return glassEffect({...nativeRegularCapsuleEffect(s,k/32),nativeUniformSRGB:[c,c,c]});};
const geometry=JSON.parse(readFileSync(new URL("../evidence/qualification/adaptive-geometry/receipt.json",import.meta.url))).observations;
const scene=(k,f32=false)=>{const v=(f32?Math.fround:x=>x)(decodeSRGB(k/32));return new ContinuousScene(2,2,Array.from({length:4},()=>[v,v,v,1]).flat());};
const surface=(scheme,rect=[0,0,320,64],extra={})=>glassEffect({rect,shape:"capsule",glass:Glass.regular.appearance(scheme),...extra});
test("all 66 observed grayscale material bindings selected automatically on decoded linear source",()=>{
 for(const row of rows){
  const [scheme,level,hex]=row.split(" "),k=Number(level),s=surface(scheme);
  for(const f32 of [false,true]){
   const a=scene(k,f32),resolved=resolveSceneMaterial(s,a);
   assert.equal(resolved.nativeFaceBinding,hex);assert.equal(resolved.projection,"air-background");
   assert.equal(resolveSceneMaterial(s,a),resolved);
   const direct=nativeGray(s,k,k/32);
   assert.deepEqual(sample(s,a,160,32),sample(direct,a,160,32));
   for(const [density,magnification] of [[1,1],[2,8],[8,125000]]){
    const view={width:1,height:1,origin:[160,32],density,magnification,samples:1};
    assert.deepEqual(renderReference(s,a,view),renderReference(direct,a,view));
    assert.deepEqual(renderRebasedReference(s,a,view),renderRebasedReference(direct,a,view));
   }
   const c=new GlassEffectContainer();c.add(s);const d=new GlassEffectContainer();d.add(direct);
   assert.deepEqual(renderContainerReference(c,a,{width:2,height:2,origin:[160,32]}),renderContainerReference(d,a,{width:2,height:2,origin:[160,32]}));
  }
 }
});
test("observed realized capsule geometry selects the measured native-derived rows",()=>{
 let count=0;
 for(const r of geometry.filter(x=>x.frame===7)){
  const f=r.filters[0],size=f.bounds.map(x=>Math.abs(x-Math.round(x))<1e-9?Math.round(x):x),s=surface(r.scheme,[0,0,...size]),a=scene(r.gray*32);
  const fill=f.fillRGBA.map((v,i)=>i===3?v:v*f.fillRGBA[3]);
  const expected=nativeFaceMatrix({white:f.inputFaceColorMatrixWhite,black:f.inputFaceColorMatrixBlack,saturation:f.inputFaceColorMatrixSaturation,premultipliedFill:fill}).nativeFaceBinding;
  assert.equal(resolveSceneMaterial(s,a).nativeFaceBinding,expected,JSON.stringify({size,scheme:r.scheme,gray:r.gray}));count++;
 }
 assert.equal(count,25);
});
test("nonuniform, off-grid, translucent, tinted, interactive, unobserved and explicit routes are not silently classified",()=>{
 const s=surface("light"),a=scene(12),v=decodeSRGB(.375),b=new ContinuousScene(2,1,[v,v,v,1,v,v,v,.5]);
 assert.equal(resolveSceneMaterial(s,b),s);
 const off=decodeSRGB(.3203);assert.equal(resolveSceneMaterial(s,new ContinuousScene(1,1,[off,off,off,1])),s);
 for(const z of [surface("light",[0,0,320,64.25]),surface("dark",[0,0,128,32]),surface("light",[0,0,320,64],{glass:Glass.regular.interactive()}),surface("light",[0,0,320,64],{glass:Glass.regular.tint([.1,.2,.3,.4])}),surface("light",[0,0,320,64],{projection:"air-background"}),surface("light",[0,0,320,64],{union:"u"})])assert.equal(resolveSceneMaterial(z,a),z);
 const changed=scene(24);assert.notEqual(resolveSceneMaterial(s,a).nativeFaceBinding,resolveSceneMaterial(s,changed).nativeFaceBinding);
 assert.equal(a.withOrigin([100,100]).uniformGray,a.uniformGray);
});

test("all 79 settled off-grid native controls use their observed matrix state without inferring a quantizer",()=>{
 const read=p=>JSON.parse(readFileSync(new URL("../evidence/qualification/"+p,import.meta.url)));
 const old=read("adaptive-face/observations.json").series,e=read("adaptive-offgrid/receipt.json");
 const controls=[...old.heldout.observations,...old.boundaries.observations,...e.midpoints,...e.quarterBoundary].filter(r=>r.frame===7&&r.dimension===64);
 assert.equal(controls.length,79);
 const seen=new Map();
 for(const r of controls){
  const f=r.filters[0],fill=f.fillRGBA.map((v,i)=>i===3?v:Math.fround(v*f.fillRGBA[3]));
  const expected=nativeFaceMatrix({white:f.inputFaceColorMatrixWhite,black:f.inputFaceColorMatrixBlack,saturation:f.inputFaceColorMatrixSaturation,premultipliedFill:fill}).nativeFaceBinding;
  const s=surface(r.scheme),k=Array.from({length:33},(_,i)=>i).filter(i=>nativeRegularCapsuleEffect(s,i/32).nativeFaceBinding===expected);
  assert.equal(k.length,1);seen.set(r.scheme+" "+r.gray,k[0]);
  for(const f32 of [false,true]){
   const a=scene(r.gray*32,f32),selected=resolveSceneMaterial(s,a);
   assert.equal(selected.nativeFaceBinding,expected,JSON.stringify({scheme:r.scheme,gray:r.gray,f32}));
   assert.equal(selected.projection,"air-background");
   assert.deepEqual(sample(s,a,160,32),sample(nativeGray(s,k[0],r.gray),a,160,32));
   for(const [density,magnification] of [[1,1],[2,8],[8,125000]]){
    const view={width:1,height:1,origin:[160,32],density,magnification,samples:1};
    assert.deepEqual(renderReference(s,a,view),renderReference(selected,a,view));
   }
  }
 }
 const fixture=readFileSync(new URL("../evidence/qualification/adaptive-offgrid/settled-levels.txt",import.meta.url),"utf8").trim().split("\n");
 assert.equal(fixture.length,seen.size);
 for(const row of fixture){const [scheme,gray,level]=row.split(" ");assert.equal(seen.get(scheme+" "+gray),Number(level));}
 const a=scene(.3203125*32),other=surface("light",[0,0,128,64]);
 assert.equal(resolveSceneMaterial(other,a),other);
});

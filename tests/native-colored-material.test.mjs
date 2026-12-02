import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {Glass,glassEffect,ContinuousScene,decodeSRGB,resolveSceneMaterial,nativeRegularCapsuleEffect,nativeFaceMatrix,nativeRegularCapsuleLatticeBinding,renderReference,renderRebasedReference,sample,GlassEffectContainer,renderContainerReference} from "../web/index.mjs";
const root=new URL("../",import.meta.url),dir=new URL("evidence/qualification/native-colored-material/",root);
const w=JSON.parse(readFileSync(new URL("witness.json",dir)));
const effect=(scheme,rect=[0,0,320,64],extra={})=>glassEffect({rect,shape:"capsule",glass:Glass.regular.appearance(scheme),...extra});
test("native colored materials: repeated native filter words, exact source recognition and logical renderer parity",()=>{
 assert.equal(w.target,"25F80 / Apple M2");assert.equal(w.replicates,2);assert.equal(w.runs.length,32);
 assert.equal(createHash("sha256").update(readFileSync(new URL(w.probe,root))).digest("hex"),w.probeSHA256);
 const unique=new Map(),rows=[];
 for(const r of w.runs){
  assert.equal(r.observations.length,3);
  const o=r.observations.at(-1),f=o.filters[0],a=Math.fround(f.fillRGBA[3]),rgb=[o.gray,o.green,o.blue];
  assert.equal(o.frame,7);assert.equal(o.dimension,64);assert.equal(o.lensWidth,320);assert.equal(f.bounds[1],64);
  const expected=nativeFaceMatrix({white:f.inputFaceColorMatrixWhite,black:f.inputFaceColorMatrixBlack,saturation:f.inputFaceColorMatrixSaturation,premultipliedFill:f.fillRGBA.slice(0,3).map(v=>Math.fround(v*a)).concat(a)}).nativeFaceBinding;
  assert.equal(expected,r.halfRows);assert.equal(nativeRegularCapsuleLatticeBinding(r.level,o.scheme),expected);
  const key=[o.scheme,...rgb].join(" "),prior=unique.get(key);
  if(prior!==undefined)assert.equal(prior,expected);unique.set(key,expected);
  if(r.file.endsWith("-1.jsonl"))rows.push([key,r.level,expected].join(" "));
  for(const cast of [x=>x,Math.fround]){
   const c=rgb.map(x=>cast(decodeSRGB(x))),scene=new ContinuousScene(2,2,Array.from({length:4},()=>[...c,1]).flat());
   assert.deepEqual(scene.uniformRGB,c);assert.equal(scene.uniformGray,null);assert.ok(Object.isFrozen(scene.uniformRGB));assert.equal(scene.withOrigin([9,3]).uniformRGB,scene.uniformRGB);
   const s=effect(o.scheme),selected=resolveSceneMaterial(s,scene),direct=glassEffect({...nativeRegularCapsuleEffect(s,r.level/32),nativeUniformSRGB:rgb.map(v=>Math.round(v*255))});
   assert.equal(selected.nativeFaceBinding,expected);assert.equal(selected.projection,"air-background");
   assert.deepEqual(sample(s,scene,160,32),sample(direct,scene,160,32));
   for(const [density,magnification] of [[1,1],[2,8],[8,125000]]){
    const v={width:1,height:1,origin:[160,32],density,magnification,samples:1};
    assert.deepEqual(renderReference(s,scene,v),renderReference(direct,scene,v));assert.deepEqual(renderRebasedReference(s,scene,v),renderRebasedReference(direct,scene,v));
   }
   const c1=new GlassEffectContainer(),c2=new GlassEffectContainer();c1.add(s);c2.add(direct);
   assert.deepEqual(renderContainerReference(c1,scene,{width:1,height:1,origin:[160,32]}),renderContainerReference(c2,scene,{width:1,height:1,origin:[160,32]}));
  }
 }
 assert.equal(unique.size,16);assert.equal(rows.join("\n")+"\n",readFileSync(new URL("half-rows.txt",dir),"utf8"));
});
test("unobserved color, nonuniform or translucent sources and unobserved geometry retain prior routing",()=>{
 const s=effect("light");
 for(const a of [[.2,.4,.6,1],[1,0,0,.5],[1,0,0,1,0,1,0,1]]){const source=new ContinuousScene(a.length/4,1,a);assert.equal(resolveSceneMaterial(s,source),s);}
 const source=new ContinuousScene(1,1,[1,0,0,1]);
 for(const x of [effect("light",[0,0,128,64]),effect("light",[0,0,320,64],{glass:Glass.regular.interactive()}),effect("light",[0,0,320,64],{union:"u"})])assert.equal(resolveSceneMaterial(x,source),x);
});

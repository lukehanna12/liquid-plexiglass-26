import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {nativeInactiveUniformTintHalf,nativeInactiveUniformTintBytes,nativeInactiveTintBytes,resolvedMaterialColor,Glass,glassEffect,ContinuousScene,sample,renderReference,resolveSceneMaterial} from "../web/index.mjs";
import {decodeSRGB} from "../web/api-core.mjs";
const rows=JSON.parse(readFileSync(new URL("../evidence/qualification/native-tint-v4/replay.json",import.meta.url)));
test("independent exact native byte, half, and resolved temporal source-to-tint words",()=>{
 let count=0;
 for(const r of rows){
  const f=r.format==="byte"?nativeInactiveUniformTintBytes:nativeInactiveUniformTintHalf;
  assert.deepEqual(f(r.options),r.expected,r.case);
  if(r.input){
   const i=r.input,color=resolvedMaterialColor(i.space,i.rgba,i.factors,i.headroom??null);
   assert.equal(color.linearRGBA[3],r.options.color.linearRGBA[3],r.case);
   assert.deepEqual(f({...r.options,color}),r.expected,r.case);
  }
  count+=4;
 }
 assert.equal(count,rows.length*4);
});
test("ordinary public route uses qualified inactive positive tint; no stale state or unauthorized selection",()=>{
 for(const r of rows.filter(x=>x.format==="byte"&&x.options.color).filter((_,i)=>i%11===0)){
  const o=r.options,[w,h]=o.size,scene=new ContinuousScene(1,1,[...o.source.slice(0,3).map(x=>decodeSRGB(x/255)),1]);
  const glass=new Glass({style:o.style,scheme:o.scheme,tint:[.2,.5,.7,o.color.linearRGBA[3]]});
  const descriptor={rect:[20,30,w,h],shape:o.shape,glass,windowActive:false};
  const surface=glassEffect(descriptor),x=20+w/2,y=30+h/2;
  const expected=[...r.expected.slice(0,3).map(x=>decodeSRGB(x/255)),1];
  assert.deepEqual(sample(surface,scene,x,y),expected,r.case);
  const resolved=resolveSceneMaterial(surface,scene);assert.notEqual(resolved,surface);
  const frame=renderReference(surface,scene,{width:1,height:1,origin:[x-.5,y-.5],samples:1});
  assert.deepEqual([...frame],expected.map(Math.fround),r.case);
  assert.equal(resolveSceneMaterial(glassEffect({...descriptor,windowActive:true}),scene).windowActive,true);
  const active=glassEffect({...descriptor,windowActive:true});
  assert.equal(resolveSceneMaterial(active,scene),active);
  const unknown=glassEffect({...descriptor,windowActive:null});assert.equal(resolveSceneMaterial(unknown,scene),unknown);
  const offgrid=new ContinuousScene(1,1,[.123456,.314159,.54321,1]);
  const original=sample(surface,offgrid,x,y);
  assert.deepEqual(sample(resolved,offgrid,x,y),original);
  assert.deepEqual(sample(surface,scene,20,30+h/2),sample(unknown,scene,20,30+h/2));
 }
});

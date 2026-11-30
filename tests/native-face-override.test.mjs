import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {Glass,glassEffect,material,makeQuery,ContinuousScene,renderReference,renderRebasedReference,glassEffectID,glassEffectUnion,GlassEffectContainer,glassEffectTransition} from "../web/index.mjs";
import {decodeFaceHalfRows} from "../web/dashboard-glass-material.js";
const evidence=JSON.parse(readFileSync(new URL("../evidence/qualification/adaptive-face-binding/receipt.json",import.meta.url)));
const bindings=evidence.runs.filter(r=>r.trace.rows.length).map(r=>({scheme:r.scheme,hex:r.trace.rows[0].faceHalfLE}));
const view={width:8,height:8,origin:[150,25],samples:1};
test("explicit measured adaptive half rows survive query, rebasing and rendering",()=>{
 const source=new ContinuousScene(1,1,[.375,.375,.375,1]);
 for(const {scheme,hex} of bindings){
  const options={id:"a",rect:[0,0,320,64],shape:"rectangle",glass:Glass.regular.appearance(scheme)};
  const base=glassEffect(options),adapted=glassEffect({...options,nativeFaceBinding:hex});
  assert.equal(Object.hasOwn(base,"nativeFaceBinding"),false);
  assert.deepEqual(material(adapted).rows,decodeFaceHalfRows(hex));
  assert.deepEqual(Array.from(makeQuery(adapted,154,29).slice(28,40)),decodeFaceHalfRows(hex));
  const a=renderReference(adapted,source,view),b=renderReference(base,source,view);
  assert.notDeepEqual(a,b);assert.ok(a.every(Number.isFinite));
  assert.deepEqual(renderRebasedReference(adapted,source,view),a);
  assert.equal(glassEffectID(adapted,"b").nativeFaceBinding,hex);
  assert.equal(glassEffectUnion(adapted,"group").nativeFaceBinding,hex);
  const next=glassEffect({...options,rect:[1,2,320,64],nativeFaceBinding:hex});
  assert.equal(glassEffectTransition(adapted,next,.5).surface.nativeFaceBinding,hex);
  assert.throws(()=>glassEffectTransition(adapted,base,.5));
  const container=new GlassEffectContainer({spacing:100}).add(adapted).add(glassEffect({...options,id:"b"}));
  assert.equal(container.groups().length,2);
 }
});
test("explicit binding rejects malformed and inapplicable inputs",()=>{
 const options={rect:[0,0,320,64],glass:Glass.regular,shape:"rectangle"};
 const hex=bindings[0].hex;
 for(const v of ["",hex.slice(1),"zz".repeat(24),"007c"+hex.slice(4),"00fc"+hex.slice(4),42,{}])assert.throws(()=>glassEffect({...options,nativeFaceBinding:v}));
 for(const glass of [Glass.clear,Glass.identity,Glass.regular.interactive(),Glass.regular.tint([0,0,0,0])])assert.throws(()=>glassEffect({...options,glass,nativeFaceBinding:hex}));
});

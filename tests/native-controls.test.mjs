import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {createHash} from "node:crypto";
import {CONTROL_EVIDENCE,nativeControlState as state,advanceNativeControl as advance,nativeControlPose as pose,nativeControlTiming as timing,nativeControlLayout as layout,nativeControlHitTest as hit,nativeControlOptics,nativeControlForegroundQuery,renderNativeControlFrame} from "../web/index.mjs";
import {makeSource} from "../demo/air-fixtures.mjs";
const source={source:makeSource(),sourceRect:[-16,-16,320,160]};
test("target control observations and all twelve central binding bytes",async()=>{
 const base=new URL("../evidence/qualification/native-controls/",import.meta.url),r=JSON.parse(await readFile(new URL("receipt.json",base))),b=JSON.parse(await readFile(new URL("bindings.json",base)));
 assert.equal(CONTROL_EVIDENCE.runs,23);assert.equal(CONTROL_EVIDENCE.observations,701);assert.equal(Object.keys(b).length,12);
 for(const [k,v] of Object.entries(b)){
  assert.equal(v.binding.size,264);assert.equal(createHash("sha256").update(Buffer.from(v.binding.hex,"hex")).digest("hex"),v.binding.sha256);
  assert.equal(v.trace.pending,0);assert.equal(v.trace.errors.length,0);
  const [style,scheme,pressed]=k.split("-");assert.equal(nativeControlOptics(style,scheme,{sourceRect:source.sourceRect,pressed:pressed==="true"}).captured,true);
  assert.ok(v.observations.every(x=>x.appActive));assert.equal(v.observations.at(-1).stage,"capture");
 }
 assert.ok(r);for(const scheme of ["dark","light"])assert.equal(nativeControlOptics("menu",scheme,{sourceRect:source.sourceRect}).captured,false);
});
test("empirical curves interpolate every observed aggregate knot and remain monotone",()=>{
 for(const [kind,points] of Object.entries(CONTROL_EVIDENCE.curves)){
  for(const [t,y] of points)assert.ok(Math.abs(timing(kind,t)-y)<1e-12);
  let a=timing(kind,0);for(let i=1;i<=400;i++){const b=timing(kind,i/1000);assert.ok(b>=0&&b<=1);assert.ok(kind==="sliderTap"?b>=a-1e-12:b<=a+1e-12);a=b;}
 }
});
test("buttons track exit/reentry, cancel, disabled and keyboard",()=>{
 let s=state("button");s=advance(s,"down",0);assert.equal(s.pressed,true);
 s=advance(s,"move",.01,{inside:false});assert.equal(s.pressed,false);
 s=advance(s,"move",.02);assert.equal(s.pressed,true);
 const l=layout(s,{rect:[0,0,68.5,24]});assert.ok(nativeControlForegroundQuery(l,"overlay",{sourceAlpha:1,sampled:[.2,.2,.2,1]}));
 s=advance(s,"up",.03);assert.equal(s.activate,true);assert.equal(s.pressed,false);
 s=advance(s,"down",.04);s=advance(s,"cancel",.05);s=advance(s,"up",.06);assert.equal(s.activate,false);
 s=advance(s,"enable",.07,{enabled:false});s=advance(s,"down",.08);assert.equal(s.pressed,false);
 s=advance(s,"enable",.09,{enabled:true});assert.equal(advance(s,"key",.1,{key:"enter"}).activate,true);
});
test("segments commit on release, RTL hit regions and disabled items",()=>{
 let s=state("segmented",{rtl:true,disabledItems:[1]});s=advance(s,"down",0,{index:2});assert.equal(s.selected,0);
 s=advance(s,"move",.01,{index:1});assert.equal(s.highlight,null);s=advance(s,"up",.02,{index:2});assert.equal(s.selected,2);
 const l=layout(s,{rect:[0,0,169.5,24]});assert.equal(hit(l,[5,12]).index,2);
 s=advance(s,"key",.03,{key:"left"});assert.equal(s.selected,2);
 s=advance(s,"key",.04,{key:"right"});assert.equal(s.selected,0);
});
test("slider tap, drag, interruption, reduced motion, RTL",()=>{
 let s=state("slider");s=advance(s,"down",0,{position:.8});assert.equal(s.value,.8);assert.equal(pose(s,0).value,.25);assert.ok(pose(s,.16).value>.25&&pose(s,.16).value<.8);
 const v=pose(s,.1).value;s=advance(s,"set",.1,{value:.4});assert.equal(pose(s,.1).value,v);
 s=advance(s,"move",.12,{position:.9});assert.equal(pose(s,.12).value,.9);s=advance(s,"up",.13,{position:1.2});assert.equal(s.value,1);
 let r=state("slider",{rtl:true,reduceMotion:true,steps:10});r=advance(r,"set",.2,{value:.36});assert.equal(pose(r,.2).value,.4);
 assert.equal(hit(layout(r,{rect:[0,0,240,16]}),[10,8]).position,1);
 assert.throws(()=>advance(r,"tick",.1));
});
test("dropdown selection action follows closing animation; cancel, keyboard and reduced motion",()=>{
 let s=state("dropdown",{disabledItems:[1]});s=advance(s,"open",0);s=advance(s,"move",.01,{index:2});s=advance(s,"choose",.02,{index:2});
 assert.equal(s.selected,0);assert.equal(s.activate,false);assert.equal(pose(s,.07).opacity,1);assert.ok(pose(s,.20).opacity<1);
 s=advance(s,"tick",.4);assert.equal(s.selected,2);assert.equal(s.activate,true);assert.equal(pose(s).visible,false);assert.equal(advance(s,"tick",.41).activate,false);
 s=advance(s,"key",.5,{key:"down"});assert.equal(s.highlight,0);s=advance(s,"key",.6,{key:"down"});assert.equal(s.highlight,2);
 s=advance(s,"key",.7,{key:"escape"});assert.equal(s.motion,"menuCancel");
 let r=advance(state("dropdown",{reduceMotion:true}),"open",0);r=advance(r,"choose",.01,{index:2});assert.equal(r.activate,true);assert.equal(r.selected,2);
});
test("logical geometry and independent output sample density",async()=>{
 for(const kind of ["button","segmented","slider","dropdown"]){
  let s=state(kind);if(kind==="dropdown")s=advance(s,"open",0);if(kind==="button")s=advance(s,"down",0);
  const l=layout(s,{rect:[0,0,kind==="slider"?240:94,kind==="slider"?16:24]});
  const x=kind==="dropdown"?45:15,y=kind==="dropdown"?40:8;
  const a=await renderNativeControlFrame(l,null,{width:1,height:1,origin:[x-.5,y-.5],samples:1},{backend:"cpu",source});
  const b=await renderNativeControlFrame(l,null,{width:1,height:1,origin:[x-.5e-6,y-.5e-6],magnification:1e6,samples:1},{backend:"auto",source});
  assert.ok(a.every((v,i)=>Math.abs(v-b[i])<1e-6),kind);
 }
});
test("evidence and implementation receipt is source-bound",async()=>{
 const root=new URL("../",import.meta.url),base=new URL("evidence/qualification/native-controls/",root),manifest=JSON.parse(await readFile(new URL("manifest.json",base)));
 for(const [name,hash] of Object.entries(manifest.files)){const b=await readFile(new URL(name,base));assert.equal(createHash("sha256").update(b).digest("hex"),hash,name);}
 for(const [name,hash] of Object.entries(manifest.sourceOverlay)){const b=await readFile(new URL(name,root));assert.equal(createHash("sha1").update("blob "+b.length+"\0").update(b).digest("hex"),hash,name);}
 const fit=JSON.parse(await readFile(new URL("timing-fit.json",base)));
 for(const k of ["sliderTap","menuCancel","menuChoose"]){assert.ok(fit[k].samples>=20);assert.ok(fit[k].rmse<.025);assert.ok(fit[k].maxAbsoluteError<.08);}
 const gpu=JSON.parse(await readFile(new URL("apple-m2.json",base)));assert.equal(gpu.adapter.vendor,"apple");assert.equal(gpu.adapter.isFallbackAdapter,false);assert.equal(gpu.frames,24);assert.ok(gpu.maxAbsoluteError<2e-4);
});

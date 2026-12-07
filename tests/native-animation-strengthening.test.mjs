import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
import * as api from "../web/index.mjs";
const rows=readFileSync(new URL("../evidence/qualification/native-animation-strengthening-v1/replay.tsv",import.meta.url),"utf8").trim().split("\n");
const d=x=>Buffer.from(x,"hex").readDoubleBE();
const word=x=>{if(x===null)return "-";const b=Buffer.alloc(8);b.writeDoubleBE(x);return b.toString("hex");};
const exact=(actual,expected,line)=>assert.equal(word(actual),expected,line);
function descriptor(token){
 const [f,ws]=token.split(";"),[kind,...words]=f.split(":"),p=words.filter(Boolean).map(d);
 if(kind==="nil")return null;
 const wrappers=ws==="-"?[]:ws.split(",").map(s=>{const [k,a,b]=s.split(":");return k==="r"?{kind:"repeat",count:a==="-"?null:+a,autoreverses:b==="1"}:{kind:k,value:d(a)};});
 if(kind==="default")return {kind,wrappers};
 if(kind==="spring")return {kind,wrappers,parameters:{response:p[0],dampingFraction:p[1],blendDuration:p[2]}};
 if(kind==="interpolating")return {kind,wrappers,parameters:{mass:p[0],stiffness:p[1],damping:p[2],initialVelocity:p[3]}};
 if(kind==="cubic")return {kind,wrappers,coefficients:p.slice(0,6),duration:p[6]};
 if(kind==="circular")return {kind,wrappers,curve:["","in","out","inOut"][p[0]],duration:p[1]};
 throw Error(kind);
}
function compare(actual,expected,analytic,line){
 if(expected==="-")assert.equal(actual,null,line);
 else if(analytic){assert.notEqual(actual,null,line);const n=d(expected);assert.ok(Math.abs(actual-n)<=2e-12*Math.max(1,Math.abs(n)),line);}
 else exact(actual,expected,line);
}
const check={kind:"checkpoint"},root=animation=>({animation,disablesAnimations:false});
test("actual mounted descriptors select the qualified evaluator and analytic wrappers preserve native state",()=>{
 let n=0,tx=0,rejections=0,ctx=0,state=null,spec=null,first=false,identity=null;
 for(const line of rows){
  const [tag,...a]=line.split("\t");
  if(tag==="Q"){
   const [token,target]=a;spec=descriptor(token);identity=token;
   // Actual descriptor, not a manually selected preset or control name.
   state=api.resolvedTemporalStep(api.resolvedTemporalZero(),0,{eventID:1,root:root(token),operations:[check],target:d(target),animations:[{id:token,descriptor:spec}]});
   first=true;ctx++;continue;
  }
  if(tag==="X"){
   const before=state;assert.throws(()=>api.resolvedTemporalStep(state,d(a[0])));assert.equal(state,before);rejections++;continue;
  }
  if(tag==="T"){
   const [disabled,flag,r,i,e,want]=a;
   const ident=x=>descriptor(x)===null?null:x;
   const ops=[check,{kind:"implicit",animation:ident(i),value:"new"}];
   if(flag==="1")ops.push({kind:"explicit",animation:ident(e)});
   ops.push(check);
   const root0={animation:ident(r),disablesAnimations:disabled==="1"};
   const prev=api.resolvedTemporalStep(api.resolvedTemporalZero(),0,{eventID:1,root:root(null),operations:[{kind:"implicit",animation:ident(i),value:"old"},check],target:0});
   const registry=[...new Set([r,i,e])].flatMap(x=>descriptor(x)===null?[]:[{id:x,descriptor:descriptor(x)}]);
   const got=api.resolvedTemporalStep(prev,0,{eventID:2,root:root0,operations:ops,target:1,animations:registry});
   assert.equal(got.animationID,ident(want),line);
   if(want.startsWith("nil:")){assert.equal(got.position,1);assert.equal(got.sampleTime,null);}
   else {assert.equal(got.sampleAnimationID,ident(want));assert.deepEqual(got.animation,api.resolvedNativeAnimationDescriptor(descriptor(want)));}
   tx++;continue;
  }
  assert.equal(tag,"S");const [time,p,v,logical,cycle,start,ct,child,singular]=a;
  if(!first)state=api.resolvedTemporalStep(state,d(time));first=false;
  assert.equal(state.animationID,identity,line);assert.equal(state.sampleAnimationID,identity,line);
  exact(state.sampleTime,time,line);exact(state.childTime,ct,line);
  compare(state.sampledPosition,p,spec.kind==="interpolating",line);
  exact(state.velocity,v,line);assert.equal(state.velocitySingular,singular==="1",line);
  assert.equal(state.childPosition!==null,child==="1",line);assert.equal(state.logicalComplete,logical==="1",line);
  assert.equal(state.finished,p==="-",line);assert.equal(state.stack.cycle,+cycle,line);exact(state.stack.start,start,line);
  if(p!=="-"&&d(p)!==0)compare(state.position,p,spec.kind==="interpolating",line);
  if(p==="-"){const later=api.resolvedTemporalStep(state,state.time+1);assert.equal(later.sampleTime,state.sampleTime);assert.equal(later.sampleAnimationID,state.sampleAnimationID);}
  n++;
 }
 assert.deepEqual([n,tx,rejections,ctx],[13420,288,12,1648]);
});
test("descriptor hardening, nil and singular velocity are distinct from finite zero",()=>{
 assert.throws(()=>api.resolvedNativeAnimationDescriptor({kind:"private"}));
 assert.throws(()=>api.resolvedNativeAnimationDescriptor({kind:"cubic",duration:.5,coefficients:[1,2,3,4,5,6]}));
 assert.throws(()=>api.resolvedNativeAnimationDescriptor({kind:"interpolating",parameters:{mass:1,stiffness:100,damping:20,initialVelocity:0},wrappers:[{kind:"speed",value:-1}]}));
 const visit=(descriptor,target=1)=>({eventID:1,root:root("native"),operations:[check],target,animations:[{id:"native",descriptor}]});
 const circ={kind:"circular",curve:"inOut",duration:.5};
 let state=api.resolvedTemporalStep(api.resolvedTemporalZero(),0,visit(circ));
 assert.equal(state.velocity,0);assert.equal(state.velocitySingular,false);
 state=api.resolvedTemporalStep(state,.25);assert.equal(state.velocity,null);assert.equal(state.velocitySingular,true);
 state=api.resolvedTemporalStep(state,.75);assert.equal(state.velocity,null);assert.equal(state.velocitySingular,false);
 assert.throws(()=>api.resolvedTemporalStep(api.resolvedTemporalZero(),0,{...visit(circ),animations:[{id:"native",descriptor:circ,animation:api.resolvedNativeAnimationPreset("default")}]}));
});

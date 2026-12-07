import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import * as api from "../web/index.mjs";
const fixture=readFileSync(new URL("../evidence/qualification/native-animation-selection-v1/replay.tsv",import.meta.url),"utf8").trim().split("\n");
const d=x=>Buffer.from(x,"hex").readDoubleBE();
const w=x=>{const b=Buffer.alloc(8);b.writeDoubleBE(x);return b.toString("hex");};
const words=x=>x===null?"-":w(x[0]);
const close=(x,y)=>assert.ok(Math.abs(x-y)<=2e-12*Math.max(1,Math.abs(y)),`${x} != ${y}`);
const preset=name=>api.resolvedNativeAnimationPreset(name==="springExplicit"||name==="springDuration"?"spring":name);
const params={mass:1,stiffness:150,damping:15,initialVelocity:.2};
const analytic=a=>Object.fromEntries(["mass","stiffness","damping","initialVelocity"].map((k,i)=>[k,d(a[i+1])]));
const identity=n=>n==="none"?null:n==="withAnimationDefault"?"default":n;
const kind="scalar64";
test("pinned native public presets, mounted selections and exact sampled states",()=>{
 let key="",state,sticky,integrated,animation,integrating=false,n=0,tx=0,integratedSamples=0;
 for(const line of fixture){
  const a=line.split(" ");
  if(a[0]==="T"){
   const [root,implicit,disabled,selected]=a.slice(1);
   const r=api.resolvedAnimationTraversal(["old"],{animation:identity(root),disablesAnimations:disabled==="1"},1,[{kind:"checkpoint"},{kind:"implicit",animation:identity(implicit),value:"new"},{kind:"checkpoint"}]);
   assert.equal(r.checkpoints[0].animation,identity(root));assert.equal(r.checkpoints[1].animation,identity(selected));tx++;
   continue;
  }
  if(a[0]!=="S")continue;
  const [name,target,time,p,v,complete]=a.slice(1);const t=d(time),x=d(target);
  if(key!==name+":"+target){
   key=name+":"+target;state=api.resolvedSpringZero(kind);sticky=false;integrating=true;
   animation=name==="interpolatingSpring"?{kind:"interpolating",parameters:params}:preset(name);
   integrated=api.resolvedTemporalStep(api.resolvedTemporalZero(),0,{eventID:1,target:x,root:{animation:"selected",disablesAnimations:false},operations:[{kind:"checkpoint"}],animations:[{id:"selected",animation}]});
  }
  let r;
  if(animation.kind==="spring"){
   state=api.resolvedSpringAdvance(state,animation.parameters,[x],t);
   r={position:state.finished?null:state.position,velocity:state.velocity,logicalComplete:state.logicalComplete};
  }else if(animation.kind==="cubic")r=api.resolvedCubicAnimation(kind,animation.controls,animation.duration,[x],t);
  else {r=api.resolvedInterpolatingSpring(kind,params,[x],t,sticky);sticky=r.logicalComplete;}
  if(animation.kind==="interpolating"&&p!=="-"){assert.notEqual(r.position,null);close(r.position[0],d(p));}else assert.equal(words(r.position),p,line);
  assert.equal(words(r.velocity),v,line);assert.equal(r.logicalComplete,complete==="1",line);
  if(integrating){
   if(t!==0)integrated=api.resolvedTemporalStep(integrated,t);
   assert.equal(integrated.finished,p==="-",line);
   assert.equal(integrated.logicalComplete,complete==="1",line);
   if(p==="-"){assert.equal(integrated.position,x);integrating=false;}
   else if(animation.kind==="interpolating")close(integrated.position,d(p));
   else if(d(p)===0)assert.ok(integrated.position===0,line);
   else assert.equal(w(integrated.position),p,line);
   integratedSamples++;
  }
  n++;
 }
 assert.equal(tx,48);assert.equal(n,1560);assert.ok(integratedSamples>900);
 assert.throws(()=>api.resolvedNativeAnimationPreset("private-control"));
 assert.throws(()=>api.resolvedNativeAnimationPreset("__proto__"));
});
test("discriminating root, singular derivative and analytic terminal controls",()=>{
 let curves=0,zero=0,admitted=0,guarded=0,boundaries=0;
 for(const line of fixture){
  const a=line.split(" ");
  if(a[0]==="C"||a[0]==="R"){
   const r=a[0]==="C"?api.resolvedCubicCurve(a.slice(1,5).map(d),d(a[5])):api.resolvedCircularCurve(a[1],d(a[2]));
   assert.equal(w(r.value),a.at(-2),line);assert.equal(r.velocity===null?"-":w(r.velocity),a.at(-1),line);curves++;
  }else if(a[0]==="V"){
   const r=api.resolvedCircularAnimation(kind,a[1],d(a[2]),[0],d(a[3]));
   assert.equal(words(r.position),a[4],line);
   assert.equal(words(r.velocity),a[5],line);
   assert.equal(r.velocitySingular,a[4]!=="-"&&a[5]==="-",line);
   assert.equal(r.finished,a[4]==="-");assert.equal(r.logicalComplete,false);zero++;
  }else if(a[0]==="B"){
   const r=api.resolvedInterpolatingSpring(kind,analytic(a),[1],0);
   if(a[5]==="-")assert.equal(r.settlingTime,null,line);
   else {assert.notEqual(r.settlingTime,null,line);const diff=BigInt("0x"+w(r.settlingTime))-BigInt("0x"+a[5]);assert.ok(diff>=-8n&&diff<=8n,line);}
   boundaries++;
  }else if(a[0]==="G"){
   assert.throws(()=>api.resolvedInterpolatingSpring(kind,analytic(a),[d(a[5])],d(a[6])),/Unqualified interpolating settling boundary/,line);guarded++;
  }else if(a[0]==="A"){
   const r=api.resolvedInterpolatingSpring(kind,analytic(a),[d(a[5])],d(a[6]));
   assert.equal(r.finished,a[7]==="-",line);assert.equal(r.logicalComplete,a[8]==="1",line);assert.equal(r.velocity,null,line);
   if(a[7]!=="-"){assert.notEqual(r.position,null);close(r.position[0],d(a[7]));}
   admitted++;
  }
 }
 assert.deepEqual([curves,zero,boundaries,guarded,admitted],[182,60,405,1620,11340]);
 assert.throws(()=>api.resolvedTemporalStep(api.resolvedTemporalZero(),0,{eventID:1,target:1,root:{animation:"a",disablesAnimations:false},operations:[{kind:"checkpoint"}],animations:[{id:"a",animation:{kind:"interpolating",parameters:params,wrappers:[{kind:"delay",duration:.1}]}}]}),/unqualified/i);
});

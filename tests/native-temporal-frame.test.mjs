import assert from "node:assert/strict";
import test from "node:test";
import * as api from "../web/index.mjs";
import {binary16Bits} from "../web/binary16.mjs";
import {temporalFrameFixture,replayTemporalFrames} from "../scripts/temporal-frame-fixtures.mjs";
test("resolved temporal spatial frame sequence, independent original sources and recaptures",async()=>{
 const r=await replayTemporalFrames(temporalFrameFixture(),{...api,binary16Bits},"cpu");
 assert.deepEqual(r.residuals,[]);assert.equal(r.stats.frames,56);assert.equal(r.stats.words,229376);assert.equal(r.stats.currentCaptures,56);assert.equal(r.stats.sourceChanges,24);
});
test("temporal inputs fail closed; same-target default visit does not consume repeated cycle",()=>{
 const {resolvedTemporalZero:zero,resolvedTemporalStep:step,resolvedTemporalSpatialStages:stages}=api;
 const a={kind:"cubic",controls:[0,0,1,1],duration:.5,wrappers:[{kind:"repeat",count:2,autoreverses:true}]};
 const v={eventID:1,root:{animation:"a",disablesAnimations:false},operations:[{kind:"checkpoint"}],target:1,animations:[{id:"a",animation:a}]};
 let s=step(zero(),0,v);s=step(s,.75);assert.equal(s.stack.cycle,1);
 const n=step(s,.75,{...v,eventID:0,root:{animation:null,disablesAnimations:false}});
 assert.equal(n.stack.cycle,1);assert.equal(n.position,s.position);assert.equal(n.animation,s.animation);assert.equal(n.eventID,0);
 assert.throws(()=>step(n,.5));assert.throws(()=>step(n,1,{...v,target:.5,animations:[]}));
 const stage={kind:"mask",coverage:.5,mapping:{rect:[0,0,64,4],sdfRect:[8,4,28,12]}};
 const out=stages([stage],[{stage:0,kind:"coverage",from:0,to:1}],.75);
 assert.equal(out[0].coverage,.75);assert.equal(stage.coverage,.5);assert.notEqual(out[0].mapping,stage.mapping);
 assert.throws(()=>stages([stage],[{stage:0,kind:"edr",from:1,to:2}],.5));
});
test("marked dispatch coalesces writes and preserves observed flush clock",()=>{
 const {resolvedTemporalZero:zero,resolvedTemporalStep:step,resolvedTemporalDispatch:dispatch}=api;
 const plan={operations:[{kind:"checkpoint"},{kind:"implicit",animation:"a",value:""},{kind:"checkpoint"}],animations:[{id:"a",animation:{kind:"cubic",controls:[0,0,1,1],duration:.5,wrappers:[{kind:"repeat",count:2,autoreverses:true}]}}]};
 const write=(target,value)=>({kind:"write",input:{eventID:1,root:{animation:"a",disablesAnimations:false},target,values:[value]}});
 let s=dispatch(zero(),.1,write(.5,"one"),plan);
 assert.throws(()=>dispatch(s,.09,{kind:"drain"},plan));assert.throws(()=>step(s,.09));
 s=dispatch(s,.2,write(1,"two"),plan);assert.equal(s.position,0);
 s=dispatch(s,.2,{kind:"drain"},plan);assert.equal(s.target,1);assert.equal(s.eventID,0);assert.deepEqual(s.values,["two"]);assert.equal(s.pending,null);
 assert.equal(s.start,.2);
});
test("new mounted unmarked and marked checkpoint corpus",async()=>{
 const {readFile}=await import("node:fs/promises");
 let previous=[],policy=0,nilOuter=false,nilInner=false,count=0;
 const ident=x=>x==="0"?null:x;
 for(const line of (await readFile(new URL("../evidence/qualification/native-temporal-frame-v1/unmarked.tsv",import.meta.url),"utf8")).trim().split("\n")){
  const a=line.split("\t");if(a[0]==="Q"){previous=[];policy=+a[1];nilOuter=a[2]==="1";nilInner=a[3]==="1";continue;}
  const [id,outer,inner,animation,disabled]=a[1].split(",");
  const check={kind:"checkpoint"};
  const ops=[check,{kind:"implicit",animation:nilOuter?null:"11",value:outer},check];
  if(policy===1||policy===2)ops.push({kind:"explicit",animation:policy===1?"13":null});
  if(policy===3||policy===4)ops.push({kind:"disable",value:policy===3});
  ops.push(check,check,{kind:"implicit",animation:nilInner?null:"12",value:inner},check);
  const r=api.resolvedAnimationTraversal(previous,{animation:ident(animation),disablesAnimations:disabled==="1"},+id,ops);
  assert.equal(r.checkpoints.map(x=>[x.animation??"0",+x.disablesAnimations].join(":")).join(","),a[2]);previous=r.values;count++;
 }
 assert.equal(count,1374);
});

test("Pass 22 observed animation descriptor and analytic wrapper frames",async()=>{
 const fixture=temporalFrameFixture(true),r=await replayTemporalFrames(fixture,{...api,binary16Bits},"cpu");
 assert.deepEqual(r.residuals,[]);assert.equal(r.stats.sequences,8);
 assert.equal(r.stats.frames,fixture.sequences.reduce((n,s)=>n+s.frames.length,0));
 assert.equal(r.stats.words,r.stats.frames*4096);assert.equal(r.stats.currentCaptures,r.stats.frames);
 assert.ok(r.stats.finished>=8&&r.stats.logical>0&&r.stats.sourceChanges>8);
});

import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import test from "node:test";
import {nativeOwnedControlAction,resolvedAnimationTraversal} from "../web/index.mjs";
import {nativeOwnedControlAction as componentAction} from "../web/api-components-controls.mjs";
test("programmatic action identity, binding and independent transaction visits",()=>{
 assert.equal(componentAction,nativeOwnedControlAction);
 const rows=readFileSync(new URL("../evidence/qualification/native-control-action-v1/replay.tsv",import.meta.url),"utf8").trimEnd().split("\n");
 let bindings=0,checkpoints=0;
 for(const line of rows){
  const [suite,id,kind,oldValue,newValue,oldPhase,newPhase,delivered,first,second]=line.split("\t");
  const v=n=>kind==="switch"?n==="1":+n;
  const action=nativeOwnedControlAction({kind,previous:v(oldValue),requested:v(newValue),eventID:+id,enabled:true});
  assert.equal(action.value,v(newValue),line);
  assert.equal(action.eventID,+id);
  if(delivered==="0"){assert.equal(action.bindingTransaction,null);assert.equal(oldPhase,newPhase);continue;}
  assert.deepEqual(action.bindingTransaction,{animation:null,disablesAnimations:false});
  bindings++;
  const ops=[{kind:"implicit",animation:"implicit",value:newPhase}];
  if(+newPhase%2)ops.push({kind:"explicit",animation:"explicit"});
  ops.push({kind:"checkpoint"},{kind:"checkpoint"});
  const initial=resolvedAnimationTraversal([oldPhase],action.bindingTransaction,action.eventID,ops);
  assert.equal(initial.eventID,+id);
  // The second actual visit is explicitly supplied; its unmarked root is
  // a resolved nil candidate, not a recovered private event/scheduler.
  const repeat=resolvedAnimationTraversal(initial.values,{animation:null,disablesAnimations:false},action.eventID,ops);
  for(const [visit,expected] of [[initial,first],[repeat,second]]){
   assert.deepEqual(visit.checkpoints,Array(2).fill({animation:expected==="nil"?null:expected,disablesAnimations:false}),suite+id);
   checkpoints+=visit.checkpoints.length;
  }
 }
 assert.equal(rows.length,18);
 assert.equal(bindings,16);
 assert.equal(checkpoints,64);
});
test("unobserved action sources are not inferred",()=>{
 assert.throws(()=>nativeOwnedControlAction({kind:"slider",previous:0,requested:.5,eventID:1,enabled:false}),RangeError);
 assert.throws(()=>nativeOwnedControlAction({kind:"picker",previous:0,requested:3,eventID:1,enabled:true}),RangeError);
 assert.throws(()=>nativeOwnedControlAction({kind:"button",previous:false,requested:true,eventID:1,enabled:true}),RangeError);
});

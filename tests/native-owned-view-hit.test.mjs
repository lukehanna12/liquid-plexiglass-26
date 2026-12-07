import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import test from "node:test";
import {nativeOwnedViewHitTest} from "../web/index.mjs";
import {nativeOwnedViewHitTest as componentHit} from "../web/api-components-controls.mjs";
function node(id,frame,{bounds=[0,0,frame[2],frame[3]],flipped=false,hidden=false,children=[],contentWrapper=false}={}){
 return {id,frame,bounds,flipped,hidden,children,contentWrapper};
}
function scene(mode,held){
 const a=node("a",[8,8,64,48]);
 const b=node("b",[40,20,72,48],{hidden:mode==="hidden"});
 const children=mode==="reordered"?[b,a]:[a,b];
 if(mode==="disabled")children.push(node("disabled-button",[40,20,72,48],{flipped:true}));
 if(mode.startsWith("glass")){
  const glass=node("glass",[40,20,72,48],{contentWrapper:true,children:[node("glass-content",[0,0,72,48])]});
  children.push(mode==="glass-container"?node("glass-container",[0,0,128,88],{contentWrapper:true,children:[node("carrier",[0,0,128,88],{children:[glass]})]}):glass);
 }
 const group=node("group",[held?27.5:24,24,128,88],{flipped:mode==="flipped",bounds:mode==="scaled"?[4,6,64,44]:undefined,children});
 return node("root",[0,0,240,160],{flipped:mode==="flipped",children:[group]});
}
test("exact independent owned hit replay, discovery and held-out",()=>{
 assert.equal(componentHit,nativeOwnedViewHitTest);
 const data=readFileSync(new URL("../evidence/qualification/native-event-v1/replay.tsv",import.meta.url),"utf8").trimEnd().split("\n");
 const scenes=new Map();
 let coordinates=0;
 for(const line of data){
  const [suite,mode,index,x,y,target,lx,ly]=line.split("\t");
  const key=suite+mode;
  if(!scenes.has(key))scenes.set(key,scene(mode,suite.startsWith("held")));
  const actual=nativeOwnedViewHitTest(scenes.get(key),[+x,+y]);
  if(target==="none")assert.equal(actual,null,key+index);
  else {
   assert.deepEqual(actual,{id:target,local:[+lx,+ly]},key+index);
   coordinates+=2;
  }
 }
 assert.equal(data.length,8784);
 assert.equal(coordinates,17028);
});
test("continuous coordinates, explicit hierarchy and invalid operands",()=>{
 const r=scene("plain",false);
 assert.deepEqual(nativeOwnedViewHitTest(r,[64,44]),{id:"a",local:[32,12]});
 assert.deepEqual(nativeOwnedViewHitTest(r,[64,44.00000001]),{id:"b",local:[0,0.00000001000000082740371]});
 assert.equal(nativeOwnedViewHitTest(r,[240,80]),null);
 assert.throws(()=>nativeOwnedViewHitTest(r,[NaN,0]),RangeError);
 const dup=node("x",[0,0,1,1],{children:[node("x",[0,0,1,1])]});
 assert.throws(()=>nativeOwnedViewHitTest(dup,[0,1]),RangeError);
 const broken=node("w",[0,0,1,1],{contentWrapper:true,children:[]});
 assert.throws(()=>nativeOwnedViewHitTest(broken,[0,1]),RangeError);
});

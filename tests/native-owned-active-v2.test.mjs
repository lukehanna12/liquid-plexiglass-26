import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {nativeOwnedAffineHitTest,nativeOwnedDirectEvent,nativeActiveButtonOperands,nativeButtonAppearance,nativeControlState,nativeControlLayout,advanceNativeControl,nativeControlForegroundQuery} from "../web/index.mjs";
import * as sub from "../web/api-components-controls.mjs";
const rows=name=>readFileSync(new URL("../evidence/qualification/native-owned-active-v2/"+name+".tsv",import.meta.url),"utf8").trim().split("\n").map(x=>x.split("\t"));
const transform=(x,y,t)=>{const a=t*Math.PI/180,c=Math.cos(a),s=Math.sin(a);return [c,s,-s,c,x,y];};
function node(id,x,y,w,h,frame=0,local=frame,children=[],contentWrapper=false){
 return {id,hitRect:[0,0,w,h],frameToWindow:transform(x,y,frame),localToWindow:transform(x,y,local),flipped:false,hidden:false,contentWrapper,children};
}
function scene(suite,mode){
 const held=suite.includes("-held-"),o=held?5.25:0;
 let children;
 if(mode==="direct")children=[node("a",24+o,30,110,80),node("b",85+o,65,110,90)];
 else if(mode==="rotated")children=[node("a",30+o,35,100,70,held?-35:30),node("b",80+o,65,100,60,0,held?25:-20)];
 else children=[node("a",30+o,35,100,70),node("glass",80+o,65,100,60,0,0,[node("glass-content",80+o,65,100,60)],true)];
 return node("root",0,0,300,200,0,0,children);
}
test("repeated active and inactive native rotated frame/bounds and glass content ownership",()=>{
 assert.equal(sub.nativeOwnedAffineHitTest,nativeOwnedAffineHitTest);
 let n=0,max=0;
 for(const [suite,mode,x,y,id,u,v] of rows("hits")){
  const hit=nativeOwnedAffineHitTest(scene(suite,mode),[+x,+y]);
  assert.equal(hit.id,id,[suite,mode,x,y].join(" "));
  max=Math.max(max,Math.abs(hit.local[0]-+u),Math.abs(hit.local[1]-+v));n++;
 }
 assert.equal(n,3960);assert.ok(max<=2e-12,max);
 const r=scene("held","rotated");
 assert.equal(nativeOwnedAffineHitTest(r,[-1,0]),null);
 assert.throws(()=>nativeOwnedAffineHitTest({...r,frameToWindow:[0,0,0,0,0,0]},[1,1]),RangeError);
 assert.throws(()=>nativeOwnedAffineHitTest({...r,children:[r.children[0],r.children[0]]},[1,1]),RangeError);
 assert.throws(()=>nativeOwnedAffineHitTest({...r,contentWrapper:true},[1,1]),RangeError);
});
test("serial direct NSEvent callback identity replay from independent geometric input",()=>{
 assert.equal(sub.nativeOwnedDirectEvent,nativeOwnedDirectEvent);
 let state,suite0,n=0,callbacks=0;
 for(const [suite,id,kind,clickCount,x,y,hit,first,target] of rows("events")){
  if(suite!==suite0){state=undefined;suite0=suite;}
  const geo=nativeOwnedAffineHitTest(scene(suite,"direct"),[+x,+y]).id;assert.equal(geo,hit);
  const result=nativeOwnedDirectEvent(state,{kind,clickCount:+clickCount,hit:geo,firstResponder:first==="-"?null:first});
  assert.equal(result.target,target==="-"?null:target,suite+" "+id);
  state=result.state;n++;callbacks+=Number(result.target!==null);
 }
 assert.equal(n,98);assert.equal(callbacks,97);
 assert.throws(()=>nativeOwnedDirectEvent(undefined,{kind:"drag",clickCount:1,hit:"a",firstResponder:"a"}),RangeError);
 assert.throws(()=>nativeOwnedDirectEvent(undefined,{kind:"down",clickCount:2,hit:"a",firstResponder:"a"}),RangeError);
});
test("active enabled Regular/Clear resolved matrix words through ordinary layout",()=>{
 assert.equal(sub.nativeActiveButtonOperands,nativeActiveButtonOperands);
 let n=0,pressedCount=0,state,previous;
 for(const [suite,scheme,style,i,event,inside,press,activate,gray,bias,alpha] of rows("frames")){
  if(suite!==previous){state=nativeControlState("button",{scheme,style});previous=suite;}
  state=advanceNativeControl(state,event,+i,{inside:inside==="1"});
  assert.equal(state.pressed,press==="1");assert.equal(state.activate,activate==="1");
  const p=press==="1",resolved=nativeActiveButtonOperands(+bias);
  const a=nativeButtonAppearance(scheme,p,resolved);
  assert.equal(a.textMatrix[18],+alpha,suite+" "+i);assert.equal(a.textMatrix[4],+bias);
  assert.equal(a.overlay?.matrix[18]??null,p?Math.fround(.08):null);
  const l=nativeControlLayout(state,{rect:[0,0,94,24],resolvedButtonAppearance:resolved});
  assert.deepEqual(l.appearance.text.matrix,a.textMatrix);
  assert.deepEqual(nativeControlForegroundQuery(l,"text",{sourceAlpha:1,sampled:[+gray,+gray,+gray,1],destination:[0,0,0,0]}).matrix,a.textMatrix);
  n++;pressedCount+=Number(p);
 }
 assert.equal(n,368);assert.equal(pressedCount,90);
 assert.throws(()=>nativeActiveButtonOperands(1.01),RangeError);
 assert.throws(()=>nativeActiveButtonOperands(NaN),RangeError);
});

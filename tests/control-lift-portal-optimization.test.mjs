import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import * as now from "../web/native-controls.mjs";
import {ContinuousScene} from "../web/index.mjs";
import {createControlExecution,controlExecution} from "../web/control-execution.mjs";
const raw=readFileSync(new URL("../benchmarks/baselines/control-lift-portal-optimization/web-native-controls.mjs.prior",import.meta.url),"utf8");
const old=await import("data:text/javascript;base64,"+Buffer.from(raw.replace(/from "\.\//g,'from "'+new URL("../web/",import.meta.url).href)).toString("base64"));
const scene=new ContinuousScene(3,2,[.1,.2,.3,1,.4,.2,.8,.75,.3,.7,.1,1,.8,.5,.1,.5,.2,.7,.9,1,.9,.2,.1,1],{origin:[-50,-20],step:[100,100]});
const scene2=new ContinuousScene(1,1,[.7,.1,.4,1]);
const words=a=>new Uint32Array(a.buffer,a.byteOffset,a.length);
function layout(m,kind,width,scheme,value,shift=0){
 let s=m.nativeControlState(kind,{scheme,count:3,value,selected:1,reduceMotion:true});
 if(kind!=="toolbar-segmented")s=m.advanceNativeControl(s,"down",0,{position:value,thumb:true});
 return m.nativeControlLayout(s,{rect:[shift,30, width,kind==="slider"?16:kind==="glass-toggle"?24:36],time:.5,windowActive:true});
}
test("lossless toolbar row projection versus frozen predecessor across full geometry, phases and densities",async()=>{
 for(const [w,scheme,shift,rate,samples] of [[184.5,"light",.5,1,1],[280.5,"dark",-.25,1,1],[318,"light",1.125,2,2],[184.5,"dark",0,3,2]]){
  const v={origin:[shift-2,29.125],width:Math.ceil((w+4)*rate),height:Math.ceil(6*rate),density:rate,samples};
  const a=await old.renderNativeControlFrame(layout(old,"toolbar-segmented",w,scheme,0,shift),scene,v,{backend:"cpu"});
  const b=await now.renderNativeControlFrame(layout(now,"toolbar-segmented",w,scheme,0,shift),scene,v,{backend:"cpu"});
  assert.deepEqual(words(b),words(a));
 }
});
test("held capture exact reuse, view independence and changed-source invalidation",async()=>{
 const s=createControlExecution();let creates=0;
 const track={...s,get(kind,key,create){return s.get(kind,key,()=>{if(kind==="lift-capture")creates++;return create();});}};
 try{
  const cases=[
   ["slider",180,"light",.5,scene,0],
   ["slider",180,"light",.5,scene,1],
   ["slider",180,"light",.5,scene2,0],
   ["slider",180,"dark",.34375,scene2,0],
   ["glass-toggle",54,"light",1,scene,0],
   ["glass-toggle",54,"light",1,scene,1],
  ];
  for(const [kind,w,scheme,value,src,dx] of cases){
   const l=layout(now,kind,w,scheme,value),r=l.glass[0].rect,v={origin:[r[0]+dx,r[1]],width:8,height:8,samples:2};
   const a=await old.renderNativeControlFrame(layout(old,kind,w,scheme,value),src,v,{backend:"cpu"});
   const b=await s.frame(()=>now.renderNativeControlFrame(l,src,v,{backend:"cpu",[controlExecution]:track}));
   assert.deepEqual(words(b),words(a));
  }
  assert.equal(creates,4);
 }finally{s.dispose();}
});

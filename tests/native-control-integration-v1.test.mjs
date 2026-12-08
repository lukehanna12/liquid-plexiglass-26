import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import * as lp from "../web/index.mjs";
const load=n=>JSON.parse(readFileSync(new URL("../evidence/qualification/native-control-integration-v1/"+n+".json",import.meta.url),"utf8"));
const rows=load("fixtures");
const state=lp.nativeControlState,step=lp.advanceNativeControl;
test("mounted intrinsic title advances, fit and separately snapped items",()=>{
 let n=0;
 for(const x of rows.filter(x=>x.case==="intrinsic")){
  const options={controlSize:x.size,labelWidths:x.labels,rtl:x.rtl,pullsDown:x.pulls};
  assert.deepEqual(lp.nativeControlIntrinsicMetrics(x.kind,options),{fit:x.fit,frame:x.frame,items:x.items});
  if(x.kind==="segmented"){
   const s=state(x.kind,{scheme:x.scheme,rtl:x.rtl,count:x.labels.length});
   const l=lp.nativeControlIntrinsicLayout(s,options);
   assert.deepEqual(l.rect,[0,0,...x.frame]);assert.deepEqual(l.regions.items,x.items);
  }
  n++;
 }
 assert.equal(n,512);
 assert.throws(()=>lp.nativeControlIntrinsicMetrics("glass-toggle",{controlSize:"regular"}));
 assert.throws(()=>lp.nativeControlIntrinsicLayout(state("slider"),{controlSize:"regular",sliderWidth:500}));
});
test("owned local event endpoints and explicit focused route",()=>{
 const counts={key:0,button:0};
 for(const x of rows.filter(x=>x.case==="key"||x.case==="button")){
  counts[x.case]++;
  if(x.case==="key"){
   const segment=x.kind.includes("segmented");
   let s=state(x.kind,{scheme:x.scheme,rtl:x.rtl,count:x.count,enabled:x.enabled,...(segment?{selected:x.before}:{value:x.before})});
   if(x.focused)s=step(s,"focus",0,{focused:true});
   const n=lp.advanceNativeFocusedControlKey(s,x.key,.1);
   assert.ok(Math.abs((segment?n.selected:n.value)-x.after)<1e-15,JSON.stringify(x));
  }else{
   let s=state("button",{scheme:x.scheme,style:x.kind.slice(7),rtl:x.rtl});let actions=0;
   for(const [i,phase] of ["down-settled","exit-settled","reenter-settled","up-settled","disabled-click"].entries()){
    const t=i*.1;
    if(i===4){s=step(s,"enable",t,{enabled:false});s=step(s,"down",t);s=step(s,"up",t);}
    else s=step(s,i===0?"down":i===3?"up":"move",t,{inside:i!==1});
    actions+=Number(s.activate);
    if(phase===x.phase){assert.equal(actions,x.actions);break;}
   }
  }
 }
 assert.deepEqual(counts,{key:92,button:60});
 assert.throws(()=>lp.advanceNativeFocusedControlKey(state("slider"),"right",0));
 assert.throws(()=>lp.advanceNativeFocusedControlKey(state("button",{enabled:false}),"right",0));
});
test("owned popup placement and nonselecting command lifecycle",()=>{
 let p=0,m=0;
 for(const x of rows){
  if(x.case==="placement"){assert.deepEqual(lp.nativeAppKitMenuPlacement(x.button,x.frame.slice(2),x.screen,x.rtl),x.frame);p++;}
  if(x.case==="command"){
   let s=lp.nativeCommandMenuState({scheme:x.scheme,rtl:x.rtl,count:x.count,disabledItems:[1]});
   if(x.mode==="disabled"){s=lp.advanceNativeCommandMenu(s,"open",0);s=lp.advanceNativeCommandMenu(s,"choose",.1,{index:0});}
   s=lp.advanceNativeCommandMenu(s,"open",.2);
   const l=lp.nativeCommandMenuLayout(s,{rect:[0,0,100,24]});assert.ok(l.regions.popup);
   s=lp.advanceNativeCommandMenu(s,x.mode==="cancel"?"dismiss":"choose",.3,{index:x.mode==="disabled"?1:0});
   assert.equal(s.invoked,x.mode==="command"?0:null);
   assert.equal(s.lastCommand,x.mode==="cancel"?null:0);
   assert.equal(s.open,x.mode==="disabled");
   s=lp.advanceNativeCommandMenu(s,"dismiss",.4);assert.equal(s.open,false);assert.equal(s.invoked,null);m++;
  }
 }
 assert.deepEqual([p,m],[88,12]);
 let s=lp.nativeCommandMenuState({count:3,disabledItems:[1]});
 s=lp.advanceNativeCommandMenu(s,"enable",0,{enabled:false});s=lp.advanceNativeCommandMenu(s,"open",1);
 assert.equal(s.open,false);assert.equal(lp.advanceNativeCommandMenu(s,"choose",2,{index:0}).invoked,null);
});
test("actual active feedback spring -> mixed position -> face black",()=>{
 let s,n=0;
 for(const x of load("trace")){
  if(x.reset)s=lp.resolvedMaterialSpringZero();
  const o={styles:x.keys,tints:[]},orders={velocity:o,acceleration:o,residual:o,tolerance:o};
  const target={scalar:x.delta,pair:[0,0],styles:x.keys.map((k,i)=>[k,x.styles[i]]),tints:[]};
  s=lp.resolvedMaterialSpringAdvance(s,{response:.5,dampingFraction:1,blendDuration:0},target,x.time,orders);
  const m=new Map(s.position.styles);
  assert.deepEqual([s.position.scalar,...x.keys.map(k=>m.get(k)??0)],x.position);
  assert.equal(s.finished,x.finished);
  const q=s.finished?x.target:Math.fround(x.base+s.position.scalar);
  const d=s.finished?Number(x.target<7/32):Number(x.base<7/32)+(m.get(x.keys.find(k=>k.endsWith("01")))??0);
  assert.equal(q,x.q);assert.equal(d,x.darkWeight);
  assert.equal(lp.nativeActiveControlFaceBlack(q,d),x.black);n++;
 }
 assert.equal(n,35);
 assert.throws(()=>lp.nativeActiveControlFaceBlack(1.1,.5));
});

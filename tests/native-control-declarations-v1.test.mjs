import assert from "node:assert/strict";
import {test} from "node:test";
import {readFileSync} from "node:fs";
import {nativeControlState as state,advanceNativeControl as advance,nativeControlLayout as layout,nativeControlHitTest as hit} from "../web/index.mjs";
const fixtures=JSON.parse(readFileSync(new URL("../evidence/qualification/native-control-declarations-v1/fixtures.json",import.meta.url),"utf8"));
test("owned AppKit assignment and host-authorized selection stay distinct",()=>{
 let assignments=0,actions=0,disabled=0,unset=0;
 for(const x of fixtures.filter(r=>r.case==="set"||r.case==="choose")){
  const s=state(x.kind==="menu"?"dropdown":"segmented",{scheme:x.scheme,count:x.count,rtl:x.rtl,selected:Math.max(0,x.previous),enabled:x.enabled,disabledItems:x.count>1?[1]:[]});
  const n=advance(s,x.case,0,{index:x.input});
  if(x.case==="set"){
   assert.equal(n.selected,x.selected);
   assert.equal(n.activate,false);
   if(x.previous>=0)assert.equal(n.changed,x.previous!==x.selected);else unset++;
   assignments++;
  }else if(x.enabled){
   assert.equal(n.selected,x.selected);
   assert.equal(n.activate,Boolean(x.actions));
   assert.equal(n.changed,x.previous!==x.selected);
   actions++;
  }else{
   // The direct local native method can bypass parent disable. Never
   // reproduce that bypass as an enabled host action.
   assert.equal(n.selected,s.selected);assert.equal(n.activate,false);disabled++;
  }
 }
 assert.deepEqual([assignments,actions,disabled,unset],[256,88,88,16]);
});
test("mounted explicit-width segment AX geometry and projected selected layers",()=>{
 let count=0;
 for(const x of fixtures.filter(r=>r.case==="segment-layout")){
  const s=state("segmented",{scheme:x.scheme,count:x.widths.length,selected:x.selected,rtl:x.rtl});
  const l=layout(s,{rect:x.rect,appKitGeometry:{kind:"segmented",widths:x.widths}});
  assert.deepEqual(l.regions.items,x.items);
  x.items.forEach((r,i)=>assert.equal(hit(l,[r[0]+r[2]/2,r[1]+r[3]/2]).index,i));
  for(const r of l.solid.filter(y=>y.id.startsWith("selected-")))assert.deepEqual(r.rect,x.items[x.selected]);
  count++;
 }
 assert.equal(count,80);
});
test("resting 2x horizontal slider public cell geometry",()=>{
 let count=0;
 for(const x of fixtures.filter(r=>r.case==="slider-layout")){
  const s=state("slider",{scheme:x.scheme,rtl:x.rtl,value:x.input});
  const l=layout(s,{rect:x.rect,appKitGeometry:{kind:"slider-rest",displayScale:2}});
  assert.deepEqual(l.regions.thumb,x.knob);assert.deepEqual(l.regions.track,x.bar);
  assert.equal(hit(l,[x.knob[0]+x.knob[2]/2,x.knob[3]/2]).thumb,true);
  count++;
 }
 assert.equal(count,608);
});
test("configured Return and programmatic switch endpoint actions",()=>{
 let buttons=0,switches=0;
 for(const x of fixtures){
  if(x.case==="button-key"){
   const n=advance(state("button",{scheme:x.scheme,rtl:x.rtl,enabled:x.enabled}),"key",0,{key:"enter"});
   assert.equal(n.activate,Boolean(x.actions));buttons++;
  }else if(x.case==="switch-set"){
   const n=advance(state("toggle",{scheme:x.scheme,rtl:x.rtl,enabled:x.enabled}),"set",0,{value:x.input});
   assert.equal(n.value,x.state);assert.equal(n.activate,false);switches++;
  }
 }
 assert.deepEqual([buttons,switches],[128,192]);
});
test("explicit AppKit modes reject unsupported domains without changing default geometry",()=>{
 const s=state("slider"),seg=state("segmented"),rect=[0,0,240,16];
 assert.throws(()=>layout(s,{rect,appKitGeometry:{kind:"slider-rest",displayScale:1}}));
 assert.throws(()=>layout(advance(s,"down",0,{position:.5}),{rect,appKitGeometry:{kind:"slider-rest",displayScale:2}}));
 assert.throws(()=>layout(s,{rect:[0,0,240,18],appKitGeometry:{kind:"slider-rest",displayScale:2}}));
 assert.throws(()=>layout(seg,{rect,appKitGeometry:{kind:"segmented",widths:[80,80,80]}}));
 assert.throws(()=>layout(state("glass-segmented"),{rect,appKitGeometry:{kind:"segmented",widths:[80,79,78.5]}}));
 assert.deepEqual(layout(seg,{rect}).regions.items,[[0,0,80,16],[80,0,80,16],[160,0,80,16]]);
});

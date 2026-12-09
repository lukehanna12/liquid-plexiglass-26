import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {gunzipSync} from "node:zlib";
import {nativeControlState as state,nativeControlLayout as layout} from "../web/index.mjs";

test("all 32 native switch resting model geometries across size, scheme, direction and value",()=>{
 const cases=JSON.parse(readFileSync(new URL("../evidence/qualification/control-size-refinement-v1/switch.json",import.meta.url)));
 assert.equal(cases.length,32);
 for(const row of cases){
  const t=row.graph.find(l=>l.path==="0/0/0"), k=row.graph.find(l=>l.path.split("/").length===3&&l.class==="NSViewBackingLayer");
  const [x,y,w,h]=t.frame;
  const s=state("toggle",{scheme:row.scheme.includes("Dark")?"dark":"light",rtl:!!row.rtl,value:row.on});
  const l=layout(s,{rect:[0,0,w,h]});
  assert.deepEqual(l.regions.thumb,[k.frame[0]-x,k.frame[1]-y,k.frame[2],k.frame[3]]);
  assert.deepEqual(l.regions.track,[0,0,w,h]);
 }
});
test("continuous slider nominal track and thumb dimensions match mounted AppKit rest geometry",()=>{
 let n=0;
 for(const label of ["discovery-dark","discovery-light","held-dark","held-light"]){
  const p=new URL("../evidence/qualification/native-control-declarations-v1/geometry-"+label+".jsonl.gz",import.meta.url);
  for(const row of gunzipSync(readFileSync(p)).toString().trim().split("\n").map(JSON.parse).filter(x=>x.kind==="slider")){
   const [,,w,h]=row.rect;
   const l=layout(state("slider",{value:row.value,rtl:!!row.rtl}),{rect:[0,0,w,h]});
   assert.deepEqual(l.regions.track,row.bar);
   // Native independently rounds the two thumb edges at 2x; the continuous
   // model deliberately retains nominal width without snapping.
   assert.ok(Math.abs(l.regions.thumb[0]-row.knob[0])<=.25+1e-12);
   assert.ok(Math.abs(l.regions.thumb[2]-row.knob[2])<=.5);
   assert.equal(l.regions.thumb[3],row.knob[3]);
   n++;
  }
 }
 assert.ok(n>=32);
});

test("active SwiftUI models constrain segmented and dropdown corners, dividers and wrapped switch geometry",()=>{
 let n=0;
 for(const label of ["active-dark","active-light","active-held-dark","active-held-light"]){
  const rows=gunzipSync(readFileSync(new URL("../evidence/qualification/native-control-integration-v1/"+label+".jsonl.gz",import.meta.url))).toString().trim().split("\n").map(JSON.parse);
  for(const kind of ["segmented","dropdown","glass-toggle"]){
   const row=rows.find(x=>x.route===kind&&x.phase==="baseline"&&x.enabled);
   assert.ok(row);
   const outer=row.graph.find(x=>x.path==="0/1").model;
   const [,,w,h]=outer.bounds;
   const l=layout(state(kind,{scheme:label.endsWith("dark")?"dark":"light",count:h===28?4:3,rtl:h===28,selected:row.selected,value:Number(row.on)}),{rect:[0,0,w,h]});
   if(kind==="glass-toggle"){
    const m=row.graph.find(x=>x.path==="0/1/0/0/0/0/0/0/1").model;
    assert.deepEqual(l.regions.thumb,[...m.position,...m.bounds.slice(2)]);
   }else{
    const base=row.graph.find(x=>x.path==="0/1/0/0/0").model;
    assert.equal(l.solid.find(x=>x.id==="base").radius,base.radius);
    if(kind==="segmented"){
     const observed=row.graph.filter(x=>x.model.bounds[2]===1&&x.model.radius===.5);
     const actual=l.solid.filter(x=>x.id.startsWith("divider-"));
     assert.ok(observed.length&&actual.length);
     for(const d of actual){
      assert.equal(d.radius,observed[0].model.radius);
      assert.equal(d.rect[1],observed[0].model.position[1]);
      assert.deepEqual(d.rect.slice(2),observed[0].model.bounds.slice(2));
     }
    }
   }
   n++;
  }
 }
 assert.equal(n,12);
});

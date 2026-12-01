import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {gunzipSync} from "node:zlib";
import {nativeControlState as state,advanceNativeControl as advance,nativeControlPose as pose,nativeControlTiming as timing,nativeControlLayout as layout,nativeControlHitTest as hit} from "../web/native-controls.mjs";
const root=new URL("../evidence/qualification/native-controls/motion-native/",import.meta.url),read=n=>readFileSync(new URL(n,root)),knots=JSON.parse(read("knots.json"));
test("native switch tracking: all 828 decisions in both directions",()=>{
 let count=0;for(const line of read("switch-tracking.txt").toString().trim().split("\n").slice(2)){
  const [rtl,initial,start,left,width,...expected]=line.split(/\s+/).slice(1).map(Number);
  const logical=x=>rtl?(left+width-x)/width:(x-left)/width;
  for(const [i,want] of expected.entries()){
   const s=state("toggle",{rtl:!!rtl,value:initial,reduceMotion:true});
   const d=advance(s,"down",0,{position:logical(start)});
   const m=advance(d,"move",.1,{position:logical(-6+3*i)});
   assert.equal(pose(m,.1).value,want,line+" index "+i);assert.equal(m.value,initial);count++;
  }
 }assert.equal(count,828);
});
test("native phase amplitudes and distinct pure/combined release",()=>{
 const manifest=JSON.parse(read("manifest.json"));
 for(const [n,h] of Object.entries(manifest.files))assert.equal(createHash("sha256").update(read(n)).digest("hex"),h);
 for(const scheme of ["dark","light"]){const rows=gunzipSync(read("timing-"+scheme+".jsonl.gz")).toString().trim().split("\n").map(JSON.parse);assert.equal(rows.length,821);assert.ok(rows.filter(r=>r.stage?.startsWith("set-on-")).every(r=>r.active&&r.key));}
 for(const [t,v] of knots.position)assert.ok(Math.abs(timing("toggleSet",t)-v)<1e-12);
 const s=advance(state("toggle"),"down",0,{position:.1});
 for(const [t,v] of knots.grow){assert.ok(Math.abs(pose(s,t).thumbProgress[0]-v)<1e-12);assert.ok(Math.abs(pose(s,t).thumbMaterial-v)<1e-12);}
 const c=advance(s,"cancel",.4),u=advance(s,"up",.4,{position:.1});
 assert.equal(c.thumbSpring,false);assert.equal(u.thumbSpring,true);
 assert.equal(pose(c,.8).thumbProgress[0],0);
 assert.ok(pose(u,.4+.373333333333).value>1.04);
 assert.ok(pose(u,.4+.373333333333).thumbProgress[0]<-.04);
 assert.equal(pose(u,1).value,1);
});
test("switch hit and commit use the full track, and preview retargets without jumps",()=>{
 const o={rect:[0,0,54,24]};
 let s=state("toggle");assert.equal(hit(layout(s,o),[27,12]).position,.5);
 s=advance(s,"down",0,{position:.1});assert.equal(hit(layout(s,{...o,time:.3}),[-2,12]).inside,false);
 s=advance(s,"move",.3,{position:.51});assert.equal(pose(s,.3).value,0);
 const before=pose(s,.45).value,committed=advance(s,"up",.45,{position:.51});
 assert.equal(committed.value,1);assert.equal(pose(committed,.45).value,before);assert.equal(committed.start,s.start);
 const unchanged=advance(advance(state("toggle"),"down",0,{position:.1}),"up",.1,{position:-.1,inside:false});assert.equal(unchanged.activate,false);
});

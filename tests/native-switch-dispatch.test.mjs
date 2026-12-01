import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {nativeControlState as state,advanceNativeControl as advance,nativeControlPose as pose,nativeControlLayout as layout,nativeControlHitTest as hit} from "../web/native-controls.mjs";
const root=new URL("../evidence/qualification/native-controls/switch-dispatch/",import.meta.url),read=n=>readFileSync(new URL(n,root));
test("native switch continuous and deferred tracking dispatch, all 288 observations",()=>{
 const manifest=JSON.parse(read("manifest.json"));for(const [n,h] of Object.entries(manifest.files))assert.equal(createHash("sha256").update(read(n)).digest("hex"),h);
 let count=0;
 for(const row of read("switch-event.txt").toString().trim().split("\n")){
  const [continuous,rtl,initial,start,pattern,x,y,w,h,solar,...events]=row.split(/\s+/).map(Number);
  assert.equal(solar,1);
  const logical=p=>rtl?1-(p-x)/w:(p-x)/w;
  for(const kind of ["toggle","glass-toggle"]){
   let s=advance(state(kind,{value:initial,rtl:!!rtl,continuous:!!continuous,reduceMotion:true}),"down",0,{position:logical(x+start)});
   let actions=0;
   for(let i=0;i<3;i++){
    const [px,py,value,preview,highlight,actionCount]=events.slice(i*6,i*6+6);
    const inside=px>=x&&px<x+w&&py>=y&&py<y+h;
    s=advance(s,i===2?"up":"move",.01*(i+1),{inside,position:logical(px)});
    actions+=Number(s.activate);
    assert.equal(s.value,value,row+" value "+i);
    assert.equal(pose(s).value,preview,row+" preview "+i);
    assert.equal(s.pressed,!!highlight,row+" highlight "+i);
    assert.equal(actions,actionCount,row+" actions "+i);
    count++;
   }
  }
 }assert.equal(count,576);
});
test("continuous switch actions do not restart a preview or roll back a committed value",()=>{
 let s=state("toggle",{continuous:true});
 s=advance(s,"down",0,{position:.1});
 s=advance(s,"move",.1,{position:.8});assert.equal(s.value,1);assert.equal(s.activate,true);
 const start=s.start;
 s=advance(s,"move",.12,{position:.9});assert.equal(s.start,start);assert.equal(s.activate,false);
 s=advance(s,"cancel",.15);assert.equal(s.value,1);assert.equal(s.activate,false);
 assert.equal(s.switchInitial,null);
});

test("native switch track uses half-open rectangle at exact edges",()=>{
 let n=0;for(const row of read("switch-edges.txt").toString().trim().split("\n")){
  const [rtl,initial,x,y,w,h,px,py,inside]=row.split(/\s+/).map(Number);
  for(const kind of ["toggle","glass-toggle"]){
   const s=state(kind,{value:initial,rtl:!!rtl}),l=layout(s,{rect:[x,y,w,h]});
   assert.equal(hit(l,[px,py]).inside,!!inside,row);n++;
  }
 }assert.equal(n,128);
});

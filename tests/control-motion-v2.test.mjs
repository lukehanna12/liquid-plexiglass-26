import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {nativeControlState as state,advanceNativeControl as advance,nativeControlLayout as layout,nativeControlHitTest as hit,nativeControlPose as pose} from "../web/index.mjs";
const rows=name=>readFileSync(new URL("../evidence/qualification/control-motion-v2/"+name+".tsv",import.meta.url),"utf8").trim().split("\n").map(x=>x.split("\t"));
const near=(a,b,e=1e-12)=>assert.ok(Math.abs(a-b)<=e,JSON.stringify({actual:a,expected:b}));
test("owned slider grab-offset and lifted-travel fixtures exercise the live control state and layout",()=>{
 let n=0;
 for(const [name,W,H,R,D,I,G,P,V] of rows("slider-drag")){
  const [w,h,initial,grab,point,v]=[W,H,I,G,P,V].map(Number),rtl=R==="1",scheme=D==="1"?"dark":"light",rect=[0,0,w,h],rw={12:16,14:18,16:20,20:24}[h];
  let s=state("slider",{scheme,rtl,value:initial});
  const press=hit(layout(s,{rect}),[grab,h/2]);assert.ok(press.thumb,name);
  s=advance(s,"down",0,press);
  const held=layout(s,{rect,time:1});
  near(held.regions.thumb[2],rw*1.25);near(held.regions.thumb[3],h*1.25);
  const input=hit(held,[point,h/2]);near(input.travel,w-rw*1.25);
  s=advance(s,"move",1,input);near(pose(s,1).value,v,1e-15);
  const l=layout(s,{rect,time:1}),b=l.regions.thumb;
  near(b[0]+b[2]/2,rw/2+(w-rw)*(rtl?1-v:v));
  const layers=l.solid.filter(x=>x.id.startsWith("fill-"));
  if(v===0)assert.equal(layers.length,0);
  else {
   assert.equal(layers.length,5);
   const width=v===1?w:rw/2+(w-rw)*v;
   for(const x of layers)near(x.rect[2],width);
   assert.equal(layers.at(-1).id,"fill-press");assert.equal(layers.at(-1).opacity,1);
  }
  n++;
 }
 assert.equal(n,600);
});
test("ordinary and glass switch rest/lift endpoints share the measured intrinsic dimensions",()=>{
 let n=0;
 for(const [kind,D,R,W,H,V,RW,RH,LW,LH,C] of rows("switch-endpoints")){
  const [w,h,value,rw,rh,lw,lh,c]=[W,H,V,RW,RH,LW,LH,C].map(Number);
  const rect=[0,0,w,h],scheme=D==="1"?"dark":"light",rtl=R==="1";
  let s=state(kind,{scheme,rtl,value});
  const rest=layout(s,{rect}).regions.thumb;
  near(rest[2],rw);near(rest[3],rh);near(rest[0]+rw/2,c);
  s=advance(s,"down",0,hit(layout(s,{rect}),[c,h/2]));
  const held=layout(s,{rect,time:1}),b=held.regions.thumb;
  near(b[2],lw);near(b[3],lh);near(b[0]+lw/2,c);
  const p=held.solid.find(x=>x.id==="toggle-press");
  assert.ok(p);near(p.color[3],kind==="glass-toggle"?.08:25/255,1e-8);near(p.opacity,1);
  s=advance(s,"cancel",1);
  const released=layout(s,{rect,time:2}).regions.thumb;
  near(released[2],rw);near(released[3],rh);
  n++;
 }
 assert.equal(n,16);
});

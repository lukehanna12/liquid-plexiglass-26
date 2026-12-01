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

test("native timing replay improves on the earlier projection in both appearance runs",()=>{
 const baselinePosition=[[0,0],[.04,0],[.09,.12],[.14,.4],[.19,.68],[.24,.88],[.3,1]],baselineGrow=[[0,0],[.035,0],[.06,.035],[.1,.18],[.14,.5],[.19,.87],[.24,1]],baselineShrink=[[0,0],[.04,0],[.09,.12],[.14,.4],[.19,.68],[.24,.88],[.3,1.01],[.36,1.04],[.42,1.035],[.5,1.015],[.65,1]],baselineUnlift=[[0,0],[.04,.01],[.09,.2],[.14,.5],[.19,.76],[.24,.93],[.3,1]];
 function curve(a,t,over=false){
  if(t>=a.at(-1)[0])return a.at(-1)[1];
  const d=i=>(a[i+1][1]-a[i][1])/(a[i+1][0]-a[i][0]),slope=i=>{if(i===0||i===a.length-1)return 0;const x=d(i-1),y=d(i);return x*y<=0?0:2*x*y/(x+y);};
  const i=a.findIndex((p,i)=>i<a.length-1&&t<a[i+1][0]),[t0,y]=a[i],[t1,z]=a[i+1],h=t1-t0,x=(t-t0)/h,v=(2*x*x*x-3*x*x+1)*y+(x*x*x-2*x*x+x)*h*slope(i)+(-2*x*x*x+3*x*x)*z+(x*x*x-x*x)*h*slope(i+1);
  return over?v:Math.max(0,Math.min(1,v));
 }
 const down=advance(state("toggle"),"down",0,{position:.1}),cancel=advance(down,"cancel",.4),stats={};
 const add=(key,a,b,y)=>{assert.ok(Number.isFinite(y));const r=stats[key]??={n:0,old:0,new:0};r.n++;r.old+=(a-y)**2;r.new+=(b-y)**2;};
 for(const scheme of ["dark","light"])for(const r of gunzipSync(read("timing-"+scheme+".jsonl.gz")).toString().trim().split("\n").map(JSON.parse)){
  if(!r.active||!r.key||!r.stage)continue;
  const x=r.graph.find(g=>g.path.split("/").length===3&&g.class==="NSViewBackingLayer"&&g.model.bounds[2]>=25&&g.model.bounds[2]<=52&&g.model.bounds[3]>=15&&g.model.bounds[3]<=32);if(!x)continue;
  const t=r.elapsed,w=x.model.bounds[2],p=(x.model.position[0]+w/2-18)/18,g=(w-32)/18,op=1-r.graph.find(q=>q.path===x.path+"/0").model.opacity;
  if(r.stage.startsWith("set-"))add(scheme+"Position",curve(baselinePosition,t),timing("toggleSet",t),r.stage.startsWith("set-on")?p:1-p);
  if(r.stage.startsWith("press-")){add("pressGeometry",curve(baselineGrow,t),pose(down,t).thumbProgress[0],g);add("pressMaterial",curve(baselineGrow,t),pose(down,t).thumbMaterial,op);}
  if(r.stage.startsWith("release-")){add("releaseGeometry",1-curve(baselineShrink,t,true),pose(cancel,t+.4).thumbProgress[0],g);add("releaseMaterial",1-curve(baselineUnlift,t),pose(cancel,t+.4).thumbMaterial,op);}
 }
 const report={};for(const [key,v] of Object.entries(stats)){const old=Math.sqrt(v.old/v.n),now=Math.sqrt(v.new/v.n);assert.ok(now<old,key);report[key]={samples:v.n,oldRMSE:old,newRMSE:now};}
 assert.equal(stats.darkPosition.n,492);assert.equal(stats.lightPosition.n,492);assert.equal(stats.releaseGeometry.n,328);
 console.log(JSON.stringify({nativeMotionReplay:report,scope:"normalized logical position and lift amplitude, not native framebuffer or exact scheduling"}));
});

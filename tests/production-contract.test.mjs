import test from "node:test";
import assert from "node:assert/strict";
import {ContinuousScene,Glass,glassEffect,material,sample,renderReference,precisionPlan,validateViewport,prepareVectorPath,GlassEffectContainer,glassEffectTransition,unionField,sampleUnion,stepInteraction} from "../web/index.mjs";
import {startServer} from "../scripts/serve.mjs";
const scene=()=>new ContinuousScene(2,2,[0,.2,.4,1,1,.2,.4,1,.2,.3,.4,1,.9,.3,.4,1],{step:[100,100]});
const effect=(id="x",rect=[0,0,80,60],glass=Glass.clear)=>glassEffect({id,rect,glass,shape:"capsule"});
test("scene input, returned values and geometry are independent immutable snapshots",()=>{
 const input=[0,0,0,1,1,1,1,1],s=new ContinuousScene(2,1,input);
 input[0]=1;s.rgba[0]=1;assert.deepEqual(s.box(0,0,0,0),[0,0,0,1]);
 assert.throws(()=>s.step[0]=3,TypeError);assert.throws(()=>s.width=3,TypeError);
 const a=material(effect());assert.ok(Object.isFrozen(a));assert.ok(Object.isFrozen(a.rows));
});
test("prepared path copies geometry and f32 transport data",()=>{
 const contours=[[[[0,0],[10,0]],[[10,0],[10,10]],[[10,10],[0,10]],[[0,10],[0,0]]]];
 const p=prepareVectorPath(contours);const c=p.curves[0];p.curves[0]=99;contours[0][0][0][0]=99;
 assert.equal(p.curves[0],c);assert.equal(p.contours[0][0][0][0],0);assert.ok(Object.isFrozen(p));
});
test("viewport resource bounds, nonfinite coordinates and precision exhaustion fail closed",()=>{
 for(const v of [{width:0,height:1},{width:4096,height:4096,samples:16},{width:1,height:1,density:1e-320},{width:1,height:1,origin:[Infinity,0]}])assert.throws(()=>validateViewport(v),RangeError);
 const s=scene(),e=effect();assert.equal(precisionPlan(e,s,{width:4,height:4,magnification:1e6}).route,"cpu");
 assert.throws(()=>renderReference(e,s,{width:1,height:1,magnification:1e30}),/precision/);
});
test("same logical point stays stable at high display magnification",()=>{
 const s=scene(),e=effect(),p=[40.25,30.5],expected=sample(e,s,...p);
 for(const m of [1,2,100,1e6]){
  const out=renderReference(e,s,{width:1,height:1,origin:p.map(v=>v-.5/m),magnification:m,samples:1});
  for(let i=0;i<4;i++)assert.ok(Math.abs(out[i]-expected[i])<1e-7);
 }
});
test("matched transition preserves endpoints and recomputes optical parameters",()=>{
 const a=effect("x",[0,0,40,30]),b=effect("x",[10,20,200,100]);
 assert.equal(glassEffectTransition(a,b,0).surface,a);assert.equal(glassEffectTransition(a,b,1).surface,b);
 const mid=glassEffectTransition(a,b,.5).surface;assert.deepEqual(mid.rect,[5,10,120,65]);assert.equal(material(mid).amount,-60);
 assert.throws(()=>glassEffectTransition(a,effect("x",b.rect,Glass.regular),.5),/matching/);
 assert.throws(()=>stepInteraction(0,0,1,.1,0),/spring/);
});
test("container bridges connected groups and handles a medial-axis union",()=>{
 const c=new GlassEffectContainer({spacing:10});for(const [id,x] of [["a",0],["b",60],["bridge",30]])c.add(effect(id,[x,0,25,25]));
 assert.equal(c.groups().length,1);assert.equal(c.groups()[0].length,3);
 const g=c.groups()[0],f=unionField(g,12.5,12.5,10);assert.ok(f.opticalNormal.every(Number.isFinite));
 assert.ok(sampleUnion(g,scene(),12.5,12.5,{spacing:10}).every(Number.isFinite));
 assert.throws(()=>c.add(g[0]),/Duplicate/);
});
test("local studio server does not expose repository or native evidence",async()=>{
 const server=await startServer();
 try{
  assert.equal((await fetch(server.url+"/demo/test.html")).status,200);
  for(const p of ["/.git/config","/evidence/oracle/manifest.json","/web/%2e%2e/.git/config","/Cargo.toml"])assert.equal((await fetch(server.url+p)).status,404);
 }finally{await server.close();}
});

test("fixed mip native and continuous consumers retain an identical immutable source snapshot",async()=>{
 const {fixedMipScenes,fixedMipField}=await import("../web/index.mjs");
 const src=Uint8Array.from({length:4*4*4},(_,i)=>i%4===3?255:i*3%256);
 const entries=fixedMipScenes(src,4,4,{base:[0,0],limits:[0,0,3,3],baseSize:[4,4],mipSize:[2,2],noBaseMip:false});
 const f=fixedMipField(entries),before=f.native(1,1,0),c=f.continuous(1,1,0);
 src.fill(0);entries[0].level.values.fill(0);entries.splice(0,1);
 assert.deepEqual(f.native(1,1,0),before);assert.deepEqual(f.continuous(1,1,0),c);
});

test("finite SwiftUI value semantics and explicit default shape counterpart",async()=>{
 const {defaultGlassEffect,glassButtonStyle}=await import("../web/index.mjs");
 const r=Glass.regular,red=r.tint([1,0,0,1]),blue=r.tint([0,0,1,1]);
 assert.ok(r.equals(Glass.regular));assert.equal(r.tint(null),r);assert.equal(red.tint(null),red);
 assert.ok(!red.equals(r));assert.ok(red.tint([0,0,1,1]).equals(blue));
 assert.ok(r.interactive().interactive(false).equals(r));assert.ok(glassButtonStyle(Glass.clear).equals(Glass.clear.interactive()));
 const s=defaultGlassEffect({id:"native-default",rect:[0,0,120,40]});
 assert.equal(s.shape,"capsule");assert.equal(s.geometry.radius,20);
 assert.equal(glassEffect({id:"existing",rect:[0,0,120,40]}).shape,"rounded-rectangle");
});

test("high-level diamond presentation does not allocate a redundant GPU prefix",async()=>{
 const {readFileSync}=await import("node:fs");
 const index=readFileSync(new URL("../web/api-core.mjs",import.meta.url),"utf8");
 const canvas=readFileSync(new URL("../web/canvas.mjs",import.meta.url),"utf8");
 assert.match(index,/field\(surface,x,y,\{tolerance:plan.budget\}\);q\[5\]=8;q.set\(\[f.distance,...f.opticalNormal,1\],48\)/);
 assert.match(index,/createEvaluator\(scene,\{kernel:"diamond",integrator:"direct"\}\)/);
 assert.match(canvas,/integrator="direct",offscreen=false/);
 assert.match(canvas,/lastFrame=null;\s*const width=canvas.width/);
 assert.match(canvas,/stride\*height>device.limits.maxBufferSize/);
});

test("native transparent tint value semantics survive descriptor operations and grouping",async()=>{
 const {glassButtonStyle,nativeStaticTintGraph}=await import("../web/index.mjs");
 const r=Glass.regular,c=r.tint([0,0,0,0]),red=r.tint([1,0,0,0]),blue=r.tint([0,0,1,0]);
 assert.equal(r.hasTint,false);assert.equal(c.hasTint,true);
 assert.ok(!c.equals(r)&&!red.equals(r)&&!red.equals(blue)&&!c.equals(red));
 assert.equal(c.tint(null),c);assert.ok(c.interactive(false).equals(c));
 assert.ok(!Glass.identity.tint([0,0,0,0]).equals(Glass.identity));
 assert.ok(c.appearance("light").appearance("dark").equals(c));
 assert.ok(glassButtonStyle().equals(r.interactive()));
 assert.ok(glassButtonStyle(true,[0,0,0,0]).equals(c.interactive()));
 const a=glassEffect({id:"a",rect:[0,0,40,30],glass:r});
 const b=glassEffect({id:"b",rect:[0,0,40,30],glass:c});
 assert.equal(new GlassEffectContainer({spacing:5}).add(a).add(b).groups().length,2);
 assert.throws(()=>glassEffect({...a,glass:c,projection:"air-background"}),/untinted/);
 assert.throws(()=>glassEffectTransition(a,glassEffect({...a,glass:c}),.5),/material/);
 const s=scene();assert.deepEqual(sample(a,s,15,15),sample(b,s,15,15));
 const graph=g=>nativeStaticTintGraph({style:g.style,scheme:g.scheme,opacity:g.hasTint?g.rgba[3]:null});
 assert.equal(graph(r).layerCount,13);assert.equal(graph(c).layerCount,20);
});

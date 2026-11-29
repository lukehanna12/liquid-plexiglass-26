import test from "node:test";
import assert from "node:assert/strict";
import {Glass,glassEffect,ContinuousScene,precisionPlan,render,sample,field,material} from "../web/index.mjs";
const scene=new ContinuousScene(2,2,[.1,.2,.3,1,.2,.3,.4,1,.3,.4,.5,1,.4,.5,.6,1],{step:[128,128]});
const s=glassEffect({id:"deep",rect:[0,0,120,60],glass:Glass.clear,shape:"capsule"});
test("precision dispatch tightens with magnification without altering material",()=>{
 const options={width:3,height:3,origin:[60,30],samples:1};
 assert.equal(precisionPlan(s,scene,{...options,magnification:1}).route,"gpu");
 assert.equal(precisionPlan(s,scene,{...options,magnification:1e6}).route,"cpu");
 assert.equal(precisionPlan(s,scene,{...options,magnification:1e14}).route,"unsupported");
 const m=material(s);for(const magnification of [1,4,16,1000,1e6]){precisionPlan(s,scene,{...options,magnification});assert.deepEqual(material(s),m);}
});
test("deep zoom directly evaluates logical points, not a magnified old frame",async()=>{
 const p=[60,1e-6],m=1e6;
 const frame=await render(s,scene,{width:1,height:1,origin:p.map(v=>v-.5/m),magnification:m,samples:1});
 const c=sample(s,scene,...p);assert.deepEqual([...frame],[...Float32Array.from(c)]);
 const inside=field(s,60,1e-6),outside=field(s,60,-1e-6);
 assert.ok(inside.distance<0&&outside.distance>0);
 const frame2=await render(s,scene,{width:1,height:1,origin:[60-.5/m,-1e-6-.5/m],magnification:m,samples:1});
 assert.deepEqual([...frame2],[0,0,0,0]);
});
test("world coordinates that cannot resolve the output footprint fail closed",async()=>{
 const shifted=glassEffect({id:"far",rect:[1e14,1e14,120,60]});
 await assert.rejects(render(shifted,scene,{width:1,height:1,origin:[1e14,1e14],magnification:1e6,samples:1}),/precision exhausted/);
});

test("presentation fallback encodes each final subsample before averaging",async()=>{
 const {renderCPU}=await import("../web/precision.mjs");
 const view={width:1,height:1,origin:[0,0],samples:2};
 const a=renderCPU(s,scene,view,{},(_s,_b,x)=>[x,x,x,1],undefined,x=>x*x);
 assert.equal(a[0],.3125);
});

test("logical fallback retains original coefficient and corner precision instead of f32 transport rounding",async()=>{
 const {query,pointReference}=await import("../web/gpu-evaluator.mjs");
 const a=query({x:17.000000001,y:9.000000001,w:40,h:30,r:7,mode:5,radii:[-7.00000001,-6.00000001,-5.00000001,-4.00000001],sceneX:61,sceneY:21,amount:-17.0000001,depth:6.00000001,diamondStep:[.75,.75]});
 const g=pointReference(a,scene,{kernel:"diamond",precision:"logical"}),t=pointReference(a,scene,{kernel:"diamond"});
 assert.equal(a.logical.lanes[8],-7.00000001);assert.notEqual(a[8],a.logical.lanes[8]);assert.ok(g.every(Number.isFinite)&&t.every(Number.isFinite));assert.notDeepEqual(g,t);
});

test("local frames preserve subpixel coverage in large world coordinates",async()=>{
 const {renderRebasedReference,rebaseFrame,renderReference}=await import("../web/index.mjs");
 const anchor=[1e14,1e14],farScene=scene.withOrigin(anchor);
 const far=glassEffect({id:"distant",rect:[...anchor,120,60],glass:Glass.clear,shape:"capsule"});
 const view={width:1,height:1,origin:[anchor[0]+60,anchor[1]],magnification:1e6,samples:1};
 assert.equal(precisionPlan(far,farScene,view).route,"unsupported");
 for(const dy of [-1e-6,1e-6]){
  const expected=renderReference(s,scene,{...view,origin:[60,dy]});
  const actual=renderRebasedReference(far,farScene,view,{}, {anchor,originOffset:[0,dy]});
  assert.deepEqual(actual,expected);assert.equal(actual[3],dy<0?0:1);
 }
 const frame=rebaseFrame(far,farScene,view,{}, {anchor,originOffset:[0,1e-6]});
 assert.deepEqual(frame.surface.geometry,s.geometry);assert.deepEqual(material(frame.surface),material(s));
 assert.deepEqual(farScene.box(anchor[0]+1,anchor[1]+1),scene.box(1,1));
 farScene.rgba.fill(0);assert.deepEqual(farScene.box(anchor[0]+1,anchor[1]+1),scene.box(1,1));
 assert.throws(()=>rebaseFrame(far,farScene,view,{}, {anchor:[Infinity,0]}),/anchor/);
});
test("local frames preserve interactive coordinates and asymmetric geometry",async()=>{
 const {rebaseFrame,renderReference}=await import("../web/index.mjs");
 const a=[1e12,-1e12],opts={id:"interactive",glass:Glass.regular.interactive().tint([.2,.3,.5,.4]),shape:"rounded-rectangle",radii:[7,9,11,13],blurContext:{helperWidth:256,helperHeight:128,otherRadius:4}};
 const near=glassEffect({...opts,rect:[0,0,120,60]}),far=glassEffect({...opts,rect:[...a,120,60]});
 const state={pointer:[40,20,.2,-.3],hover:.3,press:.5},v={width:2,height:2,origin:[30,15],magnification:4,samples:2};
 const f=rebaseFrame(far,scene.withOrigin(a),{...v,origin:[a[0]+30,a[1]+15]},{...state,pointer:[a[0]+40,a[1]+20,.2,-.3]},{anchor:a});
 assert.deepEqual(f.surface.geometry,near.geometry);assert.deepEqual(f.state.pointer,state.pointer);
 assert.deepEqual(renderReference(f.surface,f.scene,f.viewport,f.state),renderReference(near,scene,v,state));
});

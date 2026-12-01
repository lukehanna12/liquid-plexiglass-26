import test from "node:test";
import assert from "node:assert/strict";
import {Glass,glassEffect,glassEffectID,glassEffectUnion,glassEffectTransition,DefaultGlassEffectShape,GlassEffectContainer,GlassEffectContainerView,glassEffectView,glassProminentButtonStyle,ContinuousScene,prepareVectorPath,field,sampleContainer,renderContainerReference,renderContainer,rebaseContainer} from "../web/index.mjs";
const scene=new ContinuousScene(1,1,[.2,.3,.4,1]);
test("native default layout and non-square Circle bounds",()=>{
 assert.equal(DefaultGlassEffectShape.role,"fill");assert.equal(DefaultGlassEffectShape.layoutDirectionBehavior,"fixed");
 assert.deepEqual(DefaultGlassEffectShape.sizeThatFits(),[10,10]);assert.deepEqual(DefaultGlassEffectShape.sizeThatFits([100,null]),[100,10]);
 assert.equal(DefaultGlassEffectShape.path([7,13,120,40]).geometry.radius,20);
 const c=glassEffect({rect:[7,13,120,40],shape:"circle"});assert.deepEqual(c.rect,[47,13,40,40]);assert.ok(field(c,67,33).distance<0);assert.ok(field(c,8,33).distance>0);
});
test("optional identity and independent union namespace",()=>{
 const c=new GlassEffectContainer({spacing:0}),a=glassEffect({rect:[0,0,40,30]}),b=glassEffectID(a,42,Symbol("identity"));
 c.add(a).add(a);assert.equal(c.groups().length,2);
 assert.equal(glassEffectID(b,null).id,null);
 assert.throws(()=>glassEffectTransition(a,a,.5),/identity/);
 const n=Symbol("union"),u=glassEffectUnion(b,7,n),v=glassEffectUnion(glassEffectID(a,"other","separate"),7,n);
 assert.equal(new GlassEffectContainer().add(u).add(v).groups().length,1);
 assert.equal(new GlassEffectContainer().add(u).add(glassEffectUnion(v,7,Symbol("different"))).groups().length,2);
});
test("portable AppKit descriptors and container rendering",async()=>{
 const view=glassEffectView({rect:[0,0,40,30],style:"clear",cornerRadius:8,contentView:"label"});
 const c=new GlassEffectContainerView({contentView:"host"}).addView(view);
 assert.equal(view.contentView,"label");assert.equal(c.contentView,"host");assert.equal(glassProminentButtonStyle().isInteractive,true);
 assert.equal(sampleContainer(c,scene,20,15)[3],1);
 const v={width:2,height:2,origin:[19,14],samples:2};
 assert.deepEqual(await renderContainer(c,scene,v,{}, {backend:"cpu"}),renderContainerReference(c,scene,v));
 const a=[1e14,1e14],far=new GlassEffectContainerView().addView(glassEffectView({rect:[...a,40,30],style:"clear",cornerRadius:8}));
 const fr=rebaseContainer(far,scene.withOrigin(a),{...v,origin:[a[0]+19,a[1]+14]},{},{anchor:a});
 assert.deepEqual(renderContainerReference(fr.container,fr.scene,fr.viewport,fr.state),renderContainerReference(c,scene,v));
});
test("matched vector transitions retain original Bezier controls",()=>{
 const square=r=>prepareVectorPath([[[[-r,-r],[r,-r]],[[r,-r],[r,r]],[[r,r],[-r,r]],[[-r,r],[-r,-r]]]]);
 const a=glassEffect({id:"v",rect:[0,0,40,40],shape:"path",path:square(6)}),b=glassEffect({...a,path:square(10)});
 const mid=glassEffectTransition(a,b,.5).surface;
 assert.deepEqual(mid.path.contours[0][0],[[-8,-8],[8,-8]]);assert.ok(field(mid,27,20).distance<0);
});
test("explicit global mip gate prevents incorrect merged material",()=>{
 const a=glassEffect({id:"a",rect:[0,0,60,40],glass:Glass.clear,blurContext:{helperWidth:128,helperHeight:128,otherRadius:12,globalMipGate:0}}),b=glassEffect({...a,id:"b",blurContext:{...a.blurContext,globalMipGate:1}});
 assert.equal(new GlassEffectContainer({spacing:10}).add(a).add(b).groups().length,2);
});

import test from "node:test";
import assert from "node:assert/strict";
import {Glass,glassEffect,ContinuousScene,prepareVectorPath,sample,renderReference,GlassEffectContainer,sampleContainer,renderContainerReference,glassEffectTransition,precisionPlan} from "../web/index.mjs";
const scene=new ContinuousScene(4,4,Array.from({length:64},(_,i)=>i%4===3?1:(i*17%61)/60),{step:[32,24]});
const state={pointer:[35,25,.2,-.1],hover:.35,press:.2};
const rectangle=prepareVectorPath([[[[-35,-20],[35,-20]],[[35,-20],[35,20]],[[35,20],[-35,20]],[[-35,20],[-35,-20]]]]);
const variants=[
 {shape:"rectangle"},{shape:"capsule"},{shape:"circle"},
 {shape:"rounded-rectangle",radii:[8,14,18,5]},
 {shape:"path",path:rectangle}
];
const views=[[1,1],[2,.5],[1,8],[4,32],[1,1e6],[8,125000]];
function pixel(p,density,magnification){const rate=density*magnification;return {width:1,height:1,samples:1,origin:p.map(v=>v-.5/rate),density,magnification};}
function close(actual,expected,label){for(let i=0;i<4;i++)assert.ok(Math.abs(actual[i]-expected[i])<=2e-6,label+" channel "+i+": "+actual[i]+" vs "+expected[i]);}
test("logical appearance invariance across shapes, materials, tint, interaction, density and magnification",()=>{
 let controls=0;
 for(const options of variants)for(const style of ["clear","regular","identity"])for(const scheme of ["light","dark"])for(const interactive of [false,true]){
  const surface=glassEffect({id:"surface",rect:[0,0,100,64],glass:new Glass({style,scheme,interactive,tint:interactive?[.3,.5,.7,.2]:null}),...options});
  for(const p of [[50,32],[35.25,26.125],[50,19.5]])for(const [density,zoom] of views){
   const v=pixel(p,density,zoom);
   assert.notEqual(precisionPlan(surface,scene,v).route,"unsupported");
   const c=sample(surface,scene,...p,state);
   close(renderReference(surface,scene,v,state),[c[0]*c[3],c[1]*c[3],c[2]*c[3],c[3]],JSON.stringify({options:options.shape,style,scheme,interactive,p,density,zoom}));
   controls++;
  }
 }
 assert.equal(controls,1080);
});
test("matched transition and merged container preserve logical samples",()=>{
 const from=glassEffect({id:"a",rect:[0,0,60,40],glass:Glass.regular,shape:"capsule"});
 const to=glassEffect({id:"a",rect:[10,10,90,55],glass:Glass.regular,shape:"capsule"});
 const mid=glassEffectTransition(from,to,.4).surface;
 const peer=glassEffect({id:"b",rect:[45,10,60,40],glass:Glass.regular,shape:"capsule"});
 const group=new GlassEffectContainer({spacing:16}).add(mid).add(peer);
 for(const p of [[40,25],[55,30],[70,25]])for(const [density,zoom] of views){
  const c=sampleContainer(group,scene,...p,state);
  close(renderContainerReference(group,scene,pixel(p,density,zoom),state),c,"container");
 }
});

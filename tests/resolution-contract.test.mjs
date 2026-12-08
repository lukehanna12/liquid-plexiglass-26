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

test("original quadratic and cubic rims retain independently derived normals at deep zoom",async()=>{
 const {contourField}=await import("../web/vector-field.mjs");
 const curves=[[[-5,0],[0,-9],[6,0]],[[-5,0],[-2,-8],[4,-10],[6,0]]];
 const blend=(a,b,t)=>a.map((v,k)=>v*(1-t)+b[k]*t);
 const evaluate=(c,t)=>{while(c.length>1)c=c.slice(1).map((p,i)=>blend(c[i],p,t));return c[0];};
 let count=0;
 for(const curve of curves){
  const contour=[curve,[[6,0],[-5,0]]],path=prepareVectorPath([contour],{tolerance:1e-4});
  const degree=curve.length-1,derivative=curve.slice(1).map((p,i)=>p.map((v,k)=>degree*(v-curve[i][k])));
  for(const t of [.187654321,.371234567,.712345678]){
   const p=evaluate(curve,t),v=evaluate(derivative,t),l=Math.hypot(...v),n=[v[1]/l,-v[0]/l];
   for(const d of [-.1,-.001,-1e-7,-1e-9,.1,.001,1e-7,1e-9]){
    const q=p.map((x,k)=>x+n[k]*d);
    for(const zoom of [1,10,100,1000,1e6]){
     const f=contourField(path.contours,q,{tolerance:Math.min(1e-4,1/(16*zoom))});
     assert.ok(f.converged&&f.distance!==null,JSON.stringify({t,d,zoom,f}));
     assert.ok(Math.abs(f.distance-d)<2e-13);
     assert.ok(Math.hypot(...f.opticalNormal.map((x,k)=>x-n[k]))<2e-9,JSON.stringify({t,d,zoom,f}));
     count++;
    }
   }
  }
 }
 assert.equal(count,240);
});
test("prepared immutable topology is exactly equivalent to uncached contours",async()=>{
 const {contourField}=await import("../web/vector-field.mjs");
 const square=r=>[[[-r,-r],[r,-r]],[[r,-r],[r,r]],[[r,r],[-r,r]],[[-r,r],[-r,-r]]];
 for(const fillRule of ["evenodd","nonzero"]){
  const raw=[square(8),square(3).reverse().map(s=>s.slice().reverse())];
  const prepared=prepareVectorPath(raw,{fillRule});
  for(const rule of ["evenodd","nonzero"])for(const q of [[1,.25],[4,2],[8.1,1.2]]){
   const options={fillRule:rule,tolerance:1e-7};
   assert.deepEqual(contourField(prepared.contours,q,options),contourField(structuredClone(raw),q,options));
  }
  const f=contourField(prepared.contours,[4,2],{fillRule});
  raw[0][0][0][0]=-99;
  assert.deepEqual(contourField(prepared.contours,[4,2],{fillRule}),f);
 }
});
test("curved glyph-like rim appearance evaluates the same logical points across densities and magnifications",()=>{
 const curve=[[-5,0],[-2,-8],[4,-10],[6,0]],path=prepareVectorPath([[curve,[[6,0],[-5,0]]]]);
 const surface=glassEffect({id:"curved-glyph",rect:[0,0,20,20],shape:"path",path,glass:Glass.regular});
 const uniform=new ContinuousScene(1,1,[.15,.37,.65,1],{step:[1,1]});
 for(const source of [uniform,scene])for(const p of [[9,5],[10,6],[10,5.5],[11,4.5]]){
  const c=sample(surface,source,...p);
  for(const density of [1,2,4])for(const zoom of [1,10,100,1000,1e6]){
   close(renderReference(surface,source,pixel(p,density,zoom)),[c[0]*c[3],c[1]*c[3],c[2]*c[3],c[3]],"curved rim");
  }
 }
});

import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {performance} from "node:perf_hooks";
import * as current from "../web/native-controls.mjs";
const priorSource=new URL("../benchmarks/baselines/control-active-feedback-binding-successor/web-native-controls.mjs.reviewed",import.meta.url);
const prior=await import("data:text/javascript;base64,"+Buffer.from(readFileSync(priorSource,"utf8").replace(/from "(\.\/[^"]+)"/g,(_,rel)=>"from "+JSON.stringify(new URL("../web/"+rel.slice(2),import.meta.url).href))).toString("base64"));
const optimizedSource=new URL("../benchmarks/baselines/control-package-performance-successor/web-native-controls.mjs.reviewed",import.meta.url);
const optimized=await import("data:text/javascript;base64,"+Buffer.from(readFileSync(optimizedSource,"utf8").replace(/from "(\.\/[^"]+)"/g,(_,rel)=>"from "+JSON.stringify(new URL("../web/"+rel.slice(2),import.meta.url).href))).toString("base64"));
const schemes=["light","dark"],profiles=["regular","clear","prominent","menu","slider-thumb","control-wrapper","toolbar-wrapper"];
const sizes=[[13,13],[24,20],[74.5,24],[80,28],[100,36],[169.5,24],[90,82],[100.75,23.5]];
const faces=readFileSync(new URL("../evidence/qualification/control-active-feedback-binding-v5/resolved-faces.tsv",import.meta.url),"utf8").trim().split("\n").map(line=>{
 const [white,black,saturation,...rest]=line.split("\t").map(Number);
 return {white,black,saturation,fill:rest.slice(0,4)};
});
const ctx={sourceRect:[-16,-16,320,160]};
function compare(name,args){
 const a=prior[name],b=current[name];
 let x,y,ae,be;
 try{x=a(...args);}catch(e){ae=[e.constructor.name,e.message];}
 try{y=b(...args);}catch(e){be=[e.constructor.name,e.message];}
 assert.deepEqual(be,ae,name+" "+JSON.stringify(args));
 // The LiftPortal native-fidelity successor intentionally changes only these
 // bound lanes. Preserve all other predecessor comparisons, including layout,
 // and independently verify the new lanes against captured bytes.
 if(name==="nativeControlOptics"&&args[0]==="slider-thumb"&&x&&y){
  const {scope:xs,uniforms:xu,...xr}=x,{scope:ys,uniforms:yu,...yr}=y;
  const omit=({blurWord,shadowRows,shadowBaseAlpha,blurWeights,blurDistances,...rest})=>rest;
  assert.deepEqual(yr,xr);
  assert.deepEqual(omit(yu),omit(xu));
  assert.deepEqual(optimized.nativeControlOptics(...args),x);
 }else assert.deepEqual(y,x,name+" "+JSON.stringify(args));
 return y;
}
test("lossless control preparation preserves every old/new operand, layout and capture word",()=>{
 let count=0;
 for(const p of profiles)for(const scheme of schemes)for(const pressed of [false,true])for(const size of sizes){
  for(const edr of [0,1,2.25])for(const selectedSurfaceScale of [null,.25,.5]){
   compare("nativeControlOptics",[p,scheme,{...ctx,pressed,size,edr,selectedSurfaceScale}]);count++;
  }
 }
 for(const p of profiles.filter(p=>p!=="slider-thumb"))for(const scheme of schemes)for(const face of faces){
  compare("nativeControlOptics",[p,scheme,{...ctx,size:[74.5,24],face}]);count++;
 }
 for(const scheme of schemes)for(const p of profiles)for(let i=0;i<10;i++){
  compare("nativeControlMatrix",[p,scheme,i]);count++;
 }
 for(const scheme of schemes)for(const size of sizes)for(const scale of [.125,.25,.5,1]){
  if(size.every(v=>v>=4))compare("menuReplayBytes",[scheme,size,scale]);
  count++;
 }
 for(const scheme of schemes)for(const kind of ["button","slider","toggle","segmented","dropdown","glass-toggle","glass-segmented","toolbar-segmented"])for(const rtl of [false,true])for(const enabled of [true,false]){
  const opts={scheme,rtl,enabled,items:["One","Two","Three"],style:"prominent"};
  const a=prior.nativeControlState(kind,opts),b=current.nativeControlState(kind,opts);
  assert.deepEqual(a,b);
  for(const time of [0,.025,.15,.4]){
   const options={rect:[0,0,180,24],time,windowActive:time!==.4};
   assert.deepEqual(optimized.nativeControlLayout(b,options),prior.nativeControlLayout(a,options));count++;
  }
 }
 // Explicit extended-white and invalid inputs, and no observable shared mutable bytes.
 for(const face of [{white:1.19,black:.2,saturation:1.2,fill:[.15,.1,0,.3]},{white:1.3,black:0,saturation:1,fill:[0,0,0,0]},{white:-0,black:-0,saturation:0,fill:[-0,0,0,0]},{white:NaN,black:0,saturation:1,fill:[0,0,0,0]}]){
  for(const p of ["regular","menu","control-wrapper"])compare("nativeControlOptics",[p,"light",{...ctx,size:[74.5,24],face}]);
 }
 const a=current.menuReplayBytes("light",[90,82]),b=current.menuReplayBytes("light",[90,82]);a.fill(0);assert.deepEqual(b,prior.menuReplayBytes("light",[90,82]));
 const m=current.nativeControlMatrix("glass-toggle","light",0),n=current.nativeControlMatrix("glass-toggle","light",0);
 assert.notEqual(m.matrix,n.matrix);assert.ok(Object.isFrozen(m.matrix));assert.deepEqual(m,n);
 assert.ok(count>3000);
});
test("held-out continuous faces and scale contexts preserve exact predecessor behavior",()=>{
 let seed=0x6055648;const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32);
 for(let i=0;i<4096;i++){
  const alpha=i%17===0?0:i%19===0?1:rnd();
  const face={white:i%7===0?Math.fround(1.15):rnd()*1.2,black:rnd(),saturation:rnd()*2,fill:[rnd()*alpha,rnd()*alpha,rnd()*alpha,alpha]};
  if(i%23===0)face.fill[0]=-0;
  const p=profiles.filter(x=>x!=="slider-thumb")[i%6],scheme=schemes[i%2],size=[40+rnd()*160,13+rnd()*50];
  const q={sourceRect:[rnd()*-40,rnd()*-30,30+rnd()*500,25+rnd()*300],pressed:!!(i&2),edr:rnd()*4,size,face,selectedSurfaceScale:i%3===0?null:rnd()*.875+.125,captured:!!(i&4)};
  compare("nativeControlOptics",[p,scheme,q]);
 }
});
test("lossless control preparation retains the independent measured endpoint and feedback routes",async()=>{
 const {ContinuousScene}=await import("../web/sampling.mjs"),scene=new ContinuousScene(1,1,[.2,.4,.6,1]);
 for(const scheme of schemes)for(const kind of ["button","slider","glass-toggle","glass-segmented","toolbar-segmented","dropdown"]){
  const state=current.nativeControlState(kind,{scheme,items:["One","Two","Three"],value:.98}),l=optimized.nativeControlLayout(state,{rect:[0,0,86.5,24]});
  for(const density of [1,10,100,1000]){
   const v={width:4,height:4,origin:[30,8],density,samples:1};
   assert.deepEqual(await optimized.renderNativeControlFrame(l,scene,v,{backend:"cpu"}),await prior.renderNativeControlFrame(l,scene,v,{backend:"cpu"}));
  }
 }
});
test("opt-in interleaved control setup benchmark",()=>{
 if(process.env.LP_BENCH!=="1")return;
 const cases=[];
 for(const scheme of schemes)for(const p of profiles)for(const pressed of [false,true])for(const size of sizes)cases.push([p,scheme,{...ctx,pressed,size,face: p==="slider-thumb"?null:faces[3]}]);
 const sets={
  binding:[...cases,...cases.map(([p,s,c])=>[p,s,{...c,face:null}])],
  matrix:schemes.flatMap(s=>["glass-toggle","glass-segmented","slider-thumb"].flatMap(p=>[0,1].map(i=>[p,s,i])))
 };
 for(const [k,args] of Object.entries(sets)){
  const name=k==="binding"?"nativeControlOptics":"nativeControlMatrix",fs=[prior[name],current[name]],ts=[[],[]];
  let accumulator=0;
  for(let r=0;r<8;r++)for(const i of r%2?[1,0]:[0,1]){
   const start=performance.now();
   for(let n=0;n<(k==="binding"?25:3000);n++)for(const x of args){
    const v=fs[i](...x);accumulator+=(k==="binding"?v.uniforms.faceRows[0]:v.matrix[0]);
   }
   if(r>1)ts[i].push(performance.now()-start);
  }
  assert.ok(Number.isFinite(accumulator));const median=t=>t.sort((a,b)=>a-b)[Math.floor(t.length/2)];
  console.log("CONTROL_BENCH "+JSON.stringify({route:k,cases:args.length,oldMS:median(ts[0]),newMS:median(ts[1]),paired:6}));
 }
});

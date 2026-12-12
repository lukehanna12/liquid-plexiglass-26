import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {performance} from "node:perf_hooks";
import * as current from "../web/native-controls.mjs";
import {ContinuousScene} from "../web/sampling.mjs";
const oldURL=new URL("../benchmarks/baselines/control-solid-menu-successor/web-native-controls.mjs.reviewed",import.meta.url);
const prior=await import("data:text/javascript;base64,"+Buffer.from(readFileSync(oldURL,"utf8").replace(/from "(\.\/[^"]+)"/g,(_,rel)=>"from "+JSON.stringify(new URL("../web/"+rel.slice(2),import.meta.url).href))).toString("base64"));
const scene=new ContinuousScene(3,2,[.1,.2,.3,1,.4,.2,.8,.75,.3,.7,.1,1,.8,.5,.1,.5,.2,.7,.9,1,.9,.2,.1,1],{origin:[-50,-20],step:[100,100]});
const cases=[];
const make=(k,s,o)=>current.nativeControlLayout(s,o);
for(const scheme of ["light","dark"])for(const kind of ["button","slider","toggle","segmented","dropdown","glass-toggle","glass-segmented","toolbar-segmented"])for(const rtl of [false,true]){
 const s=current.nativeControlState(kind,{scheme,rtl,count:5,selected:2,value:.37,style:rtl?"clear":"regular",enabled:scheme==="light"});
 const rect=[-12.5,8.25,kind==="toggle"||kind==="glass-toggle"?54:120,kind==="toolbar-segmented"?36:kind==="slider"?16:24];
 cases.push(make(kind,s,{rect,windowActive:rtl}));
}
for(const scheme of ["light","dark"])for(const vp of [{height:80,offset:0,up:false,down:true},{height:80,offset:48,up:true,down:true},{height:80,offset:98,up:true,down:false}]){
 let s=current.advanceNativeControl(current.nativeControlState("dropdown",{count:7,scheme}),"open",0);
 // full=178. bottom clip=56 so last offset=122.
 if(vp.up&&!vp.down)vp.offset=122;
 for(const index of [0,2,4,6]){
  const n=current.advanceNativeControl(s,"move",0,{index});
  cases.push(make("dropdown",n,{rect:[0,-30,90,24],menuWidth:90,appKitGeometry:{kind:"menu-rows",separators:[],origin:[-7.25,11.5],viewport:vp}}));
 }
}
const compare=async(l,v,opts={})=>{
 const a=await prior.renderNativeControlFrame(l,scene,v,{backend:"cpu",...opts}),b=await current.renderNativeControlFrame(l,scene,v,{backend:"cpu",...opts});
 assert.deepEqual(new Uint32Array(b.buffer),new Uint32Array(a.buffer),JSON.stringify({kind:l.kind,v,clip:l.regions?.menuClip}));
 return b.length;
};
test("frame preparation preserves exact predecessor float words across controls and clipped sample lattices",async()=>{
 let frames=0,words=0;
 for(const l of cases){
  const clip=l.regions.menuClip??l.rect;
  const views=[
   {width:5,height:5,origin:[clip[0]-.5,clip[1]-.5],density:1,samples:2},
   {width:7,height:5,origin:[clip[0]+clip[2]-3.125,clip[1]+clip[3]-2.75],density:1.25,samples:3},
   {width:6,height:6,origin:[clip[0]+clip[2]/2,clip[1]+clip[3]/2],density:1000,samples:2},
   {width:8,height:6,origin:[clip[0]-40,clip[1]-40],density:.2,samples:1}];
  for(const v of views){words+=await compare(l,v);frames++;}
 }
 console.log("V6_FRAME_WORDS "+JSON.stringify({frames,words}));
});
test("all 256 opacity words and half-bin adjacent inputs preserve paint and signed zeros",async()=>{
 const l=current.nativeControlLayout(current.nativeControlState("slider",{value:.5}),{rect:[0,0,100,16]});
 const track=l.solid.find(x=>x.id==="track"),opacity=[-0,0,1];
 for(let i=0;i<256;i++)opacity.push(i/255);
 for(let i=0;i<255;i++)opacity.push((i+.5)/255,(i+.5)/255-2**-26,(i+.5)/255+2**-26);
 const solid=opacity.map((o,i)=>({...track,rect:[i,0,1,1],radius:0,color:[i%2?-.0:.19461785766275264,.67,.42,i%3===0?-.0:.37],opacity:o}));
 // The public layer budget is 512. Compare each contiguous chunk.
 for(let i=0;i<solid.length;i+=256){
  const layers=solid.slice(i,i+256);
  await compare({...l,solid:layers,glass:[],backdrop:null},{width:layers.length,height:1,origin:[i,0],samples:1});
 }
});
test("mutable caller layouts and explicit binding overrides retain old rendering and validation",async()=>{
 const l=cases.find(x=>x.kind==="button"&&x.scheme==="light");
 const copy=structuredClone(l),v={width:4,height:4,origin:[0,10],samples:2};
 const binding=current.nativeControlOptics(l.glass[0].profile,l.scheme,{sourceRect:[-50,-20,300,200],size:l.glass[0].rect.slice(2)});
 await compare(copy,v,{bindings:{[l.glass[0].id]:binding}});
 for(const bad of [{...copy,regions:{...copy.regions,menuClip:[0,0,3,3]}},{...copy,solid:[{...copy.solid[0],opacity:2}]}]){
  const err=async f=>{try{await f(bad,scene,v,{backend:"cpu"});return null;}catch(e){return [e.constructor.name,e.message];}};
  assert.deepEqual(await err(current.renderNativeControlFrame),await err(prior.renderNativeControlFrame));
 }
 const clip=cases.find(x=>x.regions.menuClip);
 await compare(structuredClone(clip),{width:10,height:8,origin:[0,12],samples:2});
});
test("opt-in paired complete CPU frame benchmark",async()=>{
 if(process.env.LP_BENCH!=="1")return;
 const selected=[cases.find(x=>x.kind==="button"),cases.find(x=>x.kind==="slider"),cases.find(x=>x.kind==="glass-segmented"),cases.find(x=>x.regions.menuClip&&x.solid.some(y=>y.id==="menu-highlight"))];
 for(const l of selected){
  const r=l.regions.menuClip??l.rect,v={width:20,height:12,origin:[r[0]+r[2]/2-10,r[1]+r[3]/2-6],samples:3};
  const times=[[],[]],fs=[prior.renderNativeControlFrame,current.renderNativeControlFrame];
  for(let round=0;round<8;round++)for(const i of round%2?[1,0]:[0,1]){
   const t=performance.now();let last;
   for(let k=0;k<4;k++)last=await fs[i](l,scene,v,{backend:"cpu"});
   assert.equal(last.length,v.width*v.height*4);if(round>=2)times[i].push(performance.now()-t);
  }
  const median=x=>x.sort((a,b)=>a-b)[Math.floor(x.length/2)];
  console.log("V6_RENDER_BENCH "+JSON.stringify({kind:l.kind,frames:4,samples:v.samples,oldMS:median(times[0]),newMS:median(times[1]),pairs:6}));
 }
});
test("explicit foreground callback and exact clip-boundary sample order are preserved",async()=>{
 const l=cases.find(x=>x.kind==="button"&&x.scheme==="light");
 const v={width:6,height:5,origin:[l.rect[0]+12,l.rect[1]+8],samples:3},calls=[[],[]];
 const frame=async(f,i)=>f(l,scene,v,{backend:"cpu",foregroundCoverage:(...args)=>{
  calls[i].push(args);return args[2]%3===0?0:args[2]%3===1?.25:1;
 }});
 const a=await frame(prior.renderNativeControlFrame,0),b=await frame(current.renderNativeControlFrame,1);
 assert.deepEqual(calls[1],calls[0]);assert.deepEqual(new Uint32Array(b.buffer),new Uint32Array(a.buffer));
 for(const menu of cases.filter(x=>x.regions.menuClip)){
  const [x,y,w,h]=menu.regions.menuClip;
  for(const origin of [[x-.5,y-.5],[x+w-.5,y+h-.5],[x-20,y-20]])
   await compare(menu,{width:3,height:3,origin,samples:1});
 }
});
test("opt-in isolated slider constituent-stack benchmark",async()=>{
 if(process.env.LP_BENCH_SOLID!=="1")return;
 const slider=current.nativeControlLayout(current.nativeControlState("slider",{value:.63,scheme:"dark"}),{rect:[0,0,180,16]});
 const l={...slider,solid:slider.solid.filter(x=>x.id==="track"||x.id.startsWith("fill-")),glass:[],backdrop:null};
 const v={width:180,height:12,origin:[0,2],samples:4};
 await compare(l,v);
 const times=[[],[]],fs=[prior.renderNativeControlFrame,current.renderNativeControlFrame];
 for(let round=0;round<10;round++)for(const i of round%2?[1,0]:[0,1]){
  const t=performance.now();
  for(let k=0;k<6;k++)await fs[i](l,scene,v,{backend:"cpu"});
  if(round>=2)times[i].push(performance.now()-t);
 }
 const median=x=>{x.sort((a,b)=>a-b);return (x[3]+x[4])/2;};
 console.log("V6_SOLID_BENCH "+JSON.stringify({kind:"slider track/fill only",frames:6,width:v.width,height:v.height,samples:v.samples,oldMS:median(times[0]),newMS:median(times[1]),pairs:8}));
});

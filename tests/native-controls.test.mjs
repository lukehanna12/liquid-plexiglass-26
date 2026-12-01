import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {createHash} from "node:crypto";
import {CONTROL_EVIDENCE,nativeControlState as state,advanceNativeControl as advance,nativeControlPose as pose,nativeControlTiming as timing,nativeControlLayout as layout,nativeControlHitTest as hit,nativeControlOptics,nativeControlForegroundQuery,renderNativeControlFrame} from "../web/index.mjs";
import {makeSource} from "../demo/air-fixtures.mjs";
import {menuFilterScalars,menuReplayBytes} from "../web/native-controls.mjs";
import {controlShadowMask} from "../web/control-gpu.mjs";
const source={source:makeSource(),sourceRect:[-16,-16,320,160]};
test("target control observations and all twelve central binding bytes",async()=>{
 const base=new URL("../evidence/qualification/native-controls/",import.meta.url),r=JSON.parse(await readFile(new URL("receipt.json",base))),b=JSON.parse(await readFile(new URL("bindings.json",base)));
 assert.equal(CONTROL_EVIDENCE.runs,23);assert.equal(CONTROL_EVIDENCE.observations,701);assert.equal(Object.keys(b).length,12);
 for(const [k,v] of Object.entries(b)){
  assert.equal(v.binding.size,264);assert.equal(createHash("sha256").update(Buffer.from(v.binding.hex,"hex")).digest("hex"),v.binding.sha256);
  assert.equal(v.trace.pending,0);assert.equal(v.trace.errors.length,0);
  const [style,scheme,pressed]=k.split("-");assert.equal(nativeControlOptics(style,scheme,{sourceRect:source.sourceRect,pressed:pressed==="true"}).captured,true);
  assert.ok(v.observations.every(x=>x.appActive));assert.equal(v.observations.at(-1).stage,"capture");
 }
 assert.ok(r);for(const scheme of ["dark","light"])assert.equal(nativeControlOptics("menu",scheme,{sourceRect:source.sourceRect}).captured,false);
});
test("empirical curves interpolate every observed aggregate knot and remain monotone",()=>{
 for(const [kind,points] of Object.entries(CONTROL_EVIDENCE.curves)){
  for(const [t,y] of points)assert.ok(Math.abs(timing(kind,t)-y)<1e-12);
  let a=timing(kind,0);for(let i=1;i<=400;i++){const b=timing(kind,i/1000);assert.ok(b>=0&&b<=1);assert.ok(kind==="sliderTap"?b>=a-1e-12:b<=a+1e-12);a=b;}
 }
});
test("buttons track exit/reentry, cancel, disabled and keyboard",()=>{
 let s=state("button");s=advance(s,"down",0);assert.equal(s.pressed,true);
 s=advance(s,"move",.01,{inside:false});assert.equal(s.pressed,false);
 s=advance(s,"move",.02);assert.equal(s.pressed,true);
 const l=layout(s,{rect:[0,0,68.5,24]});assert.ok(nativeControlForegroundQuery(l,"overlay",{sourceAlpha:1,sampled:[.2,.2,.2,1]}));
 s=advance(s,"up",.03);assert.equal(s.activate,true);assert.equal(s.pressed,false);
 s=advance(s,"down",.04);s=advance(s,"cancel",.05);s=advance(s,"up",.06);assert.equal(s.activate,false);
 s=advance(s,"enable",.07,{enabled:false});s=advance(s,"down",.08);assert.equal(s.pressed,false);
 s=advance(s,"enable",.09,{enabled:true});assert.equal(advance(s,"key",.1,{key:"enter"}).activate,true);
});
test("segments commit on release, RTL hit regions and disabled items",()=>{
 let s=state("segmented",{rtl:true,disabledItems:[1]});s=advance(s,"down",0,{index:2});assert.equal(s.selected,0);
 s=advance(s,"move",.01,{index:1});assert.equal(s.highlight,null);s=advance(s,"up",.02,{index:2});assert.equal(s.selected,2);
 const l=layout(s,{rect:[0,0,169.5,24]});assert.equal(hit(l,[5,12]).index,2);
 s=advance(s,"key",.03,{key:"left"});assert.equal(s.selected,2);
 s=advance(s,"key",.04,{key:"right"});assert.equal(s.selected,0);
});
test("slider tap, drag, interruption, reduced motion, RTL",()=>{
 let s=state("slider");s=advance(s,"down",0,{position:.8});assert.equal(s.value,.8);assert.equal(pose(s,0).value,.25);assert.ok(pose(s,.16).value>.25&&pose(s,.16).value<.8);
 const v=pose(s,.1).value;s=advance(s,"set",.1,{value:.4});assert.equal(pose(s,.1).value,v);
 s=advance(s,"move",.12,{position:.9});assert.equal(pose(s,.12).value,.9);s=advance(s,"up",.13,{position:1.2});assert.equal(s.value,1);
 let r=state("slider",{rtl:true,reduceMotion:true,steps:10});r=advance(r,"set",.2,{value:.36});assert.equal(pose(r,.2).value,.4);
 assert.equal(hit(layout(r,{rect:[0,0,240,16]}),[10,8]).position,1);
 assert.throws(()=>advance(r,"tick",.1));
});
test("dropdown selection action follows closing animation; cancel, keyboard and reduced motion",()=>{
 let s=state("dropdown",{disabledItems:[1]});s=advance(s,"open",0);s=advance(s,"move",.01,{index:2});s=advance(s,"choose",.02,{index:2});
 assert.equal(s.selected,0);assert.equal(s.activate,false);assert.equal(pose(s,.07).opacity,1);assert.ok(pose(s,.20).opacity<1);
 s=advance(s,"tick",.4);assert.equal(s.selected,2);assert.equal(s.activate,true);assert.equal(pose(s).visible,false);assert.equal(advance(s,"tick",.41).activate,false);
 s=advance(s,"key",.5,{key:"down"});assert.equal(s.highlight,0);s=advance(s,"key",.6,{key:"down"});assert.equal(s.highlight,2);
 s=advance(s,"key",.7,{key:"escape"});assert.equal(s.motion,"menuCancel");
 let r=advance(state("dropdown",{reduceMotion:true}),"open",0);r=advance(r,"choose",.01,{index:2});assert.equal(r.activate,true);assert.equal(r.selected,2);
});
test("logical geometry and independent output sample density",async()=>{
 for(const kind of ["button","segmented","slider","dropdown"]){
  let s=state(kind);if(kind==="dropdown")s=advance(s,"open",0);if(kind==="button")s=advance(s,"down",0);
  const l=layout(s,{rect:[0,0,kind==="slider"?240:94,kind==="slider"?16:24]});
  const x=kind==="dropdown"?45:15,y=kind==="dropdown"?40:8;
  const a=await renderNativeControlFrame(l,null,{width:1,height:1,origin:[x-.5,y-.5],samples:1},{backend:"cpu",source});
  const b=await renderNativeControlFrame(l,null,{width:1,height:1,origin:[x-.5e-6,y-.5e-6],magnification:1e6,samples:1},{backend:"auto",source});
  assert.ok(a.every((v,i)=>Math.abs(v-b[i])<1e-6),kind);
 }
});
test("evidence and implementation receipt is source-bound",async()=>{
 const root=new URL("../",import.meta.url),base=new URL("evidence/qualification/native-controls/",root),manifest=JSON.parse(await readFile(new URL("manifest.json",base)));
 for(const [name,hash] of Object.entries(manifest.files)){const b=await readFile(new URL(name,base));assert.equal(createHash("sha256").update(b).digest("hex"),hash,name);}
 for(const [name,hash] of Object.entries(manifest.sourceOverlay)){const b=await readFile(new URL(name,root));assert.equal(createHash("sha1").update("blob "+b.length+"\0").update(b).digest("hex"),hash,name);}
 const fit=JSON.parse(await readFile(new URL("timing-fit.json",base)));
 for(const k of ["sliderTap","menuCancel","menuChoose"]){assert.ok(fit[k].samples>=20);assert.ok(fit[k].rmse<.025);assert.ok(fit[k].maxAbsoluteError<.08);}
 const gpu=JSON.parse(await readFile(new URL("apple-m2.json",base)));assert.equal(gpu.adapter.vendor,"apple");assert.equal(gpu.adapter.isFallbackAdapter,false);assert.equal(gpu.frames,36);assert.ok(gpu.maxAbsoluteError<2e-4);
});

test("Oracle menu evidence and eight independent same-input shader joins",async()=>{
 const base=new URL("../evidence/qualification/native-controls/",import.meta.url),read=p=>readFile(new URL(p,base)),json=async p=>JSON.parse(await read(p)),hash=b=>createHash("sha256").update(b).digest("hex");
 assert.equal((await read("oracle/source-commit.txt")).toString().trim(),"9ba14d6e18442cd2b833a64a2983d9783f38d8aa");
 for(const kind of ["filter","selection"]){
  const data=await json("oracle/live_appkit_popup_menu_"+kind+".json"),probe=await read("oracle/target_appkit_popup_menu_"+kind+".m");
  assert.equal(data.source_sha256,hash(probe));assert.equal(data.source_bytes,probe.length);assert.equal(data.target.build,"25F80");
  assert.equal(data.cases.length,kind==="filter"?6:2);
 }
 const records=await json("menu-replays.json");
 assert.equal(Object.keys(records).length,8);let joins=0;
 for(const [key,r] of Object.entries(records)){
  assert.equal(r.trace.pending,0);assert.equal(r.trace.errors.length,0);assert.ok(r.observation.appActive&&r.observation.key);
  for(const row of r.trace.rows){assert.equal(hash(Buffer.from(row.hex,"hex")),row.sha256);joins++;}
  assert.equal(r.binding.size,264);const bytes=Buffer.from(r.binding.hex,"hex");
  assert.equal(hash(bytes),r.binding.sha256);
  assert.deepEqual(Buffer.from(menuReplayBytes(key.split("-")[0],r.observation.size)).subarray(64),bytes.subarray(64),key);
 }
 assert.equal(joins,176);
});
test("ten live AppKit menu cases constrain sixteen size-dependent scalar families",async()=>{
 const text=await readFile(new URL("../evidence/qualification/native-controls/menu-heldout.txt",import.meta.url),"utf8"),data=[];let c;
 for(const l of text.split("\n")){
  const a=l.split(" ");
  if(a[0]==="CASE"){c={scheme:a[1].includes("Dark")?"dark":"light",count:+a[2],q:{}};data.push(c);}
  else if(a[0]==="MENU"){c.size=a.slice(1,3).map(Number);c.active=a.at(-1)==="active=1";}
  else if(a[0].startsWith("input")&&a.length===2&&a[1]!=="null")c.q[a[0]]=+a[1];
 }
 assert.equal(data.length,10);
 const keys={inputBlurRadius:"radius",inputInnerRefractionAmount:"innerAmount",inputInnerRefractionHeight:"innerHeight",inputOuterRefractionAmount:"outerAmount",inputOuterRefractionHeight:"outerHeight",inputShadowAmount:"shadowAmount",inputShadowHeight:"shadowHeight",inputShadowBlurRadius:"shadowBlurRadius",inputShadowOpacity:"shadowOpacity",inputShadowVibrancyContribution:"shadowVibrancy",inputSDRShadowOpacity:"sdrShadow",inputBleedAmount:"bleedAmount",inputBleedHeight:"bleedHeight",inputBleedBlurRadius:"bleedBlurRadius",inputBleedOpacity:"bleedOpacity",inputBlurDistance0:"blurDistance"};
 for(const c of data){assert.ok(c.active);const q=menuFilterScalars(c.scheme,c.size);for(const [a,b] of Object.entries(keys))assert.ok(Math.abs(c.q[a]-q[b])<1e-8,JSON.stringify({scheme:c.scheme,count:c.count,a,observed:c.q[a],actual:q[b]}));}
});
test("segment spacing and continuous thumb shadow match finite native witnesses",async()=>{
 const base=new URL("../evidence/qualification/native-controls/",import.meta.url),json=async p=>JSON.parse(await readFile(new URL(p,base))),fit=await json("thumb-fit.json");
 const s=advance(state("segmented"),"down",0,{index:1}),l=layout(s,{rect:[0,0,169.5,24]});
 assert.deepEqual(l.solid.find(x=>x.id==="press").rect,[57.5,0,55.5,24]);
 const l2=layout(state("segmented",{selected:2}),{rect:[0,0,169.5,24]});
 assert.deepEqual(l2.solid.find(x=>x.id==="selected-0").rect,[114,0,55.5,24]);assert.deepEqual(l2.solid.find(x=>x.id==="divider-1").rect,[56.5,5,1,14]);
 for(const scheme of ["dark","light"]){
  const d=await json("thumb-"+scheme+"-samples.json"),q=fit[scheme];let error=0,n=0;
  assert.equal(d.samples.length,1225);
  for(const [x,y,r,g,b] of d.samples){
   if(Math.hypot(Math.max(Math.abs(x)-2,0),y)-8<1||Math.abs(y)<5)continue;
   const a=1-(1-q.alpha[0]*controlShadowMask([-10,-8+q.offset[0],20,16],q.sigma[0],x,y))*(1-q.alpha[1]*controlShadowMask([-10,-8+q.offset[1],20,16],q.sigma[1],x,y)),obs=1-(r+g+b)/(d.background[0]+d.background[1]+d.background[2]);error+=(a-obs)**2;n++;
  }
  assert.equal(n,917);assert.ok(Math.sqrt(error/n)<.002);
  const thumb=layout(state("slider",{scheme}),{rect:[0,0,240,16]}).solid.find(x=>x.id==="thumb");
  assert.ok(Math.abs(thumb.color[0]-d.body[0])<1e-6);
 }
 const drag=await json("drag-pid.json");for(const scheme of ["dark","light"]){assert.equal(drag[scheme].length,68);assert.equal(new Set(drag[scheme].map(x=>x.value)).size,1);}
});
test("selected menu row and thumb shadow remain independent of requested resolution",async()=>{
 let s=advance(state("dropdown"),"open",0);s=advance(s,"move",0,{index:1});
 for(const [l,x,y] of [[layout(s,{rect:[0,0,94,24]}),42.125,62.125],[layout(state("slider"),{rect:[0,0,240,16]}),64.125,17.125]]){
  const a=await renderNativeControlFrame(l,null,{width:1,height:1,origin:[x-.5,y-.5],samples:1},{backend:"cpu",source});
  const b=await renderNativeControlFrame(l,null,{width:1,height:1,origin:[x-.5e-6,y-.5e-6],magnification:1e6,samples:1},{backend:"auto",source});
  assert.ok(a.every((v,i)=>Math.abs(v-b[i])<1e-6));assert.ok(a[3]>0);
 }
});
test("native slider cell tracks exact values, grab offsets and press/release dimensions",async()=>{
 const base=new URL("../evidence/qualification/native-controls/",import.meta.url),opts={rect:[0,0,240,16]},near=(a,b)=>assert.ok(Math.abs(a-b)<1e-10,JSON.stringify({a,b}));
 for(const [file,t] of [["appkit-cell.json",0],["appkit-cell-geometry.json",.48]]){
  const runs=JSON.parse(await readFile(new URL(file,base)));assert.equal(runs.length,4);
  for(const r of runs){
   assert.ok(r.active&&r.key);assert.equal(r.observations.length,5);
   const scheme=r.scheme.includes("Dark")?"dark":"light";let s=state("slider",{scheme});
   s=advance(s,"down",0,hit(layout(s,opts),[r.observations[0].x,8]));
   assert.equal(s.value,.25);
   for(const o of r.geometry??[])if(o.stage==="down"){
    const th=layout(s,{...opts,time:o.elapsed}).regions.thumb;
    near(th[2],o.knob[2]);near(th[3],o.knob[3]);
   }
   for(const o of r.observations.slice(1)){
    s=advance(s,"move",t,hit(layout(s,{...opts,time:t}),[o.x,8]));near(s.value,o.value);
   }
   s=advance(s,"up",t);near(s.value,r.final);
   for(const o of r.geometry??[])if(o.stage==="up"){
    const th=layout(s,{...opts,time:t+o.elapsed}).regions.thumb;
    near(th[2],o.knob[2]);near(th[3],o.knob[3]);
   }
  }
 }
 let s=state("slider"),l=layout(s,opts);s=advance(s,"down",0,hit(l,[69,8]));
 const before=pose(s,.09).thumbProgress;s=advance(s,"up",.09);assert.deepEqual(pose(s,.09).thumbProgress,before);
 s=advance(s,"down",.14,hit(layout(s,{...opts,time:.14}),[65,8]));assert.ok(pose(s,.38).thumbProgress.every(v=>v===1));
 let reduced=state("slider",{reduceMotion:true,rtl:true});reduced=advance(reduced,"down",0,hit(layout(reduced,opts),[175,8]));assert.deepEqual(pose(reduced,0).thumbProgress,[1,1]);
 reduced=advance(reduced,"move",.1,hit(layout(reduced,{...opts,time:.1}),[-50,8]));assert.equal(reduced.value,1);
 reduced=advance(reduced,"up",.1);assert.deepEqual(pose(reduced,.1).thumbProgress,[0,0]);
});

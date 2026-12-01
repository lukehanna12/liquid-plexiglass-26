import assert from "node:assert/strict";
import {spawnSync} from "node:child_process";
import {mkdir,writeFile} from "node:fs/promises";
import {AirMipSource,nativeControlState as state,advanceNativeControl as advance,nativeControlLayout as layout,nativeControlHitTest as hit,nativeControlTiming as timing,nativeControlPose as pose,renderNativeControlFrame} from "../web/index.mjs";
const expected=[],source={source:new AirMipSource([{width:1,height:1,values:[.3,.4,.5,1]}]),sourceRect:[-16,-16,320,160]};
for(const m of ["sliderTap","menuCancel","menuChoose"])for(const t of [0,.015,.047,.095,.145,.21,.26,.35,.4])expected.push(["T",timing(m,t)]);
for(const scheme of ["dark","light"])for(const kind of ["button","segmented","slider","dropdown","glass-segmented","toolbar-segmented","toggle","glass-toggle"])for(let i=0;i<3;i++){
 let s=state(kind,{scheme,style:kind==="button"?["regular","clear","prominent"][i]:"regular"}),time=0;
 if(kind==="button"){if(i>0)s=advance(s,"down",0);}
 if(["segmented","glass-segmented","toolbar-segmented"].includes(kind)){s=advance(s,"down",0,{index:1});if(i>0)s=advance(s,"up",.01,{index:1});time=.1;}
 if(kind==="slider"){s=advance(s,"down",0,{position:.8});time=[0,.145,.4][i];}
 if(kind==="dropdown"){s=advance(s,"open",0);s=advance(s,"move",0,{index:1});if(i>0){s=advance(s,i===1?"dismiss":"choose",.01,{index:1});time=.15;}}
 if(kind.includes("toggle")){s=advance(s,"down",0,{position:0,thumb:true});if(i===2)s=advance(s,"up",.24,{position:0,inside:true});time=[.10,.24,.38][i];}
 const l=layout(s,{rect:[0,0,kind==="slider"?240:kind==="glass-segmented"?169.5:kind==="toolbar-segmented"?184.5:kind.includes("toggle")?54:94,kind==="slider"?16:kind==="toolbar-segmented"?36:24],time});
 const origins=[[2.125,5.125],[42.125,48.125]];if(l.regions.thumb){const t=l.regions.thumb;origins.push([t[0]+5.125,5.125],[t[0]-3.125,16.125]);}if(kind==="dropdown")origins.push([42.125,62.125]);
 for(const origin of origins)expected.push(["F",...await renderNativeControlFrame(l,null,{width:4,height:3,origin,samples:2},{backend:"cpu",source})]);
}
for(const scheme of ["dark","light"]){
 const opts={rect:[0,0,240,16]};let s=state("slider",{scheme});s=advance(s,"down",0,hit(layout(s,opts),[69,8]));
 for(const [time,release] of [[.03,false],[.12,false],[.24,false],[.30,true]]){
  if(release)s=advance(s,"up",.24);
  const l=layout(s,{...opts,time}),t=l.regions.thumb;
  for(const origin of [[t[0]+2.125,t[1]+2.125],[t[0]-3.125,t[1]+t[3]+.125]])expected.push(["F",...await renderNativeControlFrame(l,null,{width:4,height:3,origin,samples:2},{backend:"cpu",source})]);
 }
}
for(const age of [.08,.14,.22,.34]){
 const a=advance(state("toggle"),"set",0,{value:1}),b=advance(a,"set",age,{value:0});
 for(const dt of [0,.013,.024,.05,.1,.2,.35,.52,.6])expected.push(["T",pose(b,age+dt).value]);
}
for(const age of [.08,.14,.2]){
 const a=advance(state("glass-toggle"),"down",0,{position:.1}),b=advance(a,"cancel",age);
 for(const dt of [0,.013,.024,.05,.1,.2,.35]){const p=pose(b,age+dt);expected.push(["T",p.thumbProgress[0],p.thumbMaterial]);}
}
for(const age of [.045,.075,.11,.14,.18]){
 const a=advance(state("slider"),"down",0,{position:.25,thumb:true}),b=advance(a,"up",age);
 for(const dt of [0,.002,.004,.03,.07,.13,.32,.36,.4]){const p=pose(b,age+dt);expected.push(["T",p.thumbProgress[0],p.thumbMaterial]);}
}
const run=spawnSync("cargo",["test","--quiet","--test","native_controls","parity_cases","--","--nocapture"],{encoding:"utf8",maxBuffer:8*1024*1024});
assert.equal(run.status,0,run.stderr);const got=run.stdout.split("\n").filter(l=>l.startsWith("CONTROL_CASE ")).map(l=>l.slice(13).split(" "));
assert.equal(got.length,expected.length);let max=0,frames=0,channels=0,timingCases=0;
for(let i=0;i<got.length;i++){const [kind,...a]=got[i],[k,...b]=expected[i];assert.equal(kind,k);assert.equal(a.length,b.length);if(k==="F"){frames++;channels+=b.length;}else timingCases++;for(let j=0;j<b.length;j++){const e=Math.abs(Number(a[j])-b[j]);max=Math.max(max,e);assert.ok(e<(k==="T"?1e-12:2e-6),JSON.stringify({i,j,e,a:a[j],b:b[j]}));}}
const result={frames,channels,timingCases,maxAbsoluteError:max,scope:"Independent Rust and JavaScript logical geometry, control timing and optical composition; not native framebuffer equivalence"};
await mkdir("benchmark-output",{recursive:true});await writeFile("benchmark-output/native-controls-parity.json",JSON.stringify(result,null,2)+"\n");console.log(JSON.stringify(result));

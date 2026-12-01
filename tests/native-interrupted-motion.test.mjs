import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {nativeControlState as state,advanceNativeControl as advance,nativeControlPose as pose,nativeControlTiming as timing} from "../web/native-controls.mjs";
const root=new URL("../evidence/qualification/native-controls/interrupted-motion/",import.meta.url),read=n=>readFileSync(new URL(n,root));
const grow=JSON.parse(readFileSync(new URL("../evidence/qualification/native-controls/motion-native/knots.json",import.meta.url))).grow;
function curve(t){
 if(t>=grow.at(-1)[0])return 1;
 const d=i=>(grow[i+1][1]-grow[i][1])/(grow[i+1][0]-grow[i][0]),slope=i=>{if(i===0||i===grow.length-1)return 0;const x=d(i-1),y=d(i);return x*y<=0?0:2*x*y/(x+y);};
 const i=grow.findIndex((p,i)=>i<grow.length-1&&t<grow[i+1][0]),[a,y]=grow[i],[b,z]=grow[i+1],h=b-a,x=(t-a)/h;
 return (2*x*x*x-3*x*x+1)*y+(x*x*x-2*x*x+x)*h*slope(i)+(-2*x*x*x+3*x*x)*z+(x*x*x-x*x)*h*slope(i+1);
}
test("interruption preserves native motion momentum in both appearances",()=>{
 const manifest=JSON.parse(read("manifest.json"));for(const [n,h] of Object.entries(manifest.files))assert.equal(createHash("sha256").update(read(n)).digest("hex"),h);
 const fit=JSON.parse(read("fit.json"));assert.ok(Math.abs(fit.decay-fit.runtimeDecay)<1e-5);assert.ok(Math.abs(fit.frequency-fit.runtimeFrequency)<1e-5);assert.ok(fit.maxRecurrenceError<1e-7);
 const stats={},add=(key,a,b,y)=>{const r=stats[key]??={n:0,old:0,new:0};r.n++;r.old+=(a-y)**2;r.new+=(b-y)**2;};
 for(const line of read("replay.tsv").toString().trim().split("\n")){
  const [scheme,stage,...raw]=line.split(" "),[age,t,v,g,m]=raw.map(Number),kind=scheme==="dark"?"toggle":"glass-toggle";
  const init=state(kind,{scheme});
  if(stage.startsWith("reverse")){
   const a=advance(init,"set",0,{value:1}),b=advance(a,"set",age,{value:0});
   assert.equal(pose(a,age).value,pose(b,age).value);
   add(scheme+"Position",pose(a,age).value*(1-timing("toggleSet",t)),pose(b,age+t).value,v);
  }else{
   const a=advance(init,"down",0,{position:.1}),b=advance(a,"cancel",age);
   const p=pose(a,age),q=pose(b,age+t);
   assert.ok(Math.abs(p.thumbProgress[0]-pose(b,age).thumbProgress[0])<1e-12);
   assert.ok(Math.abs(p.thumbMaterial-pose(b,age).thumbMaterial)<1e-12);
   add(scheme+"LiftGeometry",p.thumbProgress[0]*(1-curve(t)),q.thumbProgress[0],g);
   add(scheme+"LiftMaterial",p.thumbMaterial*(1-curve(t+1/60)),q.thumbMaterial,m);
  }
 }
 const report={};for(const [key,v] of Object.entries(stats)){const old=Math.sqrt(v.old/v.n),now=Math.sqrt(v.new/v.n);assert.ok(now<old*.75,key+":"+now+" vs "+old);report[key]={samples:v.n,oldRMSE:old,newRMSE:now};}
 console.log(JSON.stringify({nativeInterruptedMotion:report}));
});
test("interrupted position has continuous velocity, endpoint settlement, and repeat stability",()=>{
 const a=advance(state("toggle"),"set",0,{value:1}),t=.14,b=advance(a,"set",t,{value:0}),dt=1e-6;
 const left=(pose(a,t).value-pose(a,t-dt).value)/dt,right=(pose(b,t+dt).value-pose(b,t).value)/dt;
 assert.ok(Math.abs(left-right)<.001);assert.ok(pose(b,t+.04).value>pose(b,t).value);assert.equal(pose(b,t+.6).value,0);
 let s=state("glass-toggle");for(let i=0;i<1000;i++){const t=i*.019;s=advance(s,"set",t,{value:i%2});const p=pose(s,t+.009);assert.ok(Number.isFinite(p.value));assert.ok(p.value>=-.1&&p.value<=1.1);}
 const r=advance(advance(state("toggle",{reduceMotion:true}),"set",0,{value:1}),"set",.1,{value:0});assert.equal(pose(r,.1).value,0);assert.equal(r.motionVelocity,null);
});

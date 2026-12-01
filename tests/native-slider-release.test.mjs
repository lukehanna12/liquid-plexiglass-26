import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {gunzipSync} from "node:zlib";
import {nativeControlState as state,advanceNativeControl as advance,nativeControlPose as pose} from "../web/native-controls.mjs";
const root=new URL("../evidence/qualification/native-controls/slider-release/",import.meta.url),read=n=>readFileSync(new URL(n,root));
const sha=b=>createHash("sha256").update(b).digest("hex");
function components(r){
 const g=r.graph,x=g.find(l=>l.path.split("/").length===5&&l.model.bounds[2]>=19&&l.model.bounds[2]<=26&&l.model.bounds[3]>=15&&l.model.bounds[3]<=21);
 if(!x)return null;
 const z=g.find(l=>l.filters.some(f=>f.type==="glassBackground")),parent=z?.path.split("/").slice(0,-2).join("/");
 return [(x.model.bounds[2]-20)/5,g.find(l=>l.path===parent)?.model.opacity??0];
}
test("native slider interruption: source-bound phase recurrence and independent held-out material replay",()=>{
 const manifest=JSON.parse(read("manifest.json"));for(const [n,h] of Object.entries(manifest.files))assert.equal(sha(read(n)),h);
 const fit=JSON.parse(read("fit.json")),raw=readFileSync(new URL("../"+fit.source,import.meta.url));assert.equal(sha(raw),fit.sourceSHA256);
 const phase=[];for(const r of gunzipSync(raw).toString().trim().split("\n").map(JSON.parse)){
  if(r.stage!=="press-0")continue;
  const x=components(r);if(x&&(!phase.length||Math.abs(phase.at(-1)-x[0])>1e-9))phase.push(x[0]);
 }
 assert.deepEqual(phase.slice(0,-1),fit.geometryPhases);
 const [A,B]=fit.recurrence,z=fit.geometryPhases.map(v=>v-1);
 for(let i=2;i<z.length;i++)assert.ok(Math.abs(A*z[i-1]+B*z[i-2]-z[i])<1e-12);
 assert.ok(Math.abs(fit.decay-20.143530263147625)<1e-8);assert.ok(Math.abs(fit.frequency-16.421831724855004)<1e-8);
 const data=[];
 for(const kind of ["interrupt","repeat"])for(const scheme of ["dark","light"]){
  const rows=new Map(),ages=new Map();
  for(const r of gunzipSync(read("slider-"+kind+"-"+scheme+".jsonl.gz")).toString().trim().split("\n").map(JSON.parse)){
   if(!r.appActive||!r.key||!r.stage?.match(/^(press|release)-/))continue;
   const x=components(r);if(!x)continue;
   if(!rows.has(r.stage))rows.set(r.stage,[]);
   rows.get(r.stage).push([r.elapsed,...x]);if(kind==="repeat"&&r.stage.startsWith("release-"))ages.set(r.stage,r.releaseAge);
  }
  let n=0;for(const [st,rs] of rows){if(!st.startsWith("release-"))continue;const age=kind==="repeat"?ages.get(st):rows.get(st.replace("release-","press-")).at(-1)[0];for(const row of rs){data.push({kind,scheme,st,age,row});n++;}}
  assert.equal(n,manifest.releaseCounts[kind+"-"+scheme]);
 }
 const compact=read("replay.tsv").toString().trim().split("\n").map(l=>l.split(" "));assert.equal(data.length,compact.length);
 const stats={};let init=state("slider"),down=advance(init,"down",0,{position:.25,thumb:true}),full=advance(down,"up",.3);
 for(const [i,{kind,scheme,st,age,row}] of data.entries()){
  const [t,g,m]=row;assert.deepEqual(compact[i].slice(0,3),[kind,scheme,st]);assert.deepEqual(compact[i].slice(3).map(Number),[age,t,g,m]);
  const before=pose(down,age),off=advance(down,"up",age),p=pose(off,age+t),baseline=pose(full,.3+t);
  assert.equal(pose(off,age).thumbMaterial,before.thumbMaterial);
  assert.ok(Math.abs(p.thumbProgress[0]-before.thumbProgress[0]*baseline.thumbProgress[0])<1e-12);
  const key=kind+"-"+scheme,r=stats[key]??={n:0,old:0,new:0};
  r.n++;r.old+=(before.thumbMaterial*baseline.thumbMaterial-m)**2;r.new+=(p.thumbMaterial-m)**2;
 }
 const report={};for(const [key,r] of Object.entries(stats)){const old=Math.sqrt(r.old/r.n),now=Math.sqrt(r.new/r.n);assert.ok(now<old*.9,key+":"+now+" vs "+old);report[key]={samples:r.n,oldRMSE:old,newRMSE:now};}
 console.log(JSON.stringify({nativeSliderRelease:report}));
});
test("slider early optical release remains continuous and re-pressable",()=>{
 const a=advance(state("slider"),"down",0,{position:.25,thumb:true}),b=advance(a,"up",.075);
 assert.equal(pose(b,.075).thumbMaterial,pose(a,.075).thumbMaterial);
 assert.ok(pose(b,.095).thumbMaterial>pose(b,.075).thumbMaterial);
 const c=advance(b,"down",.1,{position:.25,thumb:true});
 assert.equal(pose(c,.1).thumbMaterial,pose(b,.1).thumbMaterial);assert.equal(c.thumbCarry,null);
 assert.equal(pose(b,.5).thumbMaterial,0);
 const rm=advance(advance(state("slider",{reduceMotion:true}),"down",0,{position:.25,thumb:true}),"up",.075);
 assert.equal(pose(rm,.075).thumbMaterial,0);assert.equal(rm.thumbCarry,null);
});

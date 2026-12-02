import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {gunzipSync} from "node:zlib";
import {createHash} from "node:crypto";
import {Glass,glassEffect,nativeMaterializationPose,glassEffectPresence,glassEffectTransition,nativeContainerFilterScalars,GlassEffectContainer,nativeControlState,nativeControlLayout,nativeControlOptics,glassSegmentLayerMatrix,resolveMaterializationFilter} from "../web/index.mjs";
import {template,filterInputs} from "../scripts/resolved-filter-fixtures.mjs";
const dir=new URL("../evidence/qualification/native-transition-control-closure/",import.meta.url),m=JSON.parse(readFileSync(new URL("manifest.json",dir)));
const rows=n=>readFileSync(new URL(n+".tsv",dir),"utf8").trim().split("\n").map(l=>l.split("\t"));
const near=(a,b,t=3e-6)=>assert.ok(Math.abs(a-b)<=t,JSON.stringify({a,b,t}));
const compare=(a,b,t)=>{assert.equal(a.length,b.length);a.forEach((v,i)=>near(v,b[i],t));};
const shape=(rect,r,style="regular",scheme="dark")=>glassEffect({id:"moving",rect,radii:[r,r,r,r],shape:"rounded-rectangle",glass:Glass[style].appearance(scheme)});
const scalars=q=>[q.blurRadius,q.innerAmount,q.innerHeight,q.outerAmount,q.outerHeight,q.bleedAmount,q.bleedHeight,q.bleedBlurRadius,q.bleedOpacity,q.shadowAmount,q.shadowHeight,q.shadowRadius,q.shadowBlurRadius,q.shadowOpacity,q.shadowVibrancyContribution,q.sdrShadowOpacity,q.blurDistance0,q.blurDistance4];
const hex=a=>Buffer.from(Float32Array.from(a).buffer).toString("hex");
test("owned transition/control raw observations are pinned",()=>{
 let count=0;
 for(const c of m.captures){const raw=gunzipSync(readFileSync(new URL(c.file,dir)));assert.equal(createHash("sha256").update(raw).digest("hex"),c.rawSHA256);const obs=raw.toString().trim().split("\n").map(JSON.parse);assert.equal(obs.length,c.rows);assert.ok(obs.every(r=>r.active&&r.key));count+=obs.length;}
 assert.equal(count,1336);
});
test("native materialization geometry, filter scalars and foreground phase laws",()=>{
 for(const row of rows("materialization")){
  const [style,scheme,kind]=row, [w,h,r,p,...v]=row.slice(3).map(Number);
  const s=shape([180,85,w,h],r,style,scheme),g=Math.max(0,Math.min(1,1-(180-v[0])/Math.min(8,.1*w))),q=nativeMaterializationPose(s,p,g),a=q.scalars;
  compare(q.surface.rect,v.slice(0,4));near(q.surface.geometry.radii[0],v[4]);
  compare([...scalars(a),a.faceOpacity,a.outerOpacity,a.outerStart,a.outerEnd,a.bleedStart,a.holdingWhite,...a.blurOpacities,-p,-p,-.5*p],v.slice(5,37),3e-6);
  const f=q.foreground;compare([q.contentBlurRadius,f.aberrationAmount,f.aberrationAngle,f.refractionHeight,f.refractionOffset,f.edgeOpacityEnd],v.slice(37),3e-6);
  const pose=glassEffectPresence(s,p,{style:kind==="matched"?"matchedGeometry":kind});near(pose.opacity,p);
  if(kind!=="identity"&&Math.abs(g-p)<1e-7)compare(pose.surface.rect,q.surface.rect);
 }
 assert.equal(rows("materialization").length,m.materializationRows);
 const s=shape([180,85,100,64],18);
 assert.equal(glassEffectPresence(s,.1,{style:"identity"}).opacity,1);
 assert.equal(glassEffectPresence(s,.1,{style:"identity",appearing:false}).opacity,0);
 assert.equal(glassEffectPresence(s,.3,{appearing:false}).opacity,.7);
 const {pose,binding}=resolveMaterializationFilter(s,.43,template(),filterInputs(0));assert.equal(pose.opacity,.43);assert.ok(binding.bytes.length>0);
});
test("native stable geometry and moving shared batch scalar selection",()=>{
 for(const row of rows("stable")){
  const [scheme,kind]=row,[p,x,y,w,h,r,count,lo,hi,...v]=row.slice(2).map(Number);
  const a=shape([32,35,48,32],8,"regular",scheme),b=shape([180,85,100,64],18,"regular",scheme),q=glassEffectTransition(a,b,Math.max(0,Math.min(1,p)));
  compare(q.surface.rect,[x,y,w,h],.76);near(q.surface.geometry.radii[0],r);
  const c=new GlassEffectContainer({spacing:16}).add(q.surface);
  if(count===2)c.add(glassEffect({...a,id:"fixed",rect:[112,35,48,32]}));
  assert.equal(c.backdropBatches().length,1);assert.equal(c.backdropBatches()[0].length,count);
  compare(scalars(nativeContainerFilterScalars("regular",lo,hi,scheme)),v,3e-6);
 }
 assert.equal(rows("stable").length,m.stableRows);
});
test("five mounted button and glass segmented sizes, disabled state and measured layers",()=>{
 for(const row of rows("controls")){
  const [kind,scheme,disabled,selection,W,H,R]=row,[w,h,r]=[W,H,R].map(Number);
  const s=nativeControlState(kind==="segment"?"glass-segmented":"button",{scheme,style:kind==="segment"?"regular":kind,enabled:disabled==="0",selected:+selection,count:3});
  const l=nativeControlLayout(s,{rect:[0,0,w,h]});
  if(kind==="segment"){
   near(l.backdrop.radius,r);const selected=l.solid.find(x=>x.id==="selected-0");near(selected.rect[2],+row[7]);near(selected.radius,+row[8]);near(selected.opacity,+row[9]);
   ["base","base-2","selected-1"].forEach((role,i)=>assert.equal(hex(glassSegmentLayerMatrix(scheme,role).matrix),row[10+i]));
  }else{
   near(l.glass[0].radius,r);assert.equal(l.glass[0].profile,kind==="prominent"&&disabled==="1"?"regular":kind);
   if(disabled==="1")assert.equal(hex(l.appearance.text.matrix),row[8]);
   const b=nativeControlOptics(l.glass[0].profile,scheme,{sourceRect:[0,0,340,180],size:[w,h]});
   const v=row.slice(9).map(Number);near(b.uniforms.innerAmount,v[1]);near(b.uniforms.innerHeight,v[2]);near(b.uniforms.outerAmount,v[3]);near(b.uniforms.outerHeight,v[4]);near(b.uniforms.shadowAmount,v[9]);near(b.uniforms.shadowHeight,v[10]);
  }
 }
 assert.equal(rows("controls").length,m.controlRows);
});

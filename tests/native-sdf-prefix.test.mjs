import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {decodeNativeSdfPrefix,nativeSdfMode,nativeSdfField,nativeSdfAirPoint} from "../web/index.mjs";
import {mode4Field,mode5Field} from "../web/native-field.mjs";
const retained=JSON.parse(await readFile(new URL("../evidence/qualification/native-controls/bindings.json",import.meta.url),"utf8"));
const bytes=lanes=>{const b=new Uint8Array(48),d=new DataView(b.buffer);lanes.forEach((x,i)=>d.setFloat32(4*i,x,true));return b;};
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-10,`${a} != ${b}`);
test("real native mode-4 headers and signed shadow route",()=>{
 const seen=new Set();
 for(const row of retained["clear-dark-true"].trace.rows.filter(r=>r.size===264)){
  const b=Buffer.from(row.hex,"hex"),mode=b.readFloatLE(8);
  if(![4,-4].includes(mode))continue;
  const p=decodeNativeSdfPrefix(b);seen.add(mode);
  assert.deepEqual(p.halfExtents,[34.25,12]);assert.deepEqual(p.lanes,[0,0,6,0]);
  const g=nativeSdfField(p,[34.25,0]);near(g.distance,0);assert.deepEqual(g.opticalNormal,[1,0]);
  const q=nativeSdfAirPoint(p,{position:[34.25,0],uv:[.5,.5],fwidth:1,shadowOffset:[-1,0]});
  near(q.coverage,mode===4?.5:0);near(q.shadowDistance,-1);assert.equal(q.shadowShapeOpacity,1);
  if(mode<0){assert.equal(q.distance,0);assert.deepEqual(q.normal,[0,0]);}
 }
 assert.deepEqual([...seen].sort(),[-4,4]);
});
test("native mode gate after Float32 narrowing, clamping and unordered comparisons",()=>{
 for(const representation of ["cached-f32","indirect-f64"]){
  const options={representation,secondPairFloor:Math.fround(.01)};
  for(const [raw,expected] of [[[20,20,20,20],4],[[20,3,20,36],5],[[12,28,44,6],5],[[20,20+1e-8,20,20],4],[[-1,0,-2,0],4],[[NaN,20,20,20],5],[[20,20,20,NaN],5]])
   assert.equal(nativeSdfMode(raw,options).mode,expected);
 }
 for(const representation of ["cached-f32","indirect-f64"]){
  const r=nativeSdfMode([-1,0,-2,0],{representation});
  assert.equal(r.mode,4);assert.deepEqual(r.normalized,Array(4).fill(Math.fround(.01)));
  assert.equal(nativeSdfMode([0,0,0,.02],{representation}).mode,5);
 }
 assert.throws(()=>nativeSdfMode([1,1,1,1],{representation:"cached-f32",secondPairFloor:NaN}));
});
test("continuous asymmetric corners, separate blend and normal matrix operands",()=>{
 for(const mode of [4,5,-4,-5]){
  const lanes=Math.abs(mode)===4?[.25,.75,8,0]:[12,3,20,6];
  const p=decodeNativeSdfPrefix(bytes([40,24,mode,.25,0,-1,1,0,...lanes]));
  for(const x of [-42,-30,-1,1,30,42])for(const y of [-25,-10,1,10,25]){
   const e=Math.abs(mode)===4?mode4Field(x,y,80,48,8,{normalBlend:.25,normalMatrix:[0,-1,1,0],blendX:.25,blendY:.75}):mode5Field(x,-y,80,48,lanes,{normalBlend:.25,normalMatrix:[0,1,1,0]});
   const q=nativeSdfField(p,[x,y]);near(q.distance,e.distance);q.opticalNormal.forEach((v,i)=>near(v,e.opticalNormal[i]));
   const a=nativeSdfAirPoint(p,{position:[x,y],uv:[0,0],fwidth:.1,shadowOffset:[1,-2]});
   if(mode<0){assert.equal(a.coverage,0);assert.equal(a.distance,0);assert.deepEqual(a.normal,[0,0]);}
  }
 }
 assert.throws(()=>decodeNativeSdfPrefix(bytes([40,24,0,0,1,0,0,1,0,0,8,0])));
 assert.throws(()=>decodeNativeSdfPrefix(bytes([40,24,5,0,1,0,0,1,0,0,8,0])));
});

test("indirect equality preserves explicit signed floor; shadow distance does not consume unused normal",()=>{
 const a=nativeSdfMode([1,1,0,0],{representation:"indirect-f64",secondPairFloor:-0});
 assert.ok(Object.is(a.normalized[2],-0));assert.ok(Object.is(a.normalized[3],-0));
 const h=decodeNativeSdfPrefix(bytes([40,24,-4,1,1,0,0,1,0,0,8,0]));
 const q=nativeSdfAirPoint(h,{position:[1,0],uv:[0,0],fwidth:1,shadowOffset:[-1,0]});
 assert.equal(q.coverage,0);assert.ok(Number.isFinite(q.shadowDistance));
});

test("continuous face distance, optical normal and explicit derivative-width/shadow domains",()=>{
 for(const mode of [4,-4]){
  const prefix=decodeNativeSdfPrefix(bytes([40,24,mode,0,0,-1,1,0,0,0,8,0]));
  const distance=nativeSdfField(prefix,[40.25,0]);near(distance.distance,.25);assert.deepEqual(distance.opticalNormal,[0,1]);
  for(const [width,coverage] of [[.25,0],[1,.25],[2,.375]]){
   const q=nativeSdfAirPoint(prefix,{position:[40.25,0],uv:[0,0],fwidth:width,shadowOffset:[-1,0]});
   near(q.coverage,mode>0?coverage:0);near(q.shadowDistance,-.75);assert.equal(q.shadowShapeOpacity,1);
   near(q.distance,mode>0?.25:0);
  }
  const inside=nativeSdfAirPoint(prefix,{position:[39,0],uv:[0,0],fwidth:1,shadowOffset:[-1,0]});
  assert.equal(inside.shadowShapeOpacity,mode>0?0:1);
 }
});

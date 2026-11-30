import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {spawnSync} from "node:child_process";
import {evaluateAirNoBleed} from "../web/air-optics.mjs";
import {airQueryLanes} from "../web/air-optics-gpu.mjs";
import {makeSource,controls} from "../demo/air-fixtures.mjs";
const source=makeSource(),{uniforms,points}=controls(),rows=[],expected=[];
for(const u of uniforms)for(const p of points){
 rows.push([0,...airQueryLanes(p,u)]);
 const o=evaluateAirNoBleed(p,u,(uv,lod)=>source.sample(uv,lod));
 expected.push([...o.rgba,o.innerLOD??-1,o.outerLOD??-1,o.shadowLOD??-1,o.shadowWeight,Number(o.discarded)]);
}
const data=name=>JSON.parse(readFileSync(new URL("../evidence/"+name,import.meta.url)));
const bits=v=>new Uint32Array(Float32Array.of(v).buffer)[0];
for(const r of data("blur-caller-fixtures.json")){
 rows.push([1,r.helperWidth,r.helperHeight,r.radius,r.otherRadius,r.captureScale,r.transformScale]);
 expected.push([bits(r.radiusOperand),bits(r.otherOperand),r.available,r.level,r.surfaceFlags,r.selectedSurfaceScale,bits(r.blurWord)]);
}
for(const r of data("tint-graph-fixtures.json")){
 rows.push([2,Number(r.style==="clear"),Number(r.scheme==="dark"),r.opacity??-1]);
 expected.push([r.layerCount,r.filterCount,r.baseScale,r.tintMatrix??"-",r.vibrancy].join(" "));
}
// Frame-level Rust/JS parity across recovered operator variants, shape families,
// exterior shadows, fractional sample footprints and deep magnification.
const {glassEffect,renderAirFrame}=await import("../web/index.mjs");
let frameCases=0,frameChannels=0;
for(const u of uniforms)for(const [shapeIndex,shape] of ["capsule","rectangle","circle"].entries()){
 const surface=glassEffect({rect:[0,0,32,24],shape});
 for(const view of [
  {width:7,height:5,origin:[-2.75,3.125],density:1,magnification:1,samples:2},
  {width:3,height:2,origin:[12.125,9.375],density:2,magnification:4,samples:3},
  {width:1,height:1,origin:[12.125,9.375],density:1,magnification:1e6,samples:1}
 ]){
  const sourceRect=[-8,-8,64,48],shadowOffset=[.25,-.75];
  rows.push([3,...airQueryLanes(points[0],u),shapeIndex,view.width,view.height,...view.origin,view.density,view.magnification,view.samples,...sourceRect,...shadowOffset]);
  const frame=await renderAirFrame(surface,source,u,view,{sourceRect,shadowOffset,backend:"cpu"});
  expected.push(Array.from(frame.rgba));frameCases++;frameChannels+=frame.rgba.length;
 }
}
const run=spawnSync("cargo",["run","--quiet","--","--air-optics-contract"],{input:rows.map(x=>x.join(" ")).join("\n")+"\n",encoding:"utf8"});
assert.equal(run.status,0,run.stderr);const got=run.stdout.trim().split("\n");assert.equal(got.length,rows.length);let max=0;
expected.forEach((x,i)=>{if(typeof x==="string"){assert.equal(got[i],x);return;}const actual=got[i].split(" ").map(Number);assert.equal(actual.length,x.length);
 actual.forEach((v,k)=>{let e=Math.abs(v-x[k]);max=Math.max(max,e);assert.ok(e<(rows[i][0]===3?2e-6:1e-10),JSON.stringify({i,k,expected:x[k],actual:v,e}));});
});
console.log(JSON.stringify({cases:rows.length,continuousOptics:uniforms.length*points.length,nativeCaller:160,nativeTintGraph:104,frameCases,frameChannels,maxAbsoluteError:max}));

import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {spawnSync} from "node:child_process";
import {evaluateAirNoBleed,evaluateAirBackground} from "../web/air-optics.mjs";
import {evaluateAirForeground} from "../web/air-foreground.mjs";
import {bleedCases,bleedLanes,foregroundControls,foregroundLanes} from "./air-recovered-fixtures.mjs";
import {airQueryLanes} from "../web/air-optics-gpu.mjs";
import {makeSource,controls} from "../demo/air-fixtures.mjs";
import {makeHalfSource} from "./air-half-fixtures.mjs";
const halfSource=makeHalfSource(),source=makeSource(),{uniforms,points}=controls(),rows=[],expected=[];
for(const u of uniforms)for(const p of points){
 rows.push([0,...airQueryLanes(p,u)]);
 const o=evaluateAirNoBleed(p,u,(uv,lod)=>source.sample(uv,lod));
 expected.push([...o.rgba,o.innerLOD??-1,o.outerLOD??-1,o.shadowLOD??-1,o.shadowWeight,Number(o.discarded)]);
}
for(const u of uniforms)for(const p of points){
 rows.push([4,...airQueryLanes(p,u)]);
 const o=halfSource.evaluate?halfSource.evaluate(p,u):evaluateAirNoBleed(p,u,(uv,lod)=>halfSource.sample(uv,lod));
 expected.push([...o.rgba,o.innerLOD??-1,o.outerLOD??-1,o.shadowLOD??-1,o.shadowWeight,Number(o.discarded)]);
}
for(const b of bleedCases)for(const u of uniforms)for(const p of points)for(const [mode,src] of [[6,source],[7,halfSource]]){
 rows.push([mode,...airQueryLanes(p,u),...bleedLanes(b)]);
 const o=evaluateAirBackground(p,u,(uv,lod)=>src.sample(uv,lod),b);
 expected.push([...o.rgba,o.innerLOD??-1,o.outerLOD??-1,o.shadowLOD??-1,o.shadowWeight,Number(o.discarded)]);
}
const foreground=foregroundControls();
for(const u of foreground.uniforms)for(const p of foreground.points)for(const [mode,src] of [[8,source],[9,halfSource]]){
 rows.push([mode,...foregroundLanes(p,u)]);
 expected.push(evaluateAirForeground(p,u,(uv,lod)=>src.sample(uv,lod)));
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
  rows.push([5,...rows.at(-1).slice(1)]);
  const half=await renderAirFrame(surface,halfSource,u,view,{sourceRect,shadowOffset,backend:"cpu"});
  expected.push(Array.from(half.rgba));frameCases++;frameChannels+=half.rgba.length;
  const params=rows.at(-1).slice(1);
  for(const [mode,src] of [[10,source],[11,halfSource]]){
   const b=bleedCases[0];rows.push([mode,...params,...bleedLanes(b)]);
   const result=await renderAirFrame(surface,src,u,view,{sourceRect,shadowOffset,backend:"cpu",bleed:b});
   expected.push(Array.from(result.rgba));frameCases++;frameChannels+=result.rgba.length;
  }
 }
}
const run=spawnSync("cargo",["run","--quiet","--","--air-optics-contract"],{input:rows.map(x=>x.join(" ")).join("\n")+"\n",encoding:"utf8"});
assert.equal(run.status,0,run.stderr);const got=run.stdout.trim().split("\n");assert.equal(got.length,rows.length);let max=0;
expected.forEach((x,i)=>{if(typeof x==="string"){assert.equal(got[i],x);return;}const actual=got[i].split(" ").map(Number);assert.equal(actual.length,x.length);
 actual.forEach((v,k)=>{let e=Math.abs(v-x[k]);max=Math.max(max,e);assert.ok(e<([3,5,10,11].includes(rows[i][0])?2e-6:1e-10),JSON.stringify({i,k,expected:x[k],actual:v,e}));});
});
console.log(JSON.stringify({cases:rows.length,continuousOptics:uniforms.length*points.length,nativeHalfOptics:uniforms.length*points.length,bleedCases:bleedCases.length*uniforms.length*points.length*2,foregroundCases:foreground.uniforms.length*foreground.points.length*2,nativeCaller:160,nativeTintGraph:104,frameCases,frameChannels,maxAbsoluteError:max}));

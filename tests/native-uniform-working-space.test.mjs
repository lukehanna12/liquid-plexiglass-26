import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {gunzipSync} from "node:zlib";
import {Glass,glassEffect,ContinuousScene,decodeSRGB,encodeSRGB,material,sample,resolveSceneMaterial,renderReference,renderRebasedReference,nativeFaceMatrix} from "../web/index.mjs";
import {decodeFaceHalfRows} from "../web/dashboard-glass-material.js";
const root=new URL("../evidence/qualification/native-uniform-working-space/",import.meta.url),w=JSON.parse(readFileSync(new URL("witness.json",root)));
const hash=b=>createHash("sha256").update(b).digest("hex"),code=x=>Math.round(255*Math.max(0,Math.min(1,encodeSRGB(x))));
test("native static uniform working space: actual source and center pixels, native matrices and graph",()=>{
 assert.equal(w.target,"25F80 / Apple M2");assert.equal(w.runs.length,24);assert.equal(w.clearGraphReplicate.length,8);
 for(const [name,digest] of Object.entries(w.probeSHA256))assert.equal(hash(readFileSync(new URL(name,root))),digest);
 let oldError=0,oldMax=0;const lines=[];
 for(const r of w.runs){
  const raw=gunzipSync(readFileSync(new URL(r.frame,root)));assert.equal(raw.length,512*384*4);assert.equal(hash(raw),r.rawSHA256);
  const pix=(x,y)=>{const b=raw.subarray((y*512+x)*4,(y*512+x)*4+4);return [b[2],b[1],b[0],b[3]];};
  assert.deepEqual(pix(0,192),r.sourceRGBA);assert.deepEqual(pix(256,192),r.centerRGBA);
  for(const [i,...rgba] of r.edge)assert.deepEqual(pix((512-r.size[0])/2+i,192),rgba);
  const f=r.observations.at(-1).filters[0],a=Math.fround(f.fillRGBA[3]);
  const expected=nativeFaceMatrix({white:f.inputFaceColorMatrixWhite,black:f.inputFaceColorMatrixBlack,saturation:f.inputFaceColorMatrixSaturation,premultipliedFill:f.fillRGBA.slice(0,3).map(v=>Math.fround(v*a)).concat(a)}).nativeFaceBinding;
  assert.equal(expected,r.halfRows);
  const g=r.observations.at(-1).graph;
  assert.deepEqual(g.filter(x=>x.opacity!==0&&!x.hidden).flatMap(x=>x.filters.concat(x.backgroundFilters)),["glassBackground"]);
  const rows=decodeFaceHalfRows(r.halfRows);
  const projected=[0,1,2].map(i=>Math.round(255*Math.max(0,Math.min(1,rows[4*i]*r.sourceRGBA[0]/255+rows[4*i+1]*r.sourceRGBA[1]/255+rows[4*i+2]*r.sourceRGBA[2]/255+rows[4*i+3]))));
  assert.deepEqual(projected,r.centerRGBA.slice(0,3));assert.deepEqual(projected,r.encodedPrediction);
  for(let i=0;i<3;i++){const e=Math.abs(r.linearPrediction[i]-r.centerRGBA[i]);oldError+=e;oldMax=Math.max(oldMax,e);}
  const surface=glassEffect({rect:[0,0,...r.size],shape:"capsule",glass:Glass[r.style].appearance(r.scheme)});
  for(const cast of [x=>x,Math.fround]){
   const scene=new ContinuousScene(2,2,Array.from({length:4},()=>[...r.source.map(v=>cast(decodeSRGB(v))),1]).flat());
   const resolved=resolveSceneMaterial(surface,scene);assert.equal(resolved.projection,"air-background");
   assert.deepEqual(resolved.nativeUniformSRGB,r.sourceRGBA.slice(0,3));assert.deepEqual(material(resolved).rows,rows);
   const center=[r.size[0]/2,r.size[1]/2];
   assert.deepEqual(sample(surface,scene,...center).slice(0,3).map(code),projected);
   for(const [density,magnification] of [[1,1],[2,8],[8,125000]]){
    const v={width:1,height:1,origin:center,density,magnification,samples:1};
    assert.deepEqual(renderReference(surface,scene,v),renderReference(resolved,scene,v));
    assert.deepEqual(renderRebasedReference(surface,scene,v),renderReference(resolved,scene,v));
   }
   assert.throws(()=>sample(resolved,new ContinuousScene(1,1,[0,0,0,1]),...center),/does not match/);
  }
  lines.push([r.style,r.scheme,...r.size,...r.source,...r.sourceRGBA.slice(0,3),...r.centerRGBA.slice(0,3),r.halfRows].join(" "));
 }
 assert.equal(oldError,2296);assert.equal(oldMax,73);
 assert.equal(lines.join("\n")+"\n",readFileSync(new URL("center-rows.txt",root),"utf8"));
});

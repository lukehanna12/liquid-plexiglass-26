import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {gunzipSync} from "node:zlib";
import {Glass,glassEffect,ContinuousScene,decodeSRGB,encodeSRGB,material,sample,resolveSceneMaterial,renderReference,renderRebasedReference,nativeFaceMatrix,nativeRegularCapsuleResolvedBinding} from "../web/index.mjs";
import {resolveClearFace,NATIVE_CLEAR_FACE_HEX} from "../web/dashboard-glass-material.js";
const dir=new URL("../evidence/qualification/native-regular-geometry-frontier/",import.meta.url);
const read=p=>readFileSync(new URL(p,dir)),hash=b=>createHash("sha256").update(b).digest("hex"),w=JSON.parse(read("witness.json"));
const code=v=>Math.round(255*encodeSRGB(v));
const shape=s=>s==="rounded"?"rounded-rectangle":s;
test("native static Regular half arithmetic: 12 independent static Regular grids, raw pixels, both appearances and six new geometries",()=>{
 assert.equal(w.target,"25F80 / Apple M2");assert.equal(hash(read("../native-clear-half-face/GridProbe.swift")),w.probeSHA256);
 assert.equal(w.runs.length,12);assert.equal(w.adaptiveCounterevidence.length,4);
 const controls=new Set(),sourceCodes=new Set(),lines=[];let lanes=0,old=0;
 for(const {record:r,config,frame,rawSHA256} of w.runs){
  const raw=gunzipSync(read(frame)),[width,height]=r.frameSize,[sw,sh]=r.size;
  assert.equal(raw.length,width*height*4);assert.equal(hash(raw),rawSHA256);
  assert.equal(r.rows.length,config.colors.length);assert.equal(r.filters.length,r.rows.length);
  const active=r.graph.filter(x=>x.opacity!==0&&!x.hidden).flatMap(x=>x.filters.concat(x.backgroundFilters));
  assert.deepEqual(active,Array(r.rows.length).fill("glassBackground"));
  for(const f of r.filters){
   const a=Math.fround(f.fillRGBA[3]);assert.equal(nativeFaceMatrix({white:f.inputFaceColorMatrixWhite,black:f.inputFaceColorMatrixBlack,saturation:f.inputFaceColorMatrixSaturation,premultipliedFill:f.fillRGBA.slice(0,3).map(v=>Math.fround(v*a)).concat(a)}).nativeFaceBinding,nativeRegularCapsuleResolvedBinding([320,65],0,r.scheme));
  }
  const rows=material(glassEffect({rect:[0,0,320,65],shape:"capsule",glass:Glass.regular.appearance(r.scheme),projection:"air-background",nativeFaceBinding:nativeRegularCapsuleResolvedBinding([320,65],0,r.scheme)})).rows,s=glassEffect({rect:[0,0,sw,sh],shape:shape(r.shape),glass:Glass.regular.appearance(r.scheme)});
  controls.add([r.scheme,r.shape,sw,sh].join(" "));
  const pix=(x,y)=>{const o=((height-1-y)*width+x)*4;return [raw[o+2],raw[o+1],raw[o],raw[o+3]];};
  for(const [j,row] of r.rows.entries()){
   const cellW=sw+32,cellH=sh+32,x=j%r.columns*cellW,y=Math.floor(j/r.columns)*cellH;
   assert.deepEqual(pix(x+4,y+Math.floor(cellH/2)),row.outside);assert.deepEqual(pix(x+Math.floor(cellW/2),y+Math.floor(cellH/2)),row.center);
   const codes=row.source.map(v=>Math.round(v*255));assert.deepEqual([...codes,255],row.outside);for(const c of codes)sourceCodes.add(c);
   const expected=row.center.slice(0,3);
   for(let i=0;i<3;i++){old+=Math.abs(Math.round(255*Math.max(0,Math.min(1,rows[4*i]*codes[0]/255+rows[4*i+1]*codes[1]/255+rows[4*i+2]*codes[2]/255+rows[4*i+3])))-expected[i]);lanes++;}
   for(const cast of [v=>v,Math.fround]){
    const rgb=row.source.map(v=>cast(decodeSRGB(v))),scene=new ContinuousScene(1,1,[...rgb,1]),selected=resolveSceneMaterial(s,scene);
    assert.equal(selected.projection,"air-background");assert.deepEqual(selected.nativeUniformSRGB,codes);assert.deepEqual(material(selected).rows,rows);
    assert.deepEqual(sample(s,scene,sw/2,sh/2).slice(0,3).map(code),expected);
    if(j===0)for(const [density,magnification] of [[1,1],[8,125000]]){
     const view={width:1,height:1,origin:[sw/2,sh/2],density,magnification,samples:1};
     assert.deepEqual(renderReference(s,scene,view),renderRebasedReference(s,scene,view));
    }
   }
   lines.push([r.scheme,r.shape,sw,sh,...codes,...expected].join(" "));
  }
 }
 assert.equal(controls.size,12);assert.equal(lanes,432);
 assert.equal(lines.join("\n")+"\n",read("center-rows.txt").toString());
});

test("static Regular selector remains isolated from unknown geometry and explicit states",()=>{
 const scene=new ContinuousScene(1,1,[...([17,49,201].map(v=>decodeSRGB(v/255))),1]);
 const s=glassEffect({rect:[0,0,220,95],shape:"capsule",glass:Glass.regular});
 assert.notEqual(resolveSceneMaterial(s,scene),s);
 for(const effect of [glassEffect({...s,rect:[0,0,221,95]}),glassEffect({...s,glass:Glass.regular.tint([1,0,0,.5])}),glassEffect({...s,glass:Glass.regular.interactive()}),glassEffect({...s,union:"u"})])assert.equal(resolveSceneMaterial(effect,scene),effect);
 const arbitrary=new ContinuousScene(1,1,[.123456,.234567,.345678,1]);assert.equal(resolveSceneMaterial(s,arbitrary),s);
});

test("retained Apple Metal 3 hardware canvas receipt",()=>{
 const g=JSON.parse(read("webgpu-apple.json"));assert.equal(g.native,true);assert.equal(g.adapter.vendor,"apple");assert.equal(g.adapter.isFallbackAdapter,false);
 assert.equal(g.controls,144);assert.equal(g.bytes,576);assert.equal(g.errors,0);assert.equal(g.max,0);assert.deepEqual(g.mismatches,[]);
});

test("adaptive grids are retained as negative evidence and not automatic source rules",()=>{
 for(const run of w.adaptiveCounterevidence){const raw=gunzipSync(read(run.frame));assert.equal(hash(raw),run.rawSHA256);}
});

import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {gunzipSync} from "node:zlib";
import {Glass,glassEffect,ContinuousScene,decodeSRGB,encodeSRGB,material,sample,resolveSceneMaterial,renderReference,renderRebasedReference,nativeFaceMatrix} from "../web/index.mjs";
import {resolveClearFace,NATIVE_CLEAR_FACE_HEX} from "../web/dashboard-glass-material.js";
const dir=new URL("../evidence/qualification/native-clear-half-face/",import.meta.url);
const read=p=>readFileSync(new URL(p,dir)),hash=b=>createHash("sha256").update(b).digest("hex"),w=JSON.parse(read("witness.json"));
const code=v=>Math.round(255*encodeSRGB(v));
const shape=s=>s==="rounded"?"rounded-rectangle":s;
test("native Clear half arithmetic: 54 independent grids, raw pixels, every byte input, both appearances and ten shape/size controls",()=>{
 assert.equal(w.target,"25F80 / Apple M2");assert.equal(hash(read("GridProbe.swift")),w.probeSHA256);
 assert.equal(w.runs.length,54);assert.equal(w.runs.filter(r=>r.group==="holdout").length,20);
 const controls=new Set(),sourceCodes=new Set(),lines=[];let lanes=0,old=0;
 for(const {record:r,config,frame,rawSHA256} of w.runs){
  const raw=gunzipSync(read(frame)),[width,height]=r.frameSize,[sw,sh]=r.size;
  assert.equal(raw.length,width*height*4);assert.equal(hash(raw),rawSHA256);
  assert.equal(r.rows.length,config.colors.length);assert.equal(r.filters.length,r.rows.length);
  const active=r.graph.filter(x=>x.opacity!==0&&!x.hidden).flatMap(x=>x.filters.concat(x.backgroundFilters));
  assert.deepEqual(active,Array(r.rows.length).fill("glassBackground"));
  for(const f of r.filters){
   const a=Math.fround(f.fillRGBA[3]);assert.equal(nativeFaceMatrix({white:f.inputFaceColorMatrixWhite,black:f.inputFaceColorMatrixBlack,saturation:f.inputFaceColorMatrixSaturation,premultipliedFill:f.fillRGBA.slice(0,3).map(v=>Math.fround(v*a)).concat(a)}).nativeFaceBinding,NATIVE_CLEAR_FACE_HEX[r.scheme]);
  }
  const rows=resolveClearFace(r.scheme),s=glassEffect({rect:[0,0,sw,sh],shape:shape(r.shape),glass:Glass.clear.appearance(r.scheme)});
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
 assert.equal(controls.size,20);assert.equal(sourceCodes.size,256);assert.equal(lanes,4704);assert.equal(old,225);
 assert.equal(lines.join("\n")+"\n",read("center-rows.txt").toString());
});
test("Clear byte transport remains bounded and does not round arbitrary sources or override explicit state",()=>{
 const s=glassEffect({rect:[0,0,48,20],shape:"capsule",glass:Glass.clear});
 const src=new ContinuousScene(1,1,[...([17,49,201].map(v=>decodeSRGB(v/255))),1]);
 assert.notEqual(resolveSceneMaterial(s,src),s);
 for(const source of [new ContinuousScene(1,1,[.123456,.234567,.345678,1]),new ContinuousScene(1,1,[0,0,0,.5]),new ContinuousScene(2,1,[0,0,0,1,1,1,1,1])])assert.equal(resolveSceneMaterial(s,source),s);
 for(const surface of [glassEffect({...s,rect:[0,0,50,20]}),glassEffect({...s,glass:Glass.clear.interactive()}),glassEffect({...s,glass:Glass.clear.tint([1,0,0,.5])}),glassEffect({...s,union:"u"}),glassEffect({...s,projection:"air-background"})])assert.equal(resolveSceneMaterial(surface,src),surface);
});
test("independent Clear grids confirm every previously observed grayscale source operand",()=>{
 const g=JSON.parse(read("gray-witness.json"));assert.equal(g.lanes,504);assert.equal(g.runs.length,2);
 const lines=[];
 for(const {record:r,frame,rawSHA256} of g.runs){
  const raw=gunzipSync(read(frame)),[w,h]=r.frameSize;assert.equal(raw.length,w*h*4);assert.equal(hash(raw),rawSHA256);
  const pix=(x,y)=>{const o=((h-1-y)*w+x)*4;return [raw[o+2],raw[o+1],raw[o],raw[o+3]];};
  const s=glassEffect({rect:[0,0,48,20],shape:"capsule",glass:Glass.clear.appearance(r.scheme)});
  for(const [j,row] of r.rows.entries()){
   const x=j%7*80,y=Math.floor(j/7)*52,v=row.source[0],c=row.outside[0];
   assert.deepEqual(pix(x+4,y+26),[c,c,c,255]);assert.deepEqual(pix(x+40,y+26),row.center);
   for(const cast of [x=>x,Math.fround]){
    const g=cast(decodeSRGB(v)),scene=new ContinuousScene(1,1,[g,g,g,1]);
    assert.deepEqual(resolveSceneMaterial(s,scene).nativeUniformSRGB,[c,c,c]);
    assert.deepEqual(sample(s,scene,24,10).slice(0,3).map(code),row.center.slice(0,3));
   }
   lines.push([r.scheme,v,c,...row.center.slice(0,3)].join(" "));
  }
 }
 assert.equal(lines.join("\n")+"\n",read("gray-center-rows.txt").toString());
});
test("unresolved source conversion frontier is retained as negative evidence, not runtime inference",()=>{
 const root="source-frontier/",s=JSON.parse(read(root+"summary.json"));
 assert.equal(s.lanes,3063);assert.equal(s.naiveDirectErrors,879);assert.equal(s.halfErrors,357);assert.equal(s.f32HalfErrors,178);
 for(const [name,digest] of Object.entries(s.files))assert.equal(hash(read(root+name)),digest);
});
test("actual Apple Metal 3 canvas qualification matches every captured uniform center",()=>{
 const g=JSON.parse(read("webgpu-apple.json"));assert.equal(g.native,true);assert.equal(g.adapter.vendor,"apple");assert.equal(g.adapter.isFallbackAdapter,false);
 assert.equal(g.controls,1736);assert.equal(g.bytes,6944);assert.equal(g.errors,0);assert.equal(g.max,0);assert.deepEqual(g.mismatches,[]);
});

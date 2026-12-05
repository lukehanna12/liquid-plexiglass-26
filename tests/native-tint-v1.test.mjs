import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {gunzipSync} from "node:zlib";
import {Glass,glassEffect,ContinuousScene,decodeSRGB,encodeSRGB,material,sample,resolveSceneMaterial,renderReference,renderRebasedReference,nativeFaceMatrix,nativeRegularCapsuleResolvedBinding,nativeStaticTintGraph} from "../web/index.mjs";
import {NATIVE_CLEAR_FACE_HEX} from "../web/dashboard-glass-material.js";
const dir=new URL("../evidence/qualification/native-tint-v1/",import.meta.url);
const read=p=>readFileSync(new URL(p,dir)),json=p=>JSON.parse(read(p)),hash=b=>createHash("sha256").update(b).digest("hex");
const hex=a=>Buffer.from(Float32Array.from(a).buffer).toString("hex");
test("104 fresh owned inactive model graphs: exact tint and vibrancy matrix words, nil versus zero",()=>{
 const rows=read("model-rows.txt").toString().trim().split("\n");
 assert.equal(rows.length,104);
 for(const line of rows){
  const [style,scheme,alpha,layers,filters,tint,vib]=line.split(" ");
  const a=nativeStaticTintGraph({style,scheme,opacity:alpha==="-"?null:Number(alpha)});
  assert.equal(a.layerCount,+layers);assert.equal(a.filterCount,+filters);
  assert.equal(a.tintMatrix===null?"-":hex(a.tintMatrix),tint);assert.equal(hex(a.vibrancy),vib);
 }
});
test("actual native face words and default public renderer on the 128x84 capsule",()=>{
 const w=json("witness.json"),lines=[];
 assert.equal(w.target,"25F80 / Apple M2");
 assert.equal(hash(read("../native-clear-half-face/GridProbe.swift")),w.probeSHA256);
 assert.equal(w.runs.length,8);
 let lanes=0;
 for(const {record:r,config,frame,rawSHA256} of w.runs){
  const raw=gunzipSync(read(frame)),[width,height]=r.frameSize,[sw,sh]=r.size;
  assert.equal(raw.length,width*height*4);assert.equal(hash(raw),rawSHA256);assert.deepEqual([sw,sh],[128,84]);
  assert.equal(r.filters.length,r.rows.length);assert.equal(r.rows.length,config.colors.length);
  const binding=r.style==="clear"?NATIVE_CLEAR_FACE_HEX[r.scheme]:nativeRegularCapsuleResolvedBinding([320,65],0,r.scheme);
  const glass=Glass[r.style].appearance(r.scheme),s=glassEffect({rect:[0,0,sw,sh],shape:"capsule",glass}),t=glassEffect({...s,glass:glass.tint([.25,.7,.125,0])});
  for(const [i,row] of r.rows.entries()){
   const f=r.filters[i],a=Math.fround(f.fillRGBA[3]);
   assert.equal(nativeFaceMatrix({white:f.inputFaceColorMatrixWhite,black:f.inputFaceColorMatrixBlack,saturation:f.inputFaceColorMatrixSaturation,premultipliedFill:[...f.fillRGBA.slice(0,3).map(v=>Math.fround(v*a)),a]}).nativeFaceBinding,binding);
   const cw=sw+32,ch=sh+32,x=i%r.columns*cw,y=Math.floor(i/r.columns)*ch;
   const pixel=(x,y)=>{const o=((height-1-y)*width+x)*4;return [raw[o+2],raw[o+1],raw[o],raw[o+3]];};
   assert.deepEqual(pixel(x+4,y+ch/2),row.outside);assert.deepEqual(pixel(x+cw/2,y+ch/2),row.center);
   const codes=row.source.map(v=>Math.round(v*255));assert.deepEqual([...codes,255],row.outside);
   for(const cast of [v=>v,Math.fround]){
    const scene=new ContinuousScene(1,1,[...row.source.map(v=>cast(decodeSRGB(v))),1]);
    const selected=resolveSceneMaterial(t,scene);
    assert.equal(selected.projection,"air-background");assert.deepEqual(selected.nativeUniformSRGB,codes);assert.equal(selected.glass,t.glass);
    assert.equal(resolveSceneMaterial(s,scene).projection,"air-background");
    const base=sample(s,scene,64,42),tinted=sample(t,scene,64,42);
    assert.deepEqual(base.slice(0,3).map(v=>Math.round(255*encodeSRGB(v))),row.center.slice(0,3));assert.deepEqual(base,tinted);
    for(const [density,magnification] of [[1,1],[2,1],[8,125000]]){
     const view={width:2,height:2,origin:[0,40],density,magnification,samples:1};
     assert.deepEqual(renderReference(s,scene,view),renderReference(t,scene,view));
     assert.deepEqual(renderReference(t,scene,view),renderRebasedReference(t,scene,view));
    }
   }
   lines.push([r.style,r.scheme,...codes,...row.center.slice(0,3)].join(" "));lanes+=3;
  }
 }
 assert.equal(lanes,144);assert.equal(lines.join("\n")+"\n",read("center-rows.txt").toString());
});
test("transparent descriptor selection is isolated from unresolved tint, geometry and source",()=>{
 const glass=Glass.regular.tint([1,0,0,0]),scene=new ContinuousScene(1,1,[...([13,149,220].map(x=>decodeSRGB(x/255))),1]);
 const s=glassEffect({rect:[0,0,128,84],shape:"capsule",glass});
 assert.notEqual(resolveSceneMaterial(s,scene),s);
 for(const x of [glassEffect({...s,rect:[0,0,128,83]}),glassEffect({...s,glass:glass.interactive()}),glassEffect({...s,union:"u"}),glassEffect({...s,glass:Glass.regular.tint([1,0,0,.5])})])assert.equal(resolveSceneMaterial(x,scene),x);
 for(const src of [new ContinuousScene(1,1,[.123456,.234567,.345678,1]),new ContinuousScene(1,1,[0,0,0,.5])])assert.equal(resolveSceneMaterial(s,src),s);
});
test("zero-alpha full native frames equal absent tint; positive-alpha red and blue coincide only in inactive controls",()=>{
 const base=json("witness.json"),tint=json("tinted-witness.json");
 assert.equal(hash(read("TintGrid.swift")),tint.probeSHA256);
 const find=(r,label)=>tint.runs.find(t=>t.record.style===r.style&&t.record.scheme===r.scheme&&t.frame.endsWith("-"+label+".bgra.gz"));
 let bytes=0;
 for(const b of base.runs.filter(r=>r.frame.includes("heldout"))){
  const raw=gunzipSync(read(b.frame)),z=find(b.record,"zero"),r=find(b.record,"red"),u=find(b.record,"blue");
  const loads=t=>{const p=gunzipSync(read(t.frame));assert.equal(hash(p),t.rawSHA256);return p;};
  assert.deepEqual(loads(z),raw);assert.deepEqual(loads(r),loads(u));assert.notDeepEqual(loads(r),raw);
  bytes+=raw.length;
 }
 assert.equal(bytes,1781760);
});

test("host-confirmed inactive foreground derives exact matrix from public descriptor",async()=>{
 const {windowGlassForeground,windowGlassForegroundQuery,windowGlassForegroundLayer}=await import("../web/index.mjs");
 const rows=read("model-rows.txt").toString().trim().split("\n");
 for(const line of rows){
  const [style,scheme,alpha,,,tint,vib]=line.split(" ");
  const g=Glass[style].appearance(scheme),glass=alpha==="-"?g:g.tint([.2,.7,.4,Number(alpha)]);
  const surface=glassEffect({rect:[0,0,128,84],shape:"capsule",glass});
  const fg=windowGlassForeground({surface,active:false});
  assert.equal(fg.vibrancyOpacity,0);assert.equal(hex(fg.vibrancy),vib);
  assert.equal(fg.tintMatrix===null?"-":hex(fg.tintMatrix),tint);
  const operands={sourceAlpha:.75,sampled:[.13,.27,.39,.8],destination:[.31,.12,.2,.9],clampLimit:0,preserveHue:false};
  const q=windowGlassForegroundQuery(fg,"tint",operands);
  assert.equal(q===null,alpha==="-");assert.equal(windowGlassForegroundQuery(fg,"vibrancy",operands),null);
  if(q)assert.equal(hex(q.matrix),tint);
  if(alpha==="0")assert.deepEqual(windowGlassForegroundLayer(fg,"tint",operands),operands.destination);
  assert.throws(()=>windowGlassForeground({surface,active:true}),RangeError);
 }
});

test("retained physical Apple WebGPU receipt preserves exact automatic byte comparisons",()=>{
 const g=json("webgpu-apple.json");
 assert.equal(g.native,true);assert.equal(g.adapter.vendor,"apple");assert.equal(g.adapter.isFallbackAdapter,false);
 assert.equal(g.centerBytes,384);assert.equal(g.edgeBytes,384);assert.equal(g.foregroundCases,192);assert.equal(g.foregroundLanes,768);
 assert.ok(g.maximumAbsoluteError<2e-4);
});

import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {gunzipSync} from "node:zlib";
import {Glass,glassEffect,ContinuousScene,decodeSRGB,encodeSRGB,resolveSceneMaterial,material,sample,nativeFaceMatrix} from "../web/index.mjs";
import {decodeFaceHalfRows} from "../web/dashboard-glass-material.js";
const base=new URL("../evidence/qualification/",import.meta.url),root=new URL("native-gray-working-space/",base);
const read=p=>readFileSync(new URL(p,root)),hash=b=>createHash("sha256").update(b).digest("hex"),w=JSON.parse(read("witness.json"));
const codes=new Map(read("source-codes.txt").toString().trim().split("\n").map(line=>{const [v,r,g,b,a]=line.split(" ").map(Number);assert.equal(r,g);assert.equal(g,b);assert.equal(a,255);return [v,r];}));
test("native source code transport covers all retained grayscale controls, including observed non-naive 0.1 rounding",()=>{
 assert.equal(w.sourceRows,84);assert.equal(w.sourceReplicates,2);assert.equal(codes.size,84);assert.equal(codes.get(.1),25);
 for(const [file,digest] of [["GraySourceProbe.swift",w.sourceProbeSHA256],["source-values.txt",w.sourceValuesSHA256],["source-codes.txt",w.sourceCodeSHA256],[w.glassProbe,w.glassProbeSHA256]])assert.equal(hash(read(file)),digest);
 const controls=[];
 for(const scheme of ["light","dark"])for(let k=0;k<=32;k++)controls.push([scheme,k/32,[320,64]]);
 for(const line of readFileSync(new URL("adaptive-offgrid/settled-levels.txt",base),"utf8").trim().split("\n")){const [scheme,v]=line.split(" ");controls.push([scheme,Number(v),[320,64]]);}
 const geo=JSON.parse(readFileSync(new URL("adaptive-geometry/receipt.json",base))).observations.filter(r=>r.frame===7);
 for(const r of geo)controls.push([r.scheme,r.gray,r.filters[0].bounds.map(v=>Math.abs(v-Math.round(v))<1e-9?Math.round(v):v)]);
 assert.equal(controls.length,167);
 for(const [scheme,v,size] of controls)for(const cast of [x=>x,Math.fround]){
  const x=cast(decodeSRGB(v)),scene=new ContinuousScene(1,1,[x,x,x,1]),surface=glassEffect({rect:[0,0,...size],shape:"capsule",glass:Glass.regular.appearance(scheme)});
  const resolved=resolveSceneMaterial(surface,scene),c=codes.get(v);
  assert.notEqual(c,undefined);assert.deepEqual(resolved.nativeUniformSRGB,[c,c,c]);
 }
});
test("20 native grayscale glass frames reproduce all 60 measured center RGB code lanes",()=>{
 assert.equal(w.runs.length,20);let old=0,max=0;const compact=[];
 for(const r of w.runs){
  const raw=gunzipSync(read(r.frame));assert.equal(hash(raw),r.rawSHA256);assert.equal(raw.length,512*384*4);
  const pix=(x,y)=>{const b=raw.subarray((y*512+x)*4,(y*512+x)*4+4);return [b[2],b[1],b[0],b[3]];};
  assert.deepEqual(pix(0,192),r.sourceRGBA);assert.deepEqual(pix(256,192),r.centerRGBA);assert.equal(codes.get(r.gray),r.sourceRGBA[0]);
  const o=r.observations.at(-1),f=o.filters[0],a=Math.fround(f.fillRGBA[3]);
  assert.equal(nativeFaceMatrix({white:f.inputFaceColorMatrixWhite,black:f.inputFaceColorMatrixBlack,saturation:f.inputFaceColorMatrixSaturation,premultipliedFill:f.fillRGBA.slice(0,3).map(v=>Math.fround(v*a)).concat(a)}).nativeFaceBinding,r.halfRows);
  const s=glassEffect({rect:[0,0,...r.size],shape:"capsule",glass:Glass.regular.appearance(r.scheme)});
  for(const cast of [x=>x,Math.fround]){
   const v=cast(decodeSRGB(r.gray)),scene=new ContinuousScene(1,1,[v,v,v,1]),resolved=resolveSceneMaterial(s,scene);
   assert.deepEqual(material(resolved).rows,decodeFaceHalfRows(r.halfRows));assert.deepEqual(resolved.nativeUniformSRGB,r.sourceRGBA.slice(0,3));
   const got=sample(s,scene,r.size[0]/2,r.size[1]/2).slice(0,3).map(v=>Math.round(255*encodeSRGB(v)));
   assert.deepEqual(got,r.centerRGBA.slice(0,3));
  }
  for(let i=0;i<3;i++){const e=Math.abs(r.linearPrediction[i]-r.centerRGBA[i]);old+=e;max=Math.max(max,e);}
  compact.push([r.scheme,...r.size,r.gray,...r.sourceRGBA.slice(0,3),...r.centerRGBA.slice(0,3),r.halfRows].join(" "));
 }
 assert.equal(old,2090);assert.equal(max,58);assert.equal(compact.join("\n")+"\n",read("center-rows.txt").toString());
});

import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {nativeFaceMatrix,Glass,glassEffect,material} from "../web/index.mjs";
import {decodeFaceHalfRows} from "../web/dashboard-glass-material.js";
const root=new URL("../evidence/qualification/native-matrix/",import.meta.url);
const evidence=JSON.parse(readFileSync(new URL("receipt.json",root)));
const read=x=>Array.from({length:x.length/8},(_,i)=>Buffer.from(x.slice(8*i,8*i+8),"hex").readFloatLE());
test("native YCC constructor matches all independently captured CPU lanes",()=>{
 for(const [name,sha] of Object.entries(evidence.sourceSHA256))assert.equal(createHash("sha256").update(readFileSync(new URL(name,root))).digest("hex"),sha);
 let count=0;
 for(const run of evidence.runs){
  assert.equal(run.rows.length,30);assert.deepEqual(run.errors,[]);assert.equal(run.pending,0);
  for(const r of run.rows){
   const [white,black,saturation]=r.operands.flatMap(read);
   const v=nativeFaceMatrix({white,black,saturation,premultipliedFill:read(r.premultipliedFill)});
   const b=Buffer.alloc(80);v.matrix.forEach((x,i)=>b.writeFloatLE(x,4*i));
   assert.equal(b.toString("hex"),r.matrix);count+=v.matrix.length;
  }
 }
 assert.equal(count,2400);
});
test("reconstructed face constructor reproduces all retained adaptive native half bindings",()=>{
 const j=JSON.parse(readFileSync(new URL("../evidence/qualification/adaptive-face-binding/receipt.json",import.meta.url)));
 let count=0;
 for(const run of j.runs){
  if(!run.trace.rows.length)continue;
  const f=run.filterObservations.at(-1).filters[0],alpha=Math.fround(f.fillRGBA[3]);
  const resolved=nativeFaceMatrix({white:f.inputFaceColorMatrixWhite,black:f.inputFaceColorMatrixBlack,saturation:f.inputFaceColorMatrixSaturation,premultipliedFill:[...f.fillRGBA.slice(0,3).map(x=>Math.fround(x*alpha)),alpha]});
  for(const row of run.trace.rows){assert.equal(resolved.nativeFaceBinding,row.faceHalfLE);count++;}
  const surface=glassEffect({rect:[0,0,320,64],shape:"rectangle",glass:Glass.regular.appearance(run.scheme),nativeFaceBinding:resolved.nativeFaceBinding});
  assert.deepEqual(material(surface).rows,decodeFaceHalfRows(run.trace.rows[0].faceHalfLE));
 }
 assert.equal(count,27);
 assert.throws(()=>nativeFaceMatrix({white:1,black:0,saturation:1,premultipliedFill:[1,0,0,0]}));
});

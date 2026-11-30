import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {nativeFaceMatrix} from "../web/index.mjs";
import {conditionalFace,latticePolarity} from "../benchmarks/adaptive-face.mjs";
const root=new URL("../evidence/qualification/adaptive-descriptor/",import.meta.url);
const receipt=JSON.parse(readFileSync(new URL("receipt.json",root)));
test("native resolved descriptor fields join to boxed filter inputs",()=>{
 for(const [path,hash] of Object.entries(receipt.sourceSHA256))assert.equal(createHash("sha256").update(readFileSync(new URL(path,root))).digest("hex"),hash);
 assert.equal(receipt.setterStack.rows.length,20);
 for(const row of receipt.setterStack.rows){assert.equal(row.frames[0].name,"-[CAFilter setValue:forKey:]");assert.equal(row.frames[2].module,"DesignLibrary");}
 let count=0;
 for(const r of receipt.runs){
  assert.deepEqual(r.errors,[]);assert.equal(r.pending,0);assert.equal(r.moduleUUID,"4A4E8FA7-6AC3-3D6B-B377-FD39089726BA");
  for(const row of r.rows){
   const bytes=Buffer.from(row.descriptor,"hex");assert.equal(bytes.length,33);
   for(const key of ["black","white","saturation"]){const i=receipt.descriptorOffsets[key]-0x114;assert.equal(bytes.subarray(i,i+4).toString("hex"),row.boxed[key]);count++;}
   const params={black:bytes.readFloatLE(4),white:bytes.readFloatLE(8),saturation:bytes.readFloatLE(12),premultipliedFill:[0,1,2].map(i=>Math.fround(bytes.readFloatLE(16+i*4)*bytes.readFloatLE(28))).concat(bytes.readFloatLE(28))};
   assert.equal(nativeFaceMatrix(params).nativeFaceBinding.length,48);
  }
 }
 assert.equal(count,9);
});
test("bounded grayscale conditional model matches reconstructed half rows on held-out filter controls",()=>{
 const e=JSON.parse(readFileSync(new URL("../evidence/qualification/adaptive-face/observations.json",import.meta.url)));
 const rows=e.series.grid.observations.filter(r=>r.frame===7);
 const binding=(black,white,fill)=>nativeFaceMatrix({black,white,saturation:1,premultipliedFill:fill.slice(0,3).map(x=>Math.fround(x*fill[3])).concat(fill[3])}).nativeFaceBinding;
 for(const r of rows){
  const a=conditionalFace(r.gray,latticePolarity(r.gray,r.scheme)),b=r.filters[0];
  assert.equal(binding(a.black,a.white,a.fillRGBA),binding(b.inputFaceColorMatrixBlack,b.inputFaceColorMatrixWhite,b.fillRGBA));
 }
 assert.equal(rows.length,14);
});

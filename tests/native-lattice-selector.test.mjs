import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {nativeRegularCapsuleLatticeBinding,nativeFaceMatrix,Glass,glassEffect,material} from "../web/index.mjs";
import {decodeFaceHalfRows} from "../web/dashboard-glass-material.js";
const root=new URL("../",import.meta.url);
const read=p=>JSON.parse(readFileSync(new URL(p,root)));
test("complete bounded grayscale lattice selector reproduces native filter-derived half rows",()=>{
 const fresh=read("evidence/qualification/adaptive-lattice/receipt.json");
 assert.equal(fresh.observations.length,156);
 assert.equal(createHash("sha256").update(readFileSync(new URL(fresh.probe,root))).digest("hex"),fresh.probeSHA256);
 const old=read("evidence/qualification/adaptive-face/observations.json").series.grid.observations;
 const cases=[...old,...fresh.observations].filter(r=>r.frame===7).sort((a,b)=>a.scheme.localeCompare(b.scheme)||a.gray-b.gray);
 assert.equal(cases.length,66);
 assert.equal(new Set(cases.map(r=>r.scheme+":"+r.gray)).size,66);
 const fixture=[];
 for(const r of cases){
  assert.equal(r.dimension,64);assert.equal(r.gray,r.green);assert.equal(r.gray,r.blue);
  const level=r.gray*32,f=r.filters[0],alpha=Math.fround(f.fillRGBA[3]);
  const expected=nativeFaceMatrix({white:f.inputFaceColorMatrixWhite,black:f.inputFaceColorMatrixBlack,saturation:f.inputFaceColorMatrixSaturation,premultipliedFill:f.fillRGBA.slice(0,3).map(v=>Math.fround(v*alpha)).concat(alpha)}).nativeFaceBinding;
  const got=nativeRegularCapsuleLatticeBinding(level,r.scheme);
  assert.equal(got,expected);
  fixture.push(r.scheme+" "+level+" "+expected);
  const surface=glassEffect({rect:[0,0,320,64],shape:"capsule",glass:Glass.regular.appearance(r.scheme),nativeFaceBinding:got});
  assert.deepEqual(material(surface).rows,decodeFaceHalfRows(expected));
 }
 assert.equal(fixture.join("\n")+"\n",readFileSync(new URL("evidence/qualification/adaptive-lattice/half-rows.txt",root),"utf8"));
 for(const level of [-1,33,.5,NaN,"1"])assert.throws(()=>nativeRegularCapsuleLatticeBinding(level,"dark"));
 assert.throws(()=>nativeRegularCapsuleLatticeBinding(1,"auto"));
});

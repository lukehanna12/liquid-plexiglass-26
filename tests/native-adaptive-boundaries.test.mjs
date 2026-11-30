import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {nativeFaceMatrix,nativeRegularCapsuleLatticeBinding} from "../web/index.mjs";
const root=new URL("../",import.meta.url);
const read=p=>JSON.parse(readFileSync(new URL(p,root)));
const bind=f=>{
 const a=f.fillRGBA[3];
 return nativeFaceMatrix({black:f.inputFaceColorMatrixBlack,white:f.inputFaceColorMatrixWhite,saturation:f.inputFaceColorMatrixSaturation,premultipliedFill:f.fillRGBA.slice(0,3).map(v=>Math.fround(v*a)).concat(a)}).nativeFaceBinding;
};
const probeHash=r=>assert.equal(createHash("sha256").update(readFileSync(new URL(r.probe,root))).digest("hex"),r.probeSHA256);
test("native off-grid material controls reject simple and unrestricted double rounding",()=>{
 const e=read("evidence/qualification/adaptive-offgrid/receipt.json");probeHash(e);
 assert.equal(e.midpoints.length,96);assert.equal(e.quarterBoundary.length,81);
 const old=read("evidence/qualification/adaptive-face/observations.json").series;
 const cases=[...old.heldout.observations,...old.boundaries.observations,...e.midpoints,...e.quarterBoundary].filter(r=>r.frame===7&&r.dimension===64);
 assert.equal(cases.length,79);
 let simple=0,double=0;
 const failures=[];
 for(const r of cases){
  assert.equal(r.gray,r.green);assert.equal(r.gray,r.blue);
  const observed=bind(r.filters[0]),matches=Array.from({length:33},(_,i)=>i).filter(i=>nativeRegularCapsuleLatticeBinding(i,r.scheme)===observed);
  assert.equal(matches.length,1);const [level]=matches;
  simple+=+(level===Math.round(r.gray*32));
  if(level===Math.round(Math.round(r.gray*64)/2))double++;
  else failures.push([r.scheme,r.gray,level]);
 }
 assert.equal(simple,59);assert.equal(double,77);
 assert.deepEqual(failures.sort((a,b)=>a[1]-b[1]),[["light",0.3203125,10],["light",0.8828125,28]]);
});
test("observed capsule activation is associated with realized short dimension",()=>{
 const e=read("evidence/qualification/adaptive-geometry/receipt.json");probeHash(e);
 assert.equal(e.observations.length,75);
 const cases=e.observations.filter(r=>r.frame===7);
 assert.equal(cases.length,25);
 let adaptive=0,staticCount=0;
 for(const r of cases){
  const f=r.filters[0],d=Math.min(...f.bounds),binding=bind(f);
  if(d<=64){
   assert.equal(binding,nativeRegularCapsuleLatticeBinding(r.gray*32,r.scheme));adaptive++;
  }else{
   assert.ok(d>=64.5);
   assert.equal(f.inputFaceColorMatrixBlack,Math.fround(r.scheme==="light"?.5:.2));
   assert.equal(f.inputFaceColorMatrixWhite,Math.fround(r.scheme==="light"?.95:.6));
   assert.equal(f.fillRGBA[3],Math.fround(.35));staticCount++;
  }
 }
 assert.equal(adaptive+staticCount,25);assert.ok(adaptive>0&&staticCount>0);
});

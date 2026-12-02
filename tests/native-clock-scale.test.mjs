import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {clockOpticalMasterWeight,nativeClockGlassProfile,clockGlassPlan,prepareClockOpticalMasters,clockOpticalPaths,nativeClockGlassVibrancyQuery,nativeClockGlassVibrantLayer,vibrantColorMatrix} from "../web/index.mjs";
const root=new URL("../evidence/qualification/native-clock-scale/",import.meta.url);
const json=p=>JSON.parse(readFileSync(new URL(p,root),"utf8"));
const first=json("receipt.json"),repeat=json("repeat.json"),light=json("light.json"),dark=json("dark.json"),axis=json("font-axis.json"),interpolation=json("interpolation.json");
test("target native clock graphs repeat and settled graphs do not depend on size or appearance",()=>{
 assert.match(first.target.os,/25F80/);
 assert.equal(first.cases.length,40);assert.equal(first.fonts.length,40);
 assert.deepEqual(first.graphs,repeat.graphs);assert.deepEqual(first.fonts,repeat.fonts);
 assert.deepEqual(light.graphs,[first.graphs[0]]);assert.deepEqual(dark.graphs,[first.graphs[0]]);
 assert.equal(light.cases.length,20);assert.equal(dark.cases.length,20);
 assert.ok(light.cases.every(c=>c.effectiveAppearance==="NSAppearanceNameAqua"&&c.graph===0));
 assert.ok(dark.cases.every(c=>c.effectiveAppearance==="NSAppearanceNameDarkAqua"&&c.graph===0));
 for(const g of first.graphs){
  assert.deepEqual(g.map(x=>x.class),["CABackdropLayer","CASDFLayer","CASDFElementLayer","CASDFLayer","CASDFLayer"]);
  assert.equal(g[2].element.contentsOneValueDistance,-24);assert.equal(g[2].element.contentsZeroValueDistance,1);
 }
 assert.ok(first.fonts.find(f=>f.size===19.8178&&f.weight===0).words["See Projects"].affineControlDeltaPoints>.33);
 assert.ok(first.fonts.filter(f=>f.size>=28).every(f=>Object.values(f.words).every(w=>w.rawControlDeltaEm===0)));
});
test("native fvar/avar map and all-glyph held-out frontier are distinguished",()=>{
 assert.equal(axis.gvarGlyphCount,2943);
 assert.deepEqual(axis.axisMetadata.find(a=>a.tag==="opsz").mapF2DOT14,[[-16384,-16384],[-13405,-14895],[-5958,-2979],[0,0],[16384,16384]]);
 assert.ok(axis.opticalRegions.every(a=>JSON.stringify(a.optical)==="[-16384,-16384,0]"));
 assert.equal(interpolation.results.length,63);
 assert.equal(interpolation.results.reduce((n,v)=>n+v.pointsCompared,0),8775207);
 for(const r of interpolation.results){assert.ok(Math.abs(clockOpticalMasterWeight(r.opsz)-r.masterWeight)<1e-12);assert.equal(r.topology,0);}
 assert.ok(Math.max(...interpolation.results.map(r=>r.siteErrorEm))<.000011);
 assert.ok(Math.max(...interpolation.results.map(r=>r.maxErrorEm))>.001);
 assert.equal(clockOpticalMasterWeight(17),1);assert.equal(clockOpticalMasterWeight(28),0);assert.equal(clockOpticalMasterWeight(96),0);
 assert.throws(()=>clockOpticalMasterWeight(16));
});
test("runtime scalars and matrices match exact native observations",()=>{
 const variants=["settled","alternate"];
 const flatten=(p,v,out)=>{if(typeof v==="number"||typeof v==="boolean")out[p]=Number(v);else if(v!==null&&typeof v==="object")for(const [k,x] of Object.entries(v))flatten(p+"."+k,x,out);};
 for(const [i,v] of variants.entries()){
  const g=first.graphs[i],p=nativeClockGlassProfile(v),expected={};
  for(const [name,val] of [["background",g[0].filters[0].inputs],["capture",g[0].capture],["output",g[1].effect.inputs],["element",g[2].element],["gradient",g[3].effect.inputs],["highlight",g[4].effect.inputs],["highlightFilter",g[4].filters[0].inputs]])flatten(name,val,expected);
  assert.deepEqual(p.scalars,expected);assert.equal(p.gradientClamp,null);assert.equal(p.highlightClamp,Math.fround(1.2));
  for(const [j,k] of [3,4].entries()){
   const b=Buffer.from(g[k].filters[0].inputs.inputColorMatrix.bytes_b64,"base64");
   assert.deepEqual(p.matrices[j],Array.from({length:20},(_,n)=>b.readFloatLE(n*4)));
  }
  for(const layer of ["gradient","highlight"]){
   const operands={sourceAlpha:.6,sampled:[.2,.4,.7,1],destination:[.3,.2,.1,1],clampLimit:0,preserveHue:false};
   const q=nativeClockGlassVibrancyQuery(v,layer,operands);assert.deepEqual(nativeClockGlassVibrantLayer(v,layer,operands),vibrantColorMatrix(q));
  }
 }
 assert.throws(()=>nativeClockGlassProfile("auto"));
 assert.throws(()=>nativeClockGlassVibrancyQuery("settled","gradient",{sourceAlpha:1,sampled:[1,1,1,1],destination:[0,0,0,1],preserveHue:false}));
});
function run(size,opsz,shift=0){
 const a=[0,0],b=[size+shift,0],c=[0,size];
 return {schema:1,font:".SFNS-Regular",size,opticalSize:opsz,pathMode:"raw-nonzero",metrics:[size,0,0],glyphs:[{font:".SFNS-Regular",glyphId:42,position:[0,0],contours:[[[a,b],[b,c],[c,a]]]}]};
}
test("exact host geometry rejects stale font sizes and bounded masters require native identity",()=>{
 const direct=run(20,20,.5),p=clockGlassPlan(direct,20,"settled",[3,4]);
 assert.equal(p.geometry,"direct-native-host");assert.deepEqual(p.glyphs[0].contours[0][0],[[3,4],[23.5,4]]);
 assert.throws(()=>clockGlassPlan(direct,63,"settled"));
 assert.throws(()=>clockGlassPlan({...direct,opticalSize:63},20,"settled"));
 const m=prepareClockOpticalMasters(run(17,17,1.7),run(28,28));
 const z=clockOpticalPaths(m,20,20,[[10,20]]);
 assert.ok(Math.abs(z[0].contours[0][0][1][0]-(30+2*clockOpticalMasterWeight(20)))<1e-12);
 assert.deepEqual(clockOpticalPaths(m,56,56,[[0,0]])[0].contours[0][0],[[0,0],[56,0]]);
 assert.throws(()=>clockOpticalPaths(m,20,63,[[0,0]]));
 assert.throws(()=>clockOpticalPaths({...m},20,20,[[0,0]]));
 const bad=run(28,28);bad.glyphs[0].glyphId=43;
 assert.throws(()=>prepareClockOpticalMasters(run(17,17),bad));
});

test("native clock capture source and receipt identities are pinned",()=>{
 const manifest=json("manifest.json");
 assert.match(manifest.target,/25F80/);
 for(const [name,file] of Object.entries(manifest.files)){
  const bytes=readFileSync(new URL(name,root));
  assert.equal(bytes.length,file.bytes,name);
  assert.equal(createHash("sha256").update(bytes).digest("hex"),file.sha256,name);
 }
 const host=json("host-scale.json");
 assert.equal(host.requests,42);assert.equal(host.points,26852);
 assert.ok(host.maxErrorEm<.0004);
 assert.ok(host.results.filter(r=>r.text!=="12:34").every(r=>r.errorEm<.000006));
});

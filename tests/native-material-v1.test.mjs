import {readFileSync} from "node:fs";
import {test} from "node:test";
import assert from "node:assert/strict";
import {nativeMaterialScalars,nativeAppKitInactiveMaterial,nativeMaterialBlurChain,nativeBindMaterialBlurWord,decodeAirBackgroundUniforms} from "../web/index.mjs";
const path=new URL("../evidence/qualification/native-material-v1/",import.meta.url);
const rows=n=>readFileSync(new URL(n,path),"utf8").trim().split("\n").map(r=>r.split("\t"));
const f64=v=>{const b=Buffer.alloc(8);b.writeDoubleLE(v);return b.toString("hex");};
const f32=v=>{const b=Buffer.alloc(4);b.writeFloatLE(v);return b.toString("hex");};
const readD=s=>Buffer.from(s,"hex").readDoubleLE();
const fields=["blurRadius","innerAmount","innerHeight","outerAmount","outerHeight","bleedAmount","bleedHeight","bleedBlurRadius","bleedOpacity","shadowAmount","shadowHeight","shadowRadius","shadowBlurRadius","shadowOpacity","shadowVibrancyContribution","sdrShadowOpacity","blurDistance0","blurDistance4"];
const values=m=>[...fields.map(k=>m.filter[k]),m.refractionDistance0,m.refractionDistance1,...m.blurDistances.slice(1,4),...m.blurOpacities,m.refractionOpacity,...m.sdrGradientDistances,Number(m.sdrHoldingToneEnabled),m.sdrHoldingToneWhite,m.shadowDistanceOffset,m.faceOpacity,...m.bleedDistances,Number(m.clampPreserveHue),m.maxHeadroom];
test("exact inactive and retained active material words",()=>{
 const r=rows("scalars.tsv"); assert.equal(r.length,431);
 for(const [kind,id,style,scheme,profile,lo,hi,scale,...words] of r){
  const m=nativeMaterialScalars(style,scheme,profile,+lo,+hi,+scale);
  assert.deepEqual(values(m).map(f64),words,kind+":"+id);
 }
});
test("fresh AppKit geometry and descriptor selection",()=>{
 const r=rows("appkit.tsv");assert.equal(r.length,124);
 for(const [id,style,scheme,...v] of r){
  const nums=v.map(Number),q=nativeAppKitInactiveMaterial(style,scheme,nums.slice(0,4));
  assert.deepEqual(q.frame,nums.slice(4,8),id);
  assert.equal(q.rawLayerScale,nums[8]);assert.equal(q.empty,nums[6]===0||nums[7]===0);
 }
});
test("public radius to actual offscreen encoder word with resolved helper inputs",()=>{
 const r=rows("chains.tsv");assert.equal(r.length,36);
 for(const [id,style,scheme,...v] of r){
  const rect=v.slice(0,4).map(Number),readbackAffine=v.slice(4,8).map(Number);
  const [helperWidth,helperHeight,globalMipGate,raw,available,level,surfaceFlags]=v.slice(8,15).map(Number);
  const [radiusWord,transformWord,operandWord,selectedWord,factorWord,blurWord,bytes]=v.slice(15);
  const m=nativeAppKitInactiveMaterial(style,scheme,rect);
  const radius=m.material.filter.blurRadius;
  const q=nativeMaterialBlurChain({radius,otherRadius:radius,rawLayerScale:m.rawLayerScale,rendererReciprocal:0,helperWidth,helperHeight,readbackAffine,globalMipGate});
  assert.equal(m.rawLayerScale,raw);assert.equal(f64(radius),radiusWord,id);
  assert.equal(q.transformScale,readD(transformWord),id);
  assert.deepEqual([q.available,q.level,q.surfaceFlags],[available,level,surfaceFlags],id);
  assert.deepEqual([q.radiusOperand,q.otherOperand,q.selectedSurfaceScale,q.uniformFactor,q.blurWord].map(f32),[operandWord,operandWord,selectedWord,factorWord,blurWord],id);
  const expected=Buffer.from(bytes,"hex"),template=Buffer.from(expected);
  template.fill(0xff,88,92);
  const out=nativeBindMaterialBlurWord(template,q.blurWordBits);
  assert.deepEqual(Buffer.from(out),expected,id);
  assert.equal(template.readUInt32LE(88),0xffffffff);
  const decoded=decodeAirBackgroundUniforms(out,{layout:"sdf264",edr:1});
  assert.equal(decoded.uniforms.blurWord,q.blurWord);
  if(style==="clear"){
   assert.equal(decoded.bleed.height,1);
   const bad=Buffer.from(out);bad.writeUInt16LE(0x3c00,228);
   assert.throws(()=>decodeAirBackgroundUniforms(bad,{layout:"sdf264",edr:1}));
  }
 }
});
test("separate cache writers and fail-closed domain",()=>{
 const c={radius:4,otherRadius:12,rawLayerScale:.25,rendererReciprocal:0,helperWidth:512,helperHeight:256,readbackAffine:[1,0,1,1],globalMipGate:0};
 const base=nativeMaterialBlurChain(c),q=nativeMaterialBlurChain({...c,preMipmapScale:.75,renderAffine:[2,0,0,2]});
 assert.equal(base.radiusOperand,q.radiusOperand);assert.equal(q.preMipmapScale,.75);assert.equal(q.selectedSurfaceScale,.375);assert.equal(q.blurWord,Math.fround(4*Math.fround(.75*Math.fround(1.6))));
 assert.equal(nativeMaterialBlurChain({...c,globalMipGate:1}).surfaceFlags,2);
 assert.equal(nativeMaterialBlurChain({...c,rendererReciprocal:8}).captureScale,.125);
 for(const x of [{radius:NaN},{radius:-1},{radius:-0},{otherRadius:0},{otherRadius:Infinity},{helperWidth:0},{globalMipGate:256},{rendererReciprocal:-1},{preMipmapScale:0},{renderAffine:[0,0,0,0]}])assert.throws(()=>nativeMaterialBlurChain({...c,...x}));
 assert.throws(()=>nativeMaterialScalars("regular","light","active",24,24,1.25));
 assert.throws(()=>nativeMaterialScalars("identity","light","inactive",24,24,2));
 assert.throws(()=>nativeMaterialScalars("clear","light","inactive",4,3,2));
 assert.throws(()=>nativeAppKitInactiveMaterial("clear","light",[NaN,0,24,24]));
 for(const n of [224,264,272]){
  const t=new Uint8Array(n).fill(17),v=nativeBindMaterialBlurWord(t,0x3f800000);
  const o=n===224?40:88;assert.equal(Buffer.from(v).readUInt32LE(o),0x3f800000);assert.equal(t[o],17);
 }
 assert.throws(()=>nativeBindMaterialBlurWord(new Uint8Array(263),0));
 assert.throws(()=>nativeBindMaterialBlurWord(new Uint8Array(264),0x7f800000));
});

import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {nativeFma32} from "../web/native-affine.mjs";
import {sdfFma64,nativeSdfBindPrefix,nativeSdfSelectShape,nativeSdfHalfExtents,nativeSdfTransform,nativeSdfMode} from "../web/native-field.mjs";
import {nativeBackdropLuma,resolvedMaterialHDRScale,resolvedMaterialFocusEncode,resolvedMaterialFocusDecode,resolvedMaterialNorm} from "../web/backdrop-feedback.mjs";
import {binary16Bits} from "../web/binary16.mjs";
import {halfTowardZeroBits} from "../web/output-color.mjs";

const d=new DataView(new ArrayBuffer(8));
const f32=w=>{d.setUint32(0,Number(w),true);return d.getFloat32(0,true);};
const f64=w=>{d.setBigUint64(0,w,true);return d.getFloat64(0,true);};
const w32=x=>{d.setFloat32(0,x,true);return BigInt(d.getUint32(0,true));};
const w64=x=>{d.setFloat64(0,x,true);return d.getBigUint64(0,true);};
const roundAway=x=>Math.sign(x)*Math.round(Math.abs(x));
test("retained AArch64 CPU words replay in JS", {skip:!process.env.LP_NUMERIC_CASES},()=>{
 const rows=readFileSync(process.env.LP_NUMERIC_CASES,"utf8").trim().split("\n");
 assert.equal(rows.length,15972);
 for(const row of rows){
  const [op,...words]=row.split(" "),[a,b,c,expected]=words.map(x=>BigInt("0x"+x));
  const x=f32(a&0xffffffffn),y=f32(b&0xffffffffn),z=f32(c&0xffffffffn),u=f64(a),v=f64(b),w=f64(c);
  let got;
  switch(+op){
   case 0:got=w32(nativeFma32(x,y,z));break;
   case 1:got=w64(sdfFma64(u,v,w));break;
   case 2:got=w32(u);break;
   case 3:got=w32(x+y);break;
   case 4:got=w32(x*y);break;
   case 5:got=w32(x/y);break;
   case 6:got=w64(roundAway(u));break;
   case 7:got=w32(Number(a));break;
   case 8:got=BigInt(binary16Bits(u));break;
   case 9:got=BigInt(binary16Bits(x));break;
   case 10:got=w32(Math.sqrt(x));break;
   default:throw Error(op);
  }
  assert.equal(got,expected,row);
 }
});
test("fused overflow midpoint cannot discard the exact negative residual",()=>{
 const a=31*2**50,b=1082401*2**53;
 assert.equal(w32(a*b-2**-149),0x7f800000n); // old double-rounded path
 assert.equal(w32(nativeFma32(a,b,-(2**-149))),0x7f7fffffn);
 assert.equal(w32(nativeFma32(-a,b,2**-149)),0xff7fffffn);
 assert.equal(w32(nativeFma32(a,b,2**-149)),0x7f800000n);
 assert.ok(Object.is(sdfFma64(-0,1,-0),-0));
});
test("native transport keeps opaque bytes and raw radius sentinel distinct",()=>{
 const p=new Uint8Array(48),view=new DataView(p.buffer);
 [1,2,4,0,1,0,0,1,1,1,1,0].forEach((x,i)=>view.setFloat32(i*4,x,true));
 for(const n of [264,272]){
  const backing=new Uint8Array(n+7);
  const template=backing.subarray(3,3+n);
  for(let i=0;i<n;i++)template[i]=(i*31+17)&255;
  const original=template.slice(),result=nativeSdfBindPrefix(template,p);
  assert.deepEqual(result.subarray(0,48),p);
  assert.deepEqual(result.subarray(48),original.subarray(48));
  assert.deepEqual(template,original);
  result[50]^=255;assert.deepEqual(template,original);
 }
 assert.equal(nativeSdfSelectShape({radiusBits:0x7fe00000,sourceSize:[4,8]}).radius,2);
 assert.equal(nativeSdfSelectShape({radiusBits:0x7fc00000,sourceSize:[4,8]}).radius,Math.fround(.01));
 assert.equal(binary16Bits(1+2**-11+2**-30),0x3c01);
 assert.equal(halfTowardZeroBits(1+2**-11+2**-30),0x3c00);
 assert.throws(()=>halfTowardZeroBits(Infinity));
});

test("fixed-width native operands reject absent or exceptional active lanes",()=>{
 assert.throws(()=>nativeSdfSelectShape({cachedRadii:Array(4)}));
 assert.throws(()=>nativeSdfMode(Array(4),{representation:"cached-f32"}));
 assert.throws(()=>nativeSdfHalfExtents(Array(2),1,0));
 assert.throws(()=>nativeSdfTransform([1,0,0,Infinity]));
 assert.throws(()=>nativeSdfHalfExtents([1,2],1,NaN));
 assert.throws(()=>resolvedMaterialHDRScale([1,2,3,4,0],Infinity));
 assert.throws(()=>nativeBackdropLuma({kind:"bgra8",bgra:Array(4)}));
 assert.throws(()=>nativeBackdropLuma({kind:"rgba-sums",rgba:[1,2,3,Infinity],scale:1}));
 assert.ok(Object.is(nativeBackdropLuma({kind:"rgba-sums",rgba:[-0,0,-0,1],scale:1}),0));
});

test("public UnitPoint boundary words replay, with explicit overflow rejection",{skip:!process.env.LP_UNIT_POINT_CASES},()=>{
 const rows=readFileSync(process.env.LP_UNIT_POINT_CASES,"utf8").trim().split("\n");
 assert.equal(rows.length,1024);
 for(const row of rows){
  const [a,b,c,d,x,y,n,u,v]=row.split(" ").map(w=>BigInt("0x"+w));
  const point=[f64(a),f64(b)],pair=[f64(x),f64(y)];
  assert.deepEqual(resolvedMaterialFocusDecode([f64(c),f64(d)]).map(w64),[u,v],row);
  if(!pair.every(Number.isFinite))assert.throws(()=>resolvedMaterialFocusEncode(point));
  else{
   assert.deepEqual(resolvedMaterialFocusEncode(point).map(w64),[x,y],row);
   if(Number.isFinite(f64(n)))assert.equal(w64(resolvedMaterialNorm(0,pair,[],0).total),n,row);
   else assert.throws(()=>resolvedMaterialNorm(0,pair,[],0));
  }
 }
});

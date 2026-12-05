import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {resolvedMaterialColor as resolve,resolvedMaterialLinearP3 as matrix,resolvedMaterialHDREncode as encode,nativeMountedFilterScalars as geometry} from "../web/index.mjs";
const d=new DataView(new ArrayBuffer(8));
const f32=x=>{d.setUint32(0,parseInt(x,16),false);return d.getFloat32(0,false);};
const w32=x=>{d.setFloat32(0,x,false);return d.getUint32(0,false).toString(16).padStart(8,"0");};
const f64=x=>{d.setBigUint64(0,BigInt("0x"+x),false);return d.getFloat64(0,false);};
const w64=x=>{d.setFloat64(0,x,false);return d.getBigUint64(0,false).toString(16).padStart(16,"0");};
const vec=s=>s.split(",").map(f32),words=x=>x.map(w32).join(",");
function inside(v,s,row){
 const r=vec(s);
 assert.ok(v.every((x,i)=>Number.isFinite(x)&&x>=r[2*i]&&x<=r[2*i+1]),row+" actual "+words(v));
}
test("native signed reciprocal and sparse P3 signed-zero regression",()=>{
 const q=resolve("srgb",[f32("3cb12f70"),-0,0,1]);
 assert.equal(words(q.linearRGBA),"3adb6cae,80000000,00000000,3f800000");
 assert.equal(w32(matrix([-0,0,f32("0009e839")])[0]),"80000000");
});
test("public environment and color raw-word/interval replays",{skip:!process.env.LP_ENVIRONMENT_CASES},()=>{
 const counts={C:0,P:0,G:0};
 for(const l of readFileSync(process.env.LP_ENVIRONMENT_CASES,"utf8").trim().split("\n")){
  const [op,...r]=l.split(" ");counts[op]++;
  if(op==="P"){
   const x=f32(r[0]),e=f32(r[1]),canonical=parseInt(r[2],16);
   assert.ok(Math.abs(parseInt(w32(Math.pow(x,e)),16)-canonical)<=1,l);
  }else if(op==="G"){
   const q=geometry(r[0],r[2].split(",").map(f64),f64(r[1]));
   const a=[q.innerAmount,q.innerHeight,q.bleedAmount,q.bleedHeight,q.shadowAmount,q.shadowHeight,q.radius,q.refractionDistance0,q.refractionDistance1];
   assert.equal(a.map(w64).join(","),r[3],l);
   assert.equal(q.snappedSize.map(w64).join(","),r[4],l);
  }else{
   const [sp,input,opacity,head,nativeRGBA,nativeHDR,colorRange,directRange,composedRange,decoded]=r;
   const space=["srgb","linear","p3"][+sp],h=f32(head);
   const c=resolve(space,vec(input),vec(opacity),h);
   assert.equal(w32(c.headroom),head,l);assert.equal(w32(c.linearRGBA[3]),nativeRGBA.split(",")[3],l);
   if(space==="linear")assert.equal(words(c.linearRGBA),nativeRGBA,l);
   if(space==="p3")assert.equal(words(matrix(vec(decoded))),nativeRGBA.split(",").slice(0,3).join(","),l);
   inside(c.linearRGBA.slice(0,3),colorRange,l);
   const direct=encode(vec(nativeRGBA),h),composed=encode(c.linearRGBA,h);
   inside(direct.slice(0,3),directRange,l);inside(composed.slice(0,3),composedRange,l);
   assert.equal(words(direct.slice(3)),nativeHDR.split(",").slice(3).join(","),l);
   assert.equal(words(composed.slice(3)),nativeHDR.split(",").slice(3).join(","),l);
  }
 }
 assert.equal(counts.C,11928);assert.equal(counts.G,256);assert.ok(counts.P>10000);
});

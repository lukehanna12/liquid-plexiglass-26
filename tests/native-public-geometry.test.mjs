import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {nativePublicPath,nativePublicOutline,contourField,prepareVectorPath} from "../web/index.mjs";
const decode=w=>Buffer.from(w,"hex").readDoubleBE();
const numbers=s=>s.split(",").map(decode);
test("all public path model controls replay independently",()=>{
 let count=0;
 for(const line of readFileSync(new URL("../evidence/qualification/native-public-geometry/replay.tsv",import.meta.url),"utf8").trimEnd().split("\n")){
  const [batch,id,shape,r,v,t,expected]=line.split("\t");
  const rect=numbers(r),radii=numbers(v),transform=numbers(t),out=nativePublicPath(shape,rect,radii,transform);
  const elements=expected.split(";");assert.equal(out.length,elements.length,batch+":"+id);
  const scale=Math.max(...rect.map(Math.abs),...transform.slice(4).map(Math.abs),Number.MIN_VALUE);
  for(let i=0;i<elements.length;i++){
   const [k,words]=elements[i].split(":");assert.equal(out[i].kind,+k);
   const a=out[i].points.flat(),b=words?numbers(words):[];assert.equal(a.length,b.length);
   for(let j=0;j<a.length;j++)assert.ok(Math.abs(a[j]-b[j])<=scale*4e-15,batch+":"+id+":"+i+":"+j);
  }count++;
 }assert.equal(count,4914);
});
test("outline geometry, affine reflection, scale and degeneracy",()=>{
 for(const shape of ["rectangle","circle","capsule","capsule-circular","continuous","circular","uneven-continuous","uneven-circular"]){
  for(const scale of [2**-30,1,2**30]){
   const rect=[-20*scale,-10*scale,40*scale,20*scale],r=[4,6,8,2].map(x=>x*scale);
   for(const t of [[1,0,0,1,0,0],[-1,0,0,1,0,0]]){
    const c=nativePublicOutline(shape,rect,r,t);
    assert.ok(c[0].length>=4);
    const a=contourField(c,[0,0],{tolerance:scale*1e-4});
    const b=contourField(c,[0,30*scale],{tolerance:scale*1e-4});
    assert.equal(a.inside,true);assert.equal(b.inside,false);
    assert.ok(a.distance<0&&b.distance>0);
    assert.equal(prepareVectorPath(c,{tolerance:scale*.002}).gpuEligible,true);
   }
  }
 }
 assert.throws(()=>nativePublicOutline("rectangle",[0,0,0,1]));
 assert.throws(()=>nativePublicOutline("circle",[0,0,1,1],undefined,[1,0,0,0,0,0]));
 assert.throws(()=>nativePublicPath("circle",Array(4)));
 assert.throws(()=>nativePublicPath("circle",[0,0,NaN,1]));
 const c=nativePublicOutline("uneven-continuous",[0,0,60,20],[3,50,2,10]);
 assert.equal(contourField(c,[30,10]).inside,true);
});
test("continuous solver preserves scale outside float32 transport",()=>{
 for(const scale of [2**-400,2**400]){
  const c=nativePublicOutline("rectangle",[-scale,-scale,2*scale,2*scale]);
  const f=contourField(c,[scale/4,0],{tolerance:scale*1e-5});
  assert.equal(f.inside,true);assert.ok(Math.abs(f.distance/scale+.75)<1e-12);
  assert.equal(prepareVectorPath(c,{tolerance:scale*1e-4}).gpuEligible,false);
 }
 assert.throws(()=>nativePublicPath("uneven-circular",[0,0,10,10],[1e100,1,1,1]));
});
test("owned CoreGraphics winding and even-odd decisions",()=>{
 let count=0;
 for(const row of readFileSync(new URL("../evidence/qualification/native-public-geometry/vector-replay.tsv",import.meta.url),"utf8").trimEnd().split("\n")){
  const [id,s,c,p,n,e]=row.split("\t");
  const points=v=>{const a=numbers(v);return Array.from({length:a.length/2},(_,i)=>a.slice(2*i,2*i+2));};
  const contours=c.split("|").map(co=>co.split(";").map(points));
  for(const [rule,expected] of [["nonzero",n],["evenodd",e]]){
   p.split(";").forEach((v,i)=>{
    const f=contourField(contours,numbers(v),{fillRule:rule,tolerance:decode(s)*.002});
    assert.equal(f.inside,expected[i]==="1",id+":"+rule+":"+i);assert.ok(f.converged);
    count++;
   });
  }
 }assert.equal(count,3456);
});

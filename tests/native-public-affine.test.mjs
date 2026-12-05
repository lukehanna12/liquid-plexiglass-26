import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {nativePublicAffineConcat,nativePublicAffinePoint,nativeMountedAffineChain,nativeMountedTransformedShapeBounds,nativeSdfTransform,nativeSdfPrepare} from "../web/index.mjs";
const rows=n=>readFileSync(new URL("../evidence/qualification/native-transform-source/"+n,import.meta.url),"utf8").trimEnd().split("\n").map(l=>l.split("\t"));
const numbers=s=>s.split(",").map(v=>Buffer.from(v,"hex").readDoubleBE());
const word=x=>{const b=Buffer.alloc(8);b.writeDoubleBE(x);return b.toString("hex");};
const words=v=>v.map(word).join(",");
test("owned public affine composition and point application are exact",()=>{
 let n=0;
 for(const [batch,id,a,b,p,concat,applied] of rows("public-replay.tsv")){
  assert.equal(words(nativePublicAffineConcat(numbers(a),numbers(b))),concat,batch+":"+id);
  assert.equal(words(nativePublicAffinePoint(numbers(a),numbers(p))),applied,batch+":"+id);n++;
 }assert.equal(n,12288);
});
test("mounted adjacent composition, direction and singular modifier policy",()=>{
 let n=0,residual=0;
 for(const [batch,id,origin,w,rtl,count,raw,pred,discard,actual] of rows("mounted-replay.tsv")){
  const v=numbers(raw),stages=Array.from({length:+count},(_,i)=>v.slice(6*i,6*i+6));
  const got=nativeMountedAffineChain(stages,numbers(origin),numbers(w)[0],rtl==="1"),e=numbers(actual);
  assert.equal(words([...got.lanes,...got.position]),pred,batch+":"+id);assert.equal(got.discarded,+discard);
  assert.deepEqual(got.lanes,e.slice(0,4).map(x=>x+0));
  for(let i=0;i<2;i++){assert.ok(Math.abs(got.position[i]-e[i+4])<=1e-12);residual+=word(got.position[i])!==word(e[i+4]);}n++;
 }assert.equal(n,420);assert.equal(residual,4);
 assert.equal(nativeMountedAffineChain([[1,2,2,4,3,9]],[4,5],60).discarded,1);
 assert.equal(nativeMountedAffineChain([[1,0,0,2**-45,3,9]],[4,5],60).discarded,0);
 assert.throws(()=>nativeMountedAffineChain([Array(6)],[4,5],60));
 assert.throws(()=>nativePublicAffinePoint([1,0,0,1,0,Infinity],[0,0]));
});
test("public model layer coordinate routes including clip-local ancestry",()=>{
 let n=0;
 for(const [batch,id,i,initial,stages,pred,native] of rows("coordinate-replay.tsv")){
  let p=numbers(initial);
  for(const s of stages.split(";")){
   const [x,y,w,h,ax,ay,px,py,...affine]=numbers(s);
   p=nativePublicAffinePoint(affine,[p[0]-x-ax*w,p[1]-y-ay*h]);p=[p[0]+px,p[1]+py];
  }
  assert.equal(words(p),pred,batch+":"+id+":"+i);
  assert.ok(p.every((x,j)=>Math.abs(x-numbers(native)[j])<=1e-12));n++;
 }assert.equal(n,1680);
});
test("explicit local coordinate descriptions preserve precision; not native private clip inference",()=>{
 const a=[1.25,.25,-.125,.75,3.25,-7.5],b=[.75,-.125,.25,1.5,-2.75,5.125];
 const p=[2.5,7.25],ab=nativePublicAffineConcat(a,b);
 assert.deepEqual(nativePublicAffinePoint(ab,p),nativePublicAffinePoint(b,nativePublicAffinePoint(a,p)));
 // Anchor and small offset are kept separate, before Float64 addition loses them.
 const anchor=2**60,local=nativeMountedAffineChain([a,b],[2.5,7.25],80,true);
 const far=nativeMountedAffineChain([a,b],[anchor,-anchor],80,true);
 assert.notDeepEqual([far.position[0]-anchor,far.position[1]+anchor],local.position);
 const rebased=nativeMountedAffineChain([a,b],[2.5,7.25],80,true);assert.deepEqual(rebased,local);
 const t=[1,.25,.5,1,0,0],shape=nativeMountedTransformedShapeBounds("rectangle",[80,40],t,2);
 const shifted=nativeMountedTransformedShapeBounds("rectangle",[80,40],[...t.slice(0,4),128,-256],2);
 for(let i=0;i<4;i++)assert.ok(Math.abs(shape[i]-shifted[i])<1e-10);
 // No automatic private selector: wrapper and clip stay explicit; translation
 // of an already-resolved local descriptor must not alter the SDF prefix.
 const q={layerFlagsHigh:0,layerFlagsByte:0,shapeFlagsWord:1,descriptorBounds:[0,0,80,40],offset:[0,0],faceOutset:0,shiftedOutset:0,clipAccepted:true,clippedBounds:[0,0,80,40],surfacePresent:true,radiusBits:0x40800000,normalBlend:0,transform:[1,.25,.5,1]};
 const near=nativeSdfPrepare(q),moved=nativeSdfPrepare({...q,descriptorBounds:[128,-256,80,40],clippedBounds:[128,-256,80,40]});
 assert.equal(near.status,"ready");assert.equal(moved.status,"ready");assert.deepEqual(near.prefix,moved.prefix);
 assert.deepEqual(moved.scissor,[128,-256,80,40]);
 assert.equal(nativeSdfPrepare({...q,clipAccepted:false}).status,"culled");
 assert.equal(nativeSdfTransform([-1,0,0,1]).areaScale,-1);
 assert.throws(()=>nativeSdfPrepare({...q,transform:[-1,0,0,1]}));
});

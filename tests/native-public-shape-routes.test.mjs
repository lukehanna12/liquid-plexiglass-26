import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {nativePublicMountedShapeRoute as route} from "../web/index.mjs";
import {nativePublicMountedShapeRoute as leaf} from "../web/api-geometry-field.mjs";
const D=x=>Buffer.from(x,"hex").readDoubleBE();
const W=x=>{const b=Buffer.alloc(8);b.writeDoubleBE(x);return b.toString("hex");};
const v=x=>x.split(",").map(D),words=x=>x.map(W).join(",");
test("public shape route and content metadata exact repeated native cases",()=>{
 assert.equal(route,leaf);
 let n=0;
 for(const l of readFileSync(new URL("../evidence/qualification/native-public-shape-routes/replay.tsv",import.meta.url),"utf8").trim().split("\n")){
  const [shape,style,b,r,mode,curve,eb,pos,rad,one,zero,scale,im]=l.split(" "),q=route(shape,style,v(b),D(r));
  assert.equal(q.mode,mode,l);assert.equal(q.cornerCurve,curve,l);
  assert.equal(words(q.elementBounds),eb,l);assert.equal(words(q.elementPosition),pos,l);
  assert.equal(W(q.cornerRadius),rad,l);assert.equal(W(q.contentsOneValueDistance),one,l);assert.equal(W(q.contentsZeroValueDistance),zero,l);assert.equal(q.contentsScale,Number(scale),l);
  if(im==="-")assert.equal(q.contentImage,null,l);
  else {const [w,h,row,bpc,bpp,alpha,space]=im.split(",");assert.deepEqual(q.contentImage,{width:+w,height:+h,bytesPerRow:+row,bitsPerComponent:+bpc,bitsPerPixel:+bpp,alphaInfo:+alpha,colorSpace:space},l);}
  n++;
 }
 assert.equal(n,644);
});
test("public route invalid and collapsed geometry",()=>{
 assert.throws(()=>route("unknown","clear",[0,0,24,48],0));
 assert.throws(()=>route("circle","unknown",[0,0,24,48],0));
 assert.throws(()=>route("circle","clear",[0,0,-1,48],0));
 assert.throws(()=>route("triangle","clear",[0,0,40.1,20],0));
 assert.throws(()=>route("triangle","clear",[0,0,2**32,20],0));
 assert.throws(()=>route("continuous","clear",[0,0,24,48],-1));
 assert.equal(route("capsule","regular",[0,0,0,24],20).cornerCurve,"circular");
 assert.equal(route("continuous","regular",[0,0,0,24],20).cornerCurve,"continuous");
 assert.equal(route("equalUneven","clear",[0,0,0,0],0).contentImage.width,32);
});

import {nativePublicAnalyticRadiusCandidate as candidate,nativeSdfSelectShape,nativeSdfMaterialize} from "../web/index.mjs";
const F=x=>Buffer.from(x,"hex").readFloatBE(),Fword=x=>{const b=Buffer.alloc(4);b.writeFloatBE(x);return b.toString("hex");};
test("public explicit scalar candidate joined to actual raw word and native materialization",()=>{
 let n=0;
 for(const l of readFileSync(new URL("../evidence/qualification/native-public-radius-producer/replay.tsv",import.meta.url),"utf8").trim().split("\n")){
  const [shape,b,requested,raw,flags,r,s,h,lanes,extent]=l.split(" "),p=candidate(shape,v(b),D(requested));
  assert.equal(p.radiusBits,parseInt(raw,16),l);assert.equal(p.maskedShapeWord,+flags,l);
  // The retained live branch has observed descriptor presence, cache clear
  // and indirect absent. These are not returned by the candidate.
  const selected=nativeSdfSelectShape({radiusBits:p.radiusBits});
  assert.equal(selected.mode,4,l);assert.equal(W(selected.radius),r,l);
  const result=nativeSdfMaterialize({...selected,shapeFlags:p.maskedShapeWord,scale:F(s),halfExtents:h.split(",").map(F)});
  assert.equal(result.lanes.map(Fword).join(","),lanes,l);assert.equal(W(result.extent),extent,l);
  n++;
 }
 assert.equal(n,56);
 assert.equal(candidate("uneven",[0,0,24,48],12),null);
 assert.equal(candidate("continuous",[0,0,0,48],12),null);
 assert.equal(candidate("capsule",[0,0,24,48],0).radiusBits,0x41400000);
 assert.equal(candidate("continuous",[0,0,24,48],.001).radiusBits,0x3a83126f);
 // Automatic sentinel is explicit private input, never synthesized from
 // an observed public capsule/default shape.
 assert.equal(nativeSdfSelectShape({radiusBits:0x7fe00000,sourceSize:[24,48]}).radius,12);
});

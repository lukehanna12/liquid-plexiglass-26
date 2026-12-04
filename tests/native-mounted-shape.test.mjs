import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeMountedShapeBounds as bounds,nativeMountedShapeElement as element} from '../web/index.mjs';
const D=x=>Buffer.from(x,'hex').readDoubleBE();
const W=x=>{const b=Buffer.alloc(8);b.writeDoubleBE(x);return b.toString('hex')};
const v=x=>x.split(',').map(D),words=x=>x.map(W).join(',');
test('mounted native shape routes, geometry, source range and optical handoff',()=>{
 let n=0;
 for(const l of readFileSync(new URL('../evidence/qualification/native-mounted-shape/replay.tsv',import.meta.url),'utf8').trim().split('\n')){
  const [shape,style,r,s,size,b,eb,pos,rad,one,zero,mode,curve,scalars]=l.split(' ');
  const expected=v(b);if(size!=="-"){const actual=bounds(shape,v(size));
  for(let i=0;i<4;i++)assert.ok(Math.abs(actual[i]-expected[i])<=1e-12,l);
  assert.equal(words(actual.slice(2).map(Math.fround)),words(expected.slice(2).map(Math.fround)));
  if(mode==='contents')assert.equal(words(actual),b);}
  const e=element(shape,style,expected,D(r),D(s)),q=e.scalars;
  assert.equal(e.mode,mode);assert.equal(e.cornerCurve,curve);
  assert.equal(words(e.elementBounds),eb);assert.equal(words(e.elementPosition),pos);assert.equal(W(e.cornerRadius),rad);
  assert.equal(W(e.contentsOneValueDistance),one);assert.equal(W(e.contentsZeroValueDistance),zero);
  assert.equal(words([q.innerAmount,q.innerHeight,q.bleedAmount,q.bleedHeight,q.shadowAmount,q.shadowHeight,q.radius,q.refractionDistance0,q.refractionDistance1]),scalars);
  n++;
 }
 assert.equal(n,663);
});
test('shape route validation',()=>{
 assert.throws(()=>bounds('unknown',[40,20]));assert.throws(()=>bounds('circle',[0,20]));assert.throws(()=>bounds('uneven',[Number.MAX_VALUE,20]));
 assert.throws(()=>element('uneven','regular',[0,0,40.1,20],0,1));assert.throws(()=>element('triangle','regular',[1.1,0,40,20],0,1));
 assert.throws(()=>element('circle','regular',[0,0,40,20],-1,1));assert.throws(()=>element('circle','regular',[0,0,40,20],0,0));
 assert.deepEqual(bounds('circle',[60,20]),[20,0,20,20]);
});

import {nativeMountedAffine as affine,nativeObservedSdfContentImage as image} from '../web/index.mjs';
test("paired native affine and content image metadata",()=>{
 let n=0;
 for(const l of readFileSync(new URL('../evidence/qualification/native-mounted-shape/affine.tsv',import.meta.url),'utf8').trim().split('\n')){
  const [rtl,a,origin,width,lanes,position]=l.split(' '),q=affine(v(a),v(origin),D(width),rtl==='1');
  assert.equal(words(q.lanes),lanes);assert.equal(words(q.position),position);n++;
 }
 assert.equal(n,172);n=0;
 for(const l of readFileSync(new URL('../evidence/qualification/native-mounted-shape/content.tsv',import.meta.url),'utf8').trim().split('\n')){
  const [size,w,h,row]=l.split(' '),q=image(v(size));
  assert.deepEqual(q,{width:Number(w),height:Number(h),bytesPerRow:Number(row),bitsPerComponent:10,bitsPerPixel:32,alphaInfo:6,colorSpace:"kCGColorSpaceSRGB"});n++;
 }
 assert.equal(n,20);
 assert.throws(()=>image([1.5,2]));assert.throws(()=>image([2**31,1]));assert.throws(()=>affine([1,0,0,1,0,0],[0,0],0));
});

import {nativeMountedTransformedShapeBounds as project} from '../web/index.mjs';
test("native twice projected bounds and independent held-out controls",()=>{
 const word=x=>{const b=Buffer.alloc(4);b.writeFloatBE(x);return b.readUInt32BE()};
 let n=0,residual=0;
 for(const l of readFileSync(new URL('../evidence/qualification/native-mounted-shape/projection.tsv',import.meta.url),'utf8').trim().split('\n')){
  const [shape,size,t,s,b]=l.split(' '),z=project(shape,v(size),v(t),D(s)),e=v(b);
  if(shape==="uneven")assert.equal(words(z),b,l);
  else if(shape==="triangle"){
   assert.deepEqual(z.slice(0,2).map(x=>x===0?0:x),e.slice(0,2).map(x=>x===0?0:x));
   for(let i=2;i<4;i++)assert.ok(Math.abs(word(z[i])-word(e[i]))<=1,l);
   if(words(z)!==b)residual++;
  }else for(let i=0;i<4;i++)assert.ok(Math.abs(z[i]-e[i])<=1e-10,l);
  n++;
 }
 assert.equal(n,256);assert.equal(residual,7);
 assert.throws(()=>project("circle",[10,10],[0,0,0,0,0,0],1));
 assert.throws(()=>project("triangle",[10,10],[1,0,0,1,0,0],0));
});

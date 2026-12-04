import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolvedMaterialColor as resolve,resolvedMaterialLinearP3 as matrix,resolvedMaterialHDREncode as encode} from '../web/index.mjs';
const D=x=>Buffer.from(x,'hex').readFloatBE();
const W=x=>{const b=Buffer.alloc(4);b.writeFloatBE(x);return b.toString('hex')};
const v=x=>x.split(',').map(D),words=x=>x.map(W).join(',');
const within=(a,b,t)=>assert.ok(Math.abs(a-b)<=t*Math.max(1,Math.abs(b)),`${a} vs ${b}`);
test('native public color resolution, modifiers and composed HDR',()=>{
 const counts={P:0,C:0,H:0,M:0};
 for(const l of readFileSync(new URL('../evidence/qualification/native-color-resolution/replay.tsv',import.meta.url),'utf8').trim().split('\n')){
  const [op,...r]=l.split(' ');counts[op]++;
  if(op==='P')assert.equal(words(matrix(v(r[0]))),r[1]);
  else if(op==='M'){
   const a=resolve('linear',v(r[0]),[D(r[1]),D(r[2])],D(r[3]));
   const b=resolve('linear',v(r[0]),[D(r[1]),D(r[2])],D(r[4]));
   assert.equal(words(a.linearRGBA),r[5]);assert.equal(words(b.linearRGBA),r[5]);
   assert.equal(W(a.headroom),r[3]);assert.equal(W(b.headroom),r[4]);
  }else{
   const c=resolve(r[0],v(r[1])),expected=v(r[2]);
   const a=op==='H'?encode(c.linearRGBA,c.headroom):c.linearRGBA;
   for(let i=0;i<a.length;i++){
    if(i>=3||op==='C'&&r[0]==='linear')assert.equal(W(a[i]),W(expected[i]),l);
    else within(a[i],expected[i],op==='H'?.001:r[0]==='p3'?2e-6:5e-7);
   }
  }
 }
 assert.deepEqual(counts,{P:8192,C:24576,H:3072,M:2048});
});
test('color guard and preservation of extended values',()=>{
 assert.deepEqual(resolve('linear',[-2,3,-0,2],[.5],-1),{linearRGBA:[-2,3,-0,1],headroom:-1});
 assert.throws(()=>resolve('other',[0,0,0,1]));
 assert.throws(()=>resolve('linear',[0,0,0,1],[,1]));
 assert.throws(()=>resolve('linear',[0,0,0,1],[],Infinity));
 assert.throws(()=>matrix([0,0,NaN]));
});

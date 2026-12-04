import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolvedMaterialFocusEncode as encode,resolvedMaterialFocusDecode as decode,resolvedMaterialNorm as norm} from '../web/index.mjs';
const D=x=>Buffer.from(x,'hex').readDoubleBE();
const W=x=>{const b=Buffer.alloc(8);b.writeDoubleBE(x);return b.toString('hex')};
const pair=x=>x.split(',').map(D);
const words=x=>x.map(W).join(',');
test('native UnitPoint conversion and independent pair norm replay',()=>{
 let count=0;
 for(const l of readFileSync(new URL('../evidence/qualification/native-focus-coordinate/replay.tsv',import.meta.url),'utf8').trim().split('\n')){
  const [p,q,a,b,sum,diff,scale,decoded,f,n]=l.split(' ');
  const x=encode(pair(p)),y=encode(pair(q));
  assert.equal(words(x),a);assert.equal(words(y),b);
  assert.equal(words(x.map((v,i)=>v+y[i])),sum);
  assert.equal(words(x.map((v,i)=>v-y[i])),diff);
  assert.equal(words(x.map(v=>v*D(f))),scale);
  assert.equal(words(decode(pair(diff))),decoded);
  assert.equal(W(norm(0,x,[],0).total),n);
  count++;
 }
 assert.equal(count,10240);
});
test('focus conversion guards and signed zero',()=>{
 assert.deepEqual(encode([-0,1]),[-0,128]);
 assert.deepEqual(decode([-0,128]),[-0,1]);
 assert.throws(()=>encode([Number.MAX_VALUE,0]));
 assert.throws(()=>encode([NaN,0]));assert.throws(()=>decode([Infinity,0]));
 assert.throws(()=>encode([1]));assert.throws(()=>decode([,1]));
});
import {resolvedSpringZero, resolvedSpringAdvance} from '../web/index.mjs';
test('composed native UnitPoint spring coordinate trajectories',()=>{
 let c=0,frames=0,terminal=0,s,p,a,target;
 for(const line of readFileSync(new URL('../evidence/qualification/native-focus-coordinate/spring.tsv',import.meta.url),'utf8').trim().split('\n')){
  const r=line.split(' ');
  if(r[0]==='Z'){
   c++;s=resolvedSpringZero('pair64');p={response:D(r[1]),dampingFraction:D(r[2]),blendDuration:0};
   a=encode(pair(r[3]));const b=encode(pair(r[4]));target=[...b.map((v,i)=>v-a[i]),0,0];
   assert.equal(words(target.slice(0,2)),r[5]);
  }else{
   s=resolvedSpringAdvance(s,p,target,D(r[1]));frames++;
   assert.equal(s.finished,r[2]==='1');assert.equal(s.logicalComplete,r[3]==='1');
   if(s.finished)terminal++;else assert.equal(words(s.position.slice(0,2)),r[4]);
   assert.equal(words(s.velocity.slice(0,2)),r[5]);
   assert.equal(words(decode(a.map((v,i)=>v+(s.finished?target[i]:s.position[i])))),r[6]);
  }
 }
 assert.deepEqual([c,frames,terminal],[512,7853,327]);
});

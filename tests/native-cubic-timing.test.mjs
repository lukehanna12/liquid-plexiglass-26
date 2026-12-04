import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolvedCubicCurve as curve,resolvedCubicAnimation as animation,resolvedSpringFromSample as fromSample,resolvedSpringAdvance as advance} from '../web/index.mjs';
const D=x=>Buffer.from(x,'hex').readDoubleBE();
const W=(x,k='scalar64')=>{const b=Buffer.alloc(k==='scalar32'?4:8);if(k==='scalar32')b.writeFloatBE(x);else b.writeDoubleBE(x);return b.toString('hex')};
const file=p=>readFileSync(new URL('../evidence/qualification/'+p,import.meta.url),'utf8');
test('native cubic values, derivatives and animations reproduce all admitted words',()=>{
 let curves=0,animations=0,singular=0;
 for(const line of file('native-cubic-timing/replay.tsv').trim().split('\n')){
  const [op,...a]=line.split(' '),c=a.slice(0,4).map(D);
  if(op==='C'){
   const r=curve(c,D(a[4]));
   assert.equal(W(r.value),a[5],line);
   if(a[6]==='-'){assert.equal(r.velocity,null,line);singular++;}
   else assert.equal(W(r.velocity),a[6],line);
   curves++;
  }else{
   for(const [k,expected] of [['scalar64',a[6]],['scalar32',a[7]]]){
    const r=animation(k,c,D(a[4]),[2.5],D(a[5]));
    assert.equal(r.finished,expected==='-',line);
    assert.equal(r.velocity,null,line);assert.equal(r.logicalComplete,false,line);
    assert.equal(r.position===null?'-':W(r.position[0],k),expected,line);
   }
   animations++;
  }
 }
 assert.deepEqual([curves,animations,singular],[25832,13870,19]);
});
test('resolved cubic input hardening and immutable outputs',()=>{
 assert.throws(()=>curve([-.1,0,1,1],.5));
 assert.throws(()=>curve([0,0,1,1],NaN));
 assert.throws(()=>curve([0,5,1,1],.5));
 assert.throws(()=>animation('scalar32',[0,0,1,1],1,[.1],.5));
 assert.throws(()=>animation('scalar64',[0,0,1,1],-1,[1],.5));
 assert.ok(Object.isFrozen(curve([0,0,1,1],.5)));
 assert.ok(Object.isFrozen(animation('scalar64',[0,0,1,1],1,[1],.5).position));
});

test('end-to-end native timing curve into fluid spring, no captured initial position',()=>{
 let k,s,contexts=0,samples=0;
 for(const line of file('native-cubic-timing/handoff.tsv').trim().split('\n')){
  const [op,...a]=line.split(' ');
  if(op==='Z'){k=a[0];contexts++;continue;}
  if(op==='I'){
   const old=a[4].split(',').map(D),time=D(a[5]);
   const sample=animation(k,a.slice(0,4).map(D),.5,old,time);
   s=fromSample(k,sample.position??old,time,sample.logicalComplete);
   continue;
  }
  assert.equal(op,'A');
  const p={response:D(a[0]),dampingFraction:D(a[1]),blendDuration:D(a[2])};
  s=advance(s,p,a[3].split(',').map(D).map(x=>k==='scalar32'?Math.fround(x):x),D(a[4]));
  assert.equal(s.finished,a[5]==='1',line);assert.equal(s.logicalComplete,a[6]==='1',line);
  if(!s.finished)assert.equal(s.position.map(x=>W(x,k)).join(','),a[7],line);
  assert.equal(s.velocity.map(x=>W(x,k)).join(','),a[8],line);samples++;
 }
 assert.deepEqual([contexts,samples],[675,4758]);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolvedCircularCurve as curve,resolvedCircularAnimation as anim,resolvedInterpolatingSpring as spring,resolvedSpringFromSample as fromSample,resolvedSpringAdvance as advance} from '../web/index.mjs';
const D=x=>Buffer.from(x,'hex').readDoubleBE();
const W=(x,k='scalar64')=>{const b=Buffer.alloc(k==='scalar32'?4:8);if(k==='scalar32')b.writeFloatBE(x);else b.writeDoubleBE(x);return b.toString('hex')};
const file=readFileSync(new URL('../evidence/qualification/native-circular-analytic/replay.tsv',import.meta.url),'utf8');
const name=k=>['','in','out','inOut'][Number(k)];
const words=(xs,k)=>xs===null?'-':xs.map(x=>W(x,k)).join(',');
const close=(x,y,line)=>assert.ok(Math.abs(x-y)<=2e-12*Math.max(1,Math.abs(y)),line);
test('resolved circular and analytic native trajectories',()=>{
 let counts={C:0,T:0,Z:0,A:0,B:0},p,target,sticky=false;
 for(const line of file.trim().split('\n')){
  const [op,...a]=line.split(' ');counts[op]++;
  if(op==='C'){
   const r=curve(name(a[0]),D(a[1]));
   assert.equal(W(r.value),a[2],line);
   assert.equal(r.velocity===null?'-':W(r.velocity),a[3],line);
  }else if(op==='T'){
   const kinds=['scalar64','scalar32','pair64'];
   const targets=[[D(a[3])],[Math.fround(D(a[3]))],a[4].split(',').map(D)];
   for(let i=0;i<3;i++){
    const r=anim(kinds[i],name(a[0]),D(a[1]),targets[i],D(a[2]));
    assert.equal(words(r.position,kinds[i]),a[5+i],line);
    assert.equal(words(r.velocity,kinds[i]),a[8+i],line);
    assert.equal(r.finished,a[5+i]==='-',line);
    assert.equal(r.velocitySingular,!r.finished&&a[8+i]==='-',line);
    assert.equal(r.logicalComplete,false,line);
   }
  }else if(op==='Z'){
   p={mass:D(a[0]),stiffness:D(a[1]),damping:D(a[2]),initialVelocity:D(a[3])};target=D(a[4]);sticky=false;
  }else if(op==='A'){
   for(const [k,ts,word] of [['scalar64',[target],a[2]],['scalar32',[Math.fround(target)],a[3]],...(a[4]!=='-'||a[2]==='-'?[['pair64',[1.25,-2.5,.125,9],a[4]]]:[])]){
    const r=spring(k,p,ts,D(a[0]),sticky);
    assert.equal(r.finished,word==='-',line);assert.equal(r.logicalComplete,a[1]==='1',line);assert.equal(r.velocity,null);
    if(word!=='-'){
     if(k==='scalar32')assert.equal(words(r.position,k),word,line);
     else word.split(',').map(D).forEach((v,i)=>close(r.position[i],v,line));
    }
   }
   sticky=a[1]==='1';
  }else if(op==='B'){
   const params={mass:D(a[0]),stiffness:D(a[1]),damping:D(a[2]),initialVelocity:D(a[3])};
   const end=spring('scalar64',params,[1],0).settlingTime,native=D(a[4]);
   if(Number.isFinite(native))close(end,native,line);else assert.equal(end,null,line);
  }
 }
 assert.deepEqual(counts,{C:6201,T:363,Z:768,A:15360,B:384});
});
test('resolved analytic and circular input hardening',()=>{
 assert.throws(()=>curve('in',-1));assert.throws(()=>curve('bad',.5));
 assert.throws(()=>anim('scalar32','in',1,[.1],.5));
 assert.throws(()=>spring('scalar64',{mass:0,stiffness:100,damping:4,initialVelocity:0},[1],0));
 const p={mass:1,stiffness:100,damping:4,initialVelocity:0};
 const r=spring('scalar64',p,[1],0);
 assert.throws(()=>spring('scalar64',p,[1],r.settlingTime));
 assert.ok(Object.isFrozen(r)&&Object.isFrozen(r.position));
});

test('native interpolating-to-fluid handoff without captured initial position',()=>{
 const joins=readFileSync(new URL('../evidence/qualification/native-circular-analytic/handoff.tsv',import.meta.url),'utf8');
 let contexts=0,samples=0,k,s;
 const p={mass:1,stiffness:150,damping:15,initialVelocity:.2};
 function check(actual,expected,line){
  if(k==='scalar32')assert.equal(words(actual,k),expected,line);
  else expected.split(',').map(D).forEach((v,i)=>close(actual[i],v,line));
 }
 for(const line of joins.trim().split('\n')){
  const [op,...a]=line.split(' ');
  if(op==='Z'){k=a[0];contexts++;continue;}
  if(op==='I'){
   const old=a[0].split(',').map(D),t=D(a[1]);
   const r=spring(k,p,old,t);
   s=fromSample(k,r.position??old,t,r.logicalComplete);continue;
  }
  const params={response:D(a[0]),dampingFraction:D(a[1]),blendDuration:D(a[2])};
  s=advance(s,params,a[3].split(',').map(D).map(v=>k==='scalar32'?Math.fround(v):v),D(a[4]));
  assert.equal(s.finished,a[5]==='1',line);assert.equal(s.logicalComplete,a[6]==='1',line);
  if(!s.finished)check(s.position,a[7],line);check(s.velocity,a[8],line);samples++;
 }
 assert.deepEqual([contexts,samples],[135,954]);
});

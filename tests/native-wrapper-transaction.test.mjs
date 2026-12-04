import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
 resolvedAnimationClock as clock,resolvedAnimationClockComplete as complete,
 resolvedRepeatZero as zero,resolvedRepeatClock as repeatClock,resolvedRepeatAdvance as repeat,
 resolvedAnimationTransaction as transaction,resolvedSpringZero as springZero,
 resolvedSpringAdvance as spring,resolvedCubicAnimation as cubic,resolvedCircularAnimation as circular,
 resolvedInterpolatingSpring as analytic
} from '../web/index.mjs';
const D=x=>Buffer.from(x,'hex').readDoubleBE();
const W=(x,k='scalar64')=>{const b=Buffer.alloc(k==='scalar32'?4:8);if(k==='scalar32')b.writeFloatBE(x);else b.writeDoubleBE(x);return b.toString('hex')};
const words=(xs,k)=>xs===null?'-':xs.map(x=>W(x,k)).join(',');
const bit=x=>x==='1';
const stack=x=>x.split(',').map(w=>{const [k,v]=w.split(':');return {kind:['delay','speed','logical'][Number(k)],value:D(v)}});
const fp={response:.5,dampingFraction:.8,blendDuration:.1};
const ap={mass:1,stiffness:150,damping:15,initialVelocity:.2};
function child(base,k,target,t,state,logical){
 if(base===2){const s=spring({...state,logicalComplete:logical},fp,target,t);return {position:s.finished?null:s.position,logical:s.logicalComplete,state:s}}
 if(base===3){const s=analytic(k,ap,target,t,logical);return {position:s.position,logical:s.logicalComplete,state}}
 const s=base===0?cubic(k,[0,0,1,1],.5,target,t):circular(k,'inOut',.5,target,t);
 return {position:s.position,logical,state};
}
test('native causal wrapper clocks, repeat states, actual solvers and transaction selection',()=>{
 let count,auto,base,rs,ss,wrappers,sticky;
 const kinds=['scalar64','scalar32','pair64'],targets=[[2.5],[2.5],[1.25,-2.5,.125,9]];
 let counts={C:0,R:0,S:0,Z:0,A:0,V:0,W:0,T:0},vectorSamples=0;
 const text=readFileSync(new URL('../evidence/qualification/native-wrapper-transaction/replay.tsv',import.meta.url),'utf8');
 for(const line of text.trim().split('\n')){
  const [op,...a]=line.split(' ');counts[op]++;
  if(op==='C'){
   const c=clock(stack(a[0]),D(a[1]),bit(a[2]));
   assert.equal(W(c.time),a[3],line);assert.equal(c.logicalComplete,bit(a[2]),line);
   assert.equal(c.logicalOverride,a[4]==='-'?null:bit(a[4]),line);
   assert.equal(complete(c,bit(a[5])),bit(a[6]),line);
   assert.equal(c.delegatesVelocity,false);assert.equal(c.delegatesMerge,false);
  }else if(op==='R'){
   count=a[0]==='-'?null:Number(a[0]);auto=bit(a[1]);rs=[zero()];
  }else if(op==='S'){
   const t=D(a[0]),c=repeatClock(rs[0],t);
   assert.equal(W(c.time),a[1],line);assert.equal(c.logicalComplete,bit(a[2]),line);
   const r=repeat('scalar64',rs[0],count,auto,[2.5],t,a[4]==='-'?null:[D(a[4])],bit(a[3]));
   assert.equal(words(r.position,'scalar64'),a[5],line);assert.equal(r.resetChild,bit(a[6]),line);
   assert.equal(r.state.logicalComplete,bit(a[3]),line);assert.equal(r.velocity,null);rs[0]=r.state;
  }else if(op==='Z'){
   base=Number(a[0]);wrappers=stack(a[1]);sticky=false;ss=kinds.map(springZero);
  }else if(op==='A'){
   const c=clock(wrappers,D(a[0]),sticky);
   let logical;
   for(let i=0;i<2;i++){
    const r=child(base,kinds[i],targets[i],c.time,ss[i],sticky);
    assert.equal(words(r.position,kinds[i]),a[i+1],line);
    ss[i]=r.state;logical=complete(c,r.logical);
    assert.equal(logical,bit(a[3]),line);
   }
   sticky=logical;
  }else if(op==='V'){
   base=Number(a[0]);count=a[1]==='-'?null:Number(a[1]);auto=bit(a[2]);rs=kinds.map(zero);ss=kinds.map(springZero);
  }else if(op==='W'){
   const t=D(a[0]);
   for(let i=0;i<3;i++){
    const expected=a[1+i*2];
    if(expected==='x'){assert.ok(rs[i].finished);continue;}
    const c=repeatClock(rs[i],t),r=child(base,kinds[i],targets[i],c.time,ss[i],c.logicalComplete);
    const step=repeat(kinds[i],rs[i],count,auto,targets[i],t,r.position,r.logical);
    if(base===3&&i!==1&&expected!=='-'){
     assert.ok(step.position);expected.split(',').map(D).forEach((v,j)=>assert.ok(Math.abs(step.position[j]-v)<=2e-12*Math.max(1,Math.abs(v)),line));
    }else assert.equal(words(step.position,kinds[i]),expected,line);
    assert.equal(step.state.logicalComplete,bit(a[2+i*2]),line);
    rs[i]=step.state;ss[i]=step.resetChild?springZero(kinds[i]):r.state;vectorSamples++;
   }
  }else if(op==='T'){
   let state={animation:bit(a[0])?'root':null,disablesAnimations:bit(a[1])};
   const mask=Number(a[2]),p=Number(a[3]),out=[];
   const record=()=>out.push((state.animation??'nil')+':'+Number(state.disablesAnimations));
   record();
   state=transaction(state,{kind:'implicit',animation:bit(a[4])?null:'outer',changed:!!(mask&1)});record();
   if(p===1||p===2)state=transaction(state,{kind:'explicit',animation:p===1?'forced':null});
   if(p===3||p===4)state=transaction(state,{kind:'disable',value:p===3});
   record();record();
   state=transaction(state,{kind:'implicit',animation:bit(a[5])?null:'inner',changed:!!(mask&2)});record();
   assert.deepEqual(out,a.slice(6),line);
  }else assert.fail(line);
 }
 assert.deepEqual(counts,{C:9572,R:219,S:3771,Z:40,A:1108,V:96,W:5577,T:400});
 assert.equal(vectorSamples,16243);
});
test('wrapper input hardening',()=>{
 assert.throws(()=>clock([],0));assert.throws(()=>clock([{kind:'speed',value:Infinity}],0));
 assert.throws(()=>clock([{kind:'speed',value:2}],Number.MAX_VALUE));
 assert.throws(()=>repeatClock(zero(),-1));
 assert.throws(()=>repeat('scalar32',zero(),2,true,[.1],0,[0],false));
 const r=repeat('scalar64',zero(),1,true,[1],1,null,false);
 assert.ok(r.state.finished);assert.throws(()=>repeatClock(r.state,2));
 assert.ok(Object.isFrozen(r.state));
});

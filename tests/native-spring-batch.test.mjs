import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolvedSpringZero as zero,resolvedSpringAdvance as advance,resolvedSpringRetarget as retarget} from '../web/index.mjs';
const D=x=>Buffer.from(x,'hex').readDoubleBE();
const W=(x,k)=>{const b=Buffer.alloc(k==='scalar32'?4:8);if(k==='scalar32')b.writeFloatBE(x);else b.writeDoubleBE(x);return b.toString('hex');};
test('native public spring batch, completion and retarget replay',()=>{
 let s,kind,params,target,matched=0,merges=0,contexts=0,rejected=0;
 for(const line of readFileSync(new URL('../evidence/qualification/native-spring-batch/replay.tsv',import.meta.url),'utf8').trim().split('\n')){
  const [op,...a]=line.split(' ');
  if(op==='Z'){kind=a[0];s=zero(kind);contexts++;continue;}
  const p={response:D(a[0]),dampingFraction:D(a[1]),blendDuration:D(a[2])};
  if(op==='R'){s=retarget(s,params,target,p,D(a[3]));merges++;continue;}
  const x=a[3].split(',').map(D).map(v=>kind==='scalar32'?Math.fround(v):v),t=D(a[4]);
  if(op==='X'){assert.throws(()=>advance(s,p,x,t),line);rejected++;continue;}
  assert.equal(op,'A');
  s=advance(s,p,x,t);
  assert.equal(s.finished,a[5]==='1',line);assert.equal(s.logicalComplete,a[6]==='1',line);
  if(!s.finished)assert.equal(s.position.map(v=>W(v,kind)).join(','),a[7],line);
  assert.equal(s.velocity.map(v=>W(v,kind)).join(','),a[8],line);
  params=p;target=x;matched++;
 }
 assert.deepEqual([contexts,matched,merges,rejected],[532,6196,198,8]);
});
test('resolved spring input validation and immutable outputs',()=>{
 const p={response:.5,dampingFraction:1,blendDuration:0},s=zero('scalar32');
 assert.throws(()=>zero('unsupported'));assert.throws(()=>advance(s,p,[.1],.01));
 assert.throws(()=>advance(s,p,[1,2],.01));assert.throws(()=>advance(s,p,[1],Infinity));
 assert.throws(()=>advance(s,{...p,response:-1},[1],.01));assert.throws(()=>advance(s,p,[1],-1));
 assert.ok(Object.isFrozen(s)&&Object.isFrozen(s.position));
 assert.deepEqual(s.position,[0]);assert.deepEqual(s.velocity,[0]);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolvedSpringZero as zero,resolvedSpringAdvance as advance,resolvedSpringRetarget as retarget,resolvedSpringFromSample as fromSample,resolvedSpringParameters as parameters} from '../web/index.mjs';
const D=x=>Buffer.from(x,'hex').readDoubleBE();
const W=(x,k)=>{const b=Buffer.alloc(k==='scalar32'?4:8);if(k==='scalar32')b.writeFloatBE(x);else b.writeDoubleBE(x);return b.toString('hex');};
function replay(path,expected){
 let s,kind,params,target,matched=0,merges=0,contexts=0,rejected=0;
 for(const line of readFileSync(new URL(path,import.meta.url),'utf8').trim().split('\n')){
  const [op,...a]=line.split(' ');
  if(op==='Z'){kind=a[0];s=zero(kind);contexts++;continue;}
  if(op==='I'){const pos=a[0].split(',').map(v=>kind==='scalar32'?Buffer.from(v,'hex').readFloatBE():D(v));s=fromSample(kind,pos,D(a[1]),a[2]==='1');continue;}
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
 assert.deepEqual([contexts,matched,merges,rejected],expected);
}
test("native public spring batch",()=>replay("../evidence/qualification/native-spring-batch/replay.tsv",[532,6196,198,8]));
test("native generic vector merge batch",()=>replay("../evidence/qualification/native-vector-merge/replay.tsv",[432,5509,864,0]));
test("native cross-family sampled position handoff",()=>replay("../evidence/qualification/native-cross-merge/replay.tsv",[810,5712,0,0]));
test('resolved spring input validation and immutable outputs',()=>{
 const p={response:.5,dampingFraction:1,blendDuration:0},s=zero('scalar32');
 assert.throws(()=>zero('unsupported'));assert.throws(()=>advance(s,p,[.1],.01));
 assert.throws(()=>advance(s,p,[1,2],.01));assert.throws(()=>advance(s,p,[1],Infinity));
 assert.throws(()=>advance(s,{...p,response:-1},[1],.01));assert.throws(()=>advance(s,p,[1],-1));
 assert.throws(()=>fromSample("scalar32",[.1],.01,false));assert.throws(()=>fromSample("scalar64",[1],-1,false));
 assert.ok(Object.isFrozen(s)&&Object.isFrozen(s.position));
 assert.deepEqual(s.position,[0]);assert.deepEqual(s.velocity,[0]);
});

test("native duration and bounce constructor words",()=>{
 let valid=0,rejected=0;
 const fixture=readFileSync(new URL('../evidence/qualification/native-spring-parameters/replay.tsv',import.meta.url),'utf8');
 for(const line of fixture.trim().split('\n')){
  const [d,b,blend,i,w]=line.split(' ');
  const args=[D(d),D(b),D(blend),i==='1'];
  if(w==='-'){assert.throws(()=>parameters(...args));rejected++;continue;}
  const p=parameters(...args);
  assert.equal(W(p.response,'scalar64'),d);assert.equal(W(p.blendDuration,'scalar64'),blend);assert.equal(W(p.dampingFraction,'scalar64'),w);
  valid++;
 }
 assert.deepEqual([valid,rejected],[1224,144]);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {replayTimeFixture} from '../scripts/time-scheduling-fixtures.mjs';
import {resolvedAnimationStackZero as zero,resolvedAnimationStackClock as clock,resolvedAnimationStackAdvance as advance,resolvedAnimationTraversal as traversal,resolvedAnimationSchedule as schedule} from '../web/index.mjs';
test('native shared wrapper state and causal marked transaction replay',()=>{
 const text=readFileSync(new URL('../evidence/qualification/native-time-scheduling-v1/replay.tsv',import.meta.url),'utf8');
 const n=replayTimeFixture(text);assert.equal(n.S,12762);assert.equal(n.A,8123);assert.equal(n.N,448);assert.equal(n.R,384);assert.equal(n.V,2161);assert.equal(n.Q,148);
});
test('resolved input boundaries and immutable scheduling state',()=>{
 const ws=[{kind:'repeat',count:null,autoreverses:true}],root={animation:null,disablesAnimations:false};
 assert.throws(()=>clock(ws,zero(),-1));
 assert.throws(()=>advance('scalar64',ws,{...zero(),cycle:Number.MAX_SAFE_INTEGER},[1],1,null,false));
 assert.throws(()=>traversal(['x'],root,1,[{kind:'checkpoint'}]));
 const x={eventID:1,root,payload:'1',values:['a']};
 const r=schedule(null,{kind:'write',input:x});x.values[0]='b';
 assert.equal(r.pending.values[0],'a');assert.ok(Object.isFrozen(r.pending.values));
 assert.throws(()=>schedule(r.pending,{kind:'write',input:{...x,root:{...root,animation:'other'}}}));
 assert.deepEqual(schedule(null,{kind:'drain'}).visits,[]);
});

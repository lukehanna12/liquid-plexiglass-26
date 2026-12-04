import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeMountedFilterScalars as resolve} from '../web/index.mjs';
const D=x=>Buffer.from(x,'hex').readDoubleBE();
const W=x=>{const b=Buffer.alloc(8);b.writeDoubleBE(x);return b.toString('hex')};
test('mounted native layout to filter geometry and refraction endpoints',()=>{
 const rows=readFileSync(new URL('../evidence/qualification/native-mounted-scale/replay.tsv',import.meta.url),'utf8').trim().split('\n');
 for(const line of rows){
  const [style,s,r,v,b]=line.split(' '),q=resolve(style,r.split(',').map(D),D(s));
  assert.equal([q.innerAmount,q.innerHeight,q.bleedAmount,q.bleedHeight,q.shadowAmount,q.shadowHeight,q.radius,q.refractionDistance0,q.refractionDistance1].map(W).join(','),v,line);
  if(b!=='-')assert.equal(q.snappedSize.map(W).join(','),b,line);
 }
 assert.equal(rows.length,260);
});
test('mounted geometry rejects exhausted or unsupported coordinates',()=>{
 assert.throws(()=>resolve('regular',[-1,0,3,3],1));
 assert.throws(()=>resolve('regular',[0,0,.1,.1],1));
 assert.throws(()=>resolve('regular',[0,0,3,3],0));
 assert.throws(()=>resolve('regular',[0,0,3,3],Infinity));
 assert.throws(()=>resolve('regular',[Number.MAX_VALUE,0,3,3],2));
 assert.deepEqual(resolve('regular',[0,0,1.5,2.5],1).snappedSize,[2,3]);
});

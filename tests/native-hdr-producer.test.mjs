import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolvedMaterialHDREncode as encode,resolvedMaterialHDRDecode as decode,resolvedMaterialHDRCombine as combine,resolvedMaterialHDRScale as scale,resolvedMaterialHDRNorm as norm} from '../web/index.mjs';
const D=x=>Buffer.from(x,'hex').readDoubleBE();
const W=x=>{const b=Buffer.alloc(8);b.writeDoubleBE(x);return b.toString('hex')};
const vector=x=>x.split(',').map(v=>v==='-'?null:D(v));
const words=x=>x.map(v=>v===null?'-':W(v)).join(',');
test('native resolved HDR producer, decoder and arithmetic',()=>{
 const rows=readFileSync(new URL('../evidence/qualification/native-hdr-producer/replay.tsv',import.meta.url),'utf8').trim().split('\n');
 const counts={E:0,D:0,A:0,S:0,N:0};
 for(const line of rows){
  const [op,...a]=line.split(' ');counts[op]++;
  if(op==='E'){
   const x=vector(a[0]),expected=vector(a[1]),actual=encode(x.slice(0,4),x[4]);
   for(let i=0;i<5;i++){
    if(i>=3)assert.equal(W(actual[i]),W(expected[i]),line);
    else assert.ok(Math.abs(actual[i]-expected[i])<=2e-7*Math.max(1,Math.abs(expected[i])),line);
   }
  }else if(op==='D'){
   const c=decode(vector(a[0]));
   assert.equal(words([...c.linearRGBA,c.headroom]),a[1],line);
  }else if(op==='A')assert.equal(words(combine(vector(a[1]),vector(a[2]),a[0]==='1')),a[3],line);
  else if(op==='S')assert.equal(words(scale(vector(a[0]),D(a[1]))),a[2],line);
  else if(op==='N')assert.equal(W(norm([vector(a[0])])),a[1],line);
  else assert.fail(line);
 }
 assert.deepEqual(counts,{E:10281,D:20513,A:10240,S:5120,N:5120});
});
test('HDR producer hardening and sentinel',()=>{
 assert.deepEqual(encode([1,2,3,0],null),[0,0,0,0,0]);
 assert.equal(decode([0,0,0,0,-1]).headroom,null);
 assert.equal(decode([0,0,0,0,2]).headroom,2);
 assert.throws(()=>encode([1,2,3,.1],null));
 assert.throws(()=>encode([1,2,3,1],Infinity));
 assert.throws(()=>decode([1,2,3,Math.fround(1e-40),1]));
});

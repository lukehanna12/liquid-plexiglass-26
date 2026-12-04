import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolvedMaterialStyleKey as key,resolvedMaterialStyleCombine as combine} from '../web/index.mjs';
const D=x=>Buffer.from(x,'hex').readDoubleBE();
const W=x=>{const b=Buffer.alloc(8);b.writeDoubleBE(x);return b.toString('hex')};
const entries=x=>x==='-'?[]:x.split(',').map(e=>{const [k,v]=e.split(':');return [k,D(v)]});
const fmt=a=>a.length?a.map(([k,v])=>k+':'+W(v)).join(','):'-';
test('native resolved style keys and actual sparse mixture joins',()=>{
 const lines=readFileSync(new URL('../evidence/qualification/native-style-keys/replay.tsv',import.meta.url),'utf8').trim().split('\n');
 let k=0,a=0;
 for(const line of lines){
  const [op,...args]=line.split(' ');
  if(op==='K'){
   assert.equal(key(args[0]),args[1],line);k++;
   const bytes=Buffer.from(args[0],'hex');
   for(const i of [15,35,36,37,38,39])bytes[i]=255;
   assert.equal(key(bytes.toString('hex')),args[1]);
   bytes[48]^=1;assert.notEqual(key(bytes.toString('hex')),args[1]);
   bytes[12]=0;assert.throws(()=>key(bytes.toString('hex')));
  }else if(op==='A'){
   assert.equal(fmt(combine(entries(args[1]),entries(args[2]),args[0]==='1')),args[3],line);a++;
  }else assert.fail(line);
 }
 assert.deepEqual([k,a],[4,200]);
});
test('style-key hardening',()=>{
 const k=key('010000000000000000000000c00000000040000000000000809105000000000000000100000000007f0306000000000000');
 assert.throws(()=>key('00'));assert.throws(()=>combine([[k,1],[k,2]],[]));
 assert.throws(()=>combine([[k,Number.MAX_VALUE]],[[k,Number.MAX_VALUE]]));
 assert.throws(()=>combine([['x',1]],[]));assert.deepEqual(combine([[k,1]],[[k,1]],true),[]);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolvedMaterialSparseCombine as combine,resolvedMaterialSparseScale as scale,resolvedMaterialNorm as norm,resolvedMaterialHDRCombine as hdrCombine,resolvedMaterialHDRScale as hdrScale,resolvedMaterialHDRNorm as hdrNorm} from '../web/index.mjs';
const D=x=>Buffer.from(x,'hex').readDoubleBE();
const W=x=>{const b=Buffer.alloc(8);b.writeDoubleBE(x);return b.toString('hex')};
const entries=x=>x==='-'?[]:x.split(',').map(e=>{const [k,v]=e.split(':');return [Number(k),D(v)]});
const words=xs=>xs.length?xs.map(([k,v])=>k+':'+W(v)).join(','):'-';
test('actual private sparse add/subtract, scaling and mixed norm joins',()=>{
 const rows=readFileSync(new URL('../evidence/qualification/native-material-vector/replay.tsv',import.meta.url),'utf8').trim().split('\n');
 const counts={A:0,S:0,N:0,H:0,K:0,B:0};
 const color=x=>x.split(",").map(D),colorWords=x=>x.map(W).join(",");
 for(const line of rows){
  const [op,...a]=line.split(' ');counts[op]++;
  if(op==='A')assert.equal(words(combine(entries(a[1]),entries(a[2]),a[0]==='0')),a[3],line);
  else if(op==='S')assert.equal(words(scale(entries(a[1]),D(a[0]))),a[2],line);
  else if(op==='N'){
   const n=norm(D(a[0]),a[1].split(',').map(D),a[2]==='-'?[]:a[2].split(',').map(D),D(a[3]));
   assert.equal(W(n.partial),a[4],line);assert.equal(W(n.total),a[5],line);
  }else if(op==="H")assert.equal(W(hdrNorm([color(a[0])])),a[1],line);
  else if(op==="K")assert.equal(colorWords(hdrScale(color(a[0]),D(a[1]))),a[2],line);
  else if(op==="B")assert.equal(colorWords(hdrCombine(color(a[1]),color(a[2]),a[0]==="1")),a[3],line);
  else assert.fail(line);
 }
 assert.deepEqual(counts,{A:178,S:80,N:30,H:72,K:166,B:194});
});
test('resolved material vector boundaries reject incomplete or ambiguous operands',()=>{
 assert.throws(()=>combine([[0,1],[0,2]],[]));
 assert.throws(()=>combine([[0,Number.MAX_VALUE]],[[0,Number.MAX_VALUE]]));
 assert.throws(()=>scale([[0,1]],0));assert.throws(()=>scale([[0,Number.MIN_VALUE]],.1));
 assert.throws(()=>norm(0,[0,0],[]));assert.throws(()=>norm(0,[0,0],[],-1));
 assert.throws(()=>norm(0,[0,0],[0],0));assert.throws(()=>norm(.1,[0,0],[],0));
 assert.ok(Object.isFrozen(combine([[0,1]],[])[0]));
});

test("HDR instruction-derived metadata and composition guards",()=>{
 const a=[1,2,3,4,2],b=[4,3,2,1,5];
 assert.deepEqual(hdrCombine(a,b),[5,5,5,5,5]);
 assert.deepEqual(hdrCombine(a,b,true),[-3,-1,1,3,5]);
 assert.deepEqual(hdrScale(a,2),[2,4,6,8,2]);
 assert.equal(hdrNorm([a,b]),60);
 assert.equal(norm(0,[0,0],[],hdrNorm([a,b])).total,60);
 assert.throws(()=>hdrScale([.1,2,3,4,0],2));assert.throws(()=>hdrNorm([[3e38,0,0,0,0]]));
});

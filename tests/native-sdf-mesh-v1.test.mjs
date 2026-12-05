import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeSdfMeshV1} from '../web/index.mjs';
const rows=JSON.parse(readFileSync(new URL('../evidence/qualification/native-sdf-mesh-v1/replay.json',import.meta.url),'utf8'));
const options=r=>({transformedPositions:r.positions,reciprocal:r.reciprocal,negativeOrigin:r.negativeOrigin,scale:r.scale,route:r.route});
test('actual shifted-grid vertex lanes and ordered index expansions',()=>{
 let count=0,indices=0;
 for(const r of rows){
  const result=nativeSdfMeshV1(r,options(r));
  assert.equal(result.vertexStride,32);
  const b=Buffer.alloc(result.vertices.length*4);
  result.vertices.forEach((x,i)=>b.writeFloatLE(x,i*4));
  assert.equal(b.toString('hex'),r.vertices.join(''));
  assert.deepEqual(result.draws.map(d=>({quads:[...d.quads],indices:[...d.indices]})),r.draws.map(({quads,indices})=>({quads,indices})));
  count+=result.vertices.length/8;indices+=result.draws.reduce((s,d)=>s+d.indices.length,0);
 }
 assert.equal(rows.length,29);assert.equal(count,924);assert.equal(indices,3774);
});
test('mesh transport requires explicit finite operands and admitted shifted route',()=>{
 const r=rows[0],o=options(r);
 for(const bad of [{route:'direct'},{reciprocal:[0,1]},{scale:Infinity},{scale:'1'},{transformedPositions:[]},{transformedPositions:Array(r.n*r.n)}]){
  assert.throws(()=>nativeSdfMeshV1(r,{...o,...bad}));
 }
 assert.throws(()=>nativeSdfMeshV1({...r,x:Array(r.n)},o));
});

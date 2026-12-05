import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeSdfDrawBindingsV1,nativeSdfResolvedGridV1,nativeSdfResolvedPrefix} from '../web/index.mjs';
const buf=(x)=>Buffer.from(x,'hex');
const hex=(x)=>Buffer.from(x).toString('hex');
const vec=x=>x.split(',').map(Number);
function words(xs,wide){const b=Buffer.alloc(xs.length*(wide?8:4));xs.forEach((x,i)=>wide?b.writeDoubleLE(x,i*8):b.writeFloatLE(x,i*4));return hex(b)}
test('52 observed prefix stores, grids and 144 full upload arguments',()=>{
 const lines=readFileSync(new URL('../evidence/qualification/native-prefix-v1/replay.tsv',import.meta.url),'utf8').trim().split('\n');
 let uploads=0;
 for(const l of lines){
  const [m,flags,scale,shape,face,shift,union,threshold,route,p,x,y,sx,sy,t,b]=l.split(' '),mode=+m,sz=vec(face).slice(2);
  const prefix=nativeSdfResolvedPrefix({mode,...(mode===4?{radius:vec(shape)[0]}:{normalized:vec(shape)}),size:sz,inset:0,shapeFlags:+flags,normalBlend:0,faceEnabled:true});
  assert.equal(hex(prefix),p,l);
  const grid=nativeSdfResolvedGridV1({faceBounds:vec(face),shiftedBounds:vec(shift),unionBounds:vec(union)},+scale,sz.map(v=>Math.fround(Math.fround(v*+scale)*.5)),+threshold,route);
  assert.deepEqual([words(grid.x,true),words(grid.y,true),words(grid.sdfX,false),words(grid.sdfY,false)],[x,y,sx,sy],l);
  const template=buf(t),expected=b.split(';');
  const actual=nativeSdfDrawBindingsV1(template,{prefix,route,backend:false});
  assert.deepEqual(actual.map(r=>[r.mode,r.argument3,r.argument4,hex(r.binding)].join(',')),expected,l);
  assert.equal(hex(template),t);uploads+=actual.length;
 }
 assert.equal(lines.length,52);assert.equal(uploads,144);
});
test('resolved-only unobserved route controls and opaque 272-byte suffix',()=>{
 const prefix=nativeSdfResolvedPrefix({mode:5,normalized:[1,2,3,4],size:[40,32],inset:0,shapeFlags:1,normalBlend:.25,faceEnabled:true});
 const template=Uint8Array.from({length:272},(_,i)=>i%251);
 for(const [route,cmp,spec] of [['split-face',[4,4],[[5,16,16],[0,16,16]]],['split-face',[4,4.01],[[5,16,16],[0,20,16]]],['whole-face',null,[[5,4,4]]],['direct',null,[[5,0,0]]],['split-shifted',null,[[5,16,36],[-5,64,36],[1,20,36]]]]){
  const a=nativeSdfDrawBindingsV1(template,{prefix,route,backend:false,splitFaceComparator:cmp});
  assert.deepEqual(a.map(x=>[x.mode,x.argument3,x.argument4]),spec);
  for(const x of a)assert.deepEqual(x.binding.slice(48),template.slice(48));
 }
 assert.throws(()=>nativeSdfDrawBindingsV1(template,{prefix,route:'direct',backend:true}));
 assert.throws(()=>nativeSdfDrawBindingsV1(template,{prefix,route:'split-face',backend:false}));
 assert.throws(()=>nativeSdfDrawBindingsV1(new Uint8Array(224),{prefix,route:'direct',backend:false}));
});
